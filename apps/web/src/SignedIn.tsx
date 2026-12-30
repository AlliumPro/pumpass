import type { Me } from '@pumpass/shared';
import { QueryCache, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useLayoutEffect, useState } from 'react';
import { ApiError } from './api.ts';
import { savedScroll, useLocation } from './router.ts';
import { parseRoute } from './routes.ts';
import { EditScreen } from './screens/EditScreen.tsx';
import { HistoryScreen } from './screens/HistoryScreen.tsx';
import { ProfileScreen } from './screens/ProfileScreen.tsx';
import { WorkoutScreen } from './screens/WorkoutScreen.tsx';

type Props = {
  me: Me;
  /** Сессия закончилась или пользователь вышел. */
  onSignedOut: () => void;
};

const clientError = (error: Error) => error instanceof ApiError && error.status < 500;

export function SignedIn({ me, onSignedOut }: Props) {
  const location = useLocation();
  const route = parseRoute(location);
  const [client] = useState(
    () =>
      new QueryClient({
        queryCache: new QueryCache({
          onError: (error) => {
            if (error instanceof ApiError && error.status === 401) onSignedOut();
          },
        }),
        defaultOptions: {
          queries: {
            staleTime: 30_000,
            retry: (failures, error) => !clientError(error) && failures < 2,
          },
        },
      }),
  );

  // Без фигурных скобок React принял бы ответ scrollTo за функцию очистки: в новых браузерах это
  // промис.
  useLayoutEffect(() => {
    window.scrollTo(0, savedScroll());
  }, [location]);

  return (
    <QueryClientProvider client={client}>
      {route.screen === 'history' && <HistoryScreen me={me} filter={route.filter} />}
      {route.screen === 'workout' && <WorkoutScreen key={route.id} id={route.id} />}
      {route.screen === 'edit' && <EditScreen key={route.id} id={route.id} />}
      {route.screen === 'profile' && <ProfileScreen me={me} onSignedOut={onSignedOut} />}
    </QueryClientProvider>
  );
}
