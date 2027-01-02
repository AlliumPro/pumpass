import type { AuthConfig } from '@pumpass/shared';
import { useEffect, useState } from 'react';
import { signInDev, signInWithTelegram } from '../api.ts';
import { signInErrorMessage } from '../sign-in-error.ts';
import { Button } from '../ui/Button.tsx';
import { Icon, type IconName } from '../ui/Icon.tsx';
import { Logo } from '../ui/Logo.tsx';

const features: [IconName, string][] = [
  ['play', 'Last time’s workout, ready to repeat'],
  ['trophy', 'Fireworks when you beat a record'],
  ['stats', 'Progress for every exercise'],
];

type Props = {
  config: AuthConfig;
  onSignedIn: () => void;
};

export function SignInScreen({ config, onSignedIn }: Props) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(() => {
    const code = new URLSearchParams(window.location.search).get('error');
    return code ? signInErrorMessage(code) : null;
  });

  // Ошибка из адреса уже показана: после перезагрузки она не должна появиться снова.
  useEffect(() => window.history.replaceState(null, '', window.location.pathname), []);

  const run = async (signIn: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await signIn();
    } catch {
      setError('Sign-in failed. Check your connection and try again.');
      setBusy(false);
    }
  };

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-between gap-6 px-5 pt-16 pb-[max(2rem,env(safe-area-inset-bottom))]">
      <header>
        <h1>
          <Logo />
        </h1>
        <p className="mt-6 font-display text-6xl leading-[0.95] font-black uppercase">
          Every rep
          <br />
          on record
        </p>
        <div className="grad-accent mt-6 h-2.5 w-32 rounded-full" />
        <ul className="mt-8 flex flex-col gap-2">
          {features.map(([icon, text]) => (
            <li key={icon} className="surface flex items-center gap-3 rounded-card p-3 font-bold">
              <span className="grad-accent grid size-10 shrink-0 place-items-center rounded-full text-on-accent">
                <Icon name={icon} className="size-5" />
              </span>
              {text}
            </li>
          ))}
        </ul>
      </header>

      <div className="flex flex-col gap-3">
        {error && (
          <p role="alert" className="font-bold">
            {error}
          </p>
        )}
        {config.telegram && (
          <Button disabled={busy} onClick={() => run(signInWithTelegram)}>
            Sign in with Telegram
          </Button>
        )}
        {config.devLogin && (
          <Button
            variant="secondary"
            disabled={busy}
            onClick={() =>
              run(async () => {
                await signInDev();
                onSignedIn();
              })
            }
          >
            Continue as test user
          </Button>
        )}
        {!config.telegram && !config.devLogin && <p>Sign-in is not set up on the server yet.</p>}
      </div>
    </main>
  );
}
