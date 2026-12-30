/**
 * Временная проверка входа через Telegram: ничего не сохраняет в базе.
 * Нужна, чтобы убедиться на телефоне, что вход работает, до разработки настоящей авторизации.
 */
import { telegramProfileSchema, type AuthCheck } from '@pumpass/shared';
import { Hono, type Context } from 'hono';
import { deleteCookie, getSignedCookie, setSignedCookie } from 'hono/cookie';
import type { TelegramConfig } from '../env.ts';
import { createAuthorization, exchangeCode, type OidcDeps } from '../lib/telegram-oidc.ts';

const FLOW_COOKIE = 'tg_flow';
const PROFILE_COOKIE = 'tg_profile';

export function authCheckRoutes(config: TelegramConfig | null, deps: OidcDeps) {
  const app = new Hono();

  const cookieOptions = {
    path: '/api/auth-check',
    httpOnly: true,
    sameSite: 'Lax',
    secure: config?.appUrl.startsWith('https://') ?? true,
  } as const;

  const back = (c: Context, result: string) =>
    c.redirect(`${config?.appUrl ?? ''}/?login=${result}`);

  app.get('/', async (c) => {
    let profile: AuthCheck['profile'] = null;
    if (config) {
      const raw = await getSignedCookie(c, config.secret, PROFILE_COOKIE);
      if (raw) profile = telegramProfileSchema.parse(JSON.parse(raw));
    }
    c.header('Cache-Control', 'no-store');
    return c.json<AuthCheck>({ configured: config !== null, profile });
  });

  app.delete('/', (c) => {
    deleteCookie(c, PROFILE_COOKIE, cookieOptions);
    return c.body(null, 204);
  });

  app.get('/telegram', async (c) => {
    if (!config) return back(c, 'not-configured');
    const { url, state, verifier } = createAuthorization(config);
    await setSignedCookie(c, FLOW_COOKIE, `${state}.${verifier}`, config.secret, {
      ...cookieOptions,
      maxAge: 600,
    });
    return c.redirect(url);
  });

  app.get('/telegram/callback', async (c) => {
    if (!config) return back(c, 'not-configured');

    const flow = await getSignedCookie(c, config.secret, FLOW_COOKIE);
    deleteCookie(c, FLOW_COOKIE, cookieOptions);
    if (!flow) return back(c, 'no-flow');

    const [state, verifier] = flow.split('.');
    const code = c.req.query('code');
    if (!verifier || c.req.query('state') !== state) return back(c, 'bad-state');
    if (!code) return back(c, 'cancelled');

    try {
      const profile = await exchangeCode(config, deps, code, verifier);
      await setSignedCookie(c, PROFILE_COOKIE, JSON.stringify(profile), config.secret, {
        ...cookieOptions,
        maxAge: 60 * 60 * 24,
      });
      return back(c, 'ok');
    } catch (error) {
      console.error('Telegram login check failed', error);
      return back(c, 'failed');
    }
  });

  return app;
}
