import type { Health } from '@pumpass/shared';
import { Hono } from 'hono';
import { secureHeaders } from 'hono/secure-headers';
import { readTelegramConfig } from './env.ts';
import { defaultOidcDeps, type OidcDeps } from './lib/telegram-oidc.ts';
import { authCheckRoutes } from './routes/auth-check.ts';

type AppOptions = {
  env: Record<string, string | undefined>;
  oidc?: OidcDeps;
};

export function createApp({ env, oidc = defaultOidcDeps }: AppOptions) {
  const app = new Hono().basePath('/api');

  app.use(secureHeaders());
  app.get('/health', (c) => c.json<Health>({ status: 'ok' }));
  app.route('/auth-check', authCheckRoutes(readTelegramConfig(env), oidc));

  app.notFound((c) => c.json({ error: { code: 'NOT_FOUND', message: 'Not found' } }, 404));
  app.onError((error, c) => {
    console.error(error);
    return c.json({ error: { code: 'INTERNAL_ERROR', message: 'Internal error' } }, 500);
  });

  return app;
}
