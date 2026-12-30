import { createRemoteJWKSet, jwtVerify, type JWTVerifyGetKey } from 'jose';
import { z } from 'zod';

const ISSUER = 'https://oauth.telegram.org';

export const telegramKeys = createRemoteJWKSet(new URL(`${ISSUER}/.well-known/jwks.json`));

const claimsSchema = z.object({
  id: z.coerce.number().int().positive(),
  name: z.string().min(1),
  picture: z.string().optional(),
});

/** Настройки Telegram Login как провайдера OpenID Connect для Better Auth. */
export function telegramProvider(
  bot: { clientId: string; clientSecret: string },
  keys: JWTVerifyGetKey,
) {
  return {
    providerId: 'telegram',
    name: 'Telegram',
    ...bot,
    authorizationUrl: `${ISSUER}/auth`,
    tokenUrl: `${ISSUER}/token`,
    authentication: 'basic' as const,
    scopes: ['openid', 'profile'],

    async getUserInfo({ idToken }: { idToken?: string }) {
      if (!idToken) return null;
      try {
        const { payload } = await jwtVerify(idToken, keys, {
          issuer: ISSUER,
          audience: bot.clientId,
        });
        const claims = claimsSchema.parse(payload);
        const id = String(claims.id);
        return {
          id,
          name: claims.name,
          image: claims.picture,
          // Telegram не отдаёт почту, а Better Auth без неё не создаёт пользователя.
          email: `${id}@telegram.invalid`,
          emailVerified: false,
        };
      } catch (error) {
        console.error('Telegram id_token was rejected', error);
        return null;
      }
    },
  };
}
