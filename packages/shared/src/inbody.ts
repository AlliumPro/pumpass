import { z } from 'zod';

/** Что переносится с листа InBody. Всё в килограммах, кроме процента, индексов и килокалорий. */
export const inbodyFields = [
  'weightKg',
  'muscleKg',
  'fatKg',
  'fatPercent',
  'bmi',
  'visceralFat',
  'basalMetabolicRate',
] as const;
export type InbodyField = (typeof inbodyFields)[number];

/** Заведомо больше любого настоящего значения: ловит только опечатки и мусор. */
const limits: Record<InbodyField, number> = {
  weightKg: 500,
  muscleKg: 200,
  fatKg: 300,
  fatPercent: 100,
  bmi: 100,
  visceralFat: 500,
  basalMetabolicRate: 10_000,
};

const shape = <T extends z.ZodType>(make: (field: InbodyField) => T) =>
  Object.fromEntries(inbodyFields.map((field) => [field, make(field)])) as Record<InbodyField, T>;

const entry = z.object({
  date: z.iso.date(),
  /** Фото листа из раздела фото. */
  photoId: z.uuid().nullable().default(null),
  ...shape((field) => {
    const value = z.number().min(0).max(limits[field]);
    return (field === 'basalMetabolicRate' ? value.int() : value).nullable().default(null);
  }),
  note: z.string().trim().max(500).nullable().default(null),
});

export const inbodyInputSchema = entry.refine(
  (input) => input.photoId !== null || inbodyFields.some((field) => input[field] !== null),
  { message: 'Nothing to save' },
);
export type InbodyInput = z.infer<typeof inbodyInputSchema>;

export const inbodySchema = entry.extend({ id: z.uuid() });
export type Inbody = z.infer<typeof inbodySchema>;

/** Что удалось прочитать с фото. Перед сохранением это проверяет человек. */
export const inbodyReadingSchema = z.object({
  date: z.string().nullable(),
  ...shape(() => z.number().nullable()),
});
export type InbodyReading = z.infer<typeof inbodyReadingSchema>;

export const inbodyConfigSchema = z.object({ recognition: z.boolean() });
