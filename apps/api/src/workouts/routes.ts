import { workoutInputSchema, workoutQuerySchema } from '@pumpass/shared';
import { Hono } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { createMiddleware } from 'hono/factory';
import { z } from 'zod';
import type { Db } from '../db/client.ts';
import { apiError } from '../errors.ts';
import * as repository from './repository.ts';

type Env = { Variables: { userId: string; db: Db } };

type Options = {
  db: Db | undefined;
  /** ID вошедшего пользователя или `null`. */
  getUserId: (headers: Headers) => Promise<string | null>;
};

const idSchema = z.uuid();

export function workoutRoutes({ db, getUserId }: Options) {
  const signedIn = createMiddleware<Env>(async (c, next) => {
    const userId = db ? await getUserId(c.req.raw.headers) : null;
    if (!userId) return c.json(apiError('UNAUTHORIZED', 'Unauthorized'), 401);
    c.set('userId', userId);
    c.set('db', db!);
    await next();
  });

  return new Hono<Env>()
    .get('/exercises', signedIn, async (c) =>
      c.json(await repository.listExercises(c.var.db, c.var.userId)),
    )
    .get('/workouts', signedIn, async (c) => {
      const query = workoutQuerySchema.safeParse(c.req.query());
      if (!query.success) return c.json(apiError('BAD_REQUEST', 'Invalid filter'), 400);
      const { review, ...rest } = query.data;
      return c.json(
        await repository.listWorkouts(c.var.db, c.var.userId, { ...rest, review: Boolean(review) }),
      );
    })
    .get('/workouts/:id', signedIn, async (c) => {
      const id = idSchema.safeParse(c.req.param('id'));
      const found = id.success && (await repository.getWorkout(c.var.db, c.var.userId, id.data));
      return found ? c.json(found) : c.json(apiError('NOT_FOUND', 'Workout not found'), 404);
    })
    .put('/workouts/:id', signedIn, bodyLimit({ maxSize: 200 * 1024 }), async (c) => {
      const id = idSchema.safeParse(c.req.param('id'));
      const input = workoutInputSchema.safeParse(await c.req.json().catch(() => null));
      if (!input.success) return c.json(apiError('BAD_REQUEST', 'Invalid workout'), 400);

      const result = id.success
        ? await repository.updateWorkout(c.var.db, c.var.userId, id.data, input.data)
        : 'not-found';
      if (result === 'not-found') return c.json(apiError('NOT_FOUND', 'Workout not found'), 404);
      if (result === 'unknown-exercise') {
        return c.json(apiError('BAD_REQUEST', 'Unknown exercise'), 400);
      }
      return c.body(null, 204);
    })
    .post('/workouts/:id/reviewed', signedIn, async (c) => {
      const id = idSchema.safeParse(c.req.param('id'));
      const found = id.success && (await repository.markReviewed(c.var.db, c.var.userId, id.data));
      return found ? c.body(null, 204) : c.json(apiError('NOT_FOUND', 'Workout not found'), 404);
    })
    .delete('/workouts/:id', signedIn, async (c) => {
      const id = idSchema.safeParse(c.req.param('id'));
      const found = id.success && (await repository.deleteWorkout(c.var.db, c.var.userId, id.data));
      return found ? c.body(null, 204) : c.json(apiError('NOT_FOUND', 'Workout not found'), 404);
    });
}
