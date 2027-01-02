import type { Me } from '@pumpass/shared';
import { QueryCache, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useEffect, useLayoutEffect, useState, type CSSProperties } from 'react';
import { ApiError } from './api.ts';
import { Celebration } from './Celebration.tsx';
import { activeKey, activeSchema } from './offline.ts';
import { usePlan, useSync } from './plan.ts';
import { savedScroll, useLocation } from './router.ts';
import { parseRoute, tabOf } from './routes.ts';
import { BodyScreen } from './screens/BodyScreen.tsx';
import { EditScreen } from './screens/EditScreen.tsx';
import { ExercisesScreen } from './screens/ExercisesScreen.tsx';
import { ExerciseStatsScreen } from './screens/ExerciseStatsScreen.tsx';
import { HistoryScreen } from './screens/HistoryScreen.tsx';
import { NewScreen } from './screens/NewScreen.tsx';
import { InbodyScreen } from './screens/InbodyScreen.tsx';
import { PhotosScreen } from './screens/PhotosScreen.tsx';
import { ProfileScreen } from './screens/ProfileScreen.tsx';
import { StatsScreen } from './screens/StatsScreen.tsx';
import { WorkoutScreen } from './screens/WorkoutScreen.tsx';
import { useStored } from './storage.ts';
import { TabBar } from './ui/TabBar.tsx';

type Props = {
  me: Me;
  /** Сессия закончилась или пользователь вышел. */
  onSignedOut: () => void;
  /** Поменялись имя или фото. */
  onProfileChanged: () => void;
};

const clientError = (error: Error) => error instanceof ApiError && error.status < 500;

/**
 * Пока приложение открыто: держит план тренировок на телефоне и отправляет то, что ждёт сети.
 */
function Background({ userId, onSignedOut }: { userId: string; onSignedOut: () => void }) {
  const sync = useSync(userId, onSignedOut);
  usePlan(userId);

  useEffect(() => {
    const retry = () => {
      if (document.visibilityState === 'visible') void sync();
    };
    retry();
    window.addEventListener('online', retry);
    document.addEventListener('visibilitychange', retry);
    return () => {
      window.removeEventListener('online', retry);
      document.removeEventListener('visibilitychange', retry);
    };
  }, [sync]);

  return null;
}

export function SignedIn({ me, onSignedOut, onProfileChanged }: Props) {
  const location = useLocation();
  const route = parseRoute(location);
  const tab = tabOf(route);
  const training = useStored(activeKey(me.id), activeSchema) !== null;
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
            // Без сети запрос должен сразу отвечать ошибкой, а не ждать молча.
            networkMode: 'always',
            staleTime: 30_000,
            retry: (failures, error) => !clientError(error) && failures < 2,
          },
          mutations: { networkMode: 'always' },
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
      <Background userId={me.id} onSignedOut={onSignedOut} />
      <Celebration />
      <div style={{ '--tabbar': tab ? '6rem' : '0px' } as CSSProperties}>
        {route.screen === 'history' && (
          <HistoryScreen me={me} filter={route.filter} onSignedOut={onSignedOut} />
        )}
        {route.screen === 'new' && <NewScreen me={me} onSignedOut={onSignedOut} />}
        {route.screen === 'exercises' && <ExercisesScreen />}
        {route.screen === 'stats' && <StatsScreen userId={me.id} period={route.period} />}
        {route.screen === 'exercise-stats' && (
          <ExerciseStatsScreen key={route.id} userId={me.id} id={route.id} />
        )}
        {route.screen === 'workout' && <WorkoutScreen key={route.id} id={route.id} />}
        {route.screen === 'edit' && <EditScreen key={route.id} id={route.id} userId={me.id} />}
        {route.screen === 'profile' && (
          <ProfileScreen me={me} onChanged={onProfileChanged} onSignedOut={onSignedOut} />
        )}
        {route.screen === 'body' && <BodyScreen />}
        {route.screen === 'inbody' && <InbodyScreen />}
        {route.screen === 'photos' && <PhotosScreen kind={route.kind} />}
      </div>
      {tab && <TabBar active={tab} training={training} />}
    </QueryClientProvider>
  );
}
