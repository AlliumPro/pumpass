import { z } from 'zod';
import { addToBest, counts, newRecords, setKg, type Best, type RecordKind } from './records.ts';
import {
  workoutKindSchema,
  workoutSetSchema,
  type WorkoutKind,
  type WorkoutSet,
} from './workout.ts';

/** Вся история одним списком, от старых тренировок к новым; в подходах только подтверждённые. */
export const logSchema = z.array(
  z.object({
    id: z.uuid(),
    date: z.iso.date(),
    kind: workoutKindSchema,
    gym: z.string().nullable(),
    exercises: z.array(z.object({ exerciseId: z.uuid(), sets: z.array(workoutSetSchema) })),
  }),
);
export type Log = z.infer<typeof logSchema>;
export type LogWorkout = Log[number];

/** Одно упражнение могло стоять в тренировке дважды: для расчётов это одно и то же. */
function setsByExercise({ exercises }: LogWorkout) {
  const sets = new Map<string, WorkoutSet[]>();
  for (const entry of exercises) {
    sets.set(entry.exerciseId, [...(sets.get(entry.exerciseId) ?? []), ...entry.sets]);
  }
  return sets;
}

const volume = (sets: WorkoutSet[]) =>
  sets.filter(counts).reduce((sum, set) => sum + (setKg(set) ?? 0) * set.reps!, 0);

export type RecordEvent = {
  workoutId: string;
  date: string;
  exerciseId: string;
  kind: RecordKind;
  value: number;
  previous: number;
  set: WorkoutSet;
};

/** Все побитые рекорды по порядку. Считать нужно по всей истории, а не по выбранному периоду. */
export function recordEvents(log: Log): RecordEvent[] {
  const best = new Map<string, Best>();
  const events: RecordEvent[] = [];
  for (const workout of log) {
    for (const [exerciseId, sets] of setsByExercise(workout)) {
      for (const record of newRecords(best.get(exerciseId), sets)) {
        events.push({ workoutId: workout.id, date: workout.date, exerciseId, ...record });
      }
      if (sets.length) best.set(exerciseId, addToBest(best.get(exerciseId), sets));
    }
  }
  return events;
}

export type MonthStats = { month: string; workouts: number; volumeKg: number };

export type Summary = {
  workouts: number;
  sets: number;
  volumeKg: number;
  byKind: Record<WorkoutKind, number>;
  /** Все месяцы подряд, включая пустые. */
  byMonth: MonthStats[];
};

const nextMonth = (month: string) => {
  const [year = 0, number = 0] = month.split('-').map(Number);
  return number === 12 ? `${year + 1}-01` : `${year}-${String(number + 1).padStart(2, '0')}`;
};

/** Итоги за период. `from` и `to` — месяцы «ГГГГ-ММ», между которыми показывать динамику. */
export function summarize(log: Log, from: string, to: string): Summary {
  const months = new Map<string, MonthStats>();
  for (let month = from; month <= to; month = nextMonth(month)) {
    months.set(month, { month, workouts: 0, volumeKg: 0 });
  }
  const summary: Summary = {
    workouts: 0,
    sets: 0,
    volumeKg: 0,
    byKind: { push: 0, pull: 0, leg: 0, upper: 0, lower: 0 },
    byMonth: [],
  };

  for (const workout of log) {
    const month = months.get(workout.date.slice(0, 7));
    if (!month) continue;
    const sets = workout.exercises.flatMap((entry) => entry.sets);
    const lifted = volume(sets);
    summary.workouts += 1;
    summary.sets += sets.length;
    summary.volumeKg += lifted;
    summary.byKind[workout.kind] += 1;
    month.workouts += 1;
    month.volumeKg += lifted;
  }
  summary.byMonth = [...months.values()];
  return summary;
}

export type ExercisePoint = {
  workoutId: string;
  date: string;
  weight: number | null;
  oneRm: number | null;
  sets: WorkoutSet[];
};

/** Как менялось упражнение: по точке на тренировку. */
export function exerciseSeries(log: Log, exerciseId: string): ExercisePoint[] {
  return log.flatMap((workout) => {
    const sets = setsByExercise(workout).get(exerciseId);
    return sets?.length
      ? [{ workoutId: workout.id, date: workout.date, ...addToBest(undefined, sets), sets }]
      : [];
  });
}
