import { photoKindSchema, workoutKindSchema, type PhotoKind } from '@pumpass/shared';
import type { HistoryFilter } from './api.ts';

export type Route =
  | { screen: 'history'; filter: HistoryFilter }
  | { screen: 'workout' | 'edit'; id: string }
  | { screen: 'new' | 'profile' | 'exercises' | 'body' | 'inbody' }
  | { screen: 'photos'; kind: PhotoKind | null }
  | { screen: 'stats'; period: string | null }
  | { screen: 'exercise-stats'; id: string };

export type Tab = 'home' | 'stats' | 'profile';

/** Какая вкладка подсвечена. На экранах ввода навигации нет: там она только мешает. */
export function tabOf(route: Route): Tab | null {
  switch (route.screen) {
    case 'new':
    case 'edit':
      return null;
    case 'history':
    case 'workout':
      return 'home';
    case 'stats':
    case 'exercise-stats':
      return 'stats';
    default:
      return 'profile';
  }
}

export function parseRoute(location: string): Route {
  const { pathname, searchParams } = new URL(location, 'http://app');
  const [, id, edit] = /^\/workouts\/([^/]+)(\/edit)?\/?$/.exec(pathname) ?? [];

  if (pathname === '/stats') {
    const period = searchParams.get('period');
    return { screen: 'stats', period: /^(\d{4}|all)$/.test(period ?? '') ? period : null };
  }
  const exercise = /^\/stats\/([^/]+)\/?$/.exec(pathname)?.[1];
  if (exercise) return { screen: 'exercise-stats', id: exercise };

  if (id) return { screen: edit ? 'edit' : 'workout', id };
  if (pathname === '/new') return { screen: 'new' };
  if (pathname === '/profile') return { screen: 'profile' };
  if (pathname === '/exercises') return { screen: 'exercises' };
  if (pathname === '/body') return { screen: 'body' };
  if (pathname === '/inbody') return { screen: 'inbody' };
  if (pathname === '/photos') {
    const photo = photoKindSchema.safeParse(searchParams.get('kind'));
    return { screen: 'photos', kind: photo.success ? photo.data : null };
  }

  const kind = workoutKindSchema.safeParse(searchParams.get('kind'));
  return {
    screen: 'history',
    filter: {
      kind: kind.success ? kind.data : null,
      review: searchParams.get('review') === '1',
    },
  };
}
