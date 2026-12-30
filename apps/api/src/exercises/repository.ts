import {
  exerciseNameKey,
  type Exercise,
  type ExerciseInput,
  type ExerciseUsage,
} from '@pumpass/shared';
import { and, asc, eq, isNull, ne, or, sql } from 'drizzle-orm';
import type { Db } from '../db/client.ts';
import { exercise, exerciseAlias, workout, workoutExercise } from '../db/schema/index.ts';

/** Общий справочник плюс свои упражнения. */
export const visibleTo = (userId: string) =>
  or(isNull(exercise.userId), eq(exercise.userId, userId));

const ownedBy = (userId: string, id: string) =>
  and(eq(exercise.id, id), eq(exercise.userId, userId));

const columns = {
  id: exercise.id,
  name: exercise.name,
  muscle: exercise.muscleGroup,
  own: sql<boolean>`${exercise.userId} is not null`,
};

export function listExercises(db: Db, userId: string): Promise<Exercise[]> {
  return db.select(columns).from(exercise).where(visibleTo(userId)).orderBy(asc(exercise.name));
}

export function listUsage(db: Db, userId: string): Promise<ExerciseUsage[]> {
  return db
    .select({ ...columns, uses: sql<number>`count(distinct ${workout.id})::int` })
    .from(exercise)
    .leftJoin(workoutExercise, eq(workoutExercise.exerciseId, exercise.id))
    .leftJoin(workout, and(eq(workout.id, workoutExercise.workoutId), eq(workout.userId, userId)))
    .where(visibleTo(userId))
    .groupBy(exercise.id)
    .orderBy(asc(exercise.name));
}

/** Занято ли название другим упражнением или его синонимом. */
async function taken(db: Db, userId: string, nameKey: string, except?: string) {
  const byName = await db
    .select({ id: exercise.id })
    .from(exercise)
    .where(
      and(
        visibleTo(userId),
        eq(exercise.nameKey, nameKey),
        except ? ne(exercise.id, except) : undefined,
      ),
    );
  const byAlias = await db
    .select({ id: exerciseAlias.id })
    .from(exerciseAlias)
    .where(
      and(
        or(isNull(exerciseAlias.userId), eq(exerciseAlias.userId, userId)),
        eq(exerciseAlias.aliasKey, nameKey),
        except ? ne(exerciseAlias.exerciseId, except) : undefined,
      ),
    );
  return byName.length > 0 || byAlias.length > 0;
}

export async function createExercise(
  db: Db,
  userId: string,
  { name, muscle }: ExerciseInput,
): Promise<Exercise | 'taken'> {
  const nameKey = exerciseNameKey(name);
  if (await taken(db, userId, nameKey)) return 'taken';

  const [row] = await db
    .insert(exercise)
    .values({ userId, name, nameKey, muscleGroup: muscle })
    .returning(columns);
  return row!;
}

/** Запоминает прежнее название: по нему импорт и дальше находит это упражнение. */
async function remember(db: Db, userId: string, aliasKey: string, exerciseId: string) {
  await db
    .insert(exerciseAlias)
    .values({ userId, aliasKey, exerciseId })
    .onConflictDoUpdate({
      target: [exerciseAlias.userId, exerciseAlias.aliasKey],
      set: { exerciseId },
    });
}

export type ChangeResult = 'saved' | 'not-found' | 'taken';

export function updateExercise(
  db: Db,
  userId: string,
  id: string,
  { name, muscle }: ExerciseInput,
): Promise<ChangeResult> {
  return db.transaction(async (tx) => {
    const [current] = await tx.select().from(exercise).where(ownedBy(userId, id));
    if (!current) return 'not-found';
    const nameKey = exerciseNameKey(name);
    if (await taken(tx, userId, nameKey, id)) return 'taken';

    await tx
      .update(exercise)
      .set({ name, nameKey, muscleGroup: muscle })
      .where(ownedBy(userId, id));
    if (nameKey !== current.nameKey) await remember(tx, userId, current.nameKey, id);
    return 'saved';
  });
}

/** Переносит всю историю своего упражнения в другое и удаляет его. */
export function mergeExercise(
  db: Db,
  userId: string,
  id: string,
  into: string,
): Promise<'saved' | 'not-found'> {
  return db.transaction(async (tx) => {
    const [source] = await tx.select().from(exercise).where(ownedBy(userId, id));
    const [target] = await tx
      .select({ id: exercise.id })
      .from(exercise)
      .where(and(eq(exercise.id, into), ne(exercise.id, id), visibleTo(userId)));
    if (!source || !target) return 'not-found';

    // Своё упражнение видит только владелец, поэтому все ссылки на него — в его тренировках.
    await tx
      .update(workoutExercise)
      .set({ exerciseId: into })
      .where(eq(workoutExercise.exerciseId, id));
    await tx
      .update(exerciseAlias)
      .set({ exerciseId: into })
      .where(and(eq(exerciseAlias.exerciseId, id), eq(exerciseAlias.userId, userId)));
    await remember(tx, userId, source.nameKey, into);
    await tx.delete(exercise).where(ownedBy(userId, id));
    return 'saved';
  });
}
