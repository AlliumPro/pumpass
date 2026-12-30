import type { Me } from '@pumpass/shared';
import { useState } from 'react';
import { signOut } from '../api.ts';
import { Button } from '../ui/Button.tsx';
import { Card } from '../ui/Card.tsx';
import { Logo } from '../ui/Logo.tsx';

type Props = {
  me: Me;
  onSignedOut: () => void;
};

/** Временная главная: история тренировок появится на её месте. */
export function HomeScreen({ me, onSignedOut }: Props) {
  const [failed, setFailed] = useState(false);

  const leave = async () => {
    setFailed(false);
    try {
      await signOut();
      onSignedOut();
    } catch {
      setFailed(true);
    }
  };

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col gap-4 px-3 py-6">
      <header>
        <Logo />
      </header>

      <Card className="flex items-center gap-4">
        {me.image ? (
          <img
            src={me.image}
            alt=""
            referrerPolicy="no-referrer"
            className="size-16 rounded-full"
          />
        ) : (
          <span
            aria-hidden="true"
            className="grid size-16 place-items-center rounded-full bg-accent font-display text-3xl font-black text-on-accent"
          >
            {[...me.name][0]?.toUpperCase()}
          </span>
        )}
        <h1 className="min-w-0 flex-1 truncate font-display text-3xl font-bold uppercase">
          {me.name}
        </h1>
      </Card>

      <Card className="py-6 text-center">
        <p className="text-muted">Your workouts will show up here.</p>
      </Card>

      <div className="mt-auto flex flex-col gap-2">
        {failed && (
          <p role="alert" className="font-bold">
            Could not sign out. Check your connection and try again.
          </p>
        )}
        <Button variant="secondary" onClick={leave}>
          Sign out
        </Button>
      </div>
    </main>
  );
}
