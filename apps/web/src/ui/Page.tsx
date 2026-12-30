import type { ReactNode } from 'react';
import { ApiError } from '../api.ts';
import { goBack } from '../router.ts';
import { Button } from './Button.tsx';

export function Page({ children }: { children: ReactNode }) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col gap-3 px-3 pt-[max(1rem,env(safe-area-inset-top))] pb-4">
      {children}
    </main>
  );
}

export function BackButton({ to, label }: { to: string; label: string }) {
  return (
    <button
      type="button"
      onClick={() => goBack(to)}
      className="-ml-2 flex min-h-12 items-center gap-1 self-start px-2 font-bold text-muted"
    >
      <span aria-hidden="true">←</span>
      {label}
    </button>
  );
}

/** Загрузка и ошибка одного запроса. */
export function Pending({ error, retry }: { error: unknown; retry: () => void }) {
  if (!error) return <p className="py-6 text-center text-muted">Loading…</p>;

  // Повтор не поможет: записи нет или она чужая.
  if (error instanceof ApiError && error.status === 404) {
    return (
      <p role="alert" className="py-6 text-center font-bold">
        This workout does not exist. It may have been deleted.
      </p>
    );
  }

  return (
    <div role="alert" className="flex flex-col items-center gap-3 py-6 text-center">
      <p className="font-bold">Could not load. Check your connection.</p>
      <Button variant="secondary" onClick={retry}>
        Try again
      </Button>
    </div>
  );
}
