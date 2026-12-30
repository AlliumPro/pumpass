import { describe, expect, it } from 'vitest';
import { exerciseNameKey } from './exercise-name.ts';

describe('exerciseNameKey', () => {
  it('ignores case, hyphens, extra spaces and trailing punctuation', () => {
    expect(exerciseNameKey('  Close-Grip  CABLE Row: ')).toBe('close grip cable row');
  });

  it('treats е and ё as the same letter', () => {
    expect(exerciseNameKey('Жим лёжа')).toBe(exerciseNameKey('ЖИМ ЛЕЖА'));
  });

  it('keeps brackets, because they can name a different handle', () => {
    expect(exerciseNameKey('Lat pulldown (long bar)')).toBe('lat pulldown (long bar)');
  });
});
