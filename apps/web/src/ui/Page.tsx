import type { ReactNode } from 'react';
import { ApiError } from '../api.ts';
import { goBack } from '../router.ts';
import { Button } from './Button.tsx';
import { Icon } from './Icon.tsx';

export function Page({ children }: { children: ReactNode }) {
  return (
    // Снизу остаётся место под плавающую навигацию, когда она есть.
    <main className="mx-auto flex min-h-dvh max-w-md flex-col gap-3 px-3 pt-[max(1rem,env(safe-area-inset-top))] pb-[calc(var(--tabbar,0px)+1rem)]">
      {children}
    </main>
  );
}

export function PageTitle({ children }: { children: ReactNode }) {
  return <h1 className="font-display text-5xl leading-none font-black uppercase">{children}</h1>;
}

export function BackButton({ to, label }: { to: string; label: string }) {
  return (
    <button
      type="button"
      onClick={() => goBack(to)}
      className="surface flex min-h-12 items-center gap-1 self-start rounded-full pr-4 pl-2.5 font-bold"
    >
      <Icon name="back" className="size-5" />
      {label}
    </button>
  );
}

/** Загрузка и ошибка одного запроса. */
export function Pending({ error, retry }: { error: unknown; retry: () => void }) {
  if (!error) {
    return (
      <div role="status" className="flex flex-col gap-3">
        <span className="sr-only">Loading…</span>
        {[0, 1, 2].map((item) => (
          <span key={item} className="surface h-24 rounded-card motion-safe:animate-pulse" />
        ))}
      </div>
    );
  }

  // Повтор не поможет: записи нет или она чужая.
  if (error instanceof ApiError && error.status === 404) {
    return (
      <p role="alert" className="py-6 text-center font-bold">
        This workout does not exist. It may have been deleted.
      </p>
    );
  }

  return (
    <div
      role="alert"
      className="surface flex flex-col items-center gap-3 rounded-card p-6 text-center"
    >
      <p className="font-bold">Could not load. Check your connection.</p>
      <Button variant="secondary" onClick={retry}>
        Try again
      </Button>
    </div>
  );
}
