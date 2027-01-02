import { profileSchema, type Goal, type Profile } from '@pumpass/shared';

export const goalLabels: Record<Goal, string> = {
  muscle: 'Build muscle',
  strength: 'Get stronger',
  'fat-loss': 'Lose fat',
  fitness: 'Stay fit',
};

/** То, что лежит в полях формы: всё строками. */
export type ProfileDraft = Record<keyof Profile, string>;

export function toProfileDraft(profile: Profile): ProfileDraft {
  const text = (value: string | number | null) => (value === null ? '' : String(value));
  return {
    firstName: profile.firstName,
    lastName: profile.lastName,
    birthDate: text(profile.birthDate),
    heightCm: text(profile.heightCm),
    targetWeightKg: text(profile.targetWeightKg),
    goal: text(profile.goal),
    weeklyGoal: String(profile.weeklyGoal),
    trainingSince: text(profile.trainingSince),
    about: profile.about,
  };
}

const problems: Partial<Record<keyof Profile, string>> = {
  firstName: 'Enter your first name.',
  birthDate: 'Check the birth date.',
  heightCm: 'Height is a whole number from 100 to 250 cm.',
  targetWeightKg: 'Target weight is from 30 to 300 kg.',
  trainingSince: 'Enter the year you started, for example 2024.',
};

/** Пустое поле — значения нет; запятая вместо точки тоже годится. */
export function fromProfileDraft(draft: ProfileDraft): { profile: Profile } | { error: string } {
  const number = (value: string) => (value.trim() ? Number(value.trim().replace(',', '.')) : null);
  const result = profileSchema.safeParse({
    firstName: draft.firstName,
    lastName: draft.lastName,
    birthDate: draft.birthDate || null,
    heightCm: number(draft.heightCm),
    targetWeightKg: number(draft.targetWeightKg),
    goal: draft.goal || null,
    weeklyGoal: Number(draft.weeklyGoal),
    trainingSince: number(draft.trainingSince),
    about: draft.about,
  });
  if (result.success) return { profile: result.data };
  const field = result.error.issues[0]?.path[0] as keyof Profile;
  return { error: problems[field] ?? 'Check the values.' };
}

/** Полных лет на сегодня; обе даты — «ГГГГ-ММ-ДД». */
export function age(birthDate: string, today: string): number {
  const years = Number(today.slice(0, 4)) - Number(birthDate.slice(0, 4));
  return today.slice(5) < birthDate.slice(5) ? years - 1 : years;
}
