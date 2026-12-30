import {
  weightUnitSchema,
  workoutInputSchema,
  workoutKindSchema,
  type Exercise,
  type Plan,
  type Workout,
  type WorkoutInput,
  type WorkoutKind,
  type WorkoutSet,
} from '@pumpass/shared';
import { z } from 'zod';

/** Черновик редактора: числа в нём — строки, как их набирают. */
const draftSetSchema = z.object({
  weight: z.string(),
  unit: weightUnitSchema,
  extraWeight: z.number().nullable(),
  extraUnit: weightUnitSchema.nullable(),
  reps: z.string(),
  /** `null` у обычных подходов, у кардио и планки вместо повторов идёт время. */
  time: z.object({ value: z.string(), unit: z.enum(['min', 's']) }).nullable(),
  side: z.enum(['each', 'left', 'right']).nullable(),
  warmup: z.boolean(),
  done: z.boolean(),
  note: z.string().nullable(),
});
export type DraftSet = z.infer<typeof draftSetSchema>;

const draftExerciseSchema = z.object({
  /** Различает карточки: одно упражнение может стоять дважды. */
  key: z.string(),
  exerciseId: z.string(),
  name: z.string(),
  skipped: z.boolean(),
  note: z.string(),
  /** Заметка из прошлого раза, только для подсказки. */
  lastNote: z.string().nullable(),
  sets: z.array(draftSetSchema),
});
export type DraftExercise = z.infer<typeof draftExerciseSchema>;

export const draftSchema = z.object({
  date: z.string(),
  kind: workoutKindSchema,
  title: z.string(),
  note: z.string(),
  /** Пустая строка — зал не указан. Так же читаются черновики, начатые до залов. */
  gym: z.string().default(''),
  exercises: z.array(draftExerciseSchema),
});
export type Draft = z.infer<typeof draftSchema>;

// Черновик переживает перезагрузку, поэтому счётчик с нуля давал бы совпадения.
const nextKey = () => Math.random().toString(36).slice(2, 10);

const text = (value: number | null) => (value === null ? '' : String(value));

function draftSet({ weight, reps, durationSec, ...set }: WorkoutSet): DraftSet {
  const minutes = durationSec !== null && durationSec >= 60 && durationSec % 60 === 0;
  return {
    ...set,
    weight: text(weight),
    reps: text(reps),
    time:
      durationSec === null
        ? null
        : { value: text(minutes ? durationSec / 60 : durationSec), unit: minutes ? 'min' : 's' },
  };
}

export function toDraft(
  workout: Pick<Workout, 'date' | 'kind' | 'title' | 'note' | 'gym' | 'exercises'>,
): Draft {
  return {
    date: workout.date,
    kind: workout.kind,
    title: workout.title ?? '',
    note: workout.note ?? '',
    gym: workout.gym ?? '',
    exercises: workout.exercises.map((entry) => ({
      key: nextKey(),
      exerciseId: entry.exerciseId,
      name: entry.name,
      skipped: entry.skipped,
      note: entry.note ?? '',
      lastNote: null,
      sets: entry.sets.map(draftSet),
    })),
  };
}

/** Новый подход повторяет предыдущий, но ждёт подтверждения. */
export function newSet(previous?: DraftSet, cardio = false): DraftSet {
  if (previous) return { ...previous, done: false, note: null };
  return {
    weight: '',
    unit: 'kg',
    extraWeight: null,
    extraUnit: null,
    reps: '',
    time: cardio ? { value: '', unit: 'min' } : null,
    side: null,
    warmup: false,
    done: false,
    note: null,
  };
}

export const newExercise = (exercise: Pick<Exercise, 'id' | 'name' | 'muscle'>): DraftExercise => ({
  key: nextKey(),
  exerciseId: exercise.id,
  name: exercise.name,
  skipped: false,
  note: '',
  lastNote: null,
  sets: [newSet(undefined, exercise.muscle === 'cardio')],
});

