import { describe, expect, it } from 'vitest';
import { parseRoute } from './routes.ts';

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
  });

  it('falls back to the history for anything else', () => {
    expect(parseRoute('/nope?kind=yoga')).toMatchObject({
      screen: 'history',
      filter: { kind: null },
    });
  });
});
