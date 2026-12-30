import { z } from 'zod';
import { addToBest } from './records.ts';
import {
  exerciseSchema,
  workoutKindSchema,
  workoutSetSchema,
  type WorkoutInput,
  type WorkoutKind,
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

/**
 * Всё, что нужно, чтобы начать тренировку без сети: справочник, шаблон по каждому типу и последний
 * настоящий результат каждого упражнения.
 */
export const planSchema = z.object({
  exercises: z.array(exerciseSchema),
  templates: z.partialRecord(workoutKindSchema, templateSchema),
  last: z.record(z.uuid(), z.object({ date: z.iso.date(), sets })),
  /** Лучшее за всё время: с ним сравнивается новая тренировка, даже без сети. */
  best: z.record(
    z.uuid(),
    z.object({ weight: z.number().nullable(), oneRm: z.number().nullable() }),
  ),
});
export type Plan = z.infer<typeof planSchema>;
export type History = Pick<Plan, 'templates' | 'last' | 'best'>;

/** Учитывает одну тренировку. Более старая не перебивает более новую. */
export function applyWorkout(
  history: History,
  { date, kind, exercises }: Pick<WorkoutInput, 'date' | 'kind' | 'exercises'>,
): History {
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
  for (const entry of exercises) {
    const done = entry.skipped ? [] : entry.sets.filter((set) => set.done);
    if (done.length) best[entry.exerciseId] = addToBest(best[entry.exerciseId], done);
  }
  for (const entry of entries) {
    if (entry.sets.length && date >= (last[entry.exerciseId]?.date ?? '')) {
      last[entry.exerciseId] = { date, sets: entry.sets };
    }
  }
  return { templates, last, best };
}

const rotation: WorkoutKind[] = ['push', 'pull', 'leg'];

/** Из Push, Pull и Leg предлагается тот, что дольше всех не делали. */
export function suggestKind({ templates }: Pick<Plan, 'templates'>): WorkoutKind {
  const lastDone = (kind: WorkoutKind) => templates[kind]?.date ?? '';
  return rotation.reduce((oldest, kind) => (lastDone(kind) < lastDone(oldest) ? kind : oldest));
}
