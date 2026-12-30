import { createLocalJWKSet, exportJWK, generateKeyPair, SignJWT } from 'jose';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { createApp } from './app.ts';
import type { OidcDeps } from './lib/telegram-oidc.ts';

const env = {
  APP_URL: 'https://app.test',
  TELEGRAM_CLIENT_ID: '1000',
  TELEGRAM_CLIENT_SECRET: 'test-secret',
  AUTH_SECRET: 'x'.repeat(32),
};

let keys: OidcDeps['keys'];
let sign: (audience: string) => Promise<string>;

beforeAll(async () => {
  const { publicKey, privateKey } = await generateKeyPair('RS256');
  keys = createLocalJWKSet({ keys: [{ ...(await exportJWK(publicKey)), alg: 'RS256' }] });
  sign = (audience) =>
    new SignJWT({ id: 42, name: 'Test Lifter', preferred_username: 'lifter' })
      .setProtectedHeader({ alg: 'RS256' })
      .setIssuer('https://oauth.telegram.org')
      .setAudience(audience)
      .setExpirationTime('5m')
      .sign(privateKey);
});

const cookieFrom = (response: Response, name: string) =>
  response.headers
    .getSetCookie()
    .find((cookie) => cookie.startsWith(`${name}=`))
    ?.split(';')[0] ?? '';

async function logIn(idToken: () => Promise<string>, state?: string) {
  const fetchMock = vi.fn<typeof fetch>(async () => Response.json({ id_token: await idToken() }));
  const app = createApp({ env, oidc: { fetch: fetchMock, keys } });

  const start = await app.request('/api/auth-check/telegram');
  const location = new URL(start.headers.get('location')!);
  const callback = await app.request(
    `/api/auth-check/telegram/callback?code=abc&state=${state ?? location.searchParams.get('state')}`,
    { headers: { cookie: cookieFrom(start, 'tg_flow') } },
  );

  return { app, location, callback, fetchMock };
}

describe('api', () => {
  it('reports health', async () => {
    const response = await createApp({ env: {} }).request('/api/health');

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ status: 'ok' });
  });

  it('answers unknown routes with a JSON 404', async () => {
    const response = await createApp({ env: {} }).request('/api/nope');

    expect(response.status).toBe(404);
    expect(await response.json()).toMatchObject({ error: { code: 'NOT_FOUND' } });
  });
});

describe('telegram login check', () => {
  it('says when Telegram is not configured', async () => {
    const response = await createApp({ env: {} }).request('/api/auth-check');

    expect(await response.json()).toEqual({ configured: false, profile: null });
  });

  it('redirects to Telegram with PKCE and the registered callback', async () => {
    const { location } = await logIn(() => sign('1000'));

    expect(location.origin + location.pathname).toBe('https://oauth.telegram.org/auth');
    expect(Object.fromEntries(location.searchParams)).toMatchObject({
      client_id: '1000',
      redirect_uri: 'https://app.test/api/auth-check/telegram/callback',
      code_challenge_method: 'S256',
    });
  });

  it('keeps the verified profile in a signed cookie', async () => {
    const { app, callback } = await logIn(() => sign('1000'));

    expect(callback.headers.get('location')).toBe('https://app.test/?login=ok');
    const me = await app.request('/api/auth-check', {
      headers: { cookie: cookieFrom(callback, 'tg_profile') },
    });
    expect(await me.json()).toEqual({
      configured: true,
      profile: { id: 42, name: 'Test Lifter', username: 'lifter' },
    });
  });

  it('rejects a foreign state without calling Telegram', async () => {
    const { callback, fetchMock } = await logIn(() => sign('1000'), 'forged');

    expect(callback.headers.get('location')).toBe('https://app.test/?login=bad-state');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('rejects a token issued for another bot', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const { callback } = await logIn(() => sign('9999'));

    expect(callback.headers.get('location')).toBe('https://app.test/?login=failed');
    expect(cookieFrom(callback, 'tg_profile')).toBe('');
  });
});
