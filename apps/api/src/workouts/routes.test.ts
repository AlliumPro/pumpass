import type {
  Exercise,
  ExerciseUsage,
  Log,
  Plan,
  Workout,
  WorkoutInput,
  WorkoutPage,
} from '@pumpass/shared';
import { eq } from 'drizzle-orm';
import { beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../app.ts';
import * as schema from '../db/schema/index.ts';
import { seedCatalog } from '../db/seed.ts';
import { createTestDb } from '../test/db.ts';

const APP_URL = 'http://localhost:5173';
const env = { APP_URL, AUTH_SECRET: 'x'.repeat(32) };

let db: Awaited<ReturnType<typeof createTestDb>>;
let request: (path: string, method?: string, body?: unknown) => Promise<Response>;
let bench: string;
let foreignExercise: string;
let foreignWorkout: string;
let first: string;
let second: string;

const set = (patch: object = {}) => ({
  weight: 40,
  unit: 'kg' as const,
  extraWeight: null,
  extraUnit: null,
  reps: 10,
  durationSec: null,
  side: null,
  warmup: false,
  done: true,
  note: null,
  ...patch,
});

const json = async <T>(path: string) => (await (await request(path)).json()) as T;

beforeAll(async () => {
  db = await createTestDb();
  await seedCatalog(db);
  const app = createApp({ env, db });

  const signIn = await app.request('/api/auth/sign-in/dev', {
    method: 'POST',
    headers: { origin: APP_URL },
  });
  const cookie = signIn.headers.getSetCookie()[0]!.split(';')[0]!;
  request = (path, method = 'GET', body) =>
    Promise.resolve(
      app.request(path, {
        method,
        headers: { cookie, 'content-type': 'application/json' },
        body: body === undefined ? undefined : JSON.stringify(body),
      }),
    );

  const [me] = await db.select().from(schema.user);
  await db.insert(schema.user).values({ id: 'other', name: 'Other', email: 'o@test.invalid' });
  const types = await db.select().from(schema.workoutType);
  const type = (slug: string) => types.find((row) => row.slug === slug)!.id;
  const [found] = await db
    .select()
    .from(schema.exercise)
    .where(eq(schema.exercise.nameKey, 'barbell bench press'));
  bench = found!.id;
  const [own] = await db
    .insert(schema.exercise)
    .values({ userId: 'other', name: 'Secret', nameKey: 'secret', muscleGroup: 'chest' })
    .returning();
  foreignExercise = own!.id;

  const create = async (values: typeof schema.workout.$inferInsert) => {
    const [row] = await db.insert(schema.workout).values(values).returning();
    return row!.id;
  };
  first = await create({ userId: me!.id, date: '2030-01-01', typeId: type('push') });
  second = await create({
    userId: me!.id,
    date: '2030-01-03',
    typeId: type('pull'),
    reviewReason: 'Look at me',
    sourceText: 'original',
  });
  foreignWorkout = await create({ userId: 'other', date: '2030-01-02', typeId: type('push') });

  const [entry] = await db
    .insert(schema.workoutExercise)
    .values({ workoutId: first, exerciseId: bench, position: 0 })
    .returning();
  await db.insert(schema.workoutSet).values([
    { ...set(), workoutExerciseId: entry!.id, position: 0 },
    { ...set({ done: false }), workoutExerciseId: entry!.id, position: 1 },
  ]);
}, 60_000);

describe('workouts', () => {
  it('needs a session', async () => {
    const app = createApp({ env, db });

    for (const path of [
      '/api/workouts',
      `/api/workouts/${first}`,
      '/api/exercises',
      '/api/plan',
      '/api/log',
    ]) {
      expect((await app.request(path)).status).toBe(401);
    }
  });

  it('lists own workouts, newest first, and counts only confirmed sets', async () => {
    const page = await json<WorkoutPage>('/api/workouts');

    expect(page).toMatchObject({ total: 2, next: null, reviewCount: 1 });
    expect(page.items.map((item) => [item.id, item.kind, item.needsReview])).toEqual([
      [second, 'pull', true],
      [first, 'push', false],
    ]);
    expect(page.items[1]).toMatchObject({ exercises: ['Barbell Bench Press'], doneSets: 1 });
  });

  it('pages and filters', async () => {
    const page = await json<WorkoutPage>('/api/workouts?limit=1');
    expect(page).toMatchObject({ next: 1, total: 2 });

    const push = await json<WorkoutPage>('/api/workouts?kind=push');
    expect(push.items.map((item) => item.id)).toEqual([first]);
    const review = await json<WorkoutPage>('/api/workouts?review=1');
    expect(review.items.map((item) => item.id)).toEqual([second]);
    expect((await request('/api/workouts?kind=yoga')).status).toBe(400);
  });

  it('keeps other people’s workouts and exercises out of reach', async () => {
    const input = { date: '2030-02-01', kind: 'leg', title: null, note: null, exercises: [] };

    expect((await request(`/api/workouts/${foreignWorkout}`)).status).toBe(404);
    expect((await request(`/api/workouts/${foreignWorkout}`, 'PUT', input)).status).toBe(404);
    expect((await request(`/api/workouts/${foreignWorkout}`, 'DELETE')).status).toBe(404);
    expect((await request(`/api/workouts/${foreignWorkout}/reviewed`, 'POST')).status).toBe(404);
    const sneaky = {
      ...input,
      exercises: [{ exerciseId: foreignExercise, skipped: false, note: null, sets: [] }],
    };
    expect((await request(`/api/workouts/${first}`, 'PUT', sneaky)).status).toBe(400);
    const names = (await json<Exercise[]>('/api/exercises')).map((item) => item.name);
    expect(names).toContain('Barbell Bench Press');
    expect(names).not.toContain('Secret');
  });

  it('saves a workout as a whole and can do it twice', async () => {
    const input: WorkoutInput = {
      date: '2030-01-05',
      kind: 'upper',
      title: 'Heavy',
      gym: null,
      note: '',
      exercises: [
        {
          exerciseId: bench,
          skipped: false,
          note: 'felt good',
          sets: [set({ weight: 42.5, extraWeight: 2, extraUnit: 'lbs' }), set({ done: false })],
        },
      ],
    };

    expect((await request(`/api/workouts/${first}`, 'PUT', input)).status).toBe(204);
    expect((await request(`/api/workouts/${first}`, 'PUT', input)).status).toBe(204);

    const saved = await json<Workout>(`/api/workouts/${first}`);
    expect(saved).toMatchObject({ date: '2030-01-05', kind: 'upper', note: null });
    expect(saved.exercises).toHaveLength(1);
    expect(saved.exercises[0]).toMatchObject({ name: 'Barbell Bench Press', note: 'felt good' });
    expect(saved.exercises[0]!.sets).toEqual(input.exercises[0]!.sets);
  });

  it('never confirms sets of a skipped exercise', async () => {
    const input = {
      date: '2030-01-05',
      kind: 'push',
      title: null,
      note: null,
      exercises: [{ exerciseId: bench, skipped: true, note: null, sets: [set()] }],
    };
    await request(`/api/workouts/${first}`, 'PUT', input);

    const saved = await json<Workout>(`/api/workouts/${first}`);
    expect(saved.exercises[0]!.sets[0]!.done).toBe(false);
  });

  it('rejects a set with an extra weight without a unit', async () => {
    const input = {
      date: '2030-01-05',
      kind: 'push',
      title: null,
      note: null,
      exercises: [
        { exerciseId: bench, skipped: false, note: null, sets: [set({ extraWeight: 1 })] },
      ],
    };

    expect((await request(`/api/workouts/${first}`, 'PUT', input)).status).toBe(400);
  });

  it('clears the review mark and keeps the original post', async () => {
    expect((await request(`/api/workouts/${second}/reviewed`, 'POST')).status).toBe(204);

    expect(await json<Workout>(`/api/workouts/${second}`)).toMatchObject({
      reviewReason: null,
      sourceText: 'original',
    });
  });

  it('deletes a workout', async () => {
    expect((await request(`/api/workouts/${second}`, 'DELETE')).status).toBe(204);
    expect((await request(`/api/workouts/${second}`)).status).toBe(404);
  });
});

describe('plan', () => {
  const id = '00000000-0000-4000-8000-0000000000aa';
  const input = (patch: object = {}) => ({
    date: '2031-01-01',
    kind: 'leg',
    title: null,
    note: null,
    exercises: [{ exerciseId: bench, skipped: false, note: null, sets: [set({ weight: 61 })] }],
    ...patch,
  });

  it('creates a workout under the ID made by the phone, once', async () => {
    const before = (await json<WorkoutPage>('/api/workouts')).total;

    expect((await request(`/api/workouts/${id}`, 'PUT', input())).status).toBe(204);
    expect((await request(`/api/workouts/${id}`, 'PUT', input())).status).toBe(204);

    expect((await json<WorkoutPage>('/api/workouts')).total).toBe(before + 1);
    const [row] = await db.select().from(schema.workout).where(eq(schema.workout.id, id));
    expect(row!.status).toBe('done');
  });

  it('builds templates and last results from own history only', async () => {
    const plan = await json<Plan>('/api/plan');

    expect(plan.templates.leg).toMatchObject({ date: '2031-01-01' });
    expect(plan.templates.leg!.exercises[0]!.sets[0]).toMatchObject({ weight: 61, done: false });
    expect(plan.last[bench]).toMatchObject({ date: '2031-01-01' });
    expect(plan.exercises.map((item) => item.name)).not.toContain('Secret');
    expect(plan.best[bench]!.weight).toBe(61);
  });

  it('creates a gym by its name and reuses it', async () => {
    const at = (gym: string, date: string) => ({
      date,
      kind: 'push',
      title: null,
      note: null,
      gym,
      exercises: [{ exerciseId: bench, skipped: false, note: null, sets: [set()] }],
    });
    await request(`/api/workouts/${first}`, 'PUT', at('Home gym', '2030-02-01'));
    await request(`/api/workouts/${first}`, 'PUT', at(' home GYM ', '2030-02-01'));

    expect(await json<Workout>(`/api/workouts/${first}`)).toMatchObject({ gym: 'Home gym' });
    const plan = await json<Plan>('/api/plan');
    expect(plan.gyms).toEqual(['Home gym']);
    expect(plan.lastGym).toEqual({ name: 'Home gym', date: '2030-02-01' });
    expect(plan.gymBest['Home gym']![bench]!.weight).toBeGreaterThan(0);
  });

  it('gives the history for statistics, confirmed sets only', async () => {
    const log = await json<Log>('/api/log');

    expect(log.map((item) => item.id)).toContain(id);
    expect(log.map((item) => item.id)).not.toContain(foreignWorkout);
    expect(log.flatMap((item) => item.exercises).flatMap((item) => item.sets)).toSatisfy(
      (sets: { done: boolean }[]) => sets.every((item) => item.done),
    );
  });
});

describe('exercises', () => {
  const create = async (name: string) =>
    (await (await request('/api/exercises', 'POST', { name, muscle: 'back' })).json()) as Exercise;
  const usage = () => json<ExerciseUsage[]>('/api/exercises');
  const workoutId = '00000000-0000-4000-8000-0000000000bb';
  const useIn = (exerciseId: string) =>
    request(`/api/workouts/${workoutId}`, 'PUT', {
      date: '2031-02-01',
      kind: 'pull',
      title: null,
      note: null,
      exercises: [{ exerciseId, skipped: false, note: null, sets: [set()] }],
    });

  it('refuses a name that is already taken', async () => {
    const answer = await request('/api/exercises', 'POST', {
      name: ' barbell  bench press ',
      muscle: 'chest',
    });

    expect(answer.status).toBe(409);
  });

  it('renames own exercises only', async () => {
    const mine = await create('Rowing Thing');
    expect(mine.own).toBe(true);

    const patch = { name: 'Rowing Machine Row', muscle: 'back' };
    expect((await request(`/api/exercises/${mine.id}`, 'PATCH', patch)).status).toBe(204);
    expect((await request(`/api/exercises/${bench}`, 'PATCH', patch)).status).toBe(404);
    expect((await request(`/api/exercises/${foreignExercise}`, 'PATCH', patch)).status).toBe(404);
    // Прежнее название остаётся синонимом и занято.
    const again = await request('/api/exercises', 'POST', { name: 'rowing thing', muscle: 'back' });
    expect(again.status).toBe(409);
  });

  it('moves the history when merging and forgets the merged one', async () => {
    const source = await create('Odd Pull');
    const target = await create('Good Pull');
    await useIn(source.id);
    expect((await usage()).find((item) => item.id === source.id)).toMatchObject({ uses: 1 });

    const merge = (id: string, into: string) =>
      request(`/api/exercises/${id}/merge`, 'POST', { into });
    expect((await merge(bench, target.id)).status).toBe(404);
    expect((await merge(source.id, foreignExercise)).status).toBe(404);
    expect((await merge(source.id, source.id)).status).toBe(404);
    expect((await merge(source.id, target.id)).status).toBe(204);

    const after = await usage();
    expect(after.map((item) => item.id)).not.toContain(source.id);
    expect(after.find((item) => item.id === target.id)).toMatchObject({ uses: 1 });
    const saved = await json<Workout>(`/api/workouts/${workoutId}`);
    expect(saved.exercises[0]!.name).toBe('Good Pull');
  });
});
