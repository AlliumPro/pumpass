import { eq } from 'drizzle-orm';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import * as schema from '../../../apps/api/src/db/schema/index.ts';
import { seedCatalog } from '../../../apps/api/src/db/seed.ts';
import { mergeExercise } from '../../../apps/api/src/exercises/repository.ts';
import { createTestDb } from '../../../apps/api/src/test/db.ts';
import { loadData } from './load.ts';
import { parseExport } from './parse.ts';
import { mappingSchema, resolve, typeByMuscles } from './resolve.ts';

// Выдуманный канал: настоящий экспорт в репозиторий не попадает.
const message = (id: number, date: string, text: string, extra: object = {}) => ({
  id,
  type: 'message',
  date: `${date}T10:00:00`,
  text,
  ...extra,
});
const channel = {
  messages: [
    message(
      1,
      '2030-01-02',
      [
        '02.01.2030 Push day',
        'BENCH FLAT:',
        '40кг*10,9',
        '———',
        'PEC FLY (красная ручка):',
        'скип',
        '30кг*12',
        '———',
        'СОБСТВЕННОЕ ДВИЖЕНИЕ:',
        '5кг*15',
      ].join('\n'),
    ),
    message(
      2,
      '2030-02-02',
      '02.02.2030 РУКИ\nBARBELL CURL:\n20кг*10\n———\nSCULL CRUSHERS:\n10кг*12',
    ),
    message(3, '2030-02-03', 'ЗАМЕРЫ:\nТАЛИЯ 70'),
    message(4, '2030-02-04', '', { photo: 'photos/a.jpg' }),
  ],
};
const mapping = mappingSchema.parse({
  newExercises: { 'My Move': 'chest' },
  names: { 'СОБСТВЕННОЕ ДВИЖЕНИЕ': 'My Move', 'BENCH FLAT': 'Barbell Bench Press' },
  gyms: [{ name: 'Second', from: '2030-02-01' }],
});
const data = resolve(parseExport(channel), mapping);

describe('resolve', () => {
  it('names exercises, keeps the parenthesis as a note and finds the type', () => {
    expect(data.unresolved).toEqual([]);
    expect(data.workouts[0]!.exercises.map((entry) => [entry.exercise, entry.note])).toEqual([
      ['Barbell Bench Press', null],
      ['Pec Deck', 'красная ручка'],
      ['My Move', null],
    ]);
    expect(data.workouts.map((item) => [item.type, item.gym])).toEqual([
      ['push', null],
      ['upper', 'Second'],
    ]);
  });

  it('reports names it cannot match', () => {
    const unknown = resolve(parseExport(channel), mappingSchema.parse({}));

    expect(unknown.unresolved.map((item) => item.name)).toEqual([
      'BENCH FLAT',
      'СОБСТВЕННОЕ ДВИЖЕНИЕ',
    ]);
  });

  it('gives a leg day to mostly leg sets', () => {
    const leg = { ...data.workouts[0]!.exercises[0]!, muscle: 'quads' as const };

    expect(typeByMuscles([leg])).toBe('leg');
  });
});

describe('loadData', () => {
  let db: Awaited<ReturnType<typeof createTestDb>>;
  const uploadPhoto = vi.fn(async () => {});

  beforeAll(async () => {
    db = await createTestDb();
    await seedCatalog(db);
    await db.insert(schema.user).values({
      id: 'u1',
      name: 'Test',
      email: 'u1@example.test',
      telegramId: '1000',
    });
  });

  it('refuses an unknown user', async () => {
    await expect(loadData(db, data, { telegramId: '2000' })).rejects.toThrow('не найден');
  });

  it('loads workouts, measurements and photos', async () => {
    const stats = await loadData(db, data, { uploadPhoto });

    expect(stats).toEqual({ workouts: 2, exercises: 5, sets: 6, measurements: 1, photos: 1 });
    expect(uploadPhoto).toHaveBeenCalledWith(
      expect.objectContaining({ file: 'photos/a.jpg' }),
      'photos/u1/telegram-4.jpg',
    );
    const custom = await db.select().from(schema.exercise).where(eq(schema.exercise.userId, 'u1'));
    expect(custom.map((row) => row.name)).toEqual(['My Move']);
  });

  it('does not count sets under a skip', async () => {
    const sets = await db.select().from(schema.workoutSet);

    expect(sets.filter((set) => !set.done).map((set) => set.weight)).toEqual([30]);
  });

  it('adds nothing on a second run', async () => {
    uploadPhoto.mockClear();

    const stats = await loadData(db, data, { uploadPhoto });

    expect(stats).toEqual({ workouts: 0, exercises: 0, sets: 0, measurements: 0, photos: 0 });
    expect(uploadPhoto).not.toHaveBeenCalled();
  });

  it('keeps a merged exercise merged', async () => {
    const [mine] = await db.select().from(schema.exercise).where(eq(schema.exercise.userId, 'u1'));
    const [bench] = await db
      .select()
      .from(schema.exercise)
      .where(eq(schema.exercise.nameKey, 'barbell bench press'));
    await mergeExercise(db, 'u1', mine!.id, bench!.id);

    await loadData(db, data, { uploadPhoto });

    const own = await db.select().from(schema.exercise).where(eq(schema.exercise.userId, 'u1'));
    expect(own).toEqual([]);
  });
});
