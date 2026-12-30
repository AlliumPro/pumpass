import { exerciseNameKey, type Exercise, type Muscle } from '@pumpass/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { ApiError, createExercise } from '../api.ts';
import { Button } from '../ui/Button.tsx';
import { muscleList } from '../ui/muscles.ts';
import { Sheet } from '../ui/Sheet.tsx';

type Props = {
  title: string;
  exercises: Exercise[];
  /** Можно ли завести новое прямо отсюда. */
  canCreate?: boolean;
  onPick: (exercise: Exercise) => void;
  onClose: () => void;
};

const field = 'h-13 w-full rounded-control border-2 border-line bg-card px-3 text-lg';

function CreateExercise({
  name,
  onCreated,
}: {
  name: string;
  onCreated: (item: Exercise) => void;
}) {
  const client = useQueryClient();
  const [muscle, setMuscle] = useState<Muscle | ''>('');
  const create = useMutation({
    mutationFn: createExercise,
    onSuccess: (exercise) => {
      void client.invalidateQueries({ queryKey: ['plan'] });
      void client.invalidateQueries({ queryKey: ['exercises'] });
      onCreated(exercise);
    },
  });

  return (
    <form
      className="flex flex-col gap-2 rounded-card bg-card p-3"
      onSubmit={(event) => {
        event.preventDefault();
        if (muscle) create.mutate({ name, muscle });
      }}
    >
      <p className="font-bold">New exercise “{name}”</p>
      <select
        value={muscle}
        onChange={(event) => setMuscle(event.target.value as Muscle)}
        aria-label="Muscle group"
        className={field}
      >
        <option value="" disabled>
          Muscle group
        </option>
        {muscleList.map((item) => (
          <option key={item} value={item}>
            {item}
          </option>
        ))}
      </select>
      {create.isError && (
        <p role="alert" className="font-bold">
          {create.error instanceof ApiError && create.error.status === 409
            ? 'This name is already taken.'
            : 'Could not create it. This needs a connection.'}
        </p>
      )}
      <Button type="submit" disabled={!muscle || create.isPending}>
        Create
      </Button>
    </form>
  );
}

export function ExercisePicker({ title, exercises, canCreate, onPick, onClose }: Props) {
  const [search, setSearch] = useState('');
  const wanted = search.trim().toLowerCase();
  const found = exercises.filter((item) =>
    `${item.name} ${item.muscle}`.toLowerCase().includes(wanted),
  );
  const unknown =
    wanted !== '' &&
    !exercises.some((item) => exerciseNameKey(item.name) === exerciseNameKey(search));

  return (
    <Sheet
      title={title}
      onClose={onClose}
      header={
        <input
          type="search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Name or muscle"
          aria-label="Search exercises"
          maxLength={80}
          className={field}
        />
      }
    >
      <ul className="flex flex-col gap-1 px-3 pb-3">
        {found.map((item) => (
          <li key={item.id}>
            <button
              type="button"
              onClick={() => onPick(item)}
              className="flex min-h-14 w-full items-center justify-between gap-3 rounded-card bg-card px-3 text-left"
            >
              <span className="font-bold">{item.name}</span>
              <span className="shrink-0 text-sm text-muted">{item.muscle}</span>
            </button>
          </li>
        ))}
      </ul>
      <div className="px-3 pb-6">
        {found.length === 0 && <p className="pb-3 text-muted">No such exercise.</p>}
        {canCreate && unknown && <CreateExercise name={search.trim()} onCreated={onPick} />}
      </div>
    </Sheet>
  );
}
