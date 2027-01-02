import { avatarInputSchema, profileSchema } from '@pumpass/shared';
import { eq } from 'drizzle-orm';
import { Hono } from 'hono';
import { user } from '../db/schema/index.ts';
import { apiError } from '../errors.ts';
import { signedIn, type SignedInEnv, type SignedInOptions } from '../signed-in.ts';
import { getProfile, saveProfile } from './repository.ts';

export function profileRoutes(options: SignedInOptions) {
  const guard = signedIn(options);

  return new Hono<SignedInEnv>()
    .get('/profile', guard, async (c) => c.json(await getProfile(c.var.db, c.var.userId)))
    .put('/profile', guard, async (c) => {
      const input = profileSchema.safeParse(await c.req.json().catch(() => null));
      if (!input.success) return c.json(apiError('BAD_REQUEST', 'Invalid profile'), 400);

      await saveProfile(c.var.db, c.var.userId, input.data);
      return c.body(null, 204);
    })
    .put('/me/image', guard, async (c) => {
      const input = avatarInputSchema.safeParse(await c.req.json().catch(() => null));
      if (!input.success) return c.json(apiError('BAD_REQUEST', 'Invalid image'), 400);

      await c.var.db
        .update(user)
        .set({ image: input.data.image, imageEdited: true })
        .where(eq(user.id, c.var.userId));
      return c.body(null, 204);
    });
}
