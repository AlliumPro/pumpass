import { workoutInputSchema, type WorkoutInput } from '@pumpass/shared';
import { z } from 'zod';
import { ApiError, saveWorkout } from './api.ts';
import { draftSchema } from './draft.ts';
import { readStored, writeStored } from './storage.ts';

/** Начатая тренировка. Её ID придуман здесь, с ним она и попадёт на сервер. */
export const activeSchema = z.object({ id: z.uuid(), draft: draftSchema });
export type ActiveWorkout = z.infer<typeof activeSchema>;

/** Законченные тренировки, которые ещё не дошли до сервера. */
export const outboxSchema = z.array(
  z.object({
    id: z.uuid(),
    input: workoutInputSchema,
    /** Сервер отказался принять: повторять без правки бесполезно. */
    rejected: z.boolean(),
  }),
);
export type Pending = z.infer<typeof outboxSchema>[number];

/** Кто входил последним: без сети приложение открывается от его имени. */
export const meKey = 'pumpass:me';

// Ключи различаются по пользователям: с одного телефона могут входить разные люди.
export const activeKey = (userId: string) => `pumpass:active:${userId}`;
export const outboxKey = (userId: string) => `pumpass:outbox:${userId}`;
export const planKey = (userId: string) => `pumpass:plan:${userId}`;
export const profileKey = (userId: string) => `pumpass:profile:${userId}`;

export const readOutbox = (userId: string): Pending[] =>
  readStored(outboxKey(userId), outboxSchema) ?? [];

const writeOutbox = (userId: string, outbox: Pending[]) =>
  writeStored(outboxKey(userId), outbox.length ? outbox : null);

export const dropPending = (userId: string, id: string) =>
  writeOutbox(
    userId,
    readOutbox(userId).filter((item) => item.id !== id),
  );

/** `false`, если телефон не дал записать; тогда черновик стирать нельзя. */
export const queueWorkout = (userId: string, id: string, input: WorkoutInput) =>
  writeOutbox(userId, [
    ...readOutbox(userId).filter((item) => item.id !== id),
    { id, input, rejected: false },
  ]);

/** Ответы, после которых та же тренировка не будет принята и в следующий раз. */
const hopeless = [400, 404, 413];

async function send(userId: string): Promise<Pending[]> {
  const sent: Pending[] = [];
  for (;;) {
    const next = readOutbox(userId).find((item) => !item.rejected);
    if (!next) return sent;
    try {
      await saveWorkout(next.id, next.input);
    } catch (error) {
      if (error instanceof ApiError && hopeless.includes(error.status)) {
        writeOutbox(
          userId,
          readOutbox(userId).map((item) =>
            item.id === next.id ? { ...item, rejected: true } : item,
          ),
        );
        continue;
      }
      if (error instanceof ApiError && error.status === 401) throw error;
      // Нет сети или сервер прилёг: очередь ждёт следующего раза.
      return sent;
    }
    dropPending(userId, next.id);
    sent.push(next);
  }
}

let sending: Promise<Pending[]> | null = null;

/** Отправляет очередь и отвечает, что дошло. Одновременно идёт только одна отправка. */
export function flush(userId: string): Promise<Pending[]> {
  sending ??= send(userId).finally(() => {
    sending = null;
  });
  return sending;
}
