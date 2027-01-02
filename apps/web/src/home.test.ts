import type { Log } from '@pumpass/shared';
import { describe, expect, it } from 'vitest';
import { greeting, recentTotals, weekDays, weekStreak } from './home.ts';

describe('weekDays', () => {
  it('starts on Monday and crosses the new year', () => {
    // 2 января 2027 — суббота.
    expect(weekDays('2027-01-02')).toEqual([
      '2026-12-28',
      '2026-12-29',
      '2026-12-30',
      '2026-12-31',
      '2027-01-01',
      '2027-01-02',
      '2027-01-03',
    ]);
    expect(weekDays('2027-01-04')[0]).toBe('2027-01-04');
  });
});

describe('weekStreak', () => {
  it('counts weeks in a row and waits for the current one', () => {
    const dates = ['2026-12-01', '2026-12-15', '2026-12-22', '2026-12-29'];
    expect(weekStreak(dates, '2027-01-02')).toBe(3);
    expect(weekStreak(dates, '2027-01-06')).toBe(3);
    expect(weekStreak(dates, '2027-01-13')).toBe(0);
    expect(weekStreak([], '2027-01-02')).toBe(0);
  });
});

describe('recentTotals', () => {
  it('adds up confirmed sets inside the window', () => {
    const workout = (date: string): Log[number] => ({
      id: date,
      date,
      kind: 'pull',
      gym: null,
      exercises: [
        {
          exerciseId: 'row',
          sets: [
            {
              weight: 50,
              unit: 'kg',
              extraWeight: null,
              extraUnit: null,
              reps: 10,
              durationSec: null,
              side: null,
              warmup: false,
              done: true,
              note: null,
            },
          ],
        },
      ],
    });
    const log = [workout('2026-12-03'), workout('2026-12-04'), workout('2027-01-02')];
    expect(recentTotals(log, '2027-01-02')).toEqual({ workouts: 2, volumeKg: 1000 });
  });
});

describe('greeting', () => {
  it('follows the time of day', () => {
    expect([2, 9, 13, 21].map(greeting)).toEqual([
      'Still up',
      'Good morning',
      'Good afternoon',
      'Good evening',
    ]);
  });
});