/** Упражнение с цифрами из прошлого раза: из образца, а если там пусто — последний результат. */
export function plannedExercise(
  plan: Pick<Plan, 'last'>,
  exercise: Exercise,
  sets: WorkoutSet[] = [],
  lastNote: string | null = null,
): DraftExercise {
  const known = sets.length ? sets : (plan.last[exercise.id]?.sets ?? []);
  const blank = newExercise(exercise);
  return { ...blank, lastNote, sets: known.length ? known.map(draftSet) : blank.sets };
}

/** Новая тренировка по прошлой такого же типа: тот же порядок, цифры ждут подтверждения. */
export function startDraft(plan: Plan, kind: WorkoutKind, date: string): Draft {
  const exercises = (plan.templates[kind]?.exercises ?? []).flatMap((entry) => {
    const exercise = plan.exercises.find((item) => item.id === entry.exerciseId);
    return exercise ? [plannedExercise(plan, exercise, entry.sets, entry.note)] : [];
  });
  return { date, kind, title: '', note: '', gym: plan.lastGym?.name ?? '', exercises };
}

/** Переставляет элемент с одного места на другое; за края не выносит. */
export function moveTo<T>(list: T[], from: number, to: number): T[] {
  const target = Math.max(0, Math.min(to, list.length - 1));
  if (target === from) return list;
  const copy = [...list];
  copy.splice(target, 0, ...copy.splice(from, 1));
  return copy;
}

/** `undefined`, если набрано не число. На русской клавиатуре вместо точки запятая. */
function number(value: string): number | null | undefined {
  const trimmed = value.trim().replace(',', '.');
  if (!trimmed) return null;
  const parsed = Number(trimmed);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : undefined;
}

export function fromDraft(draft: Draft): { input: WorkoutInput } | { error: string } {
  if (!draft.date) return { error: 'Pick a date.' };

  const exercises = [];
  for (const entry of draft.exercises) {
    const sets: WorkoutSet[] = [];
    for (const { weight, reps, time, ...set } of entry.sets) {
      const parsed = [number(weight), number(reps), number(time?.value ?? '')] as const;
      const [kilos, count, amount] = parsed;
      if (kilos === undefined || count === undefined || amount === undefined) {
        return { error: `Check the numbers in ${entry.name}.` };
      }
      const seconds = amount === null ? null : Math.round(amount * (time?.unit === 'min' ? 60 : 1));
      sets.push({ ...set, weight: kilos, reps: count, durationSec: seconds });
    }
    exercises.push({
      exerciseId: entry.exerciseId,
      skipped: entry.skipped,
      note: entry.note.trim() || null,
      sets,
    });
  }

  const result = workoutInputSchema.safeParse({
    date: draft.date,
    kind: draft.kind,
    title: draft.title.trim() || null,
    note: draft.note.trim() || null,
    gym: draft.gym.trim() || null,
    exercises,
  });
  return result.success ? { input: result.data } : { error: 'Some value is too long or too big.' };
}

/**
 * Что сохранить, когда тренировка закончена: только отмеченные подходы. Упражнение без них
 * считается пропущенным, чтобы цифры из прошлого раза не выдавали себя за настоящие.
 */
export function finishDraft(
  draft: Draft,
): { input: WorkoutInput; unconfirmed: number } | { error: string } {
  let unconfirmed = 0;
  const exercises = draft.exercises.map((entry) => {
    const sets = entry.skipped ? [] : entry.sets.filter((set) => set.done);
    if (!entry.skipped) unconfirmed += entry.sets.length - sets.length;
    return { ...entry, sets, skipped: sets.length === 0 };
  });

  const empty = exercises.find((entry) =>
    entry.sets.some((set) => !set.reps.trim() && !set.time?.value.trim()),
  );
  if (empty) return { error: `Add reps to the ticked sets in ${empty.name}.` };
  if (exercises.every((entry) => entry.skipped)) return { error: 'Tick at least one set.' };

  const result = fromDraft({ ...draft, exercises });
  return 'error' in result ? result : { ...result, unconfirmed };
}
