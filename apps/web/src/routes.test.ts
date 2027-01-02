import { describe, expect, it } from 'vitest';
import { parseRoute, tabOf } from './routes.ts';

describe('parseRoute', () => {
  it('reads the screen and the filter from the address', () => {
    expect(parseRoute('/')).toEqual({ screen: 'history', filter: { kind: null, review: false } });
    expect(parseRoute('/?kind=pull')).toMatchObject({ filter: { kind: 'pull' } });
    expect(parseRoute('/?review=1')).toMatchObject({ filter: { review: true } });
    expect(parseRoute('/workouts/abc')).toEqual({ screen: 'workout', id: 'abc' });
    expect(parseRoute('/workouts/abc/edit')).toEqual({ screen: 'edit', id: 'abc' });
    expect(parseRoute('/profile')).toEqual({ screen: 'profile' });
    expect(parseRoute('/new')).toEqual({ screen: 'new' });
    expect(parseRoute('/exercises')).toEqual({ screen: 'exercises' });
    expect(parseRoute('/body')).toEqual({ screen: 'body' });
    expect(parseRoute('/photos?kind=inbody')).toEqual({ screen: 'photos', kind: 'inbody' });
    expect(parseRoute('/photos?kind=x')).toEqual({ screen: 'photos', kind: null });
    expect(parseRoute('/stats')).toEqual({ screen: 'stats', period: null });
    expect(parseRoute('/stats?period=all')).toMatchObject({ period: 'all' });
    expect(parseRoute('/stats?period=oops')).toMatchObject({ period: null });
    expect(parseRoute('/stats/abc')).toEqual({ screen: 'exercise-stats', id: 'abc' });
  });

  it('falls back to the history for anything else', () => {
    expect(parseRoute('/nope?kind=yoga')).toMatchObject({
      screen: 'history',
      filter: { kind: null },
    });
  });
});

describe('tabOf', () => {
  it('keeps the section highlighted on its inner screens', () => {
    const tab = (path: string) => tabOf(parseRoute(path));
    expect(tab('/')).toBe('home');
    expect(tab('/workouts/1')).toBe('home');
    expect(tab('/stats/1')).toBe('stats');
    expect(tab('/photos')).toBe('profile');
    expect(tab('/new')).toBeNull();
    expect(tab('/workouts/1/edit')).toBeNull();
  });
});
