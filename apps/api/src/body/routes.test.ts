import type { Inbody, Measurement, Me, Photo, Profile } from '@pumpass/shared';
import { eq } from 'drizzle-orm';
import { beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../app.ts';
import * as schema from '../db/schema/index.ts';
import type { PhotoStore } from '../photos/store.ts';
import { createTestDb } from '../test/db.ts';

const APP_URL = 'http://localhost:5173';
const env = { APP_URL, AUTH_SECRET: 'x'.repeat(32) };
const files = new Map<string, ArrayBuffer>();
const store: PhotoStore = {
  put: async (path, data) => void files.set(path, data),
  get: async (path) => {
    const data = files.get(path);
    return data ? new Blob([data]).stream() : null;
  },
  del: async (path) => void files.delete(path),
};
// Начало настоящего JPEG: сервер смотрит только на первые байты.
const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]);

let request: (path: string, method?: string, body?: unknown) => Promise<Response>;
let upload: (body: Uint8Array<ArrayBuffer>) => Promise<Response>;
let foreignPhoto: string;
let renameInTelegram: (name: string) => Promise<unknown>;
let foreignMeasurement: string;

const json = async <T>(path: string) => (await (await request(path)).json()) as T;

beforeAll(async () => {
  const db = await createTestDb();
  const app = createApp({
    env,
    db,
    photos: store,
    recognize: async () => ({
      date: '2030-03-01',
      weightKg: 82,
      muscleKg: 38.5,
      fatKg: 12,
      fatPercent: 14.6,
      bmi: null,
      visceralFat: 6,
      basalMetabolicRate: 1850,
    }),
  });

  // Так поступает вход через Telegram, пока имя не правили вручную.
  renameInTelegram = (name) =>
    db.update(schema.user).set({ name }).where(eq(schema.user.email, 'dev@dev.invalid'));

  await db.insert(schema.user).values({ id: 'other', name: 'Other', email: 'other@dev.invalid' });
  const [photo] = await db
    .insert(schema.photo)
    .values({
      userId: 'other',
      blobPath: 'photos/other/a.jpg',
      contentType: 'image/jpeg',
      takenOn: '2030-01-01',
    })
    .returning();
  const [measurement] = await db
    .insert(schema.bodyMeasurement)
    .values({ userId: 'other', date: '2030-01-01', weightKg: 99 })
    .returning();
  foreignPhoto = photo!.id;
  foreignMeasurement = measurement!.id;
  files.set('photos/other/a.jpg', jpeg.buffer);

  const signIn = await app.request('/api/auth/sign-in/dev', {
    method: 'POST',
    headers: { Origin: APP_URL, 'Content-Type': 'application/json' },
    body: '{}',
  });
  const cookie = signIn.headers
    .getSetCookie()
    .map((value) => value.split(';')[0])
    .join('; ');

  request = async (path, method = 'GET', body) =>
    app.request(path, {
      method,
      headers: { Cookie: cookie, Origin: APP_URL, 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  upload = async (body) =>
    app.request('/api/photos?kind=progress&takenOn=2030-03-01', {
      method: 'POST',
      headers: { Cookie: cookie, Origin: APP_URL, 'Content-Type': 'image/jpeg' },
      body,
    });
});

describe('measurements', () => {
  it('saves, corrects and deletes own entries only', async () => {
    expect((await request('/api/measurements', 'POST', { date: '2030-02-01' })).status).toBe(400);
    const input = { date: '2030-02-01', weightKg: 80.5, waist: 82 };
    expect((await request('/api/measurements', 'POST', input)).status).toBe(201);

    const [saved, ...rest] = await json<Measurement[]>('/api/measurements');
    expect(rest).toEqual([]);
    expect(saved).toMatchObject({ weightKg: 80.5, waist: 82, chest: null });

    const changed = { ...input, weightKg: 81 };
    expect((await request(`/api/measurements/${saved!.id}`, 'PUT', changed)).status).toBe(204);
    expect((await request(`/api/measurements/${foreignMeasurement}`, 'PUT', changed)).status).toBe(
      404,
    );
    expect((await request(`/api/measurements/${foreignMeasurement}`, 'DELETE')).status).toBe(404);
    expect((await request(`/api/measurements/${saved!.id}`, 'DELETE')).status).toBe(204);
    expect(await json('/api/measurements')).toEqual([]);
  });
});

describe('photos', () => {
  it('stores a photo and gives it back to the owner', async () => {
    expect((await upload(new Uint8Array([1, 2, 3]))).status).toBe(400);
    const created = await upload(jpeg);
    expect(created.status).toBe(201);
    const { id } = (await created.json()) as Photo;

    const file = await request(`/api/photos/${id}`);
    expect(file.headers.get('Cache-Control')).toContain('private');
    expect(new Uint8Array(await file.arrayBuffer())).toEqual(jpeg);

    const change = { kind: 'inbody', takenOn: '2030-03-02' };
    expect((await request(`/api/photos/${id}`, 'PATCH', change)).status).toBe(204);
    expect(await json('/api/photos')).toEqual([{ id, ...change, dateApproximate: false }]);

    expect((await request(`/api/photos/${id}`, 'DELETE')).status).toBe(204);
    expect(files.size).toBe(1);
  });

  it('never shows or touches a foreign photo', async () => {
    expect((await request(`/api/photos/${foreignPhoto}`)).status).toBe(404);
    expect((await request(`/api/photos/${foreignPhoto}`, 'DELETE')).status).toBe(404);
    expect(files.has('photos/other/a.jpg')).toBe(true);
  });
});

describe('profile', () => {
  it('follows Telegram while the name is untouched', async () => {
    const untouched = await json<Profile>('/api/profile');
    expect((await request('/api/profile', 'PUT', untouched)).status).toBe(204);
    await renameInTelegram('Fresh Name');
    expect(await json<Profile>('/api/profile')).toMatchObject({
      firstName: 'Fresh',
      lastName: 'Name',
    });
    await renameInTelegram('Dev Lifter');
  });

  it('splits the Telegram name until the user saves their own', async () => {
    const initial = await json<Profile>('/api/profile');
    expect(initial).toMatchObject({ firstName: 'Dev', lastName: 'Lifter', weeklyGoal: 3 });

    const profile = { ...initial, firstName: 'Iron', lastName: '', heightCm: 180, goal: 'muscle' };
    expect((await request('/api/profile', 'PUT', profile)).status).toBe(204);
    expect(await json<Profile>('/api/profile')).toEqual(profile);
    expect(await json<Me>('/api/me')).toMatchObject({ name: 'Iron' });
  });

  it('rejects an empty name and impossible numbers', async () => {
    const saved = await json<Profile>('/api/profile');
    const put = (patch: object) => request('/api/profile', 'PUT', { ...saved, ...patch });

    expect((await put({ firstName: '  ' })).status).toBe(400);
    expect((await put({ heightCm: 12 })).status).toBe(400);
    expect((await put({ weeklyGoal: 8 })).status).toBe(400);
  });

  it('changes the picture', async () => {
    const image = 'data:image/jpeg;base64,/9j/4AAQ';
    expect((await request('/api/me/image', 'PUT', { image: 'https://x.test/a.png' })).status).toBe(
      400,
    );
    expect((await request('/api/me/image', 'PUT', { image })).status).toBe(204);
    expect(await json<Me>('/api/me')).toMatchObject({ image });
  });
});

describe('inbody', () => {
  it('reads an own photo, but saves only what the user sends', async () => {
    const { id } = (await (await upload(jpeg)).json()) as Photo;

    expect((await request(`/api/inbody/recognize/${foreignPhoto}`, 'POST')).status).toBe(404);
    const reading = await request(`/api/inbody/recognize/${id}`, 'POST');
    expect(await reading.json()).toMatchObject({ muscleKg: 38.5, bmi: null });
    expect(await json('/api/inbody')).toEqual([]);

    const input = { date: '2030-03-01', photoId: id, weightKg: 82, fatPercent: 14.6 };
    expect((await request('/api/inbody', 'POST', input)).status).toBe(201);
    const foreign = { ...input, photoId: foreignPhoto };
    expect((await request('/api/inbody', 'POST', foreign)).status).toBe(400);

    const [saved] = await json<Inbody[]>('/api/inbody');
    expect(saved).toMatchObject({ weightKg: 82, fatPercent: 14.6, muscleKg: null, photoId: id });
    expect((await request(`/api/inbody/${saved!.id}`, 'DELETE')).status).toBe(204);
  });
});
