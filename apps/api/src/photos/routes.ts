import { MAX_PHOTO_BYTES, photoInputSchema } from '@pumpass/shared';
import { Hono } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { z } from 'zod';
import { apiError } from '../errors.ts';
import { signedIn, type SignedInEnv, type SignedInOptions } from '../signed-in.ts';
import * as repository from './repository.ts';
import type { PhotoStore } from './store.ts';

const idSchema = z.uuid();
const notFound = apiError('NOT_FOUND', 'Photo not found');
const off = apiError('NOT_CONFIGURED', 'Photo storage is off');

/** Тип по первым байтам: заголовку запроса верить нельзя. */
function imageType(data: ArrayBuffer) {
  const bytes = new Uint8Array(data.slice(0, 12));
  const starts = (...head: number[]) => head.every((byte, index) => bytes[index] === byte);
  if (starts(0xff, 0xd8, 0xff)) return { type: 'image/jpeg', extension: 'jpg' };
  if (starts(0x89, 0x50, 0x4e, 0x47)) return { type: 'image/png', extension: 'png' };
  if (starts(0x52, 0x49, 0x46, 0x46) && String.fromCharCode(...bytes.slice(8)) === 'WEBP') {
    return { type: 'image/webp', extension: 'webp' };
  }
  return null;
}

export function photoRoutes(options: SignedInOptions, store: PhotoStore | null) {
  const guard = signedIn(options);

  return new Hono<SignedInEnv>()
    .get('/photos', guard, async (c) =>
      c.json(await repository.listPhotos(c.var.db, c.var.userId)),
    )
    .get('/photos/:id', guard, async (c) => {
      const id = idSchema.safeParse(c.req.param('id'));
      const found = id.success
        ? await repository.findPhoto(c.var.db, c.var.userId, id.data)
        : null;
      if (!found) return c.json(notFound, 404);
      if (!store) return c.json(off, 503);

      const stream = await store.get(found.blobPath);
      if (!stream) return c.json(notFound, 404);
      // Файл под этим ID не меняется; кэш только в браузере самого владельца.
      return c.body(stream, 200, {
        'Content-Type': found.contentType,
        'Cache-Control': 'private, max-age=86400',
      });
    })
    .post(
      '/photos',
      guard,
      bodyLimit({
        maxSize: MAX_PHOTO_BYTES,
        onError: (c) => c.json(apiError('TOO_LARGE', 'The photo is too large'), 413),
      }),
      async (c) => {
        const input = photoInputSchema.safeParse(c.req.query());
        const data = await c.req.arrayBuffer();
        const image = imageType(data);
        if (!input.success || !image) return c.json(apiError('BAD_REQUEST', 'Not a photo'), 400);
        if (!store) return c.json(off, 503);

        const blobPath = `photos/${c.var.userId}/${crypto.randomUUID()}.${image.extension}`;
        await store.put(blobPath, data, image.type);
        const created = await repository.createPhoto(c.var.db, c.var.userId, {
          ...input.data,
          blobPath,
          contentType: image.type,
        });
        return c.json(created, 201);
      },
    )
    .patch('/photos/:id', guard, async (c) => {
      const id = idSchema.safeParse(c.req.param('id'));
      const input = photoInputSchema.safeParse(await c.req.json().catch(() => null));
      if (!input.success) return c.json(apiError('BAD_REQUEST', 'Invalid photo'), 400);

      const saved =
        id.success &&
        (await repository.updatePhoto(c.var.db, c.var.userId, id.data, input.data));
      return saved ? c.body(null, 204) : c.json(notFound, 404);
    })
    .delete('/photos/:id', guard, async (c) => {
      const id = idSchema.safeParse(c.req.param('id'));
      const found = id.success
        ? await repository.findPhoto(c.var.db, c.var.userId, id.data)
        : null;
      if (!found) return c.json(notFound, 404);
      if (!store) return c.json(off, 503);

      // Сначала файл: если хранилище не ответит, запись останется и удаление можно повторить.
      await store.del(found.blobPath);
      await repository.deletePhoto(c.var.db, c.var.userId, id.data!);
      return c.body(null, 204);
    });
}
