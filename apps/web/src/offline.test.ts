import type { WorkoutInput } from '@pumpass/shared';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { flush, queueWorkout, readOutbox } from './offline.ts';

const first = '00000000-0000-4000-8000-000000000001';
const second = '00000000-0000-4000-8000-000000000002';
const input: WorkoutInput = {
  date: '2030-01-05',
  kind: 'push',
  title: null,
  note: null,
  gym: null,
  exercises: [],
};

const answers = (...statuses: (number | 'offline')[]) => {
  const fetch = vi.fn(async () => {
    const status = statuses.shift() ?? 204;
    if (status === 'offline') throw new TypeError('Failed to fetch');
    return new Response(null, { status });
  });
  vi.stubGlobal('fetch', fetch);
  return fetch;
};

beforeEach(() => {
  const memory = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => memory.get(key) ?? null,
    setItem: (key: string, value: string) => memory.set(key, value),
    removeItem: (key: string) => memory.delete(key),
  });
  queueWorkout('me', first, input);
  queueWorkout('me', second, input);
});
afterEach(() => vi.unstubAllGlobals());

describe('flush', () => {
  it('sends the queue in order and empties it', async () => {
    const fetch = answers(204, 204);

    expect((await flush('me')).map((item) => item.id)).toEqual([first, second]);
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(readOutbox('me')).toEqual([]);
  });

  it('keeps everything while there is no connection', async () => {
    answers('offline');

    expect(await flush('me')).toEqual([]);
    expect(readOutbox('me')).toHaveLength(2);
  });

  it('sets a refused workout aside and goes on', async () => {
    answers(400, 204);

    expect((await flush('me')).map((item) => item.id)).toEqual([second]);
    expect(readOutbox('me')).toMatchObject([{ id: first, rejected: true }]);
  });

  it('reports an ended session and loses nothing', async () => {
    answers(401);

    await expect(flush('me')).rejects.toMatchObject({ status: 401 });
    expect(readOutbox('me')).toHaveLength(2);
  });

  it('keeps one person’s queue away from another', () => {
    expect(readOutbox('other')).toEqual([]);
  });
});
