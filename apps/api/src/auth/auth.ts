import { betterAuth } from 'better-auth';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { genericOAuth } from 'better-auth/plugins';
import { eq } from 'drizzle-orm';
import type { JWTVerifyGetKey } from 'jose';
import type { Db } from '../db/client.ts';
import * as schema from '../db/schema/index.ts';
import type { AuthConfig } from '../env.ts';
import { devLogin } from './dev-login.ts';
import { telegramProvider } from './telegram.ts';

const DAY = 60 * 60 * 24;

export function createAuth(config: AuthConfig, db: Db, keys: JWTVerifyGetKey) {
  const readOnly = { type: 'boolean' as const, input: false, defaultValue: false };

  return betterAuth({
    baseURL: config.appUrl,
    secret: config.secret,
    database: drizzleAdapter(db, { provider: 'pg', schema }),
    user: {
      additionalFields: {
        telegramId: { type: 'string', input: false, required: false },
        nameEdited: readOnly,
        imageEdited: readOnly,
      },
    },
    // Приложением пользуются несколько раз в неделю: сессия не должна успевать истечь.
    session: { expiresIn: 30 * DAY, updateAge: DAY },
    account: { encryptOAuthTokens: true },
    // Ошибки входа показывает само приложение, а не служебная страница API.
    onAPIError: { errorURL: `${config.appUrl}/` },
    // Поля с `input: false` Better Auth не берёт из профиля провайдера, поэтому Telegram ID
    // записывается отдельно, когда аккаунт Telegram привязывается к новому пользователю.
    databaseHooks: {
      account: {
        create: {
          after: async (created) => {
            if (created.providerId !== 'telegram') return;
            await db
              .update(schema.user)
              .set({ telegramId: created.accountId })
              .where(eq(schema.user.id, created.userId));
          },
        },
      },
    },
    plugins: [
      genericOAuth({
        config: config.telegram ? [telegramProvider(config.telegram, keys)] : [],
      }),
      ...(config.devLogin ? [devLogin] : []),
    ],
    telemetry: { enabled: false },
  });
}

export type Auth = ReturnType<typeof createAuth>;
