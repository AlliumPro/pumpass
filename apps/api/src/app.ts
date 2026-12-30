import type { AuthConfig as PublicAuthConfig, Health, Me } from '@pumpass/shared';
import { Hono } from 'hono';
import { secureHeaders } from 'hono/secure-headers';
import type { JWTVerifyGetKey } from 'jose';
import { createAuth } from './auth/auth.ts';
import { telegramKeys } from './auth/telegram.ts';
import { createDb, type Db } from './db/client.ts';
import { readAuthConfig } from './env.ts';
import { apiError } from './errors.ts';
import { exerciseRoutes } from './exercises/routes.ts';
import { claudeRecognizer, type Recognizer } from './inbody/recognize.ts';
import { inbodyRoutes } from './inbody/routes.ts';
import { measurementRoutes } from './body/routes.ts';
import { photoRoutes } from './photos/routes.ts';
import { blobStore, type PhotoStore } from './photos/store.ts';
import { profileRoutes } from './profile/routes.ts';
import { workoutRoutes } from './workouts/routes.ts';

type AppOptions = {
  env: Record<string, string | undefined>;
  /** Подменяются в тестах. */
  db?: Db;
  keys?: JWTVerifyGetKey;
  photos?: PhotoStore | null;
  recognize?: Recognizer | null;
};

export function createApp({
  env,
  db,
  keys = telegramKeys,
  photos = blobStore(env),
  recognize = claudeRecognizer(env.ANTHROPIC_API_KEY),
}: AppOptions) {
  const app = new Hono().basePath('/api');

  const config = readAuthConfig(env);
  const database = db ?? (env.DATABASE_URL ? createDb(env.DATABASE_URL) : undefined);
  const auth = config && database ? createAuth(config, database, keys) : null;

  app.use(secureHeaders());
  app.use(async (c, next) => {
    await next();
    // Ответы зависят от того, кто спрашивает, и не должны оседать в кэшах. Файлы фото задают
    // свой срок сами.
    if (!c.res.headers.has('Cache-Control')) c.header('Cache-Control', 'no-store');
  });

  app.get('/health', (c) => c.json<Health>({ status: 'ok' }));

  app.get('/auth-config', (c) =>
    c.json<PublicAuthConfig>({
      telegram: Boolean(auth && config?.telegram),
      devLogin: Boolean(auth && config?.devLogin),
    }),
  );

  app.on(['GET', 'POST'], '/auth/*', (c) =>
    auth ? auth.handler(c.req.raw) : c.json(apiError('NOT_CONFIGURED', 'Sign-in is off'), 503),
  );

  app.get('/me', async (c) => {
    const session = await auth?.api.getSession({ headers: c.req.raw.headers });
    if (!session) return c.json(apiError('UNAUTHORIZED', 'Unauthorized'), 401);

    const { id, name, image } = session.user;
    return c.json<Me>({ id, name, image: image ?? null });
  });

  const signedIn = {
    db: database,
    getUserId: async (headers: Headers) =>
      (await auth?.api.getSession({ headers }))?.user.id ?? null,
  };
  app.route('/', workoutRoutes(signedIn));
  app.route('/', exerciseRoutes(signedIn));
  app.route('/', measurementRoutes(signedIn));
  app.route('/', photoRoutes(signedIn, photos));
  app.route('/', profileRoutes(signedIn));
  app.route('/', inbodyRoutes(signedIn, photos, recognize));

  app.notFound((c) => c.json(apiError('NOT_FOUND', 'Not found'), 404));
  app.onError((error, c) => {
    console.error(error);
    return c.json(apiError('INTERNAL_ERROR', 'Internal error'), 500);
  });

  return app;
}
