import type { ExerciseUsage, Muscle } from '@pumpass/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { ApiError, getExerciseUsage, mergeExercise, updateExercise } from '../api.ts';
import { Button } from '../ui/Button.tsx';
import { Card } from '../ui/Card.tsx';
import { Icon } from '../ui/Icon.tsx';
import { muscleList } from '../ui/muscles.ts';
import { BackButton, Page, Pending } from '../ui/Page.tsx';
import { ExercisePicker } from './ExercisePicker.tsx';

const workouts = (count: number) => `${count} ${count === 1 ? 'workout' : 'workouts'}`;

/** После правки справочника названия меняются и в ленте, и в шаблонах. */
function useRefresh() {
  const client = useQueryClient();
  return () => {
    for (const key of ['exercises', 'plan', 'workouts', 'workout']) {
      void client.invalidateQueries({ queryKey: [key] });
    }
  };
}

type EditorProps = {
  exercise: ExerciseUsage;
  all: ExerciseUsage[];
  onDone: () => void;
};

function Editor({ exercise, all, onDone }: EditorProps) {
  const [name, setName] = useState(exercise.name);
  const [muscle, setMuscle] = useState<Muscle>(exercise.muscle);
  const [picking, setPicking] = useState(false);
  const [target, setTarget] = useState<{ id: string; name: string } | null>(null);
  const refresh = useRefresh();
  const done = () => {
    refresh();
    onDone();
  };
  const rename = useMutation({
    mutationFn: () => updateExercise(exercise.id, { name: name.trim(), muscle }),
    onSuccess: done,
  });
  const merge = useMutation({
    mutationFn: (into: string) => mergeExercise(exercise.id, into),
    onSuccess: done,
  });

  return (
    <form
      className="flex flex-col gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        if (name.trim()) rename.mutate();
      }}
    >
      <input
        value={name}
        onChange={(event) => setName(event.target.value)}
        aria-label="Name"
        maxLength={80}
        className="field"
      />
      <select
        value={muscle}
        onChange={(event) => setMuscle(event.target.value as Muscle)}
        aria-label="Muscle group"
        className="field"
      >
        {muscleList.map((item) => (
          <option key={item} value={item}>
            {item}
          </option>
        ))}
      </select>
      {(rename.isError || merge.isError) && (
        <p role="alert" className="font-bold">
          {rename.error instanceof ApiError && rename.error.status === 409
            ? 'This name is already taken. Merge the two instead.'
            : 'Could not save. Check your connection.'}
        </p>
      )}
      <div className="flex gap-2">
        <Button variant="secondary" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" className="flex-1" disabled={!name.trim() || rename.isPending}>
          Save
        </Button>
      </div>

      {target ? (
        <div className="flex flex-col gap-2 border-t border-line pt-2">
          <p role="alert" className="font-bold">
            {exercise.uses
              ? `Move ${workouts(exercise.uses)} from “${exercise.name}” to “${target.name}” and delete “${exercise.name}”?`
              : `Delete “${exercise.name}” and use “${target.name}” instead?`}{' '}
            This can’t be undone.
          </p>
          <div className="flex gap-2">
            <Button variant="secondary" onClick={() => setTarget(null)}>
              Keep both
            </Button>
            <Button
              variant="secondary"
              className="flex-1"
              disabled={merge.isPending}
              onClick={() => merge.mutate(target.id)}
            >
              Merge
            </Button>
          </div>
        </div>
      ) : (
        <Button variant="secondary" onClick={() => setPicking(true)}>
          Merge into another
        </Button>
      )}

      {picking && (
        <ExercisePicker
          title="Merge into"
          exercises={all.filter((item) => item.id !== exercise.id)}
          onClose={() => setPicking(false)}
          onPick={(item) => {
            setTarget(item);
            setPicking(false);
          }}
        />
      )}
    </form>
  );
}

export function ExercisesScreen() {
  const query = useQuery({ queryKey: ['exercises'], queryFn: getExerciseUsage });
  const [open, setOpen] = useState<string | null>(null);
  const own = query.data?.filter((item) => item.own) ?? [];

  return (
    <Page>
      <BackButton to="/profile" label="Profile" />
      <h1 className="font-display text-5xl leading-none font-black uppercase">My exercises</h1>
      <p className="text-muted">
        The ones you added. Rename them, or merge duplicates into one history.
      </p>

      {!query.data && <Pending error={query.error} retry={() => void query.refetch()} />}
      {query.data && !own.length && <p>Nothing added by you yet.</p>}

      {own.map((exercise) => (
        <Card key={exercise.id} className={open === exercise.id ? undefined : 'py-2'}>
          {open === exercise.id ? (
            <Editor exercise={exercise} all={query.data!} onDone={() => setOpen(null)} />
          ) : (
            <button
              type="button"
              onClick={() => setOpen(exercise.id)}
              className="flex min-h-12 w-full items-center justify-between gap-3 text-left"
            >
              <span className="font-bold">{exercise.name}</span>
              <span className="flex shrink-0 items-center gap-1 text-sm text-muted">
                {workouts(exercise.uses)}
                <Icon name="pencil" className="size-4" />
              </span>
            </button>
          )}
        </Card>
      ))}
    </Page>
  );
}
