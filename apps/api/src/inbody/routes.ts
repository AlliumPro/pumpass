import { inbodyInputSchema } from '@pumpass/shared';
import { Hono } from 'hono';
import { z } from 'zod';
import { apiError } from '../errors.ts';
import { findPhoto } from '../photos/repository.ts';
import type { PhotoStore } from '../photos/store.ts';
import { signedIn, type SignedInEnv, type SignedInOptions } from '../signed-in.ts';
import type { Recognizer } from './recognize.ts';
import * as repository from './repository.ts';

const idSchema = z.uuid();
const invalid = apiError('BAD_REQUEST', 'Invalid InBody result');
const notFound = apiError('NOT_FOUND', 'InBody result not found');

/** Распознавание платное. Счётчик живёт в одном экземпляре функции: это тормоз, а не защита. */
const HOURLY_LIMIT = 10;

export function inbodyRoutes(
  options: SignedInOptions,
  store: PhotoStore | null,
  recognize: Recognizer | null,
) {
  const guard = signedIn(options);
  const recent = new Map<string, number[]>();

  const allowed = (userId: string) => {
    const hourAgo = Date.now() - 3_600_000;
    const calls = (recent.get(userId) ?? []).filter((time) => time > hourAgo);
    if (calls.length >= HOURLY_LIMIT) return false;
    recent.set(userId, [...calls, Date.now()]);
    return true;
  };

  return new Hono<SignedInEnv>()
    .get('/inbody', guard, async (c) => c.json(await repository.listScans(c.var.db, c.var.userId)))
    .get('/inbody/config', guard, (c) => c.json({ recognition: Boolean(recognize && store) }))
    .post('/inbody/recognize/:photoId', guard, async (c) => {
      if (!recognize || !store) {
        return c.json(apiError('NOT_CONFIGURED', 'Recognition is off'), 503);
      }
      const id = idSchema.safeParse(c.req.param('photoId'));
      const found = id.success ? await findPhoto(c.var.db, c.var.userId, id.data) : null;
      const stream = found && (await store.get(found.blobPath));
      if (!stream) return c.json(apiError('NOT_FOUND', 'Photo not found'), 404);
      if (!allowed(c.var.userId)) {
        return c.json(apiError('TOO_MANY', 'Too many photos, try later'), 429);
      }

      try {
        const image = await new Response(stream).arrayBuffer();
        return c.json(await recognize(image, found.contentType));
      } catch (error) {
        console.error(error);
        return c.json(apiError('UPSTREAM', 'Could not read the photo'), 502);
      }
    })
    .post('/inbody', guard, async (c) => {
      const input = inbodyInputSchema.safeParse(await c.req.json().catch(() => null));
      if (!input.success) return c.json(invalid, 400);

      const result = await repository.createScan(c.var.db, c.var.userId, input.data);
      return result === 'saved' ? c.body(null, 201) : c.json(invalid, 400);
    })
    .put('/inbody/:id', guard, async (c) => {
      const id = idSchema.safeParse(c.req.param('id'));
      const input = inbodyInputSchema.safeParse(await c.req.json().catch(() => null));
      if (!input.success) return c.json(invalid, 400);

      const result = id.success
        ? await repository.updateScan(c.var.db, c.var.userId, id.data, input.data)
        : 'not-found';
      if (result === 'unknown-photo') return c.json(invalid, 400);
      return result === 'saved' ? c.body(null, 204) : c.json(notFound, 404);
    })
    .delete('/inbody/:id', guard, async (c) => {
      const id = idSchema.safeParse(c.req.param('id'));
      const deleted = id.success && (await repository.deleteScan(c.var.db, c.var.userId, id.data));
      return deleted ? c.body(null, 204) : c.json(notFound, 404);
    });
}
