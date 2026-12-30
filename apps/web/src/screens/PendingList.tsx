import type { Plan } from '@pumpass/shared';
import { useState } from 'react';
import { toDraft } from '../draft.ts';
import { longDate } from '../format.ts';
import {
  activeKey,
  activeSchema,
  dropPending,
  outboxKey,
  outboxSchema,
  type Pending,
} from '../offline.ts';
import { usePlan, useSync } from '../plan.ts';
import { navigate } from '../router.ts';
import { readStored, useStored, writeStored } from '../storage.ts';
import { Card } from '../ui/Card.tsx';
import { kinds } from '../ui/kinds.ts';

const action = 'min-h-12 flex-1 rounded-control border-2 border-line font-bold disabled:opacity-40';

/** Возвращает отвергнутую тренировку в редактор. Начатую при этом не затирает. */
function reopen(userId: string, item: Pending, plan: Plan): boolean {
  if (readStored(activeKey(userId), activeSchema)) return false;
  const exercises = item.input.exercises.map((entry) => {
    const known = plan.exercises.find((exercise) => exercise.id === entry.exerciseId);
    return {
      ...entry,
      name: known?.name ?? 'Unknown exercise',
      muscle: known?.muscle ?? ('chest' as const),
    };
  });
  const draft = toDraft({ ...item.input, exercises });
  if (!writeStored(activeKey(userId), { id: item.id, draft })) return false;
  dropPending(userId, item.id);
  navigate('/new');
  return true;
}

type Props = { userId: string; onSignedOut: () => void };

/** Тренировки, которые закончены на телефоне, но ещё не на сервере. */
export function PendingList({ userId, onSignedOut }: Props) {
  const outbox = useStored(outboxKey(userId), outboxSchema) ?? [];
  const busy = useStored(activeKey(userId), activeSchema) !== null;
  const { plan } = usePlan(userId);
  const sync = useSync(userId, onSignedOut);
  const [discarding, setDiscarding] = useState<string | null>(null);

  return outbox.map((item) => (
    <Card key={item.id} className="flex flex-col gap-2 border-2 border-dashed border-line">
      <p className="font-display text-2xl leading-tight font-black uppercase">
        {kinds[item.input.kind].day}
      </p>
      <p className="text-muted">{longDate(item.input.date)}</p>
      <p className="font-bold">
        {item.rejected
          ? 'The server did not accept it.'
          : 'Saved on this phone, waiting for a connection.'}
      </p>

      {discarding === item.id ? (
        <>
          <p role="alert">Discard it? It exists only on this phone.</p>
          <div className="flex gap-1.5">
            <button type="button" onClick={() => setDiscarding(null)} className={action}>
              Keep it
            </button>
            <button
              type="button"
              onClick={() => dropPending(userId, item.id)}
              className={`${action} border-push bg-push text-on-push`}
            >
              Discard
            </button>
          </div>
        </>
      ) : item.rejected ? (
        <>
          <div className="flex gap-1.5">
            <button
              type="button"
              disabled={busy || !plan}
              onClick={() => plan && reopen(userId, item, plan)}
              className={action}
            >
              Fix
            </button>
            <button type="button" onClick={() => setDiscarding(item.id)} className={action}>
              Discard
            </button>
          </div>
          {busy && <p className="text-muted">Finish the workout in progress first.</p>}
        </>
      ) : (
        <div className="flex">
          <button type="button" onClick={() => void sync()} className={action}>
            Send now
          </button>
        </div>
      )}
    </Card>
  ));
}
