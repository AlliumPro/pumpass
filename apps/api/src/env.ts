import { z } from 'zod';

const optional = z
  .string()
  .optional()
  .transform((value) => value || undefined);

const envSchema = z.object({
  APP_URL: optional,
  AUTH_SECRET: optional,
  TELEGRAM_CLIENT_ID: optional,
  TELEGRAM_CLIENT_SECRET: optional,
  NODE_ENV: optional,
  VERCEL: optional,
});

export type AuthConfig = {
  appUrl: string;
  secret: string;
  /** `null`, пока не заданы данные бота. */
  telegram: { clientId: string; clientSecret: string } | null;
  /** Вход без Telegram, только на своей машине. */
  devLogin: boolean;
};

const LOCAL_HOSTS = ['localhost', '127.0.0.1', '[::1]'];

/** Настройки входа; `null`, пока не заданы адрес приложения и секрет от 32 символов. */
export function readAuthConfig(source: Record<string, string | undefined>): AuthConfig | null {
  const env = envSchema.parse(source);
  if (!env.APP_URL || !env.AUTH_SECRET || env.AUTH_SECRET.length < 32) return null;

  const appUrl = env.APP_URL.replace(/\/+$/, '');
  const { TELEGRAM_CLIENT_ID: clientId, TELEGRAM_CLIENT_SECRET: clientSecret } = env;

  return {
    appUrl,
    secret: env.AUTH_SECRET,
    telegram: clientId && clientSecret ? { clientId, clientSecret } : null,
    // Все три условия сразу: на деплое не должно быть ни одного способа его включить по ошибке.
    devLogin:
      LOCAL_HOSTS.includes(new URL(appUrl).hostname) &&
      !env.VERCEL &&
      env.NODE_ENV !== 'production',
  };
}
