export type Unit = 'kg' | 'lbs';
export type Side = 'each' | 'left' | 'right';
export type TypeSlug = 'push' | 'pull' | 'leg' | 'upper' | 'lower';

export type ParsedSet = {
  weight: number | null;
  unit: Unit;
  /** Добавка к весу в другой единице: «30lbs+2кг». */
  extraWeight: number | null;
  extraUnit: Unit | null;
  reps: number | null;
  durationSec: number | null;
  side: Side | null;
  warmup: boolean;
  done: boolean;
  note: string | null;
};

export type ParsedExercise = {
  /** Название так, как оно записано в посте. */
  name: string;
  skipped: boolean;
  note: string | null;
  sets: ParsedSet[];
};

/** Что стоит проверить глазами. `detail` — дата, строка из поста или другое уточнение. */
export type Issue = {
  code:
    | 'duplicate'
    | 'same-date'
    | 'date-order'
    | 'date-mismatch'
    | 'no-reps'
    | 'assumed-unit'
    | 'skip-after-sets'
    | 'orphan-line';
  detail: string;
};

export type ParsedWorkout = {
  messageId: number;
  date: string;
  postedOn: string;
  /** `null`, если тип не назван в посте и его определяют по мышцам. */
  type: TypeSlug | null;
  title: string | null;
  exercises: ParsedExercise[];
  sourceText: string;
  issues: Issue[];
};

export const measurementFields = [
  'weightKg',
  'bicepsRight',
  'bicepsLeft',
  'forearmRight',
  'forearmLeft',
  'wristRight',
  'wristLeft',
  'waist',
  'quadRight',
  'quadLeft',
  'calfRight',
  'calfLeft',
  'chest',
  'back',
  'shoulders',
  'glutes',
] as const;

export type MeasurementField = (typeof measurementFields)[number];

export type ParsedMeasurement = {
  messageId: number;
  date: string;
  dateApproximate: boolean;
  values: Partial<Record<MeasurementField, number>>;
  sourceText: string;
};

export type ParsedPhoto = {
  messageId: number;
  /** Путь внутри папки экспорта. */
  file: string;
  takenOn: string;
  dateApproximate: boolean;
  kind: 'progress' | 'other';
  note: string | null;
};

export type ParsedData = {
  workouts: ParsedWorkout[];
  measurements: ParsedMeasurement[];
  photos: ParsedPhoto[];
};
