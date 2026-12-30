import { avatarInputSchema, profileInputSchema } from '@pumpass/shared';
import { eq } from 'drizzle-orm';
import { Hono } from 'hono';
import { user } from '../db/schema/index.ts';
import { apiError } from '../errors.ts';
import { signedIn, type SignedInEnv, type SignedInOptions } from '../signed-in.ts';

export function profileRoutes(options: SignedInOptions) {
  const guard = signedIn(options);

  return new Hono<SignedInEnv>()
    .patch('/me', guard, async (c) => {
      const input = profileInputSchema.safeParse(await c.req.json().catch(() => null));
      if (!input.success) return c.json(apiError('BAD_REQUEST', 'Invalid name'), 400);

      await c.var.db
        .update(user)
        .set({ name: input.data.name, nameEdited: true })
        .where(eq(user.id, c.var.userId));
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
