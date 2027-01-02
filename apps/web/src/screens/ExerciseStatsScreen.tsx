import { exerciseSeries, recordKinds, type RecordKind } from '@pumpass/shared';
import { useState } from 'react';
import { formatAmount, formatWeight, kilos, shortDate } from '../format.ts';
import { useLog } from '../log.ts';
import { usePlan } from '../plan.ts';
import { Card } from '../ui/Card.tsx';
import { LineChart } from '../ui/LineChart.tsx';
import { Link } from '../ui/Link.tsx';
import { BackButton, Page, Pending } from '../ui/Page.tsx';

const SHOWN = 15;
const labels: Record<RecordKind, string> = { weight: 'Top weight', oneRm: 'Est. 1RM' };

export function ExerciseStatsScreen({ userId, id }: { userId: string; id: string }) {
  const query = useLog();
  const { plan } = usePlan(userId);
  const [kind, setKind] = useState<RecordKind>('weight');
  const [all, setAll] = useState(false);

  const series = query.data ? exerciseSeries(query.data, id) : [];
  const points = series.flatMap((point) => {
    const value = point[kind];
    return value === null ? [] : [{ date: point.date, value }];
  });
  const history = series.toReversed();

  return (
    <Page>
      <BackButton to="/stats" label="Stats" />
      <h1 className="font-display text-4xl leading-none font-black uppercase">
        {plan?.exercises.find((item) => item.id === id)?.name ?? 'Exercise'}
      </h1>
      {!query.data && <Pending error={query.error} retry={() => void query.refetch()} />}
      {query.data && !series.length && <p className="text-muted">No confirmed sets yet.</p>}

      {series.length > 0 && (
        <>
          <div className="grid grid-cols-2 gap-2">
            {recordKinds.map((item) => {
              const values = series.flatMap((point) => point[item] ?? []);
              return (
                <button
                  key={item}
                  type="button"
                  aria-pressed={kind === item}
                  onClick={() => setKind(item)}
                  className={`rounded-card p-3 text-left ${
                    kind === item ? 'grad-accent text-on-accent' : 'surface'
                  }`}
                >
                  <span className={`block text-sm font-bold ${kind === item ? '' : 'text-muted'}`}>
                    {labels[item]}
                  </span>
                  <span className="block font-display text-3xl leading-tight font-black">
                    {values.length ? kilos(Math.max(...values)) : '—'}
                  </span>
                </button>
              );
            })}
          </div>
          <LineChart key={kind} title={labels[kind]} points={points} format={kilos} />
          <Card className="flex flex-col">
            <h2 className="font-display text-2xl font-black uppercase">History</h2>
            <ul>
              {(all ? history : history.slice(0, SHOWN)).map((point) => (
                <li key={point.workoutId} className="border-t border-line">
                  <Link href={`/workouts/${point.workoutId}`} className="flex min-h-14 gap-3 py-2">
                    <span className="w-20 shrink-0 text-sm font-bold text-muted">
                      {shortDate(point.date)}
                    </span>
                    <span className="min-w-0 flex-1 font-bold">
                      {point.sets
                        .map((set) =>
                          [formatWeight(set), formatAmount(set)].filter(Boolean).join(' × '),
                        )
                        .join(', ')}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
            {history.length > SHOWN && !all && (
              <button type="button" onClick={() => setAll(true)} className="min-h-12 font-bold">
                Show all {history.length}
              </button>
            )}
          </Card>
        </>
      )}
    </Page>
  );
}
