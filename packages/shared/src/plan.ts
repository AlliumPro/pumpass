import { z } from 'zod';
import { addToBest, newRecords, type Achieved } from './records.ts';
import {
  exerciseSchema,
  workoutKindSchema,
  workoutSetSchema,
  type WorkoutInput,
  type WorkoutKind,
  type WorkoutSet,
} from './workout.ts';

const sets = z.array(workoutSetSchema);

const templateSchema = z.object({
  date: z.iso.date(),
  exercises: z.array(
    z.object({
      exerciseId: z.uuid(),
      note: z.string().nullable(),
      /** Подтверждённые в тот раз подходы; у пропущенного упражнения их нет. */
      sets,
    }),
  ),
});

const bests = z.record(
  z.uuid(),
  z.object({ weight: z.number().nullable(), oneRm: z.number().nullable() }),
);

/**
 * Всё, что нужно, чтобы начать тренировку без сети: справочник, шаблон по каждому типу и последний
 * настоящий результат каждого упражнения.
 */
export const planSchema = z.object({
  exercises: z.array(exerciseSchema),
  templates: z.partialRecord(workoutKindSchema, templateSchema),
  last: z.record(z.uuid(), z.object({ date: z.iso.date(), sets })),
  /** Лучшее за всё время: с ним сравнивается новая тренировка, даже без сети. */
  best: bests.default({}),
  /** То же по каждому залу: веса на тренажёрах разных залов несравнимы. */
  gymBest: z.record(z.string(), bests).default({}),
  gyms: z.array(z.string()).default([]),
  /** Где тренировались в последний раз: этот зал подставляется в новую тренировку. */
  lastGym: z.object({ name: z.string(), date: z.iso.date() }).nullable().default(null),
});
export type Plan = z.infer<typeof planSchema>;
export type History = Pick<Plan, 'templates' | 'last' | 'best' | 'gymBest' | 'gyms' | 'lastGym'>;

export const emptyHistory: History = {
  templates: {},
  last: {},
  best: {},
  gymBest: {},
  gyms: [],
  lastGym: null,
};

type Finished = Pick<WorkoutInput, 'date' | 'kind' | 'gym' | 'exercises'>;

/** Подтверждённые подходы по упражнениям; одно упражнение могло стоять дважды. */
function confirmed({ exercises }: Pick<Finished, 'exercises'>) {
  const result = new Map<string, WorkoutSet[]>();
  for (const entry of exercises) {
    const done = entry.skipped ? [] : entry.sets.filter((set) => set.done);
    if (!done.length) continue;
    result.set(entry.exerciseId, [...(result.get(entry.exerciseId) ?? []), ...done]);
  }
  return result;
}

/** Учитывает одну тренировку. Более старая не перебивает более новую. */
export function applyWorkout(history: History, workout: Finished): History {
  const { date, kind, gym, exercises } = workout;
  const entries = exercises.map((entry) => ({
    exerciseId: entry.exerciseId,
    note: entry.note,
    // Цифры из прошлого раза ждут подтверждения заново, заметки к подходам не переносятся.
    sets: entry.skipped
      ? []
      : entry.sets.filter((set) => set.done).map((set) => ({ ...set, done: false, note: null })),
  }));
  // Тренировка без единого подтверждённого подхода образцом не служит.
  if (!entries.some((entry) => entry.sets.length)) return history;

  const templates = { ...history.templates };
  if (date >= (templates[kind]?.date ?? '')) templates[kind] = { date, exercises: entries };

  const last = { ...history.last };
  const best = { ...history.best };
  const here = { ...(gym ? history.gymBest[gym] : {}) };
  for (const [exerciseId, done] of confirmed(workout)) {
    best[exerciseId] = addToBest(best[exerciseId], done);
    here[exerciseId] = addToBest(here[exerciseId], done);
  }
  const gymBest = gym ? { ...history.gymBest, [gym]: here } : history.gymBest;
  const gyms = gym && !history.gyms.includes(gym) ? [...history.gyms, gym] : history.gyms;
  const lastGym =
    gym && date >= (history.lastGym?.date ?? '') ? { name: gym, date } : history.lastGym;
  for (const entry of entries) {
    if (entry.sets.length && date >= (last[entry.exerciseId]?.date ?? '')) {
      last[entry.exerciseId] = { date, sets: entry.sets };
    }
  }
  return { templates, last, best, gymBest, gyms, lastGym };
}

const rotation: WorkoutKind[] = ['push', 'pull', 'leg'];

/** Из Push, Pull и Leg предлагается тот, что дольше всех не делали. */
export function suggestKind({ templates }: Pick<Plan, 'templates'>): WorkoutKind {
  const lastDone = (kind: WorkoutKind) => templates[kind]?.date ?? '';
  return rotation.reduce((oldest, kind) => (lastDone(kind) < lastDone(oldest) ? kind : oldest));
}

export type ExerciseRecords = {
  exerciseId: string;
  /** `null` — рекорд за всё время, иначе только для этого зала. */
  gym: string | null;
  records: (Achieved & { previous: number })[];
};

/** Что побила законченная тренировка: по одной записи на упражнение, чтобы салют был один. */
export function workoutRecords(
  history: Pick<History, 'best' | 'gymBest'>,
  workout: Pick<Finished, 'gym' | 'exercises'>,
): ExerciseRecords[] {
  const { gym } = workout;
  return [...confirmed(workout)].flatMap(([exerciseId, sets]) => {
    const ever = newRecords(history.best[exerciseId], sets);
    if (ever.length) return [{ exerciseId, gym: null, records: ever }];
    const here = gym ? newRecords(history.gymBest[gym]?.[exerciseId], sets) : [];
    return here.length ? [{ exerciseId, gym, records: here }] : [];
  });
}
