import { createAuthEndpoint } from 'better-auth/api';
import { setSessionCookie } from 'better-auth/cookies';
import type { BetterAuthPlugin } from 'better-auth';

const EMAIL = 'dev@dev.invalid';

/** Вход тестовым пользователем для разработки. Подключается только по `AuthConfig.devLogin`. */
export const devLogin = {
  id: 'dev-login',
  endpoints: {
    signInDev: createAuthEndpoint('/sign-in/dev', { method: 'POST' }, async (ctx) => {
      const found = await ctx.context.internalAdapter.findUserByEmail(EMAIL);
      const user =
        found?.user ??
        (await ctx.context.internalAdapter.createUser(
          { email: EMAIL, name: 'Dev Lifter', emailVerified: false },
          { method: 'dev-login' },
        ));
      const session = await ctx.context.internalAdapter.createSession(user.id);
      await setSessionCookie(ctx, { session, user });
      return ctx.json({ ok: true });
    }),
  },
} satisfies BetterAuthPlugin;
