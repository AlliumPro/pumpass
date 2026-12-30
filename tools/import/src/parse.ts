import { z } from 'zod';
import { cleanLine, isWorkoutPost, parseWorkoutPost } from './post.ts';
import type {
  MeasurementField,
  ParsedData,
  ParsedMeasurement,
  ParsedPhoto,
  ParsedWorkout,
} from './types.ts';

const textPart = z.union([z.string(), z.looseObject({ text: z.string() })]);

export const exportSchema = z.object({
  messages: z.array(
    z.looseObject({
      id: z.number(),
      type: z.string(),
      date: z.string(),
      text: z.union([z.string(), z.array(textPart)]).optional(),
      photo: z.string().optional(),
      action: z.string().optional(),
    }),
  ),
});

export type TelegramExport = z.infer<typeof exportSchema>;
type Message = TelegramExport['messages'][number];

const textOf = ({ text }: Message) =>
  Array.isArray(text)
    ? text.map((part) => (typeof part === 'string' ? part : part.text)).join('')
    : (text ?? '');

const measurementLabels: [RegExp, MeasurementField, MeasurementField?][] = [
  [/^(би)?бицепс/i, 'bicepsRight', 'bicepsLeft'],
  [/^предплечь/i, 'forearmRight', 'forearmLeft'],
  [/^запясть/i, 'wristRight', 'wristLeft'],
  [/^квадрицепс/i, 'quadRight', 'quadLeft'],
  [/^икр/i, 'calfRight', 'calfLeft'],
  [/^тали/i, 'waist'],
  [/^груд/i, 'chest'],
  [/^спин/i, 'back'],
  [/^плеч/i, 'shoulders'],
  [/^ягодиц/i, 'glutes'],
  [/^вес(?![а-я])/i, 'weightKg'],
];

/** `own` — свои названия обхватов из личного словаря. */
export function parseMeasurementValues(text: string, own: Record<string, MeasurementField> = {}) {
  const values: ParsedMeasurement['values'] = {};
  for (const line of text.split('\n').map(cleanLine)) {
    const match = /^([а-яё]+)\s*([RL])?\s*[:\-–—]?\s*(\d+(?:[.,]\d+)?)$/i.exec(line);
    if (!match) continue;
    const [, label, side, value] = match;
    const found = measurementLabels.find(([pattern]) => pattern.test(label!));
    const field =
      own[label!.toLowerCase()] ?? (side?.toUpperCase() === 'L' ? found?.[2] : found?.[1]);
    if (field) values[field] = Number(value!.replace(',', '.'));
  }
  return values;
}

const daysBetween = (from: string, to: string) =>
  Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000);

/** Дни, когда старые записи переносили в канал пачкой: дата поста там ничего не значит. */
function bulkDays(workouts: ParsedWorkout[]) {
  const counts = new Map<string, number>();
  for (const { postedOn } of workouts) counts.set(postedOn, (counts.get(postedOn) ?? 0) + 1);
  return new Set([...counts].filter(([, count]) => count > 5).map(([day]) => day));
}

const signature = (workout: ParsedWorkout) =>
  JSON.stringify(
    workout.exercises
      .filter((exercise) => !exercise.skipped)
      .map((exercise) => [
        exercise.name.toLowerCase(),
        exercise.sets.map((set) => [set.weight, set.unit, set.extraWeight, set.reps]),
      ]),
  );

/** Помечает то, что не видно из одного поста: копии и странные даты. */
export function addCrossChecks(workouts: ParsedWorkout[]) {
  const bulk = bulkDays(workouts);
  const seen = new Map<string, string>();
  const dates = new Set<string>();

  workouts.forEach((workout, index) => {
    const add = (code: ParsedWorkout['issues'][number]['code'], detail: string) =>
      workout.issues.push({ code, detail });

    const key = signature(workout);
    const original = seen.get(key);
    const doneExercises = workout.exercises.filter((exercise) => !exercise.skipped).length;
    if (original && doneExercises >= 3) add('duplicate', original);
    else seen.set(key, workout.date);

    if (dates.has(workout.date)) add('same-date', workout.date);
    dates.add(workout.date);

    const previous = workouts[index - 1];
    if (previous && workout.date < previous.date) add('date-order', previous.date);

    if (!bulk.has(workout.postedOn) && Math.abs(daysBetween(workout.date, workout.postedOn)) > 3) {
      add('date-mismatch', workout.postedOn);
    }
  });
}

export function parseExport(
  data: TelegramExport,
  labels: Record<string, MeasurementField> = {},
): ParsedData {
  const workouts: ParsedWorkout[] = [];
  for (const message of data.messages) {
    const text = textOf(message);
    if (message.type === 'message' && isWorkoutPost(text)) {
      workouts.push(parseWorkoutPost(message.id, message.date.slice(0, 10), text));
    }
  }
  const bulk = bulkDays(workouts);
  addCrossChecks(workouts);

  const measurements: ParsedMeasurement[] = [];
  const photos: ParsedPhoto[] = [];
  let lastWorkoutDate: string | null = null;
  const byId = new Map(workouts.map((workout) => [workout.messageId, workout.date]));

  for (const message of data.messages) {
    lastWorkoutDate = byId.get(message.id) ?? lastWorkoutDate;
    const postedOn = message.date.slice(0, 10);
    // Для поста из пачки берём дату ближайшей тренировки перед ним.
    const approximate = bulk.has(postedOn);
    const date = approximate ? (lastWorkoutDate ?? postedOn) : postedOn;
    const text = textOf(message);

    if (/^\s*замеры/i.test(text)) {
      measurements.push({
        messageId: message.id,
        date,
        dateApproximate: approximate,
        values: parseMeasurementValues(text, labels),
        sourceText: text,
      });
    }

    if (message.photo) {
      photos.push({
        messageId: message.id,
        file: message.photo,
        takenOn: date,
        dateApproximate: approximate,
        // Служебное сообщение с фото — это аватарка канала.
        kind: message.type === 'service' ? 'other' : 'progress',
        note: text.trim() || null,
      });
    }
  }

  return { workouts, measurements, photos };
}
