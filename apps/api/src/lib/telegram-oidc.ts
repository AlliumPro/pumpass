import { telegramProfileSchema, type TelegramProfile } from '@pumpass/shared';
import { createRemoteJWKSet, jwtVerify, type JWTVerifyGetKey } from 'jose';
import { createHash, randomBytes } from 'node:crypto';
import type { TelegramConfig } from '../env.ts';

const ISSUER = 'https://oauth.telegram.org';

export type OidcDeps = {
  fetch: typeof fetch;
  keys: JWTVerifyGetKey;
};

export const defaultOidcDeps: OidcDeps = {
  fetch: (input, init) => fetch(input, init),
  keys: createRemoteJWKSet(new URL(`${ISSUER}/.well-known/jwks.json`)),
};

export const redirectUri = (config: TelegramConfig) =>
  `${config.appUrl}/api/auth-check/telegram/callback`;

export function createAuthorization(config: TelegramConfig) {
  const state = randomBytes(16).toString('base64url');
  const verifier = randomBytes(32).toString('base64url');

  const url = new URL(`${ISSUER}/auth`);
  url.search = new URLSearchParams({
    client_id: config.clientId,
    redirect_uri: redirectUri(config),
    response_type: 'code',
    scope: 'openid profile',
    state,
    code_challenge: createHash('sha256').update(verifier).digest('base64url'),
    code_challenge_method: 'S256',
  }).toString();

  return { url: url.toString(), state, verifier };
}

export async function exchangeCode(
  config: TelegramConfig,
  deps: OidcDeps,
  code: string,
  verifier: string,
): Promise<TelegramProfile> {
  const credentials = Buffer.from(`${config.clientId}:${config.clientSecret}`).toString('base64');
  const response = await deps.fetch(`${ISSUER}/token`, {
    method: 'POST',
    headers: {
      Authorization: `Basic ${credentials}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: new URLSearchParams({
      grant_type: 'authorization_code',
      code,
      redirect_uri: redirectUri(config),
      client_id: config.clientId,
      code_verifier: verifier,
    }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) throw new Error(`Telegram token endpoint answered ${response.status}`);

  const { id_token: idToken } = (await response.json()) as { id_token?: unknown };
  if (typeof idToken !== 'string') throw new Error('Telegram did not return an id_token');

  const { payload } = await jwtVerify(idToken, deps.keys, {
    issuer: ISSUER,
    audience: config.clientId,
  });

  return telegramProfileSchema.parse({
    id: payload.id,
    name: payload.name,
    username: payload.preferred_username,
    picture: payload.picture,
  });
}
