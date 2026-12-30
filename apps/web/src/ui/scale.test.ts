import { describe, expect, it } from 'vitest';
import { axis } from './scale.ts';

describe('axis', () => {
  it('wraps the values in round numbers', () => {
    const [low, middle, high] = axis([62.5, 98]);

    expect(low).toBeLessThanOrEqual(62.5);
    expect(high).toBeGreaterThanOrEqual(98);
    expect(middle).toBe((low + high) / 2);
  });

  it('keeps a range for a single value and never goes below zero', () => {
    const [low, , high] = axis([40]);
    expect(high).toBeGreaterThan(low);
    expect(axis([0, 3])[0]).toBe(0);
  });
});
