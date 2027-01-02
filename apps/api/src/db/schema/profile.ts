import { date, integer, pgTable, text } from 'drizzle-orm/pg-core';
import { decimal, ownerId } from './columns.ts';

/** Рассказанное о себе. Строки нет, пока человек ничего не сохранил. */
export const athleteProfile = pgTable('athlete_profile', {
  userId: ownerId().primaryKey(),
  firstName: text().notNull(),
  lastName: text().notNull(),
  birthDate: date(),
  heightCm: integer(),
  targetWeightKg: decimal(),
  // Значения проверяет общая zod-схема: новую цель можно добавить без миграции.
  goal: text(),
  weeklyGoal: integer().notNull(),
  trainingSince: integer(),
  about: text().notNull(),
});
