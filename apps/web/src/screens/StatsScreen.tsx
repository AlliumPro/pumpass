import {
  recordEvents,
  summarize,
  counts,
  setKg,
  type Log,
  type RecordEvent,
} from '@pumpass/shared';
import { useMemo, useState } from 'react';
import { kilos, monthLabel, monthShort, shortDate, today, tonnage } from '../format.ts';
import { useLog } from '../log.ts';
import { usePlan } from '../plan.ts';
import { BarChart } from '../ui/BarChart.tsx';
import { Button } from '../ui/Button.tsx';
import { buttonClass } from '../ui/button.ts';
import { Card } from '../ui/Card.tsx';
import { Chip } from '../ui/Chip.tsx';
import { kindList, kinds } from '../ui/kinds.ts';
import { Link } from '../ui/Link.tsx';
import { Page, PageTitle, Pending } from '../ui/Page.tsx';
import { Calendar } from './Calendar.tsx';

const SHOWN = 8;
const heading = 'font-display text-2xl font-black uppercase';

/** Названия берутся из плана на телефоне: он уже есть к этому моменту. */
type Names = (exerciseId: string) => string;

function Tile({ label, value }: { label: string; value: string }) {
  return (
    <div className="surface rounded-card p-3">
      <p className="text-sm font-bold text-muted">{label}</p>
      <p className="text-grad font-display text-3xl leading-tight font-black">{value}</p>
    </div>
  );
}

function ByKind({ byKind }: { byKind: ReturnType<typeof summarize>['byKind'] }) {
  const max = Math.max(...Object.values(byKind), 1);
  return (
    <Card className="flex flex-col gap-2">
      <h2 className={heading}>By type</h2>
      <ul className="flex flex-col gap-1.5">
        {kindList.map((kind) => (
          <li key={kind} className="grid grid-cols-[3.5rem_1fr_2.5rem] items-center gap-2">
            <span className="font-bold">{kinds[kind].label}</span>
            <span aria-hidden="true" className="h-4">
              <span
                className={`block h-full rounded-full ${kinds[kind].color}`}
                style={{ width: `${(byKind[kind] / max) * 100}%` }}
              />
            </span>
            <span className="text-right font-bold tabular-nums">{byKind[kind]}</span>
          </li>
        ))}
      </ul>
    </Card>
  );
}

