import {
  applyWorkout,
  emptyHistory,
  type History,
  type Log,
  type Plan,
  type Workout,
  type WorkoutInput,
  type WorkoutKind,
  type WorkoutPage,
  type WorkoutSet,
} from '@pumpass/shared';
import { and, asc, count, desc, eq, inArray, isNotNull, isNull, sql } from 'drizzle-orm';
import type { Db } from '../db/client.ts';
import {
  exercise,
  gym,
  workout,
  workoutExercise,
  workoutSet,
  workoutType,
} from '../db/schema/index.ts';
import { listExercises, visibleTo } from '../exercises/repository.ts';

type ListQuery = { kind?: WorkoutKind; review?: boolean; offset: number; limit: number };

/** Все запросы фильтруются по владельцу: чужая тренировка неотличима от несуществующей. */
const owned = (userId: string, id: string) => and(eq(workout.userId, userId), eq(workout.id, id));

export async function listWorkouts(db: Db, userId: string, query: ListQuery): Promise<WorkoutPage> {
  const filter = and(
    eq(workout.userId, userId),
    query.kind ? eq(workoutType.slug, query.kind) : undefined,
    query.review ? isNotNull(workout.reviewReason) : undefined,
  );

  const rows = await db
    .select({
      id: workout.id,
      date: workout.date,
      kind: workoutType.slug,
      title: workout.title,
      reviewReason: workout.reviewReason,
    })
    .from(workout)
    .innerJoin(workoutType, eq(workout.typeId, workoutType.id))
    .where(filter)
    .orderBy(desc(workout.date), desc(workout.sourceMessageId), desc(workout.id))
    .offset(query.offset)
    .limit(query.limit);

  const [totals] = await db
    .select({ total: count() })
    .from(workout)
    .innerJoin(workoutType, eq(workout.typeId, workoutType.id))
    .where(filter);
  const [review] = await db
    .select({ total: count() })
    .from(workout)
    .where(and(eq(workout.userId, userId), isNotNull(workout.reviewReason)));

  const entries = rows.length
    ? await db
        .select({
          workoutId: workoutExercise.workoutId,
          name: exercise.name,
          skipped: workoutExercise.skipped,
          doneSets: sql<number>`count(${workoutSet.id}) filter (where ${workoutSet.done})::int`,
        })
        .from(workoutExercise)
        .innerJoin(exercise, eq(workoutExercise.exerciseId, exercise.id))
        .leftJoin(workoutSet, eq(workoutSet.workoutExerciseId, workoutExercise.id))
        .where(
          inArray(
            workoutExercise.workoutId,
            rows.map((row) => row.id),
          ),
        )
        .groupBy(workoutExercise.id, exercise.name)
        .orderBy(asc(workoutExercise.position))
    : [];

  const items = rows.map(({ reviewReason, ...row }) => {
    const done = entries.filter((entry) => entry.workoutId === row.id && !entry.skipped);
    return {
      ...row,
      kind: row.kind as WorkoutKind,
      needsReview: reviewReason !== null,
      exercises: done.map((entry) => entry.name),
      doneSets: done.reduce((sum, entry) => sum + entry.doneSets, 0),
    };
  });
  const total = totals!.total;
  const next = query.offset + rows.length;

  return { items, total, next: next < total ? next : null, reviewCount: review!.total };
}

const toSet = (set: typeof workoutSet.$inferSelect): WorkoutSet => ({
  weight: set.weight,
  unit: set.unit,
  extraWeight: set.extraWeight,
  extraUnit: set.extraUnit,
  reps: set.reps,
  durationSec: set.durationSec,
  side: set.side,
  warmup: set.warmup,
  done: set.done,
  note: set.note,
});

export async function getWorkout(db: Db, userId: string, id: string): Promise<Workout | null> {
  const [row] = await db
    .select({
      id: workout.id,
      date: workout.date,
      kind: workoutType.slug,
      title: workout.title,
      note: workout.note,
      gym: gym.name,
      reviewReason: workout.reviewReason,
      sourceText: workout.sourceText,
    })
    .from(workout)
    .innerJoin(workoutType, eq(workout.typeId, workoutType.id))
    .leftJoin(gym, eq(workout.gymId, gym.id))
    .where(owned(userId, id));
  if (!row) return null;

  const entries = await db
    .select({
      id: workoutExercise.id,
      exerciseId: workoutExercise.exerciseId,
      name: exercise.name,
      muscle: exercise.muscleGroup,
      skipped: workoutExercise.skipped,
      note: workoutExercise.note,
    })
    .from(workoutExercise)
    .innerJoin(exercise, eq(workoutExercise.exerciseId, exercise.id))
    .where(eq(workoutExercise.workoutId, id))
    .orderBy(asc(workoutExercise.position));
  const sets = entries.length
    ? await db
        .select()
        .from(workoutSet)
        .where(
          inArray(
            workoutSet.workoutExerciseId,
            entries.map((entry) => entry.id),
          ),
        )
        .orderBy(asc(workoutSet.position))
    : [];

  return {
    ...row,
    kind: row.kind as WorkoutKind,
    exercises: entries.map(({ id: entryId, ...entry }) => ({
      ...entry,
      sets: sets.filter((set) => set.workoutExerciseId === entryId).map(toSet),
    })),
  };
}

/** Залы заводятся сами по названию: телефон может придумать новый и без сети. */
async function gymByName(db: Db, userId: string, name: string) {
  const [found] = await db
    .select({ id: gym.id })
    .from(gym)
    .where(and(eq(gym.userId, userId), sql`lower(${gym.name}) = lower(${name})`));
  if (found) return found.id;

  const [created] = await db.insert(gym).values({ userId, name }).returning({ id: gym.id });
  return created!.id;
}

