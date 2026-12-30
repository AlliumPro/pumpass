import { describe, expect, it } from 'vitest';
import { estimateOneRm, newRecords, setKg } from './records.ts';
import { exerciseSeries, recordEvents, summarize, type Log } from './stats.ts';
import type { WorkoutSet } from './workout.ts';

const press = '00000000-0000-4000-8000-000000000001';

const set = (weight: number | null, reps: number | null, patch: Partial<WorkoutSet> = {}) => ({
  weight,
  unit: 'kg' as const,
  extraWeight: null,
  extraUnit: null,
  reps,
  durationSec: null,
  side: null,
  warmup: false,
  done: true,
  note: null,
  ...patch,
});

const workout = (id: number, date: string, ...sets: WorkoutSet[]) => ({
  id: `00000000-0000-4000-8000-0000000001${String(id).padStart(2, '0')}`,
  date,
  kind: 'push' as const,
  gym: null,
  exercises: [{ exerciseId: press, sets }],
});

const log: Log = [
  workout(1, '2030-01-31', set(100, 5)),
  workout(2, '2030-03-02', set(100, 8), set(120, 5, { warmup: true })),
  workout(3, '2030-03-09', set(105, 1)),
  workout(4, '2031-01-01', set(90, 5)),
];

describe('records', () => {
  it('converts pounds and adds the extra weight', () => {
    expect(setKg(set(100, 1, { unit: 'lbs' }))).toBe(45.36);
    expect(setKg(set(30, 1, { unit: 'lbs', extraWeight: 2, extraUnit: 'kg' }))).toBe(15.61);
    expect(setKg(set(null, 10))).toBeNull();
  });

  it('estimates a single rep maximum up to twelve reps', () => {
    expect(estimateOneRm(100, 1)).toBe(100);
    expect(estimateOneRm(90, 10)).toBe(120);
    expect(estimateOneRm(90, 13)).toBeNull();
    expect(estimateOneRm(90, 0.5)).toBeNull();
  });

  it('does not count the first time, warm-ups or unconfirmed sets', () => {
    expect(newRecords(undefined, [set(200, 5)])).toEqual([]);
    const best = { weight: 100, oneRm: 117 };

    expect(newRecords(best, [set(200, 5, { warmup: true }), set(200, 5, { done: false })])).toEqual(
      [],
    );
    expect(newRecords(best, [set(100, 5)])).toEqual([]);
  });

  it('finds both kinds across the history', () => {
    expect(recordEvents(log).map((event) => [event.date, event.kind, event.value])).toEqual([
      ['2030-03-02', 'oneRm', 126.67],
      ['2030-03-09', 'weight', 105],
    ]);
  });
});

describe('summarize', () => {
  it('counts the chosen months only and keeps empty ones', () => {
    const year = summarize(log, '2030-01', '2030-03');

    expect(year).toMatchObject({ workouts: 3, sets: 4, volumeKg: 1405 });
    expect(year.byMonth.map((month) => [month.month, month.workouts])).toEqual([
      ['2030-01', 1],
      ['2030-02', 0],
      ['2030-03', 2],
    ]);
    expect(year.byKind.push).toBe(3);
  });

  it('crosses the new year', () => {
    expect(summarize(log, '2030-12', '2031-01').byMonth.map((month) => month.month)).toEqual([
      '2030-12',
      '2031-01',
    ]);
  });
});

describe('exerciseSeries', () => {
  it('gives the best of every workout', () => {
    expect(exerciseSeries(log, press).map((point) => point.weight)).toEqual([100, 100, 105, 90]);
  });
});
