import { describe, expect, it } from 'vitest';
import { platesPerSide } from './plates.ts';

describe('platesPerSide', () => {
  it('shows one plate per exercise', () => {
    expect(platesPerSide(1, 6)).toEqual({ plates: 6, filled: 1 });
  });

  it('scales long workouts down to what fits on the bar', () => {
    expect(platesPerSide(6, 12)).toEqual({ plates: 8, filled: 4 });
  });

  it('fills every plate only when everything is done', () => {
    expect(platesPerSide(11, 12).filled).toBe(7);
    expect(platesPerSide(12, 12).filled).toBe(8);
  });

  it('keeps an empty workout empty', () => {
    expect(platesPerSide(0, 0)).toEqual({ plates: 0, filled: 0 });
  });
});
