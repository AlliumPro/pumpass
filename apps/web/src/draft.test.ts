import type { Workout } from '@pumpass/shared';
import { describe, expect, it } from 'vitest';
import { fromDraft, move, newSet, toDraft } from './draft.ts';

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
    expect(move([1, 2, 3], 0, 1)).toEqual([2, 1, 3]);
    expect(move([1, 2, 3], 0, -1)).toEqual([1, 2, 3]);
  });
});
