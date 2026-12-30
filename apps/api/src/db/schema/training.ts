import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  date,
  foreignKey,
  index,
  integer,
  pgEnum,
  pgTable,
  text,
  timestamp,
  unique,
  uuid,
} from 'drizzle-orm/pg-core';
import { exercise, workoutType } from './catalog.ts';
import { createdAt, decimal, id, ownerId, updatedAt } from './columns.ts';

export const workoutStatus = pgEnum('workout_status', ['draft', 'done']);
export const weightUnit = pgEnum('weight_unit', ['kg', 'lbs']);
export const setSide = pgEnum('set_side', ['each', 'left', 'right']);

/** Зал: на тренажёрах разных залов рабочие веса не сравнимы. */
export const gym = pgTable(
  'gym',
  {
    id: id(),
    userId: ownerId(),
    name: text().notNull(),
  },
  (table) => [unique().on(table.userId, table.name), unique().on(table.id, table.userId)],
);

export const workout = pgTable(
  'workout',
  {
    id: id(),
    userId: ownerId(),
    date: date().notNull(),
    typeId: uuid()
      .notNull()
      .references(() => workoutType.id),
    gymId: uuid(),
    status: workoutStatus().notNull().default('draft'),
    title: text(),
    note: text(),
    startedAt: timestamp({ withTimezone: true }),
    finishedAt: timestamp({ withTimezone: true }),
    // Импорт из Telegram: исходный пост и причина, по которой тренировку стоит проверить.
    sourceMessageId: integer(),
    sourceText: text(),
    reviewReason: text(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [
    // Составной ключ не даёт привязать тренировку к чужому залу.
    foreignKey({ columns: [table.gymId, table.userId], foreignColumns: [gym.id, gym.userId] }),
    unique().on(table.userId, table.sourceMessageId),
    index().on(table.userId, table.date),
    index().on(table.userId, table.typeId, table.date),
  ],
);

export const workoutExercise = pgTable(
  'workout_exercise',
  {
    id: id(),
    workoutId: uuid()
      .notNull()
      .references(() => workout.id, { onDelete: 'cascade' }),
    exerciseId: uuid()
      .notNull()
      .references(() => exercise.id),
    position: integer().notNull(),
    skipped: boolean().notNull().default(false),
    note: text(),
  },
  (table) => [index().on(table.workoutId), index().on(table.exerciseId)],
);

export const workoutSet = pgTable(
  'workout_set',
  {
    id: id(),
    workoutExerciseId: uuid()
      .notNull()
      .references(() => workoutExercise.id, { onDelete: 'cascade' }),
    position: integer().notNull(),
    // Вес хранится как записан; `extraWeight` — добавка в другой единице («30 lbs + 2 кг»).
    weight: decimal(),
    unit: weightUnit().notNull().default('kg'),
    extraWeight: decimal(),
    extraUnit: weightUnit(),
    weightKg: decimal().generatedAlwaysAs(
      sql`case when weight is null and extra_weight is null then null else round(
        coalesce(weight, 0) * case when unit = 'lbs' then 0.45359237 else 1 end
        + coalesce(extra_weight, 0) * case when extra_unit = 'lbs' then 0.45359237 else 1 end,
      2) end`,
    ),
    reps: decimal(),
    durationSec: integer(),
    side: setSide(),
    warmup: boolean().notNull().default(false),
    // Только подтверждённые подходы идут в статистику и рекорды.
    done: boolean().notNull().default(false),
    note: text(),
  },
  (table) => [
    index().on(table.workoutExerciseId),
    check(
      'workout_set_not_negative',
      sql`weight >= 0 and extra_weight >= 0 and reps >= 0 and duration_sec >= 0`,
    ),
    check('workout_set_extra_unit', sql`(extra_weight is null) = (extra_unit is null)`),
  ],
);
