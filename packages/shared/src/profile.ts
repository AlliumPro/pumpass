import { z } from 'zod';

export const goals = ['muscle', 'strength', 'fat-loss', 'fitness'] as const;
export type Goal = (typeof goals)[number];

/** Сколько тренировок в неделю считается планом, пока человек не выбрал своё. */
export const DEFAULT_WEEKLY_GOAL = 3;

/** Всё, что человек рассказал о себе. Обязательно только имя. */
export const profileSchema = z.object({
  firstName: z.string().trim().min(1).max(32),
  lastName: z.string().trim().max(32),
  birthDate: z.iso.date().nullable(),
  heightCm: z.number().int().min(100).max(250).nullable(),
  targetWeightKg: z.number().min(30).max(300).nullable(),
  goal: z.enum(goals).nullable(),
  weeklyGoal: z.number().int().min(1).max(7),
  /** Год, с которого человек ходит в зал. */
  trainingSince: z.number().int().min(1950).max(2100).nullable(),
  about: z.string().trim().max(500),
});

export type Profile = z.infer<typeof profileSchema>;
