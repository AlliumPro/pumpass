import { applyWorkout, planSchema, type Plan } from '@pumpass/shared';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useMemo } from 'react';
import { ApiError, getPlan } from './api.ts';
import { flush, outboxKey, outboxSchema, planKey, type Pending } from './offline.ts';
import { readStored, useStored, writeStored } from './storage.ts';

const withWorkouts = (plan: Plan, pending: Pending[]): Plan =>
  pending.reduce((result, item) => ({ ...result, ...applyWorkout(result, item.input) }), plan);

/**
 * Шаблоны и прошлые результаты: сначала сохранённые на телефоне, затем свежие с сервера, поверх
 * них — тренировки, которые ещё ждут отправки.
 */
export function usePlan(userId: string) {
  const query = useQuery({
    queryKey: ['plan'],
    queryFn: async () => {
      const plan = await getPlan();
      writeStored(planKey(userId), plan);
      return plan;
    },
    initialData: () => readStored(planKey(userId), planSchema) ?? undefined,
    initialDataUpdatedAt: 0,
  });
  const outbox = useStored(outboxKey(userId), outboxSchema);
  const plan = useMemo(
    () => query.data && withWorkouts(query.data, outbox ?? []),
    [query.data, outbox],
  );

  return { plan, error: query.error, refetch: () => void query.refetch() };
}

/** Отправляет очередь и обновляет всё, что от неё зависит. */
export function useSync(userId: string, onSignedOut: () => void) {
  const client = useQueryClient();

  return useCallback(async () => {
    let sent: Pending[];
    try {
      sent = await flush(userId);
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) onSignedOut();
      return [];
    }
    if (sent.length) {
      // Отправленное сразу попадает в сохранённый план: сеть может пропасть раньше, чем придёт новый.
      const plan = client.getQueryData<Plan>(['plan']);
      if (plan) {
        const next = withWorkouts(plan, sent);
        client.setQueryData(['plan'], next);
        writeStored(planKey(userId), next);
      }
      void client.invalidateQueries({ queryKey: ['workouts'] });
      void client.invalidateQueries({ queryKey: ['plan'] });
      void client.invalidateQueries({ queryKey: ['log'] });
    }
    return sent;
  }, [client, userId, onSignedOut]);
}
