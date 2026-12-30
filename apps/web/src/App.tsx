import type { AuthCheck } from '@pumpass/shared';
import { useEffect, useState } from 'react';
import { getAuthCheck, getHealth, resetAuthCheck } from './api.ts';
import { Button } from './ui/Button.tsx';
import { buttonClass } from './ui/button.ts';
import { Card } from './ui/Card.tsx';
import { Logo } from './ui/Logo.tsx';

const loginMessages: Record<string, string> = {
  ok: 'Telegram confirmed the sign-in',
  cancelled: 'Sign-in cancelled',
  failed: 'Telegram did not confirm the sign-in',
  'bad-state': 'The response did not match the request, try again',
  'no-flow': 'Sign-in started in another window: the cookie got lost on the way',
  'not-configured': 'Sign-in is not set up on the server yet',
};

export function App() {
  const [apiOk, setApiOk] = useState<boolean | null>(null);
  const [check, setCheck] = useState<AuthCheck | null>(null);

  const result = new URLSearchParams(window.location.search).get('login');
  const standalone = window.matchMedia('(display-mode: standalone)').matches;

  useEffect(() => {
    getHealth().then(
      () => setApiOk(true),
      () => setApiOk(false),
    );
    getAuthCheck().then(setCheck, () => setCheck(null));
  }, []);

  const reset = async () => {
    await resetAuthCheck();
    window.location.assign('/');
  };

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col gap-6 px-5 py-10">
      <header>
        <h1>
          <Logo />
        </h1>
        <p className="mt-2 text-muted">Trial build: checking deployment and sign-in</p>
      </header>

      <Card>
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
          <dt className="text-muted">Server</dt>
          <dd>{apiOk === null ? 'checking…' : apiOk ? 'responding' : 'not responding'}</dd>
          <dt className="text-muted">Mode</dt>
          <dd>{standalone ? 'installed app' : 'browser tab'}</dd>
        </dl>
      </Card>

      {result && <p role="status">{loginMessages[result] ?? result}</p>}

      {check?.profile ? (
        <Card className="flex items-center gap-4">
          {check.profile.picture && (
            <img src={check.profile.picture} alt="" className="size-16 rounded-full" />
          )}
          <div className="min-w-0 flex-1">
            <p className="truncate font-bold">{check.profile.name}</p>
            <p className="text-muted">ID {check.profile.id}</p>
          </div>
          <Button variant="secondary" onClick={reset}>
            Reset
          </Button>
        </Card>
      ) : check?.configured ? (
        <a href="/api/auth-check/telegram" className={buttonClass()}>
          Test Telegram sign-in
        </a>
      ) : (
        check && <p>Telegram sign-in is not set up yet.</p>
      )}
    </main>
  );
}
