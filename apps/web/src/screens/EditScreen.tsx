import type { Workout, WorkoutInput } from '@pumpass/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { deleteWorkout, getWorkout, saveWorkout } from '../api.ts';
import {
  fromDraft,
  move,
  newExercise,
  newSet,
  toDraft,
  type Draft,
  type DraftExercise,
} from '../draft.ts';
import { goBack, navigate } from '../router.ts';
import { Button } from '../ui/Button.tsx';
import { Card } from '../ui/Card.tsx';
import { kindList, kinds } from '../ui/kinds.ts';
import { BackButton, Page, Pending } from '../ui/Page.tsx';
import { ExercisePicker } from './ExercisePicker.tsx';
import { SetEditor } from './SetEditor.tsx';

const field = 'w-full rounded-control border-2 border-line bg-card px-3 text-lg';
const action = 'min-h-12 flex-1 rounded-control border-2 border-line font-bold disabled:opacity-40';

type EntryProps = {
  entry: DraftExercise;
  first: boolean;
  last: boolean;
  onChange: (entry: DraftExercise) => void;
  onMove: (step: -1 | 1) => void;
  onRemove: () => void;
  onReplace: () => void;
};

function ExerciseEditor({ entry, first, last, onChange, ...actions }: EntryProps) {
  return (
    <Card className="flex flex-col gap-2">
      <button
        type="button"
        onClick={actions.onReplace}
        aria-label={`Replace ${entry.name}`}
        className="flex min-h-12 items-center justify-between gap-3 text-left"
      >
        <span
          className={`font-display text-3xl leading-tight font-bold uppercase ${entry.skipped ? 'text-muted' : ''}`}
        >
          {entry.name}
        </span>
        <span className="shrink-0 text-sm font-bold text-muted">Replace</span>
      </button>

      <div className="flex gap-1.5">
        <button
          type="button"
          disabled={first}
          onClick={() => actions.onMove(-1)}
          className={action}
        >
          Up
        </button>
        <button type="button" disabled={last} onClick={() => actions.onMove(1)} className={action}>
          Down
        </button>
        <button
          type="button"
          aria-pressed={entry.skipped}
          onClick={() => onChange({ ...entry, skipped: !entry.skipped })}
          className={`${action} ${entry.skipped ? 'bg-ink text-bg' : ''}`}
        >
          Skip
        </button>
        <button type="button" onClick={actions.onRemove} className={action}>
          Remove
        </button>
      </div>

      <input
        value={entry.note}
        onChange={(event) => onChange({ ...entry, note: event.target.value })}
        placeholder="Note"
        aria-label={`Note for ${entry.name}`}
        className="h-12 w-full rounded-control border-2 border-line bg-card px-3"
      />

      {entry.skipped ? (
        <p className="text-muted">Skipped exercises don’t count.</p>
      ) : (
        <>
          <ol>
            {entry.sets.map((set, index) => (
              <SetEditor
                key={index}
                number={index + 1}
                set={set}
                onChange={(next) => onChange({ ...entry, sets: entry.sets.with(index, next) })}
              />
            ))}
          </ol>
          <div className="flex gap-1.5">
            <button
              type="button"
              onClick={() =>
                onChange({ ...entry, sets: [...entry.sets, newSet(entry.sets.at(-1))] })
              }
              className={action}
            >
              Add set
            </button>
            <button
              type="button"
              disabled={!entry.sets.length}
              onClick={() => onChange({ ...entry, sets: entry.sets.slice(0, -1) })}
              className={action}
            >
              Remove last set
            </button>
          </div>
        </>
      )}
    </Card>
  );
}

