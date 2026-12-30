import type { Exercise } from '@pumpass/shared';
import { useQuery } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { getExercises } from '../api.ts';
import { Button } from '../ui/Button.tsx';
import { Pending } from '../ui/Page.tsx';

type Props = {
  title: string;
  onPick: (exercise: Exercise) => void;
  onClose: () => void;
};

export function ExercisePicker({ title, onPick, onClose }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [search, setSearch] = useState('');
  const query = useQuery({ queryKey: ['exercises'], queryFn: getExercises });
  const wanted = search.trim().toLowerCase();
  const found = query.data?.filter((item) =>
    `${item.name} ${item.muscle}`.toLowerCase().includes(wanted),
  );

  useEffect(() => {
    dialog.current?.showModal();
  }, []);

  return (
    <dialog
      ref={dialog}
      aria-label={title}
      onClose={onClose}
      className="mx-auto my-0 h-dvh max-h-none w-full max-w-md bg-bg text-ink"
    >
      <div className="sticky top-0 flex flex-col gap-2 bg-bg p-3">
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-display text-3xl font-black uppercase">{title}</h2>
          <Button variant="secondary" onClick={onClose}>
            Close
          </Button>
        </div>
        <input
          type="search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Name or muscle"
          aria-label="Search exercises"
          className="h-13 w-full rounded-control border-2 border-line bg-card px-3 text-lg"
        />
      </div>

      {!query.data && <Pending error={query.error} retry={() => void query.refetch()} />}
      {found?.length === 0 && <p className="p-3 text-muted">No such exercise.</p>}
      <ul className="flex flex-col gap-1 px-3 pb-6">
        {found?.map((item) => (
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
    </dialog>
  );
}
