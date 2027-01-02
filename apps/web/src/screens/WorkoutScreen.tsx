import { recordEvents, type Workout, type WorkoutSet } from '@pumpass/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { getWorkout, markReviewed } from '../api.ts';
import { formatAmount, formatWeight, longDate } from '../format.ts';
import { useLog } from '../log.ts';
import { Button } from '../ui/Button.tsx';
import { buttonClass } from '../ui/button.ts';
import { Card } from '../ui/Card.tsx';
import { kinds } from '../ui/kinds.ts';
import { Link } from '../ui/Link.tsx';
import { BackButton, Page, Pending } from '../ui/Page.tsx';

const sides = { each: 'each side', left: 'left', right: 'right' };

function SetLine({ set, number }: { set: WorkoutSet; number: number }) {
  const weight = formatWeight(set);
  const amount = formatAmount(set);
  const extra = [
    set.side && sides[set.side],
    set.warmup && 'warm-up',
    !set.done && 'not counted',
  ].filter(Boolean);

  return (
    <li className="grid grid-cols-[1.25rem_1fr] items-baseline gap-2 border-t border-line py-1.5">
      <span className="font-display text-xl font-bold text-muted">{number}</span>
      <span>
        <span
          className={`font-display text-4xl leading-none font-black ${set.done ? '' : 'text-ghost'}`}
        >
          {weight && `${weight} × `}
          {amount}
          {!weight && set.durationSec === null && ' reps'}
        </span>
        {extra.length > 0 && <span className="ml-2 text-sm text-muted">{extra.join(', ')}</span>}
        {set.note && <span className="block text-muted">{set.note}</span>}
      </span>
    </li>
  );
}

function ReviewCard({ workout }: { workout: Workout }) {
  const client = useQueryClient();
  const review = useMutation({
    mutationFn: () => markReviewed(workout.id),
    onSuccess: () =>
      Promise.all([
        client.invalidateQueries({ queryKey: ['workout', workout.id] }),
        client.invalidateQueries({ queryKey: ['workouts'] }),
      ]),
  });

  return (
    <div className="surface overflow-hidden rounded-card">
      <div aria-hidden="true" className="hazard h-2.5" />
      <div className="flex flex-col gap-2 p-3">
        <h2 className="font-display text-2xl font-bold uppercase">Check this workout</h2>
        <ul>
          {workout.reviewReason!.split('; ').map((reason) => (
            <li key={reason}>{reason}</li>
          ))}
        </ul>
        {review.isError && (
          <p role="alert" className="font-bold">
            Could not save. Try again.
          </p>
        )}
        <Button variant="secondary" disabled={review.isPending} onClick={() => review.mutate()}>
          Looks right
        </Button>
      </div>
    </div>
  );
}

/** Упражнения, в которых эта тренировка побила рекорд за всё время. */
function useRecords(id: string) {
  const log = useLog().data;
  return new Set(
    log
      ? recordEvents(log)
          .filter((event) => event.workoutId === id)
          .map((event) => event.exerciseId)
      : [],
  );
}

export function WorkoutScreen({ id }: { id: string }) {
  const records = useRecords(id);
  const query = useQuery({ queryKey: ['workout', id], queryFn: () => getWorkout(id) });
  const workout = query.data;

  return (
    <Page>
      <BackButton to="/" label="Workouts" />
      {!workout ? (
        <Pending error={query.error} retry={() => void query.refetch()} />
      ) : (
        <>
          <header>
            <p className="text-muted">
              {longDate(workout.date)}
              {workout.gym && ` · ${workout.gym}`}
            </p>
            <h1 className="font-display text-6xl leading-none font-black uppercase">
              {kinds[workout.kind].day}
            </h1>
            <span
              aria-hidden="true"
              className={`mt-2 block h-2 w-20 rounded-full ${kinds[workout.kind].color}`}
            />
            {workout.title && <p className="mt-2 text-lg font-bold">{workout.title}</p>}
            {workout.note && <p className="mt-1 whitespace-pre-wrap">{workout.note}</p>}
          </header>

          {workout.reviewReason && <ReviewCard workout={workout} />}

          {workout.exercises.map((entry, index) => (
            <Card key={index}>
              <h2
                className={`font-display text-3xl leading-tight font-bold uppercase ${entry.skipped ? 'text-muted' : ''}`}
              >
                {entry.name}
                {records.has(entry.exerciseId) && (
                  <span className="grad-accent ml-2 rounded-full px-2.5 align-middle text-lg text-on-accent">
                    PR
                  </span>
                )}
              </h2>
              {entry.skipped && <p className="font-bold text-muted">Skipped</p>}
              {entry.note && <p className="mb-1 text-muted">{entry.note}</p>}
              {!entry.skipped && (
                <ol>
                  {entry.sets.map((set, setIndex) => (
                    <SetLine key={setIndex} set={set} number={setIndex + 1} />
                  ))}
                </ol>
              )}
            </Card>
          ))}

          {workout.sourceText && (
            <details className="surface rounded-card px-4">
              <summary className="flex min-h-12 cursor-pointer items-center font-bold">
                Original Telegram post
              </summary>
              <pre className="pb-3 font-sans whitespace-pre-wrap text-muted">
                {workout.sourceText}
              </pre>
            </details>
          )}

          <Link href={`/workouts/${id}/edit`} className={buttonClass('primary')}>
            Edit workout
          </Link>
        </>
      )}
    </Page>
  );
}