function Editor({ workout }: { workout: Workout }) {
  const client = useQueryClient();
  const [draft, setDraft] = useState<Draft>(() => toDraft(workout));
  const [picking, setPicking] = useState<{ replace: number | null } | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const back = `/workouts/${workout.id}`;

  const update = (patch: Partial<Draft>) => setDraft((current) => ({ ...current, ...patch }));
  const setExercises = (exercises: DraftExercise[]) => update({ exercises });

  const save = useMutation({
    mutationFn: (input: WorkoutInput) => saveWorkout(workout.id, input),
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: ['workouts'] });
      await client.invalidateQueries({ queryKey: ['workout', workout.id] });
      goBack(back);
    },
  });
  const remove = useMutation({
    mutationFn: () => deleteWorkout(workout.id),
    onSuccess: async () => {
      client.removeQueries({ queryKey: ['workout', workout.id] });
      await client.invalidateQueries({ queryKey: ['workouts'] });
      navigate('/', { replace: true });
    },
  });

  const submit = () => {
    const result = fromDraft(draft);
    if ('error' in result) return setProblem(result.error);
    setProblem(null);
    save.mutate(result.input);
  };

  const failure =
    problem ??
    (save.isError ? 'Could not save. Check your connection and try again.' : null) ??
    (remove.isError ? 'Could not delete. Try again.' : null);

  return (
    <>
      <h1 className="font-display text-5xl leading-none font-black uppercase">Edit workout</h1>

      <input
        type="date"
        value={draft.date}
        onChange={(event) => update({ date: event.target.value })}
        aria-label="Date"
        className={`${field} h-13`}
      />
      <div role="group" aria-label="Workout type" className="grid grid-cols-5 gap-1.5">
        {kindList.map((kind) => (
          <button
            key={kind}
            type="button"
            aria-pressed={draft.kind === kind}
            onClick={() => update({ kind })}
            className={`min-h-12 rounded-control font-display text-xl font-bold uppercase ${
              draft.kind === kind ? kinds[kind].color : 'border-2 border-line'
            }`}
          >
            {kinds[kind].label}
          </button>
        ))}
      </div>
      <input
        value={draft.title}
        onChange={(event) => update({ title: event.target.value })}
        placeholder="Title"
        aria-label="Title"
        className={`${field} h-13`}
      />
      <textarea
        value={draft.note}
        onChange={(event) => update({ note: event.target.value })}
        placeholder="Workout note"
        aria-label="Workout note"
        rows={2}
        className={`${field} py-2`}
      />

      {draft.exercises.map((entry, index) => (
        <ExerciseEditor
          key={entry.key}
          entry={entry}
          first={index === 0}
          last={index === draft.exercises.length - 1}
          onChange={(next) => setExercises(draft.exercises.with(index, next))}
          onMove={(step) => setExercises(move(draft.exercises, index, step))}
          onRemove={() => setExercises(draft.exercises.filter((item) => item !== entry))}
          onReplace={() => setPicking({ replace: index })}
        />
      ))}
      <Button variant="secondary" onClick={() => setPicking({ replace: null })}>
        Add exercise
      </Button>

      {deleting ? (
        <Card className="flex flex-col gap-2">
          <p className="font-bold">Delete this workout for good?</p>
          <div className="flex gap-1.5">
            <button type="button" onClick={() => setDeleting(false)} className={action}>
              Keep it
            </button>
            <button
              type="button"
              disabled={remove.isPending}
              onClick={() => remove.mutate()}
              className={`${action} border-push bg-push text-on-push`}
            >
              Delete
            </button>
          </div>
        </Card>
      ) : (
        <button
          type="button"
          onClick={() => setDeleting(true)}
          className="min-h-12 font-bold text-muted underline"
        >
          Delete workout
        </button>
      )}

      <footer className="sticky bottom-0 -mx-3 mt-auto flex flex-col gap-2 bg-bg px-3 pt-2 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        {failure && (
          <p role="alert" className="font-bold">
            {failure}
          </p>
        )}
        <div className="flex gap-2">
          <Button variant="secondary" onClick={() => goBack(back)}>
            Cancel
          </Button>
          <Button className="flex-1" disabled={save.isPending} onClick={submit}>
            {save.isPending ? 'Saving…' : 'Save'}
          </Button>
        </div>
      </footer>

      {picking && (
        <ExercisePicker
          title={picking.replace === null ? 'Add exercise' : 'Replace with'}
          onClose={() => setPicking(null)}
          onPick={(exercise) => {
            const added = newExercise(exercise);
            const index = picking.replace;
            // При замене набранные подходы остаются: меняется только название движения.
            setExercises(
              index === null
                ? [...draft.exercises, added]
                : draft.exercises.with(index, {
                    ...draft.exercises[index]!,
                    exerciseId: exercise.id,
                    name: exercise.name,
                  }),
            );
            setPicking(null);
          }}
        />
      )}
    </>
  );
}

export function EditScreen({ id }: { id: string }) {
  const query = useQuery({ queryKey: ['workout', id], queryFn: () => getWorkout(id) });

  return (
    <Page>
      <BackButton to={`/workouts/${id}`} label="Back" />
      {query.data ? (
        <Editor key={id} workout={query.data} />
      ) : (
        <Pending error={query.error} retry={() => void query.refetch()} />
      )}
    </Page>
  );
}
