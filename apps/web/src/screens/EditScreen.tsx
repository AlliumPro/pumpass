import type { Plan, Workout, WorkoutInput } from '@pumpass/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { deleteWorkout, getWorkout, saveWorkout } from '../api.ts';
import { fromDraft, toDraft, type Draft } from '../draft.ts';
import { usePlan } from '../plan.ts';
import { goBack, navigate } from '../router.ts';
import { Button } from '../ui/Button.tsx';
import { Card } from '../ui/Card.tsx';
import { kindList, kinds } from '../ui/kinds.ts';
import { BackButton, Page, Pending } from '../ui/Page.tsx';
import { ExerciseList } from './ExerciseList.tsx';
import { GymField } from './GymField.tsx';

const field = 'w-full rounded-control border-2 border-line bg-card px-3 text-lg';
const action = 'min-h-12 flex-1 rounded-control border-2 border-line font-bold disabled:opacity-40';

function Editor({ workout, plan }: { workout: Workout; plan: Plan }) {
  const client = useQueryClient();
  const [draft, setDraft] = useState<Draft>(() => toDraft(workout));
  const [problem, setProblem] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const back = `/workouts/${workout.id}`;

  const update = (patch: Partial<Draft>) => setDraft((current) => ({ ...current, ...patch }));

  const save = useMutation({
    mutationFn: (input: WorkoutInput) => saveWorkout(workout.id, input),
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: ['workouts'] });
      await client.invalidateQueries({ queryKey: ['workout', workout.id] });
      void client.invalidateQueries({ queryKey: ['plan'] });
      goBack(back);
    },
  });
  const remove = useMutation({
    mutationFn: () => deleteWorkout(workout.id),
    onSuccess: async () => {
      client.removeQueries({ queryKey: ['workout', workout.id] });
      await client.invalidateQueries({ queryKey: ['workouts'] });
      void client.invalidateQueries({ queryKey: ['plan'] });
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

      <GymField value={draft.gym} gyms={plan.gyms} onChange={(gym) => update({ gym })} />

      <ExerciseList
        exercises={draft.exercises}
        plan={plan}
        onChange={(exercises) => update({ exercises })}
      />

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
    </>
  );
}

export function EditScreen({ id, userId }: { id: string; userId: string }) {
  const query = useQuery({ queryKey: ['workout', id], queryFn: () => getWorkout(id) });
  const { plan, error, refetch } = usePlan(userId);

  return (
    <Page>
      <BackButton to={`/workouts/${id}`} label="Back" />
      {query.data && plan ? (
        <Editor key={id} workout={query.data} plan={plan} />
      ) : (
        <Pending
          error={query.error ?? error}
          retry={() => {
            void query.refetch();
            refetch();
          }}
        />
      )}
    </Page>
  );
}
