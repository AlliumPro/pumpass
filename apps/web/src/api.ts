import {
  authConfigSchema,
  inbodyConfigSchema,
  inbodyReadingSchema,
  inbodySchema,
  exerciseSchema,
  exerciseUsageSchema,
  logSchema,
  measurementSchema,
  photoSchema,
  meSchema,
  profileSchema,
  type Profile,
  planSchema,
  workoutPageSchema,
  workoutSchema,
  type AuthConfig,
  type Exercise,
  type ExerciseInput,
  type ExerciseUsage,
  type Inbody,
  type InbodyInput,
  type InbodyReading,
  type Log,
  type Me,
  type Measurement,
  type MeasurementInput,
  type Photo,
  type PhotoInput,
  type Plan,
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

export const getPlan = async (): Promise<Plan> => planSchema.parse(await getJson('/api/plan'));

export const getLog = async (): Promise<Log> => logSchema.parse(await getJson('/api/log'));

export const getExerciseUsage = async (): Promise<ExerciseUsage[]> =>
  z.array(exerciseUsageSchema).parse(await getJson('/api/exercises'));

export const createExercise = async (input: ExerciseInput): Promise<Exercise> =>
  exerciseSchema.parse(await postJson('/api/exercises', input));

export const updateExercise = async (id: string, input: ExerciseInput) => {
  await send(`/api/exercises/${encodeURIComponent(id)}`, 'PATCH', input);
};

export const mergeExercise = async (id: string, into: string) => {
  await send(`/api/exercises/${encodeURIComponent(id)}/merge`, 'POST', { into });
};

export const saveWorkout = async (id: string, input: WorkoutInput) => {
  await send(`/api/workouts/${encodeURIComponent(id)}`, 'PUT', input);
};

export const markReviewed = async (id: string) => {
  await send(`/api/workouts/${encodeURIComponent(id)}/reviewed`, 'POST');
};

export const deleteWorkout = async (id: string) => {
  await send(`/api/workouts/${encodeURIComponent(id)}`, 'DELETE');
};

export const getProfile = async (): Promise<Profile> =>
  profileSchema.parse(await getJson('/api/profile'));

export const updateProfile = async (profile: Profile) => {
  await send('/api/profile', 'PUT', profile);
};

export const updateAvatar = async (image: string) => {
  await send('/api/me/image', 'PUT', { image });
};

export const getMeasurements = async (): Promise<Measurement[]> =>
  z.array(measurementSchema).parse(await getJson('/api/measurements'));

export const createMeasurement = async (input: MeasurementInput) => {
  await send('/api/measurements', 'POST', input);
};

export const updateMeasurement = async (id: string, input: MeasurementInput) => {
  await send(`/api/measurements/${encodeURIComponent(id)}`, 'PUT', input);
};

export const deleteMeasurement = async (id: string) => {
  await send(`/api/measurements/${encodeURIComponent(id)}`, 'DELETE');
};

export const photoUrl = (id: string) => `/api/photos/${encodeURIComponent(id)}`;

export const getPhotos = async (): Promise<Photo[]> =>
  z.array(photoSchema).parse(await getJson('/api/photos'));

/** Файл уходит как есть, а дата и вид — в адресе. */
export async function uploadPhoto(input: PhotoInput, file: Blob): Promise<Photo> {
  const path = `/api/photos?${new URLSearchParams(input)}`;
  const response = await fetch(path, {
    method: 'POST',
    headers: { 'Content-Type': file.type },
    body: file,
  });
  if (!response.ok) throw new ApiError(path, response.status);
  return photoSchema.parse(await response.json());
}

export const updatePhoto = async (id: string, input: PhotoInput) => {
  await send(photoUrl(id), 'PATCH', input);
};

export const deletePhoto = async (id: string) => {
  await send(photoUrl(id), 'DELETE');
};

export const getInbody = async (): Promise<Inbody[]> =>
  z.array(inbodySchema).parse(await getJson('/api/inbody'));

export const getInbodyConfig = async () =>
  inbodyConfigSchema.parse(await getJson('/api/inbody/config'));

export const readInbodyPhoto = async (photoId: string): Promise<InbodyReading> =>
  inbodyReadingSchema.parse(await postJson(`/api/inbody/recognize/${encodeURIComponent(photoId)}`));

export const createInbody = async (input: InbodyInput) => {
  await send('/api/inbody', 'POST', input);
};

export const updateInbody = async (id: string, input: InbodyInput) => {
  await send(`/api/inbody/${encodeURIComponent(id)}`, 'PUT', input);
};

export const deleteInbody = async (id: string) => {
  await send(`/api/inbody/${encodeURIComponent(id)}`, 'DELETE');
};
