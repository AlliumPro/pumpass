import { z } from 'zod';

export const workoutKindSchema = z.enum(['push', 'pull', 'leg', 'upper', 'lower']);
export type WorkoutKind = z.infer<typeof workoutKindSchema>;

export const weightUnitSchema = z.enum(['kg', 'lbs']);
export type WeightUnit = z.infer<typeof weightUnitSchema>;

export const muscleSchema = z.enum([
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
export type Muscle = z.infer<typeof muscleSchema>;

const note = z.string().trim().max(500).nullable();
const weight = z.number().min(0).max(10_000).nullable();

export const workoutSetSchema = z
  .object({
    weight,
    unit: weightUnitSchema,
    /** Добавка к весу в другой единице: «30 lbs + 2 кг». */
    extraWeight: weight,
    extraUnit: weightUnitSchema.nullable(),
    reps: z.number().min(0).max(10_000).nullable(),
    durationSec: z.int().min(0).max(86_400).nullable(),
    side: z.enum(['each', 'left', 'right']).nullable(),
    warmup: z.boolean(),
    /** Только подтверждённые подходы идут в статистику и рекорды. */
    done: z.boolean(),
    note,
  })
  .refine((set) => (set.extraWeight === null) === (set.extraUnit === null), {
    message: 'Extra weight needs a unit',
  });
export type WorkoutSet = z.infer<typeof workoutSetSchema>;

const exerciseEntry = z.object({
  exerciseId: z.uuid(),
  skipped: z.boolean(),
  note,
  sets: z.array(workoutSetSchema).max(100),
});

/** Тренировка целиком, как её сохраняет редактор. */
export const workoutInputSchema = z.object({
  date: z.iso.date(),
  kind: workoutKindSchema,
  title: z.string().trim().max(200).nullable(),
  note: z.string().trim().max(2000).nullable(),
  /** Название зала. По умолчанию пусто: так читаются тренировки, ждавшие отправки. */
  gym: z.string().trim().max(80).nullable().default(null),
  exercises: z.array(exerciseEntry).max(50),
});
export type WorkoutInput = z.infer<typeof workoutInputSchema>;

export const workoutSchema = workoutInputSchema.extend({
  id: z.uuid(),
  /** Почему импорт советует проверить тренировку. */
  reviewReason: z.string().nullable(),
  /** Исходный пост из Telegram. */
  sourceText: z.string().nullable(),
  exercises: z.array(exerciseEntry.extend({ name: z.string(), muscle: muscleSchema })),
});
export type Workout = z.infer<typeof workoutSchema>;

export const workoutSummarySchema = z.object({
  id: z.uuid(),
  date: z.iso.date(),
  kind: workoutKindSchema,
  title: z.string().nullable(),
  needsReview: z.boolean(),
  /** Названия выполненных упражнений по порядку. */
  exercises: z.array(z.string()),
  doneSets: z.number(),
});
export type WorkoutSummary = z.infer<typeof workoutSummarySchema>;

export const workoutPageSchema = z.object({
  items: z.array(workoutSummarySchema),
  /** Смещение следующей страницы. */
  next: z.number().nullable(),
  total: z.number(),
  /** Сколько всего тренировок ждёт проверки, независимо от фильтра. */
  reviewCount: z.number(),
});
export type WorkoutPage = z.infer<typeof workoutPageSchema>;

export const workoutQuerySchema = z.object({
  kind: workoutKindSchema.optional(),
  review: z.literal('1').optional(),
  offset: z.coerce.number().int().min(0).default(0),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const exerciseSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  muscle: muscleSchema,
  /** Добавлено самим пользователем: такое можно переименовать или объединить с другим. */
  own: z.boolean(),
});
export type Exercise = z.infer<typeof exerciseSchema>;

export const exerciseUsageSchema = exerciseSchema.extend({
  /** В скольких тренировках пользователя встречается. */
  uses: z.number(),
});
export type ExerciseUsage = z.infer<typeof exerciseUsageSchema>;

export const exerciseInputSchema = z.object({
  name: z.string().trim().min(1).max(80),
  muscle: muscleSchema,
});
export type ExerciseInput = z.infer<typeof exerciseInputSchema>;

export const mergeInputSchema = z.object({ into: z.uuid() });
