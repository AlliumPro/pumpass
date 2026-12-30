import type { Plan, Workout } from '@pumpass/shared';
import { describe, expect, it } from 'vitest';
import { finishDraft, fromDraft, moveTo, newSet, startDraft, toDraft } from './draft.ts';

const set = {
  weight: 42.5,
  unit: 'kg' as const,
  extraWeight: null,
  extraUnit: null,
  reps: 9.75,
  durationSec: null,
  side: null,
  warmup: false,
  done: true,
  note: 'ok',
};

const workout: Workout = {
  id: '00000000-0000-4000-8000-000000000001',
  date: '2030-01-05',
  kind: 'push',
  title: null,
  note: null,
  gym: null,
  reviewReason: null,
  sourceText: null,
  exercises: [
    {
      exerciseId: '00000000-0000-4000-8000-000000000002',
      name: 'Bench',
      muscle: 'chest',
      skipped: false,
      note: null,
      sets: [set, { ...set, weight: null, reps: null, durationSec: 1800 }],
    },
  ],
};

describe('draft', () => {
  it('saves an untouched workout unchanged', () => {
    const result = fromDraft(toDraft(workout));

    expect(result).toEqual({
      input: {
        date: '2030-01-05',
        kind: 'push',
        title: null,
        note: null,
        gym: null,
        exercises: [
          {
            exerciseId: workout.exercises[0]!.exerciseId,
            skipped: false,
            note: null,
            sets: workout.exercises[0]!.sets,
          },
        ],
      },
    });
  });

  it('reads a decimal comma and rejects words', () => {
    const draft = toDraft(workout);
    draft.exercises[0]!.sets[0]!.weight = '40,5';
    expect(fromDraft(draft)).toMatchObject({
      input: { exercises: [{ sets: [{ weight: 40.5 }, {}] }] },
    });

    draft.exercises[0]!.sets[0]!.reps = 'ten';
    expect(fromDraft(draft)).toEqual({ error: 'Check the numbers in Bench.' });
  });

  it('copies the previous set as not yet done', () => {
    const previous = toDraft(workout).exercises[0]!.sets[0]!;

    expect(newSet(previous)).toMatchObject({ weight: '42.5', done: false, note: null });
  });

  it('moves items and stops at the ends', () => {
    expect(moveTo([1, 2, 3], 0, 2)).toEqual([2, 3, 1]);
    expect(moveTo([1, 2, 3], 2, 0)).toEqual([3, 1, 2]);
    expect(moveTo([1, 2, 3], 0, -1)).toEqual([1, 2, 3]);
  });
});

const bench = workout.exercises[0]!.exerciseId;
const squat = '00000000-0000-4000-8000-000000000003';
const unconfirmed = { ...set, done: false, note: null };

const plan: Plan = {
  gymBest: {},
  gyms: [],
  lastGym: null,
  exercises: [
    { id: bench, name: 'Bench', muscle: 'chest', own: false },
    { id: squat, name: 'Squat', muscle: 'quads', own: false },
  ],
  templates: {
    push: {
      date: '2030-01-05',
      exercises: [
        { exerciseId: squat, note: 'seat 4', sets: [] },
        { exerciseId: bench, note: null, sets: [unconfirmed] },
      ],
    },
  },
  best: {},
  last: { [squat]: { date: '2030-01-01', sets: [{ ...unconfirmed, weight: 100 }] } },
};

describe('new workout', () => {
  it('copies the last one of this kind, taking real results for what was skipped', () => {
    const draft = startDraft(plan, 'push', '2030-01-09');

    expect(draft.exercises.map((entry) => [entry.name, entry.sets[0]!.weight])).toEqual([
      ['Squat', '100'],
      ['Bench', '42.5'],
    ]);
    expect(draft.exercises[0]).toMatchObject({ lastNote: 'seat 4', note: '', skipped: false });
    expect(draft.exercises.flatMap((entry) => entry.sets).some((item) => item.done)).toBe(false);
  });

  it('starts empty when this kind was never done', () => {
    expect(startDraft(plan, 'leg', '2030-01-09').exercises).toEqual([]);
  });

  it('keeps ticked sets only and marks the rest skipped', () => {
    const draft = startDraft(plan, 'push', '2030-01-09');
    draft.exercises[1]!.sets[0]!.done = true;
    draft.exercises[1]!.sets.push(newSet(draft.exercises[1]!.sets[0]!));

    const result = finishDraft(draft);

    expect(result).toMatchObject({
      unconfirmed: 2,
      input: {
        exercises: [
          { exerciseId: squat, skipped: true, sets: [] },
          { exerciseId: bench, skipped: false, sets: [{ weight: 42.5, done: true }] },
        ],
      },
    });
  });

  it('does not finish with nothing ticked or with an empty ticked set', () => {
    const draft = startDraft(plan, 'push', '2030-01-09');
    expect(finishDraft(draft)).toEqual({ error: 'Tick at least one set.' });

    draft.exercises[0]!.sets[0] = { ...newSet(), done: true };
    expect(finishDraft(draft)).toEqual({ error: 'Add reps to the ticked sets in Squat.' });
  });
});
