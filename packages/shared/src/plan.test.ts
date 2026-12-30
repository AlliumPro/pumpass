import { describe, expect, it } from 'vitest';
import { applyWorkout, emptyHistory, workoutRecords, suggestKind } from './plan.ts';
import type { WorkoutInput, WorkoutSet } from './workout.ts';

const press = '00000000-0000-4000-8000-000000000001';
const curl = '00000000-0000-4000-8000-000000000002';

const set = (weight: number, done = true): WorkoutSet => ({
  weight,
  unit: 'kg',
  extraWeight: null,
  extraUnit: null,
  reps: 10,
  durationSec: null,
  side: null,
  warmup: false,
  done,
  note: 'was hard',
});

const workout = (
  date: string,
  exercises: [string, WorkoutSet[], boolean?][],
  kind: WorkoutInput['kind'] = 'push',
) => ({
  date,
  kind,
  gym: null as string | null,
  exercises: exercises.map(([exerciseId, sets, skipped = false]) => ({
    exerciseId,
    skipped,
    note: null,
    sets,
  })),
});

const empty = emptyHistory;

describe('applyWorkout', () => {
  it('keeps confirmed sets only and asks to confirm them again', () => {
    const { templates, last } = applyWorkout(
      empty,
      workout('2030-01-01', [[press, [set(40), set(45, false)]]]),
    );

    expect(templates.push!.exercises[0]!.sets).toEqual([{ ...set(40, false), note: null }]);
    expect(last[press]!.sets).toHaveLength(1);
  });

  it('keeps the last real result of a skipped exercise', () => {
    const first = applyWorkout(
      empty,
      workout('2030-01-01', [
        [press, [set(40)]],
        [curl, [set(12)]],
      ]),
    );
    const second = applyWorkout(
      first,
      workout('2030-01-04', [
        [curl, [set(14)], true],
        [press, [set(42)]],
      ]),
    );

    expect(second.templates.push!.exercises.map((entry) => [entry.exerciseId, entry.sets])).toEqual(
      [
        [curl, []],
        [press, [expect.objectContaining({ weight: 42 })]],
      ],
    );
    expect(second.last[curl]).toMatchObject({ date: '2030-01-01' });
  });

  it('ignores an older workout and one without confirmed sets', () => {
    const fresh = applyWorkout(empty, workout('2030-02-01', [[press, [set(50)]]]));

    const older = applyWorkout(fresh, workout('2030-01-01', [[press, [set(30)]]]));
    const blank = applyWorkout(fresh, workout('2030-03-01', [[press, [set(30, false)]]]));

    expect(older).toEqual(fresh);
    expect(blank).toBe(fresh);
  });
});

describe('suggestKind', () => {
  const done = (date: string, kind: WorkoutInput['kind'], history = empty) =>
    applyWorkout(history, workout(date, [[press, [set(40)]]], kind));

  it('starts with push', () => {
    expect(suggestKind(empty)).toBe('push');
  });

  it('picks the kind not done the longest, leaving upper and lower aside', () => {
    let history = done('2030-01-01', 'leg');
    history = done('2030-01-03', 'push', history);
    history = done('2030-01-05', 'pull', history);
    history = done('2030-01-06', 'upper', history);

    expect(suggestKind(history)).toBe('leg');
  });

  it('picks a kind never done first', () => {
    expect(suggestKind(done('2030-01-03', 'push'))).toBe('pull');
  });
});

describe('workoutRecords', () => {
  const press = '00000000-0000-4000-8000-000000000001';
  const lifted = (weight: number) => ({
    weight,
    unit: 'kg' as const,
    extraWeight: null,
    extraUnit: null,
    reps: 1,
    durationSec: null,
    side: null,
    warmup: false,
    done: true,
    note: null,
  });
  const finished = (weight: number, gym: string | null) => ({
    gym,
    exercises: [
      { exerciseId: press, skipped: false, note: null, sets: [lifted(weight)] },
      { exerciseId: press, skipped: false, note: null, sets: [lifted(weight - 5)] },
    ],
  });
  const history = {
    best: { [press]: { weight: 100, oneRm: 100 } },
    gymBest: { Home: { [press]: { weight: 80, oneRm: 80 } } },
  };

  it('gives one entry per exercise for an all-time record', () => {
    expect(workoutRecords(history, finished(110, 'Home'))).toMatchObject([
      { exerciseId: press, gym: null },
    ]);
  });

  it('falls back to the record of the current gym', () => {
    expect(workoutRecords(history, finished(90, 'Home'))).toMatchObject([{ gym: 'Home' }]);
    expect(workoutRecords(history, finished(90, null))).toEqual([]);
    expect(workoutRecords(history, finished(90, 'New place'))).toEqual([]);
  });
});
