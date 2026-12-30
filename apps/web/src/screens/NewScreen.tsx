import { suggestKind, workoutRecords, type Me, type Plan, type WorkoutKind } from '@pumpass/shared';
import { useState } from 'react';
import { celebrate } from '../celebration.ts';
import { finishDraft, startDraft, type Draft } from '../draft.ts';
import { longDate, today } from '../format.ts';
import { activeKey, activeSchema, queueWorkout, type ActiveWorkout } from '../offline.ts';
import { usePlan, useSync } from '../plan.ts';
import { navigate } from '../router.ts';
import { useStored, writeStored } from '../storage.ts';
import { BarbellProgress } from '../ui/BarbellProgress.tsx';
import { Button } from '../ui/Button.tsx';
import { Card } from '../ui/Card.tsx';
import { kindList, kinds } from '../ui/kinds.ts';
import { BackButton, Page, Pending } from '../ui/Page.tsx';
import { ExerciseList } from './ExerciseList.tsx';
import { GymField } from './GymField.tsx';

const field = 'w-full rounded-control border-2 border-line bg-card px-3 text-lg';
const action = 'min-h-12 flex-1 rounded-control border-2 border-line font-bold';

function lastDone(plan: Plan, kind: WorkoutKind) {
  const date = plan.templates[kind]?.date;
  return date ? `Last time ${longDate(date)}` : 'Not done yet';
}

function Start({ plan, userId }: { plan: Plan; userId: string }) {
  const [failed, setFailed] = useState(false);
  const suggested = suggestKind(plan);
  const start = (kind: WorkoutKind) => {
    const workout = { id: crypto.randomUUID(), draft: startDraft(plan, kind, today()) };
    setFailed(!writeStored(activeKey(userId), workout));
  };

  return (
    <>
      <h1 className="font-display text-5xl leading-none font-black uppercase">New workout</h1>
      {[suggested, ...kindList.filter((kind) => kind !== suggested)].map((kind) => (
        <button
          key={kind}
          type="button"
          onClick={() => start(kind)}
          className={`rounded-card px-4 text-left ${
            kind === suggested ? `${kinds[kind].color} py-5` : 'bg-card py-2.5'
          }`}
        >
          {kind === suggested && <span className="block text-sm font-bold uppercase">Up next</span>}
          <span
            className={`block font-display font-black uppercase ${
              kind === suggested ? 'text-5xl leading-none' : 'text-2xl leading-tight'
            }`}
          >
            {kinds[kind].day}
          </span>
          <span className={`block ${kind === suggested ? '' : 'text-muted'}`}>
            {lastDone(plan, kind)}
          </span>
        </button>
      ))}
      {failed && (
        <p role="alert" className="font-bold">
          This phone would not save the draft. Free some space and try again.
        </p>
      )}
    </>
  );
}

type ActiveProps = {
  workout: ActiveWorkout;
  plan: Plan;
  userId: string;
  onSignedOut: () => void;
};

