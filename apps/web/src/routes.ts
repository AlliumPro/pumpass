import { workoutKindSchema } from '@pumpass/shared';
import type { HistoryFilter } from './api.ts';

export type Route =
  | { screen: 'history'; filter: HistoryFilter }
  | { screen: 'workout' | 'edit'; id: string }
  | { screen: 'profile' };

export function parseRoute(location: string): Route {
  const { pathname, searchParams } = new URL(location, 'http://app');
  const [, id, edit] = /^\/workouts\/([^/]+)(\/edit)?\/?$/.exec(pathname) ?? [];

  if (id) return { screen: edit ? 'edit' : 'workout', id };
  if (pathname === '/profile') return { screen: 'profile' };

  const kind = workoutKindSchema.safeParse(searchParams.get('kind'));
  return {
    screen: 'history',
    filter: {
      kind: kind.success ? kind.data : null,
      review: searchParams.get('review') === '1',
    },
  };
}
