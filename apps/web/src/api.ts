import { authCheckSchema, healthSchema } from '@pumpass/shared';

async function getJson(path: string): Promise<unknown> {
  const response = await fetch(path);
  if (!response.ok) throw new Error(`${path}: ${response.status}`);
  return response.json();
}

export const getHealth = async () => healthSchema.parse(await getJson('/api/health'));

export const getAuthCheck = async () => authCheckSchema.parse(await getJson('/api/auth-check'));

export const resetAuthCheck = async () => {
  await fetch('/api/auth-check', { method: 'DELETE' });
};
