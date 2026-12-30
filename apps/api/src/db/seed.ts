import { exerciseNameKey } from '@pumpass/shared';
import { sql } from 'drizzle-orm';
import { catalogExercises } from './catalog/exercises.ts';
import { workoutTypes } from './catalog/workout-types.ts';
import type { Db } from './client.ts';
import { exercise, exerciseAlias, workoutType } from './schema/index.ts';

/** Заливает общий справочник. Повторный запуск обновляет записи и не создаёт дублей. */
export async function seedCatalog(db: Db): Promise<void> {
  await db.transaction(async (tx) => {
    await tx
      .insert(workoutType)
      .values(workoutTypes.map((type, position) => ({ ...type, position })))
      .onConflictDoUpdate({
        target: [workoutType.userId, workoutType.slug],
        set: { name: sql`excluded.name`, position: sql`excluded.position` },
      });

    const saved = await tx
      .insert(exercise)
      .values(
        catalogExercises.map(({ name, muscle }) => ({
          name,
          nameKey: exerciseNameKey(name),
          muscleGroup: muscle,
        })),
      )
      .onConflictDoUpdate({
        target: [exercise.userId, exercise.nameKey],
        set: { name: sql`excluded.name`, muscleGroup: sql`excluded.muscle_group` },
      })
      .returning({ id: exercise.id, nameKey: exercise.nameKey });

    const ids = new Map(saved.map((row) => [row.nameKey, row.id]));
    const aliases = catalogExercises.flatMap(({ name, aliases = [] }) =>
      aliases.map((alias) => ({
        exerciseId: ids.get(exerciseNameKey(name))!,
        aliasKey: exerciseNameKey(alias),
      })),
    );

    await tx
      .insert(exerciseAlias)
      .values(aliases)
      .onConflictDoUpdate({
        target: [exerciseAlias.userId, exerciseAlias.aliasKey],
        set: { exerciseId: sql`excluded.exercise_id` },
      });
  });
}
