import { measurementInputSchema } from '@pumpass/shared';
import { Hono } from 'hono';
import { z } from 'zod';
import { apiError } from '../errors.ts';
import { signedIn, type SignedInEnv, type SignedInOptions } from '../signed-in.ts';
import * as repository from './repository.ts';

const idSchema = z.uuid();
const invalid = apiError('BAD_REQUEST', 'Invalid measurement');
const notFound = apiError('NOT_FOUND', 'Measurement not found');

export function measurementRoutes(options: SignedInOptions) {
  const guard = signedIn(options);

  return new Hono<SignedInEnv>()
    .get('/measurements', guard, async (c) =>
      c.json(await repository.listMeasurements(c.var.db, c.var.userId)),
    )
    .post('/measurements', guard, async (c) => {
      const input = measurementInputSchema.safeParse(await c.req.json().catch(() => null));
      if (!input.success) return c.json(invalid, 400);

      await repository.createMeasurement(c.var.db, c.var.userId, input.data);
      return c.body(null, 201);
    })
    .put('/measurements/:id', guard, async (c) => {
      const id = idSchema.safeParse(c.req.param('id'));
      const input = measurementInputSchema.safeParse(await c.req.json().catch(() => null));
      if (!input.success) return c.json(invalid, 400);

      const saved =
        id.success &&
        (await repository.updateMeasurement(c.var.db, c.var.userId, id.data, input.data));
      return saved ? c.body(null, 204) : c.json(notFound, 404);
    })
    .delete('/measurements/:id', guard, async (c) => {
      const id = idSchema.safeParse(c.req.param('id'));
      const deleted =
        id.success && (await repository.deleteMeasurement(c.var.db, c.var.userId, id.data));
      return deleted ? c.body(null, 204) : c.json(notFound, 404);
    });
}
