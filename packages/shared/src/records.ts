import type { WorkoutSet } from './workout.ts';

const LB = 0.45359237;

/** Вес подхода в килограммах вместе с добавкой; повторяет формулу вычисляемой колонки в базе. */
export function setKg({ weight, unit, extraWeight, extraUnit }: WorkoutSet): number | null {
  if (weight === null && extraWeight === null) return null;
  const total =
    (weight ?? 0) * (unit === 'lbs' ? LB : 1) + (extraWeight ?? 0) * (extraUnit === 'lbs' ? LB : 1);
  return Math.round(total * 100) / 100;
}

/** Расчётный максимум на один повтор по Эпли. Дальше 12 повторов формула врёт. */
export function estimateOneRm(kg: number, reps: number): number | null {
  if (reps < 1 || reps > 12) return null;
  return reps === 1 ? kg : Math.round(kg * (1 + reps / 30) * 100) / 100;
}

/** Подход, который идёт в рекорды и объём: подтверждённый, не разминочный, с повторами. */
export const counts = (set: WorkoutSet) => set.done && !set.warmup && (set.reps ?? 0) >= 1;

export const recordKinds = ['weight', 'oneRm'] as const;
export type RecordKind = (typeof recordKinds)[number];

/** Лучшее, что было сделано в упражнении. `null`, если с весом его не делали. */
export type Best = Record<RecordKind, number | null>;

export type Achieved = { kind: RecordKind; value: number; set: WorkoutSet };

function top(sets: WorkoutSet[], kind: RecordKind): Achieved | null {
  let found: Achieved | null = null;
  for (const set of sets.filter(counts)) {
    const kg = setKg(set);
    if (!kg) continue;
    const value = kind === 'weight' ? kg : estimateOneRm(kg, set.reps!);
    if (value !== null && value > (found?.value ?? 0)) found = { kind, value, set };
  }
  return found;
}

const higher = (a: number | null, b: number | null) =>
  a === null ? b : b === null ? a : Math.max(a, b);

export function addToBest(best: Best | undefined, sets: WorkoutSet[]): Best {
  return {
    weight: higher(best?.weight ?? null, top(sets, 'weight')?.value ?? null),
    oneRm: higher(best?.oneRm ?? null, top(sets, 'oneRm')?.value ?? null),
  };
}

/** Что из сделанного побило прежнее. Первое выполнение упражнения рекордом не считается. */
export function newRecords(best: Best | undefined, sets: WorkoutSet[]) {
  return recordKinds.flatMap((kind) => {
    const previous = best?.[kind] ?? null;
    const achieved = top(sets, kind);
    return previous !== null && achieved && achieved.value > previous
      ? [{ ...achieved, previous }]
      : [];
  });
}
