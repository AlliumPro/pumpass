import type { AuthConfig, Me } from '@pumpass/shared';
import { useCallback, useEffect, useState } from 'react';
import { getAuthConfig, getMe } from './api.ts';
import { HomeScreen } from './screens/HomeScreen.tsx';
import { SignInScreen } from './screens/SignInScreen.tsx';
import { Button } from './ui/Button.tsx';
import { Logo } from './ui/Logo.tsx';

type State =
  | { status: 'loading' }
  | { status: 'unreachable' }
  | { status: 'signed-out'; config: AuthConfig }
  | { status: 'signed-in'; me: Me };

async function loadState(): Promise<State> {
  try {
    const me = await getMe();
    return me
      ? { status: 'signed-in', me }
      : { status: 'signed-out', config: await getAuthConfig() };
  } catch {
    return { status: 'unreachable' };
  }
}

export function App() {
  const [state, setState] = useState<State>({ status: 'loading' });
  const reload = useCallback(() => void loadState().then(setState), []);

  useEffect(reload, [reload]);

  if (state.status === 'signed-in') return <HomeScreen me={state.me} onSignedOut={reload} />;
  if (state.status === 'signed-out') {
    return <SignInScreen config={state.config} onSignedIn={reload} />;
  }

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-6 px-5">
      <Logo />
      {state.status === 'unreachable' && (
        <>
          <p role="alert">Can’t reach the server.</p>
          <Button variant="secondary" onClick={reload}>
            Try again
          </Button>
        </>
      )}
    </main>
  );
}