/** Самый высокий рекорд по каждому упражнению за период: промежуточные ступени не нужны. */
function Records({ events, name }: { events: RecordEvent[]; name: Names }) {
  const [all, setAll] = useState(false);
  const latest = new Map<string, RecordEvent>();
  for (const event of events) latest.set(`${event.exerciseId}:${event.kind}`, event);
  const list = [...latest.values()].sort((a, b) => b.date.localeCompare(a.date));

  return (
    <Card className="flex flex-col gap-1">
      <h2 className={heading}>Records</h2>
      {!list.length && <p className="text-muted">No new records in this period.</p>}
      <ul>
        {(all ? list : list.slice(0, SHOWN)).map((event) => (
          <li key={`${event.exerciseId}:${event.kind}`} className="border-t border-line">
            <Link
              href={`/stats/${event.exerciseId}`}
              className="flex min-h-14 items-center justify-between gap-3 py-1"
            >
              <span className="min-w-0">
                <span className="block truncate font-bold">{name(event.exerciseId)}</span>
                <span className="block text-sm text-muted">
                  {event.kind === 'weight' ? 'Top weight' : 'Est. 1RM'} · {shortDate(event.date)}
                </span>
              </span>
              <span className="shrink-0 text-right">
                <span className="block font-display text-2xl font-black">{kilos(event.value)}</span>
                <span className="block text-sm text-muted">was {kilos(event.previous)}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
      {list.length > SHOWN && !all && (
        <Button variant="secondary" onClick={() => setAll(true)}>
          Show all {list.length}
        </Button>
      )}
    </Card>
  );
}

function Exercises({ log, name }: { log: Log; name: Names }) {
  const [search, setSearch] = useState('');
  const [all, setAll] = useState(false);
  const stats = new Map<string, { sessions: number; top: number }>();
  for (const workout of log) {
    for (const entry of workout.exercises) {
      const item = stats.get(entry.exerciseId) ?? { sessions: 0, top: 0 };
      item.sessions += 1;
      for (const set of entry.sets.filter(counts)) item.top = Math.max(item.top, setKg(set) ?? 0);
      stats.set(entry.exerciseId, item);
    }
  }
  const wanted = search.trim().toLowerCase();
  const list = [...stats]
    .filter(([id]) => name(id).toLowerCase().includes(wanted))
    .sort((a, b) => b[1].sessions - a[1].sessions);

  return (
    <Card className="flex flex-col gap-1">
      <h2 className={heading}>Progress by exercise</h2>
      <input
        type="search"
        value={search}
        onChange={(event) => setSearch(event.target.value)}
        placeholder="Find an exercise"
        aria-label="Find an exercise"
        className="field min-h-12 text-base"
      />
      <ul>
        {(all || wanted ? list : list.slice(0, SHOWN)).map(([id, item]) => (
          <li key={id} className="border-t border-line">
            <Link
              href={`/stats/${id}`}
              className="flex min-h-14 items-center justify-between gap-3"
            >
              <span className="min-w-0 truncate font-bold">{name(id)}</span>
              <span className="shrink-0 text-sm text-muted">
                {item.sessions}×{item.top > 0 && ` · up to ${kilos(item.top)}`}
              </span>
            </Link>
          </li>
        ))}
      </ul>
      {!list.length && <p className="text-muted">Nothing here.</p>}
      {list.length > SHOWN && !all && !wanted && (
        <Button variant="secondary" onClick={() => setAll(true)}>
          Show all {list.length}
        </Button>
      )}
    </Card>
  );
}

type StatsProps = {
  log: Log;
  period: string;
  name: Names;
  /** Последний год, в котором есть тренировки: туда ведёт пустой экран. */
  latestYear: string | undefined;
};

function Stats({ log, period, name, latestYear }: StatsProps) {
  const events = useMemo(() => recordEvents(log), [log]);
  const inPeriod = (date: string) => period === 'all' || date.startsWith(period);
  const scoped = log.filter((workout) => inPeriod(workout.date));

  const now = today().slice(0, 7);
  const first = period === 'all' ? (log[0]?.date.slice(0, 7) ?? now) : `${period}-01`;
  // Будущие месяцы текущего года не рисуются, но записи с будущей датой не пропадают.
  const lastLogged = scoped.at(-1)?.date.slice(0, 7) ?? first;
  const end = period === 'all' || period === now.slice(0, 4) ? now : `${period}-12`;
  const summary = summarize(log, first, lastLogged > end ? lastLogged : end);
  const bars = (value: 'workouts' | 'volumeKg') =>
    summary.byMonth.map((month) => ({
      key: month.month,
      // За всё время январь подписан годом: иначе годы на оси не различить.
      label:
        period !== 'all'
          ? monthShort(month.month).slice(0, 1)
          : month.month.endsWith('-01')
            ? month.month.slice(0, 4)
            : monthShort(month.month),
      name: monthLabel(`${month.month}-01`),
      value: month[value],
    }));

  if (!summary.workouts) {
    return (
      <div className="surface flex flex-col items-center gap-3 rounded-card p-6 text-center">
        <p className="text-muted">No workouts {period === 'all' ? 'yet' : `in ${period}`}.</p>
        {latestYear && latestYear !== period && (
          <Link href={`/stats?period=${latestYear}`} replace className={buttonClass()}>
            Show {latestYear}
          </Link>
        )}
      </div>
    );
  }

  return (
    <>
      <div className="grid grid-cols-3 gap-2">
        <Tile label="Workouts" value={String(summary.workouts)} />
        <Tile label="Sets" value={String(summary.sets)} />
        <Tile label="Volume" value={tonnage(summary.volumeKg)} />
      </div>
      {period !== 'all' && <Calendar year={period} log={log} />}
      <BarChart title="Workouts" bars={bars('workouts')} format={String} />
      <ByKind byKind={summary.byKind} />
      <BarChart title="Volume" bars={bars('volumeKg')} format={tonnage} />
      <Records events={events.filter((event) => inPeriod(event.date))} name={name} />
      <Exercises log={scoped} name={name} />
    </>
  );
}

export function StatsScreen({ userId, period }: { userId: string; period: string | null }) {
  const query = useLog();
  const { plan } = usePlan(userId);
  const year = today().slice(0, 4);
  const chosen = period ?? year;
  const years = [...new Set([year, ...(query.data ?? []).map((item) => item.date.slice(0, 4))])]
    .sort()
    .reverse();
  const name: Names = (id) => plan?.exercises.find((item) => item.id === id)?.name ?? '…';

  return (
    <Page>
      <PageTitle>Stats</PageTitle>
      <nav
        aria-label="Period"
        className="-mx-3 flex gap-2 overflow-x-auto px-3 py-1 [scrollbar-width:none]"
      >
        {years.map((item) => (
          <Chip
            key={item}
            label={item}
            active={chosen === item}
            to={item === year ? '/stats' : `/stats?period=${item}`}
          />
        ))}
        <Chip label="All time" active={chosen === 'all'} to="/stats?period=all" />
      </nav>
      {query.data ? (
        <Stats
          key={chosen}
          log={query.data}
          period={chosen}
          name={name}
          latestYear={query.data.at(-1)?.date.slice(0, 4)}
        />
      ) : (
        <Pending error={query.error} retry={() => void query.refetch()} />
      )}
      <Link href="/body" className={buttonClass('secondary')}>
        Body measurements
      </Link>
    </Page>
  );
}