function Active({ workout, plan, userId, onSignedOut }: ActiveProps) {
  const [draft, setDraft] = useState<Draft>(workout.draft);
  const [unsaved, setUnsaved] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [asking, setAsking] = useState<{ unconfirmed: number } | 'discard' | null>(null);
  const [finishing, setFinishing] = useState(false);
  const sync = useSync(userId, onSignedOut);
  const key = activeKey(userId);

  // Каждое изменение сразу ложится на телефон: приложение можно закрыть в любой момент.
  const update = (patch: Partial<Draft>) => {
    const next = { ...draft, ...patch };
    setDraft(next);
    setProblem(null);
    setUnsaved(!writeStored(key, { id: workout.id, draft: next }));
  };

  const finish = async (confirmed: boolean) => {
    const result = finishDraft(draft);
    if ('error' in result) return setProblem(result.error);
    if (result.unconfirmed && !confirmed) return setAsking(result);

    setFinishing(true);
    // Сравнивается с тем, что было до этой тренировки, поэтому раньше очереди.
    const wins = workoutRecords(plan, result.input).map((win) => ({
      ...win,
      name: draft.exercises.find((entry) => entry.exerciseId === win.exerciseId)?.name ?? '',
    }));
    // Сначала в очередь, и только потом стирается черновик: так тренировка не теряется.
    if (!queueWorkout(userId, workout.id, result.input)) {
      setFinishing(false);
      return setProblem('This phone would not save the workout. Free some space and try again.');
    }
    writeStored(key, null);
    celebrate(wins);
    navigate('/', { replace: true });
    const sent = await sync();
    if (sent.some((item) => item.id === workout.id) && window.location.pathname === '/') {
      navigate(`/workouts/${workout.id}`);
    }
  };

  const training = draft.exercises.filter((entry) => !entry.skipped);
  const complete = training.filter(
    (entry) => entry.sets.length && entry.sets.every((set) => set.done),
  );

  return (
    <>
      <h1 className="font-display text-5xl leading-none font-black uppercase">
        {kinds[draft.kind].day}
      </h1>
      <div className={`h-2 w-20 ${kinds[draft.kind].color}`} />
      {training.length > 0 && <BarbellProgress done={complete.length} total={training.length} />}
      <input
        type="date"
        value={draft.date}
        onChange={(event) => update({ date: event.target.value })}
        aria-label="Date"
        className={`${field} h-13`}
      />
      <GymField value={draft.gym} gyms={plan.gyms} onChange={(gym) => update({ gym })} />

      <ExerciseList
        exercises={draft.exercises}
        plan={plan}
        planned
        onChange={(exercises) => update({ exercises })}
      />

      <input
        value={draft.title}
        onChange={(event) => update({ title: event.target.value })}
        placeholder="Title"
        aria-label="Title"
        maxLength={200}
        className={`${field} h-13`}
      />
      <textarea
        value={draft.note}
        onChange={(event) => update({ note: event.target.value })}
        placeholder="Workout note"
        aria-label="Workout note"
        maxLength={2000}
        rows={2}
        className={`${field} py-2`}
      />

      {asking === 'discard' ? (
        <Card className="flex flex-col gap-2">
          <p className="font-bold">Discard this workout? Nothing of it will be saved.</p>
          <div className="flex gap-1.5">
            <button type="button" onClick={() => setAsking(null)} className={action}>
              Keep it
            </button>
            <button
              type="button"
              onClick={() => writeStored(key, null)}
              className={`${action} border-push bg-push text-on-push`}
            >
              Discard
            </button>
          </div>
        </Card>
      ) : (
        <button
          type="button"
          onClick={() => setAsking('discard')}
          className="min-h-12 font-bold text-muted underline"
        >
          Discard workout
        </button>
      )}

      <footer className="sticky bottom-0 -mx-3 mt-auto flex flex-col gap-2 bg-bg px-3 pt-2 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        {(problem || unsaved) && (
          <p role="alert" className="font-bold">
            {problem ?? 'This phone would not save the draft. Don’t close the app.'}
          </p>
        )}
        {asking && asking !== 'discard' ? (
          <>
            <p role="alert" className="font-bold">
              {asking.unconfirmed === 1
                ? '1 set is not ticked and won’t be saved.'
                : `${asking.unconfirmed} sets are not ticked and won’t be saved.`}
            </p>
            <div className="flex gap-2">
              <Button variant="secondary" onClick={() => setAsking(null)}>
                Keep going
              </Button>
              <Button className="flex-1" disabled={finishing} onClick={() => void finish(true)}>
                Finish
              </Button>
            </div>
          </>
        ) : (
          <Button disabled={finishing} onClick={() => void finish(false)}>
            Finish workout
          </Button>
        )}
      </footer>
    </>
  );
}

export function NewScreen({ me, onSignedOut }: { me: Me; onSignedOut: () => void }) {
  const workout = useStored(activeKey(me.id), activeSchema);
  const { plan, error, refetch } = usePlan(me.id);

  return (
    <Page>
      <BackButton to="/" label="Workouts" />
      {!plan ? (
        <Pending error={error} retry={refetch} />
      ) : workout ? (
        <Active
          key={workout.id}
          workout={workout}
          plan={plan}
          userId={me.id}
          onSignedOut={onSignedOut}
        />
      ) : (
        <Start plan={plan} userId={me.id} />
      )}
    </Page>
  );
}
