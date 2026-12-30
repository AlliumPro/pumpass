import type { Measurement } from '@pumpass/shared';
import { measurementInputSchema } from '@pumpass/shared';
import { describe, expect, it } from 'vitest';
import { latestMeasures } from './measure.ts';

const entry = (date: string, patch: object) =>
  ({
    ...measurementInputSchema.parse({ date, ...patch }),
    id: '00000000-0000-4000-8000-000000000001',
    dateApproximate: false,
  }) satisfies Measurement;

describe('latestMeasures', () => {
  it('takes the newest value of every field and compares it with the one before', () => {
    const list = [
      entry('2030-03-01', { weightKg: 82.3 }),
      entry('2030-02-01', { weightKg: 81, waist: 80 }),
    ];

    expect(latestMeasures(list)).toEqual([
      { field: 'weightKg', value: 82.3, change: 1.3 },
      { field: 'waist', value: 80, change: null },
    ]);
  });
});
