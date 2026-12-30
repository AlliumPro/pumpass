import { describe, expect, it } from 'vitest';
import { formatAmount, formatWeight, groupByMonth } from './format.ts';

const set = {
  weight: 30,
  unit: 'lbs' as const,
  extraWeight: 2,
  extraUnit: 'kg' as const,
  reps: 10,
  durationSec: null,
  side: null,
  warmup: false,
  done: true,
  note: null,
};

describe('format', () => {
  it('shows both units of a weight', () => {
    expect(formatWeight(set)).toBe('30 lbs + 2 kg');
    expect(formatWeight({ ...set, weight: null, extraWeight: null, extraUnit: null })).toBeNull();
  });

  it('shows reps or time', () => {
    expect(formatAmount(set)).toBe('10');
    expect(formatAmount({ ...set, durationSec: 1800 })).toBe('30 min');
    expect(formatAmount({ ...set, durationSec: 45 })).toBe('45 s');
    expect(formatAmount({ ...set, reps: null })).toBe('—');
  });

  it('groups a list by month without reordering it', () => {
    const groups = groupByMonth([
      { date: '2030-02-01' },
      { date: '2030-01-31' },
      { date: '2030-01-02' },
    ]);

    expect(groups.map((group) => [group.month, group.items.length])).toEqual([
      ['February 2030', 1],
      ['January 2030', 2],
    ]);
  });
});
