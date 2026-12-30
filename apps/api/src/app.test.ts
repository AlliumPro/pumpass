import { eq } from 'drizzle-orm';
import { createLocalJWKSet, exportJWK, generateKeyPair, SignJWT } from 'jose';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { createApp } from './app.ts';
import { account, user } from './db/schema/index.ts';
import { createTestDb } from './test/db.ts';

const APP_URL = 'https://app.test';
const env = {
  APP_URL,
  AUTH_SECRET: 'x'.repeat(32),
  TELEGRAM_CLIENT_ID: '1000',
  TELEGRAM_CLIENT_SECRET: 'test-secret',
};
const localEnv = { APP_URL: 'http://localhost:5173', AUTH_SECRET: 'x'.repeat(32) };

let db: Awaited<ReturnType<typeof createTestDb>>;
let keys: ReturnType<typeof createLocalJWKSet>;
let sign: (claims: Record<string, unknown>, audience?: string) => Promise<string>;

beforeAll(async () => {
  db = await createTestDb();
  const { publicKey, privateKey } = await generateKeyPair('RS256');
  keys = createLocalJWKSet({ keys: [{ ...(await exportJWK(publicKey)), alg: 'RS256' }] });
  sign = (claims, audience = '1000') =>
    new SignJWT(claims)
      .setProtectedHeader({ alg: 'RS256' })
      .setIssuer('https://oauth.telegram.org')
      .setAudience(audience)
      .setExpirationTime('5m')
      .sign(privateKey);
}, 60_000);

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const cookiesFrom = (response: Response) =>
  response.headers
    .getSetCookie()
    .filter((cookie) => !/max-age=0/i.test(cookie))
    .map((cookie) => cookie.split(';')[0])
    .join('; ');

const post = (body: unknown, origin = APP_URL) => ({
  method: 'POST',
  headers: { 'content-type': 'application/json', origin },
  body: JSON.stringify(body),
});

/** Весь путь входа: запрос ссылки, ответ Telegram и возврат в приложение. */
async function signInWithTelegram(idToken: string, state?: string) {
  const app = createApp({ env, db, keys });
  const fetchMock = vi.fn<typeof fetch>(async () =>
    Response.json({ access_token: 'access', token_type: 'Bearer', id_token: idToken }),
  );
  vi.stubGlobal('fetch', fetchMock);

  const start = await app.request(
    '/api/auth/sign-in/social',
    post({ provider: 'telegram', callbackURL: '/', errorCallbackURL: '/' }),
  );
  const authorization = new URL(((await start.json()) as { url: string }).url);
  const callback = await app.request(
    `${APP_URL}/api/auth/callback/telegram?code=abc&state=${state ?? authorization.searchParams.get('state')}`,
    { headers: { cookie: cookiesFrom(start) } },
  );
  const me = await app.request('/api/me', { headers: { cookie: cookiesFrom(callback) } });

  return { app, authorization, callback, me, fetchMock };
}

describe('api', () => {
  it('reports health without any configuration', async () => {
    const response = await createApp({ env: {} }).request('/api/health');

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ status: 'ok' });
  });

  it('answers unknown routes with a JSON 404', async () => {
    const response = await createApp({ env: {} }).request('/api/nope');

    expect(response.status).toBe(404);
    expect(await response.json()).toMatchObject({ error: { code: 'NOT_FOUND' } });
  });

  it('turns sign-in off until it is configured', async () => {
    const app = createApp({ env: {} });

    expect(await (await app.request('/api/auth-config')).json()).toEqual({
      telegram: false,
      devLogin: false,
    });
    expect((await app.request('/api/auth/sign-out', post({}))).status).toBe(503);
    expect((await app.request('/api/me')).status).toBe(401);
  });
});

describe('telegram sign-in', () => {
  const claims = { sub: 'opaque-1', id: 42, name: 'Test Lifter', picture: 'https://t.me/p.jpg' };

  it('sends the user to Telegram with PKCE and the registered callback', async () => {
    const { authorization } = await signInWithTelegram(await sign(claims));

    expect(authorization.origin + authorization.pathname).toBe('https://oauth.telegram.org/auth');
    expect(Object.fromEntries(authorization.searchParams)).toMatchObject({
      client_id: '1000',
      redirect_uri: `${APP_URL}/api/auth/callback/telegram`,
      code_challenge_method: 'S256',
      scope: 'openid profile',
    });
  });

  it('registers a new user with the Telegram id, name and photo', async () => {
    const { callback, me } = await signInWithTelegram(await sign(claims));

    expect(callback.status).toBe(302);
    expect(await me.json()).toMatchObject({ name: 'Test Lifter', image: 'https://t.me/p.jpg' });

    const rows = await db.select().from(user).where(eq(user.telegramId, '42'));
    expect(rows).toHaveLength(1);
    const [linked] = await db.select().from(account).where(eq(account.userId, rows[0]!.id));
    expect(linked).toMatchObject({ providerId: 'telegram', accountId: '42' });
  });

  it('signs the same user in again and keeps a name they changed', async () => {
    await db.update(user).set({ name: 'My own name' }).where(eq(user.telegramId, '42'));

    const { me } = await signInWithTelegram(await sign(claims));

    expect(await me.json()).toMatchObject({ name: 'My own name' });
    expect(await db.select().from(user).where(eq(user.telegramId, '42'))).toHaveLength(1);
  });

  it('rejects a token issued for another bot', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});

    const { callback, me } = await signInWithTelegram(await sign({ ...claims, id: 7 }, '9999'));

    expect(callback.headers.get('location')).toContain('error=');
    expect(me.status).toBe(401);
    expect(await db.select().from(user).where(eq(user.telegramId, '7'))).toEqual([]);
  });

  it('rejects a foreign state without calling Telegram', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});

    const { me, fetchMock } = await signInWithTelegram(await sign(claims), 'forged');

    expect(me.status).toBe(401);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('ignores a Telegram id sent by the client', async () => {
    const { app, callback } = await signInWithTelegram(await sign(claims));

    await app.request('/api/auth/update-user', {
      ...post({ telegramId: '1' }),
      headers: { ...post({}).headers, cookie: cookiesFrom(callback) },
    });

    expect(await db.select().from(user).where(eq(user.telegramId, '1'))).toEqual([]);
  });

  it('ends the session on sign-out', async () => {
    const { app, callback } = await signInWithTelegram(await sign(claims));
    const cookie = cookiesFrom(callback);

    await app.request('/api/auth/sign-out', {
      ...post({}),
      headers: { ...post({}).headers, cookie },
    });

    expect((await app.request('/api/me', { headers: { cookie } })).status).toBe(401);
  });
});

describe('dev sign-in', () => {
  const signInDev = (source: Record<string, string>) =>
    createApp({ env: source, db }).request('/api/auth/sign-in/dev', post({}, source.APP_URL));

  it('creates a test user on localhost', async () => {
    const app = createApp({ env: localEnv, db });

    const response = await app.request('/api/auth/sign-in/dev', post({}, localEnv.APP_URL));
    const me = await app.request('/api/me', { headers: { cookie: cookiesFrom(response) } });

    expect(await me.json()).toMatchObject({ name: 'Dev Lifter', image: null });
  });

  it.each([
    ['on a public address', { ...localEnv, APP_URL: 'https://pumpass.example' }],
    ['on Vercel', { ...localEnv, VERCEL: '1' }],
    ['in production', { ...localEnv, NODE_ENV: 'production' }],
  ])('does not exist %s', async (_, source) => {
    const response = await signInDev(source);

    expect(response.status).toBe(404);
    expect(response.headers.getSetCookie()).toEqual([]);
  });
});
