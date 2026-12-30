import {
  authConfigSchema,
  exerciseSchema,
  meSchema,
  workoutPageSchema,
  workoutSchema,
  type AuthConfig,
  type Exercise,
  type Me,
  type Workout,
  type WorkoutInput,
  type WorkoutKind,
  type WorkoutPage,
} from '@pumpass/shared';
import { z } from 'zod';

export class ApiError extends Error {
  readonly status: number;

  constructor(path: string, status: number) {
    super(`${path}: ${status}`);
    this.status = status;
  }
}

async function send(path: string, method = 'GET', body?: unknown): Promise<Response> {
  const response = await fetch(path, {
    method,
    headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!response.ok) throw new ApiError(path, response.status);
  return response;
}

const getJson = async (path: string): Promise<unknown> => (await send(path)).json();

const postJson = async (path: string, body: unknown = {}): Promise<unknown> =>
  (await send(path, 'POST', body)).json();

export const getAuthConfig = async (): Promise<AuthConfig> =>
  authConfigSchema.parse(await getJson('/api/auth-config'));

/** `null`, если вход не выполнен; ошибка, если сервер недоступен. */
export async function getMe(): Promise<Me | null> {
  try {
    return meSchema.parse(await getJson('/api/me'));
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) return null;
    throw error;
  }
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

export type HistoryFilter = { kind: WorkoutKind | null; review: boolean };

export async function getWorkouts(filter: HistoryFilter, offset: number): Promise<WorkoutPage> {
  const query = new URLSearchParams({ offset: String(offset) });
  if (filter.kind) query.set('kind', filter.kind);
  if (filter.review) query.set('review', '1');
  return workoutPageSchema.parse(await getJson(`/api/workouts?${query}`));
}

export const getWorkout = async (id: string): Promise<Workout> =>
  workoutSchema.parse(await getJson(`/api/workouts/${encodeURIComponent(id)}`));

export const getExercises = async (): Promise<Exercise[]> =>
  z.array(exerciseSchema).parse(await getJson('/api/exercises'));

export const saveWorkout = async (id: string, input: WorkoutInput) => {
  await send(`/api/workouts/${encodeURIComponent(id)}`, 'PUT', input);
};

export const markReviewed = async (id: string) => {
  await send(`/api/workouts/${encodeURIComponent(id)}/reviewed`, 'POST');
};

export const deleteWorkout = async (id: string) => {
  await send(`/api/workouts/${encodeURIComponent(id)}`, 'DELETE');
};
