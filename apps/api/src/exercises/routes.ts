import { exerciseInputSchema, mergeInputSchema } from '@pumpass/shared';
import { Hono } from 'hono';
import { z } from 'zod';
import { apiError } from '../errors.ts';
import { signedIn, type SignedInEnv, type SignedInOptions } from '../signed-in.ts';
import * as repository from './repository.ts';

const idSchema = z.uuid();
const taken = apiError('CONFLICT', 'An exercise with this name already exists');
const notFound = apiError('NOT_FOUND', 'Exercise not found');

export function exerciseRoutes(options: SignedInOptions) {
  const guard = signedIn(options);

  return new Hono<SignedInEnv>()
    .get('/exercises', guard, async (c) =>
      c.json(await repository.listUsage(c.var.db, c.var.userId)),
    )
    .post('/exercises', guard, async (c) => {
      const input = exerciseInputSchema.safeParse(await c.req.json().catch(() => null));
      if (!input.success) return c.json(apiError('BAD_REQUEST', 'Invalid exercise'), 400);

      const created = await repository.createExercise(c.var.db, c.var.userId, input.data);
      return created === 'taken' ? c.json(taken, 409) : c.json(created, 201);
    })
    .patch('/exercises/:id', guard, async (c) => {
      const id = idSchema.safeParse(c.req.param('id'));
      const input = exerciseInputSchema.safeParse(await c.req.json().catch(() => null));
      if (!input.success) return c.json(apiError('BAD_REQUEST', 'Invalid exercise'), 400);

      const result = id.success
        ? await repository.updateExercise(c.var.db, c.var.userId, id.data, input.data)
        : 'not-found';
      if (result === 'not-found') return c.json(notFound, 404);
      return result === 'taken' ? c.json(taken, 409) : c.body(null, 204);
    })
    .post('/exercises/:id/merge', guard, async (c) => {
      const id = idSchema.safeParse(c.req.param('id'));
      const input = mergeInputSchema.safeParse(await c.req.json().catch(() => null));
      if (!input.success) return c.json(apiError('BAD_REQUEST', 'Pick an exercise'), 400);

      const result = id.success
        ? await repository.mergeExercise(c.var.db, c.var.userId, id.data, input.data.into)
        : 'not-found';
      return result === 'saved' ? c.body(null, 204) : c.json(notFound, 404);
    });
}
