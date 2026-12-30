import { z } from 'zod';

const optional = z
  .string()
  .optional()
  .transform((value) => value || undefined);

const envSchema = z.object({
  APP_URL: optional,
  TELEGRAM_CLIENT_ID: optional,
  TELEGRAM_CLIENT_SECRET: optional,
  AUTH_SECRET: optional,
});

export type TelegramConfig = {
  appUrl: string;
  clientId: string;
  clientSecret: string;
  secret: string;
};

/** Настройки входа через Telegram; `null`, пока заданы не все переменные. */
export function readTelegramConfig(source: Record<string, string | undefined>) {
  const env = envSchema.parse(source);
  const { APP_URL, TELEGRAM_CLIENT_ID, TELEGRAM_CLIENT_SECRET, AUTH_SECRET } = env;
  if (!APP_URL || !TELEGRAM_CLIENT_ID || !TELEGRAM_CLIENT_SECRET || !AUTH_SECRET) return null;
  if (AUTH_SECRET.length < 32) return null;

  return {
    appUrl: APP_URL.replace(/\/+$/, ''),
    clientId: TELEGRAM_CLIENT_ID,
    clientSecret: TELEGRAM_CLIENT_SECRET,
    secret: AUTH_SECRET,
  } satisfies TelegramConfig;
}
