import {
  workoutInputSchema,
  type Exercise,
  type Workout,
  type WorkoutInput,
  type WorkoutKind,
  type WorkoutSet,
} from '@pumpass/shared';

/** Черновик редактора: числа в нём — строки, как их набирают. */
export type DraftSet = Omit<WorkoutSet, 'weight' | 'reps' | 'durationSec'> & {
  weight: string;
  reps: string;
  /** `null` у обычных подходов, у кардио и планки вместо повторов идёт время. */
  time: { value: string; unit: 'min' | 's' } | null;
};

export type DraftExercise = {
  key: number;
  exerciseId: string;
  name: string;
  skipped: boolean;
  note: string;
  sets: DraftSet[];
};

export type Draft = {
  date: string;
  kind: WorkoutKind;
  title: string;
  note: string;
  exercises: DraftExercise[];
};

let lastKey = 0;
const nextKey = () => (lastKey += 1);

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

export function toDraft(workout: Workout): Draft {
  return {
    date: workout.date,
    kind: workout.kind,
    title: workout.title ?? '',
    note: workout.note ?? '',
    exercises: workout.exercises.map((entry) => ({
      key: nextKey(),
      exerciseId: entry.exerciseId,
      name: entry.name,
      skipped: entry.skipped,
      note: entry.note ?? '',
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

export const newExercise = (exercise: Exercise): DraftExercise => ({
  key: nextKey(),
  exerciseId: exercise.id,
  name: exercise.name,
  skipped: false,
  note: '',
  sets: [newSet(undefined, exercise.muscle === 'cardio')],
});

export function move<T>(list: T[], index: number, step: -1 | 1): T[] {
  const target = index + step;
  if (target < 0 || target >= list.length) return list;
  const copy = [...list];
  [copy[index], copy[target]] = [copy[target]!, copy[index]!];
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
    exercises,
  });
  return result.success ? { input: result.data } : { error: 'Some value is too long or too big.' };
}
