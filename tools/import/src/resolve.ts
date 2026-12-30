import { exerciseNameKey } from '@pumpass/shared';
import { z } from 'zod';
import { catalogExercises } from '../../../apps/api/src/db/catalog/exercises.ts';
import { muscleGroup } from '../../../apps/api/src/db/schema/catalog.ts';
import {
  measurementFields,
  type ParsedData,
  type ParsedExercise,
  type ParsedWorkout,
  type TypeSlug,
} from './types.ts';

const muscle = z.enum(muscleGroup.enumValues);
export type Muscle = z.infer<typeof muscle>;

/** Личный словарь: лежит рядом с отчётом и в репозиторий не попадает. */
export const mappingSchema = z.object({
  newExercises: z.record(z.string(), muscle).default({}),
  /** Название из поста → упражнение; `null` — это не упражнение. */
  names: z
    .record(
      z.string(),
      z.union([z.string(), z.object({ to: z.string(), note: z.string() }), z.null()]),
    )
    .default({}),
  doubtful: z.array(z.string()).default([]),
  /** Свои названия обхватов в замерах, строчными буквами. */
  measurementLabels: z.record(z.string(), z.enum(measurementFields)).default({}),
  /** Залы по датам начала занятий. */
  gyms: z.array(z.object({ name: z.string(), from: z.iso.date() })).default([]),
});

export type Mapping = z.infer<typeof mappingSchema>;

export type ResolvedExercise = ParsedExercise & {
  exercise: string;
  muscle: Muscle;
  /** Нет в общем справочнике, создаётся у пользователя. */
  custom: boolean;
};

export type ResolvedWorkout = Omit<ParsedWorkout, 'type' | 'exercises'> & {
  type: TypeSlug;
  gym: string | null;
  reviewReason: string | null;
  exercises: ResolvedExercise[];
};

export type NameUse = { name: string; exercise: string; count: number; custom: boolean };

export type Resolved = Omit<ParsedData, 'workouts'> & {
  workouts: ResolvedWorkout[];
  names: NameUse[];
  unresolved: { name: string; count: number }[];
  gyms: string[];
};

const catalog = new Map(
  catalogExercises.flatMap((entry) =>
    [entry.name, ...(entry.aliases ?? [])].map((name) => [exerciseNameKey(name), entry] as const),
  ),
);

function createMatcher(mapping: Mapping) {
  const names = new Map(
    Object.entries(mapping.names).map(([name, target]) => [exerciseNameKey(name), target]),
  );
  const added = new Map(
    Object.entries(mapping.newExercises).map(([name, group]) => [
      exerciseNameKey(name),
      { name, muscle: group },
    ]),
  );

  const find = (key: string) => {
    const mapped = names.get(key);
    if (mapped === null) return 'ignore' as const;
    const to = typeof mapped === 'string' ? mapped : mapped?.to;
    const targetKey = to ? exerciseNameKey(to) : key;
    const known = catalog.get(targetKey);
    const entry = known ?? added.get(targetKey);
    if (!entry) return null;
    return {
      exercise: entry.name,
      muscle: entry.muscle,
      custom: !known,
      note: typeof mapped === 'object' ? mapped.note : null,
    };
  };

  return (raw: string) => {
    const exact = find(exerciseNameKey(raw));
    if (exact) return exact;

    // «(черная ручка)», «(в отказ)» — уточнение, а не другое упражнение.
    const extra = [...raw.matchAll(/\(([^)]*)\)?/g)].map((match) => match[1]!.trim());
    if (!extra.length) return null;
    const bare = find(exerciseNameKey(raw.replace(/\([^)]*\)?/g, ' ')));
    if (!bare || bare === 'ignore') return bare;
    return { ...bare, note: [bare.note, ...extra].filter(Boolean).join(' · ') };
  };
}

const legs: Muscle[] = ['quads', 'hamstrings', 'glutes', 'hips', 'calves'];
const pushing: Muscle[] = ['chest', 'shoulders', 'triceps'];
const pulling: Muscle[] = ['back', 'biceps', 'forearms'];

/** Тип старых тренировок «по мышцам»: по тому, на что пришлось больше подходов. */
export function typeByMuscles(exercises: ResolvedExercise[]): TypeSlug {
  const done = exercises.filter((exercise) => !exercise.skipped);
  const counted = done.length ? done : exercises;
  const sets = (groups: Muscle[]) =>
    counted
      .filter((exercise) => groups.includes(exercise.muscle))
      .reduce((total, exercise) => total + Math.max(exercise.sets.length, 1), 0);
  const [leg, push, pull] = [sets(legs), sets(pushing), sets(pulling)];

  if (leg > push + pull) return 'leg';
  if (push + pull === 0) return 'upper';
  if (push / (push + pull) >= 0.75) return 'push';
  if (pull / (push + pull) >= 0.75) return 'pull';
  return 'upper';
}

const reasons: Partial<
  Record<ParsedWorkout['issues'][number]['code'], (w: ParsedWorkout, detail: string) => string>
> = {
  duplicate: (_, date) => `Same exercises and numbers as ${date}`,
  'same-date': (_, date) => `Two workouts on ${date}`,
  'date-order': (_, date) => `Out of order: posted after the workout of ${date}`,
  'date-mismatch': (workout, posted) => `Dated ${workout.date} but posted on ${posted}`,
  'skip-after-sets': (_, name) => `Numbers written above a skip: ${name}`,
  'orphan-line': (_, line) => `Line outside any exercise: ${line}`,
};

export function resolve(data: ParsedData, mapping: Mapping): Resolved {
  const match = createMatcher(mapping);
  const uses = new Map<string, NameUse>();
  const unresolved = new Map<string, { name: string; count: number }>();
  const gyms = [...mapping.gyms].sort((a, b) => a.from.localeCompare(b.from));

  const workouts = data.workouts.map((workout): ResolvedWorkout => {
    const exercises: ResolvedExercise[] = [];
    for (const exercise of workout.exercises) {
      const key = exerciseNameKey(exercise.name);
      const found = match(exercise.name);
      if (found === 'ignore') {
        if (!exercise.skipped) {
          throw new Error(`Под «${exercise.name}» есть подходы, его нельзя отбросить`);
        }
        continue;
      }
      if (!found) {
        const entry = unresolved.get(key) ?? { name: exercise.name, count: 0 };
        unresolved.set(key, { ...entry, count: entry.count + 1 });
        continue;
      }
      const use = uses.get(key) ?? { name: exercise.name, ...found, count: 0 };
      uses.set(key, { ...use, count: use.count + 1 });
      exercises.push({
        ...exercise,
        exercise: found.exercise,
        muscle: found.muscle,
        custom: found.custom,
        note: [found.note, exercise.note].filter(Boolean).join(' · ') || null,
      });
    }

    const reason = workout.issues
      .flatMap((issue) => reasons[issue.code]?.(workout, issue.detail) ?? [])
      .join('; ');

    return {
      ...workout,
      type: workout.type ?? typeByMuscles(exercises),
      gym: gyms.findLast((gym) => gym.from <= workout.date)?.name ?? null,
      reviewReason: reason || null,
      exercises,
    };
  });

  return {
    ...data,
    workouts,
    names: [...uses.values()].sort((a, b) => a.exercise.localeCompare(b.exercise)),
    unresolved: [...unresolved.values()],
    gyms: gyms.map((gym) => gym.name),
  };
}
