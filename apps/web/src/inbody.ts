import {
  inbodyFields,
  inbodyInputSchema,
  type InbodyField,
  type InbodyInput,
  type InbodyReading,
} from '@pumpass/shared';

export const inbodyLabels: Record<InbodyField, string> = {
  weightKg: 'Weight',
  muscleKg: 'Muscle mass',
  fatKg: 'Fat mass',
  fatPercent: 'Body fat',
  bmi: 'BMI',
  visceralFat: 'Visceral fat',
  basalMetabolicRate: 'Basal rate',
};

const units: Record<InbodyField, string> = {
  weightKg: ' kg',
  muscleKg: ' kg',
  fatKg: ' kg',
  fatPercent: '%',
  bmi: '',
  visceralFat: '',
  basalMetabolicRate: ' kcal',
};

export const formatInbody = (field: InbodyField, value: number) => `${value}${units[field]}`;

/** То, что сейчас набрано в полях формы. */
export type InbodyDraft = {
  date: string;
  photoId: string | null;
  values: Partial<Record<InbodyField, string>>;
  note: string;
};

/** Пустая строка — значения нет, запятая вместо точки тоже годится. `null`, если сохранять нечего. */
export function toInbodyInput(draft: InbodyDraft): InbodyInput | null {
  const result = inbodyInputSchema.safeParse({
    date: draft.date,
    photoId: draft.photoId,
    note: draft.note.trim() || null,
    ...Object.fromEntries(
      inbodyFields.map((field) => {
        const value = draft.values[field]?.trim().replace(',', '.');
        return [field, value ? Number(value) : null];
      }),
    ),
  });
  return result.success ? result.data : null;
}

/** Прочитанное с фото дополняет форму: чего на фото не разобрали, то остаётся как было. */
export function applyReading(draft: InbodyDraft, reading: InbodyReading): InbodyDraft {
  const values = { ...draft.values };
  for (const field of inbodyFields) {
    const value = reading[field];
    if (value !== null) values[field] = String(value);
  }
  const date = /^\d{4}-\d{2}-\d{2}$/.test(reading.date ?? '') ? reading.date! : draft.date;
  return { ...draft, date, values };
}
