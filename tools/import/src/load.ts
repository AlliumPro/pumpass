import { exerciseNameKey } from '@pumpass/shared';
import { and, eq, inArray, isNotNull, isNull, or } from 'drizzle-orm';
import type { Db } from '../../../apps/api/src/db/client.ts';
import * as schema from '../../../apps/api/src/db/schema/index.ts';
import type { Resolved } from './resolve.ts';
import type { ParsedPhoto } from './types.ts';

const {
  bodyMeasurement,
  exercise,
  exerciseAlias,
  gym,
  photo,
  user,
  workout,
  workoutExercise,
  workoutSet,
  workoutType,
} = schema;

export type LoadOptions = {
  telegramId?: string;
  /** Без неё фото пропускаются. */
  uploadPhoto?: (photo: ParsedPhoto, blobPath: string) => Promise<void>;
  onProgress?: (message: string) => void;
};

export type LoadStats = {
  workouts: number;
  sets: number;
  exercises: number;
  measurements: number;
  photos: number;
};

const chunks = <T>(list: T[], size = 500) =>
  Array.from({ length: Math.ceil(list.length / size) }, (_, index) =>
    list.slice(index * size, (index + 1) * size),
  );

async function findUser(db: Db, telegramId: string | undefined) {
  const users = await db
    .select({ id: user.id, telegramId: user.telegramId })
    .from(user)
    .where(telegramId ? eq(user.telegramId, telegramId) : isNotNull(user.telegramId));

  if (users.length === 1) return users[0]!.id;
  throw new Error(
    users.length
      ? `Пользователей несколько, укажите --telegram-id: ${users.map((u) => u.telegramId).join(', ')}`
      : 'Пользователь не найден: сначала войдите в приложение через Telegram',
  );
}

/**
 * Переносит разобранный канал одному пользователю. Ключ записи — ID сообщения, поэтому повторный
 * запуск добавляет только новое и ничего не перезаписывает.
 */
