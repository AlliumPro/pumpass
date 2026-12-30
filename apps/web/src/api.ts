import { authConfigSchema, meSchema, type AuthConfig, type Me } from '@pumpass/shared';
import { z } from 'zod';

async function getJson(path: string): Promise<unknown> {
  const response = await fetch(path);
  if (!response.ok) throw new Error(`${path}: ${response.status}`);
  return response.json();
}

async function postJson(path: string, body: unknown = {}): Promise<unknown> {
  const response = await fetch(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!response.ok) throw new Error(`${path}: ${response.status}`);
  return response.json();
}

export const getAuthConfig = async (): Promise<AuthConfig> =>
  authConfigSchema.parse(await getJson('/api/auth-config'));

/** `null`, если вход не выполнен; ошибка, если сервер недоступен. */
export async function getMe(): Promise<Me | null> {
  const response = await fetch('/api/me');
  if (response.status === 401) return null;
  if (!response.ok) throw new Error(`/api/me: ${response.status}`);
  return meSchema.parse(await response.json());
}

/** Уводит на страницу Telegram, откуда браузер вернётся уже с сессией. */
export async function signInWithTelegram(): Promise<void> {
  const answer = await postJson('/api/auth/sign-in/social', {
    provider: 'telegram',
    callbackURL: '/',
    errorCallbackURL: '/',
  });
  window.location.assign(z.object({ url: z.url() }).parse(answer).url);
}

export const signInDev = async () => {
  await postJson('/api/auth/sign-in/dev');
};

export const signOut = async () => {
  await postJson('/api/auth/sign-out');
};
