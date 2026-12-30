import { workoutInputSchema, workoutQuerySchema } from '@pumpass/shared';
import { Hono } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { z } from 'zod';
import { apiError } from '../errors.ts';
import { signedIn, type SignedInEnv, type SignedInOptions } from '../signed-in.ts';
import * as repository from './repository.ts';

const idSchema = z.uuid();

export function workoutRoutes(options: SignedInOptions) {
  const guard = signedIn(options);

  return new Hono<SignedInEnv>()
    .get('/plan', guard, async (c) => c.json(await repository.getPlan(c.var.db, c.var.userId)))
    .get('/log', guard, async (c) => c.json(await repository.getLog(c.var.db, c.var.userId)))
    .get('/workouts', guard, async (c) => {
      const query = workoutQuerySchema.safeParse(c.req.query());
      if (!query.success) return c.json(apiError('BAD_REQUEST', 'Invalid filter'), 400);
      const { review, ...rest } = query.data;
      return c.json(
        await repository.listWorkouts(c.var.db, c.var.userId, { ...rest, review: Boolean(review) }),
      );
    })
    .get('/workouts/:id', guard, async (c) => {
      const id = idSchema.safeParse(c.req.param('id'));
      const found = id.success && (await repository.getWorkout(c.var.db, c.var.userId, id.data));
      return found ? c.json(found) : c.json(apiError('NOT_FOUND', 'Workout not found'), 404);
    })
    .put('/workouts/:id', guard, bodyLimit({ maxSize: 200 * 1024 }), async (c) => {
      const id = idSchema.safeParse(c.req.param('id'));
      const input = workoutInputSchema.safeParse(await c.req.json().catch(() => null));
      if (!input.success) return c.json(apiError('BAD_REQUEST', 'Invalid workout'), 400);

      const result = id.success
        ? await repository.saveWorkout(c.var.db, c.var.userId, id.data, input.data)
        : 'not-found';
      if (result === 'not-found') return c.json(apiError('NOT_FOUND', 'Workout not found'), 404);
      if (result === 'unknown-exercise') {
        return c.json(apiError('BAD_REQUEST', 'Unknown exercise'), 400);
      }
      return c.body(null, 204);
    })
    .post('/workouts/:id/reviewed', guard, async (c) => {
      const id = idSchema.safeParse(c.req.param('id'));
      const found = id.success && (await repository.markReviewed(c.var.db, c.var.userId, id.data));
      return found ? c.body(null, 204) : c.json(apiError('NOT_FOUND', 'Workout not found'), 404);
    })
    .delete('/workouts/:id', guard, async (c) => {
      const id = idSchema.safeParse(c.req.param('id'));
      const found = id.success && (await repository.deleteWorkout(c.var.db, c.var.userId, id.data));
      return found ? c.body(null, 204) : c.json(apiError('NOT_FOUND', 'Workout not found'), 404);
    });
}
