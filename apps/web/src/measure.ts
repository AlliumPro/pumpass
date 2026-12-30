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

export type Latest = { field: MeasureField; value: number; change: number | null };

/** Последнее значение каждого замера и на сколько оно отличается от предыдущего. */
export function latestMeasures(newestFirst: Measurement[]): Latest[] {
  return measureFields.flatMap((field) => {
    const [value, previous] = newestFirst.flatMap((entry) => entry[field] ?? []);
    if (value === undefined) return [];
    const change = previous === undefined ? null : Math.round((value - previous) * 100) / 100;
    return [{ field, value, change }];
  });
}
