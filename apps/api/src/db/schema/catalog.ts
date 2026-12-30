import { index, integer, pgEnum, pgTable, text, unique, uuid } from 'drizzle-orm/pg-core';
import { id, optionalOwnerId } from './columns.ts';

export const muscleGroup = pgEnum('muscle_group', [
  'chest',
  'back',
  'shoulders',
  'biceps',
  'triceps',
  'forearms',
  'quads',
  'hamstrings',
  'glutes',
  'hips',
  'calves',
  'abs',
  'cardio',
]);

export const workoutType = pgTable(
  'workout_type',
  {
    id: id(),
    userId: optionalOwnerId(),
    slug: text().notNull(),
    name: text().notNull(),
    position: integer().notNull().default(0),
  },
  (table) => [unique().on(table.userId, table.slug).nullsNotDistinct()],
);

export const exercise = pgTable(
  'exercise',
  {
    id: id(),
    userId: optionalOwnerId(),
    name: text().notNull(),
    nameKey: text().notNull(),
    muscleGroup: muscleGroup().notNull(),
  },
  (table) => [unique().on(table.userId, table.nameKey).nullsNotDistinct()],
);

export const exerciseAlias = pgTable(
  'exercise_alias',
  {
    id: id(),
    userId: optionalOwnerId(),
    exerciseId: uuid()
      .notNull()
      .references(() => exercise.id, { onDelete: 'cascade' }),
    aliasKey: text().notNull(),
  },
  (table) => [
    unique().on(table.userId, table.aliasKey).nullsNotDistinct(),
    index().on(table.exerciseId),
  ],
);