export type SaveResult = 'saved' | 'not-found' | 'unknown-exercise';

/**
 * Создаёт тренировку или заменяет её содержимое целиком. ID придумывает телефон, поэтому повторная
 * отправка даёт тот же результат, а не копию.
 */
export async function saveWorkout(
  db: Db,
  userId: string,
  id: string,
  input: WorkoutInput,
): Promise<SaveResult> {
  return db.transaction(async (tx) => {
    const ids = [...new Set(input.exercises.map((entry) => entry.exerciseId))];
    const visible = ids.length
      ? await tx
          .select({ id: exercise.id })
          .from(exercise)
          .where(and(inArray(exercise.id, ids), visibleTo(userId)))
      : [];
    if (visible.length !== ids.length) return 'unknown-exercise';

    const [type] = await tx
      .select({ id: workoutType.id })
      .from(workoutType)
      .where(and(isNull(workoutType.userId), eq(workoutType.slug, input.kind)));
    const gymId = input.gym ? await gymByName(tx, userId, input.gym) : null;
    // Чужой ID здесь не перезаписывается: ни вставка, ни обновление его не тронут.
    await tx
      .insert(workout)
      .values({ id, userId, date: input.date, typeId: type!.id, status: 'done' })
      .onConflictDoNothing({ target: workout.id });
    const updated = await tx
      .update(workout)
      .set({
        date: input.date,
        typeId: type!.id,
        gymId,
        title: input.title || null,
        note: input.note || null,
      })
      .where(owned(userId, id))
      .returning({ id: workout.id });
    if (!updated.length) return 'not-found';

    await tx.delete(workoutExercise).where(eq(workoutExercise.workoutId, id));
    for (const [position, { sets, ...entry }] of input.exercises.entries()) {
      const [row] = await tx
        .insert(workoutExercise)
        .values({ ...entry, note: entry.note || null, workoutId: id, position })
        .returning({ id: workoutExercise.id });
      if (sets.length) {
        await tx.insert(workoutSet).values(
          sets.map((set, index) => ({
            ...set,
            // Под пропущенным упражнением засчитанных подходов не бывает.
            done: set.done && !entry.skipped,
            note: set.note || null,
            workoutExerciseId: row!.id,
            position: index,
          })),
        );
      }
    }
    return 'saved';
  });
}

export async function markReviewed(db: Db, userId: string, id: string) {
  const rows = await db
    .update(workout)
    .set({ reviewReason: null })
    .where(owned(userId, id))
    .returning({ id: workout.id });
  return rows.length > 0;
}

export async function deleteWorkout(db: Db, userId: string, id: string) {
  const rows = await db.delete(workout).where(owned(userId, id)).returning({ id: workout.id });
  return rows.length > 0;
}

/** Группы идут в порядке появления, строки внутри — в исходном. */
function groupBy<T>(rows: T[], key: (row: T) => string): T[][] {
  const groups = new Map<string, T[]>();
  for (const row of rows) {
    const group = groups.get(key(row));
    if (group) group.push(row);
    else groups.set(key(row), [row]);
  }
  return [...groups.values()];
}

/**
 * Вся история пользователя от старых тренировок к новым. Тренировка без упражнений тоже в списке:
 * она была, и в посещениях учитывается.
 */
async function readHistory(db: Db, userId: string) {
  const rows = await db
    .select({
      workoutId: workout.id,
      date: workout.date,
      kind: workoutType.slug,
      gym: gym.name,
      entryId: workoutExercise.id,
      exerciseId: workoutExercise.exerciseId,
      skipped: workoutExercise.skipped,
      entryNote: workoutExercise.note,
      set: workoutSet,
    })
    .from(workout)
    .innerJoin(workoutType, eq(workout.typeId, workoutType.id))
    .leftJoin(gym, eq(workout.gymId, gym.id))
    .leftJoin(workoutExercise, eq(workoutExercise.workoutId, workout.id))
    .leftJoin(workoutSet, eq(workoutSet.workoutExerciseId, workoutExercise.id))
    .where(eq(workout.userId, userId))
    .orderBy(
      asc(workout.date),
      asc(workout.sourceMessageId),
      asc(workout.createdAt),
      asc(workout.id),
      asc(workoutExercise.position),
      asc(workoutSet.position),
    );

  return groupBy(rows, (row) => row.workoutId).map((list) => ({
    id: list[0]!.workoutId,
    date: list[0]!.date,
    kind: list[0]!.kind as WorkoutKind,
    gym: list[0]!.gym,
    exercises: groupBy(
      list.filter((row) => row.entryId !== null),
      (row) => row.entryId!,
    ).map((entry) => ({
      exerciseId: entry[0]!.exerciseId!,
      skipped: entry[0]!.skipped!,
      note: entry[0]!.entryNote,
      sets: entry.flatMap((row) => (row.set ? [toSet(row.set)] : [])),
    })),
  }));
}

/** Образцы, последние и лучшие результаты. */
export async function getPlan(db: Db, userId: string): Promise<Plan> {
  let history: History = emptyHistory;
  for (const item of await readHistory(db, userId)) history = applyWorkout(history, item);

  return { exercises: await listExercises(db, userId), ...history };
}

/** История для статистики: только выполненное. */
export async function getLog(db: Db, userId: string): Promise<Log> {
  return (await readHistory(db, userId)).map((item) => ({
    ...item,
    exercises: item.exercises.flatMap(({ exerciseId, skipped, sets }) => {
      const done = skipped ? [] : sets.filter((set) => set.done);
      return done.length ? [{ exerciseId, sets: done }] : [];
    }),
  }));
}
