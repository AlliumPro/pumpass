import { measureFields, type MeasureField, type Measurement } from '@pumpass/shared';

export const measureLabels: Record<MeasureField, string> = {
  weightKg: 'Body weight',
  chest: 'Chest',
  back: 'Back',
  shoulders: 'Shoulders',
  waist: 'Waist',
  glutes: 'Glutes',
  bicepsRight: 'Right biceps',
  bicepsLeft: 'Left biceps',
  forearmRight: 'Right forearm',
  forearmLeft: 'Left forearm',
  wristRight: 'Right wrist',
  wristLeft: 'Left wrist',
  quadRight: 'Right quad',
  quadLeft: 'Left quad',
  calfRight: 'Right calf',
  calfLeft: 'Left calf',
};

export const measureUnit = (field: MeasureField) => (field === 'weightKg' ? 'kg' : 'cm');

export type Latest<F extends string> = { field: F; value: number; change: number | null };

/** Последнее значение каждого показателя и на сколько оно отличается от предыдущего. */
export function latestValues<F extends string>(
  fields: readonly F[],
  newestFirst: Record<F, number | null>[],
): Latest<F>[] {
  return fields.flatMap((field) => {
    const [value, previous] = newestFirst.flatMap((entry) => entry[field] ?? []);
    if (value === undefined) return [];
    const change = previous === undefined ? null : Math.round((value - previous) * 100) / 100;
    return [{ field, value, change }];
  });
}

export const latestMeasures = (newestFirst: Measurement[]) =>
  latestValues(measureFields, newestFirst);
