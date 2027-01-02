import { describe, expect, it } from 'vitest';
import { age, fromProfileDraft, toProfileDraft } from './profile-form.ts';

const empty = toProfileDraft({
  firstName: 'Iron',
  lastName: '',
  birthDate: null,
  heightCm: null,
  targetWeightKg: null,
  goal: null,
  weeklyGoal: 3,
  trainingSince: null,
  about: '',
});

describe('profile form', () => {
  it('turns empty fields into missing values', () => {
    const result = fromProfileDraft({ ...empty, targetWeightKg: ' 82,5 ' });
    expect(result).toMatchObject({
      profile: { firstName: 'Iron', heightCm: null, targetWeightKg: 82.5, goal: null },
    });
  });

  it('says which value is wrong', () => {
    expect(fromProfileDraft({ ...empty, firstName: ' ' })).toEqual({
      error: 'Enter your first name.',
    });
    expect(fromProfileDraft({ ...empty, heightCm: 'tall' })).toEqual({
      error: 'Height is a whole number from 100 to 250 cm.',
    });
  });

  it('counts full years', () => {
    expect(age('2000-01-02', '2027-01-02')).toBe(27);
    expect(age('2000-01-03', '2027-01-02')).toBe(26);
  });
});
