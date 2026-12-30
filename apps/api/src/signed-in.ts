import { createMiddleware } from 'hono/factory';
import type { Db } from './db/client.ts';
import { apiError } from './errors.ts';

export type SignedInEnv = { Variables: { userId: string; db: Db } };

export type SignedInOptions = {
  db: Db | undefined;
  /** ID вошедшего пользователя или `null`. */
  getUserId: (headers: Headers) => Promise<string | null>;
};

/** Пропускает только вошедших и кладёт в контекст их ID и базу. */
export function signedIn({ db, getUserId }: SignedInOptions) {
  return createMiddleware<SignedInEnv>(async (c, next) => {
    const userId = db ? await getUserId(c.req.raw.headers) : null;
    if (!userId) return c.json(apiError('UNAUTHORIZED', 'Unauthorized'), 401);
    c.set('userId', userId);
    c.set('db', db!);
    await next();
  });
}
