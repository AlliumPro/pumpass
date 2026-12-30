import { z } from 'zod';

/** Что измеряется: вес в килограммах, остальное — обхваты в сантиметрах. */
export const measureFields = [
  'weightKg',
  'chest',
  'back',
  'shoulders',
  'waist',
  'glutes',
  'bicepsRight',
  'bicepsLeft',
  'forearmRight',
  'forearmLeft',
  'wristRight',
  'wristLeft',
  'quadRight',
  'quadLeft',
  'calfRight',
  'calfLeft',
] as const;
export type MeasureField = (typeof measureFields)[number];

const size = z.number().positive().max(1000).nullable().default(null);

const values = Object.fromEntries(measureFields.map((field) => [field, size])) as Record<
  MeasureField,
  typeof size
>;

const entry = z.object({
  date: z.iso.date(),
  ...values,
  note: z.string().trim().max(500).nullable().default(null),
});

export const measurementInputSchema = entry.refine(
  (input) => measureFields.some((field) => input[field] !== null) || Boolean(input.note),
  { message: 'Nothing to save' },
);
export type MeasurementInput = z.infer<typeof measurementInputSchema>;

export const measurementSchema = entry.extend({
  id: z.uuid(),
  /** Точной даты не было: импорт оценил её по соседним постам. */
  dateApproximate: z.boolean(),
});
export type Measurement = z.infer<typeof measurementSchema>;

export const photoKindSchema = z.enum(['progress', 'inbody', 'other']);
export type PhotoKind = z.infer<typeof photoKindSchema>;

export const photoSchema = z.object({
  id: z.uuid(),
  kind: photoKindSchema,
  takenOn: z.iso.date(),
  dateApproximate: z.boolean(),
});
export type Photo = z.infer<typeof photoSchema>;

export const photoInputSchema = z.object({ kind: photoKindSchema, takenOn: z.iso.date() });
export type PhotoInput = z.infer<typeof photoInputSchema>;

/** Фото телефон сжимает сам; предел — с запасом под ограничение Vercel на тело запроса. */
export const MAX_PHOTO_BYTES = 4 * 1024 * 1024;