export async function loadData(
  db: Db,
  data: Resolved,
  options: LoadOptions = {},
): Promise<LoadStats> {
  if (data.unresolved.length) {
    throw new Error(
      `Не сопоставлены названия: ${data.unresolved.map((item) => item.name).join(', ')}`,
    );
  }
  const userId = await findUser(db, options.telegramId);

  const stats = await db.transaction(async (tx) => {
    const types = new Map(
      (await tx.select().from(workoutType).where(isNull(workoutType.userId))).map((row) => [
        row.slug,
        row.id,
      ]),
    );

    // Переименованные и объединённые в приложении упражнения находятся по прежнему названию.
    const aliases = await tx
      .select()
      .from(exerciseAlias)
      .where(or(isNull(exerciseAlias.userId), eq(exerciseAlias.userId, userId)));
    const aliasIds = new Map(aliases.map((row) => [row.aliasKey, row.exerciseId]));
    const custom = new Map(
      data.workouts
        .flatMap((item) => item.exercises)
        .filter((item) => item.custom)
        .map((item) => [exerciseNameKey(item.exercise), item] as const)
        .filter(([nameKey]) => !aliasIds.has(nameKey)),
    );
    if (custom.size) {
      await tx
        .insert(exercise)
        .values(
          [...custom].map(([nameKey, item]) => ({
            userId,
            name: item.exercise,
            nameKey,
            muscleGroup: item.muscle,
          })),
        )
        .onConflictDoNothing();
    }
    const shared = await tx.select().from(exercise).where(isNull(exercise.userId));
    const own = await tx.select().from(exercise).where(eq(exercise.userId, userId));
    const exerciseIds = new Map([
      ...aliasIds,
      ...[...own, ...shared].map((row) => [row.nameKey, row.id] as const),
    ]);
    const exerciseId = (name: string) => {
      const id = exerciseIds.get(exerciseNameKey(name));
      if (!id) throw new Error(`Нет упражнения «${name}»: запустите npm run db:migrate`);
      return id;
    };

    if (data.gyms.length) {
      await tx
        .insert(gym)
        .values(data.gyms.map((name) => ({ userId, name })))
        .onConflictDoNothing();
    }
    const gymIds = new Map(
      (await tx.select().from(gym).where(eq(gym.userId, userId))).map((row) => [row.name, row.id]),
    );

    const loaded = new Set(
      (
        await tx
          .select({ id: workout.sourceMessageId })
          .from(workout)
          .where(and(eq(workout.userId, userId), isNotNull(workout.sourceMessageId)))
      ).map((row) => row.id),
    );
    const fresh = data.workouts.filter((item) => !loaded.has(item.messageId));

    const workoutIds = new Map<number, string>();
    for (const part of chunks(fresh, 100)) {
      const rows = await tx
        .insert(workout)
        .values(
          part.map((item) => {
            const typeId = types.get(item.type);
            if (!typeId) throw new Error('Нет типов тренировок: запустите npm run db:migrate');
            return {
              userId,
              date: item.date,
              typeId,
              gymId: item.gym ? gymIds.get(item.gym)! : null,
              status: 'done' as const,
              title: item.title,
              sourceMessageId: item.messageId,
              sourceText: item.sourceText,
              reviewReason: item.reviewReason,
            };
          }),
        )
        .returning({ id: workout.id, messageId: workout.sourceMessageId });
      for (const row of rows) workoutIds.set(row.messageId!, row.id);
    }

    const planned = fresh.flatMap((item) =>
      item.exercises.map((entry, position) => ({
        entry,
        workoutId: workoutIds.get(item.messageId)!,
        position,
      })),
    );
    const entryIds = new Map<string, string>();
    for (const part of chunks(planned)) {
      const rows = await tx
        .insert(workoutExercise)
        .values(
          part.map(({ entry, workoutId, position }) => ({
            workoutId,
            position,
            exerciseId: exerciseId(entry.exercise),
            skipped: entry.skipped,
            note: entry.note,
          })),
        )
        .returning({
          id: workoutExercise.id,
          workoutId: workoutExercise.workoutId,
          position: workoutExercise.position,
        });
      for (const row of rows) entryIds.set(`${row.workoutId}:${row.position}`, row.id);
    }

    const sets = planned.flatMap(({ entry, workoutId, position }) =>
      entry.sets.map((set, index) => ({
        ...set,
        workoutExerciseId: entryIds.get(`${workoutId}:${position}`)!,
        position: index,
      })),
    );
    for (const part of chunks(sets)) await tx.insert(workoutSet).values(part);

    const measurements = data.measurements.length
      ? await tx
          .insert(bodyMeasurement)
          .values(
            data.measurements.map((item) => ({
              ...item.values,
              userId,
              date: item.date,
              dateApproximate: item.dateApproximate,
              sourceMessageId: item.messageId,
            })),
          )
          .onConflictDoNothing()
          .returning({ id: bodyMeasurement.id })
      : [];

    return {
      workouts: fresh.length,
      exercises: planned.length,
      sets: sets.length,
      measurements: measurements.length,
    };
  });

  let photos = 0;
  if (options.uploadPhoto && data.photos.length) {
    const ids = data.photos.map((item) => item.messageId);
    const loaded = new Set(
      (
        await db
          .select({ id: photo.sourceMessageId })
          .from(photo)
          .where(and(eq(photo.userId, userId), inArray(photo.sourceMessageId, ids)))
      ).map((row) => row.id),
    );

    for (const item of data.photos) {
      if (loaded.has(item.messageId)) continue;
      // Путь постоянный: после обрыва файл перезапишется, а не появится вторым.
      const blobPath = `photos/${userId}/telegram-${item.messageId}.jpg`;
      await options.uploadPhoto(item, blobPath);
      await db.insert(photo).values({
        userId,
        blobPath,
        contentType: 'image/jpeg',
        kind: item.kind,
        takenOn: item.takenOn,
        dateApproximate: item.dateApproximate,
        note: item.note,
        sourceMessageId: item.messageId,
      });
      photos += 1;
      options.onProgress?.(`Фото ${photos}`);
    }
  }

  return { ...stats, photos };
}
