import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';
import { exerciseNameKey } from '@pumpass/shared';
import { count, eq, isNull } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/pglite';
import { migrate } from 'drizzle-orm/pglite/migrator';
import { beforeAll, describe, expect, it } from 'vitest';
import { catalogExercises } from './catalog/exercises.ts';
import * as schema from './schema/index.ts';
import { seedCatalog } from './seed.ts';

const { exercise, exerciseAlias, gym, user, workout, workoutExercise, workoutSet, workoutType } =
  schema;

const client = new PGlite();
const db = drizzle({ client, schema, casing: 'snake_case' });

beforeAll(async () => {
  await migrate(db, { migrationsFolder: fileURLToPath(new URL('../../drizzle', import.meta.url)) });
  await seedCatalog(db);
}, 60_000);

async function createUser(id: string) {
  await db.insert(user).values({ id, name: id, email: `${id}@test.invalid` });
}

async function createWorkout(userId: string, gymId?: string, typeId?: string) {
  const [type] = await db.select().from(workoutType).where(eq(workoutType.slug, 'pull'));
  const [row] = await db
    .insert(workout)
    .values({ userId, gymId, date: '2026-01-15', typeId: typeId ?? type!.id })
    .returning();
  return row!;
}

async function createExerciseEntry(userId: string) {
  const { id: workoutId } = await createWorkout(userId);
  const [any] = await db.select().from(exercise).limit(1);
  const [row] = await db
    .insert(workoutExercise)
    .values({ workoutId, exerciseId: any!.id, position: 0 })
    .returning();
  return row!.id;
}

/** Текст ошибки Postgres лежит в `cause`: Drizzle оборачивает её в свою. */
async function dbError(query: PromiseLike<unknown>): Promise<string> {
  try {
    await query;
  } catch (error) {
    return String((error as Error).cause ?? error);
  }
  throw new Error('запрос прошёл, хотя должен был упасть');
}

describe('catalog', () => {
  it('gives every name and alias its own key', () => {
    const keys = catalogExercises.flatMap(({ name, aliases = [] }) =>
      [name, ...aliases].map(exerciseNameKey),
    );

    expect(keys.filter((key, index) => keys.indexOf(key) !== index)).toEqual([]);
  });

  it('can be seeded again without duplicates', async () => {
    const totals = async () => [
      (await db.select({ total: count() }).from(exercise))[0]!.total,
      (await db.select({ total: count() }).from(exerciseAlias))[0]!.total,
      (await db.select({ total: count() }).from(workoutType))[0]!.total,
    ];
    const before = await totals();

    await seedCatalog(db);

    expect(await totals()).toEqual(before);
    expect(before[0]).toBe(catalogExercises.length);
  });
});

describe('workout sets', () => {
  it('converts pounds and an extra weight to kilograms', async () => {
    await createUser('converter');
    const workoutExerciseId = await createExerciseEntry('converter');

    const rows = await db
      .insert(workoutSet)
      .values([
        { workoutExerciseId, position: 0, weight: 100, unit: 'lbs' },
        {
          workoutExerciseId,
          position: 1,
          weight: 30,
          unit: 'lbs',
          extraWeight: 2,
          extraUnit: 'kg',
        },
        { workoutExerciseId, position: 2, durationSec: 30 },
      ])
      .returning();

    expect(rows.map((row) => row.weightKg)).toEqual([45.36, 15.61, null]);
  });

  it('rejects an extra weight without a unit', async () => {
    await createUser('strict');
    const workoutExerciseId = await createExerciseEntry('strict');

    const error = await dbError(
      db.insert(workoutSet).values({ workoutExerciseId, position: 0, extraWeight: 2 }),
    );

    expect(error).toContain('workout_set_extra_unit');
  });
});

describe('ownership', () => {
  it('does not let a workout point to another user’s gym', async () => {
    await createUser('owner');
    await createUser('intruder');
    const [ownersGym] = await db.insert(gym).values({ userId: 'owner', name: 'Home' }).returning();

    const error = await dbError(createWorkout('intruder', ownersGym!.id));

    expect(error).toContain('foreign key');
  });

  it('deletes everything a user owns and keeps the shared catalog', async () => {
    await createUser('leaver');
    const [home] = await db.insert(gym).values({ userId: 'leaver', name: 'Home' }).returning();
    const [own] = await db
      .insert(exercise)
      .values({ userId: 'leaver', name: 'My Press', nameKey: 'my press', muscleGroup: 'chest' })
      .returning();
    const [ownType] = await db
      .insert(workoutType)
      .values({ userId: 'leaver', slug: 'arms', name: 'Arms' })
      .returning();
    const entry = await createWorkout('leaver', home!.id, ownType!.id);
    await db
      .insert(workoutExercise)
      .values({ workoutId: entry.id, exerciseId: own!.id, position: 0 });

    await db.delete(user).where(eq(user.id, 'leaver'));

    expect(await db.select().from(workout).where(eq(workout.userId, 'leaver'))).toEqual([]);
    expect(await db.select().from(gym).where(eq(gym.userId, 'leaver'))).toEqual([]);
    const shared = await db.select().from(exercise).where(isNull(exercise.userId));
    expect(shared).toHaveLength(catalogExercises.length);
  });
});
