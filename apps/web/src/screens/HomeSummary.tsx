import {
  DEFAULT_WEEKLY_GOAL,
  recordEvents,
  suggestKind,
  type Me,
  type Plan,
} from '@pumpass/shared';
import { useMemo } from 'react';
import { kilos, shortDate, today, tonnage } from '../format.ts';
import { recentTotals, weekDays, weekStreak } from '../home.ts';
import { useLog } from '../log.ts';
import { activeKey, activeSchema, outboxKey, outboxSchema } from '../offline.ts';
import { usePlan } from '../plan.ts';
import { useProfile } from '../profile.ts';
import { useStored } from '../storage.ts';
import { Card } from '../ui/Card.tsx';
import { Icon, type IconName } from '../ui/Icon.tsx';
import { kinds } from '../ui/kinds.ts';
import { Link } from '../ui/Link.tsx';

const WEEKDAYS = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];

const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? '' : 's'}`;

/** Блин олимпийского диаметра, наполовину за краем карточки. */
function Plate() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 160 160"
      className="pointer-events-none absolute -top-6 -right-12 size-44 text-on-accent"
      fill="none"
      stroke="currentColor"
    >
      <circle cx="80" cy="80" r="74" strokeWidth="10" opacity="0.14" />
      <circle cx="80" cy="80" r="56" strokeWidth="2" opacity="0.22" />
      <circle cx="80" cy="80" r="22" strokeWidth="12" opacity="0.16" />
    </svg>
  );
}

/** Главное действие экрана: начать следующую тренировку или вернуться к начатой. */
function Hero({ plan, userId }: { plan: Plan | undefined; userId: string }) {
  const active = useStored(activeKey(userId), activeSchema);
  const kind = active?.draft.kind ?? (plan && suggestKind(plan));
  const last = kind && plan?.templates[kind];
  const moves = last?.exercises.length;

  return (
    <Link
      href="/new"
      className="grad-accent relative block overflow-hidden rounded-card p-5 text-on-accent shadow-card active:scale-[0.99] motion-reduce:active:scale-100"
    >
      <Plate />
      <span className="relative block">
        <span className="block text-sm font-bold tracking-widest uppercase">
          {active ? 'In progress' : 'Up next'}
        </span>
        <span className="mt-1 block font-display text-6xl leading-[0.9] font-black uppercase">
          {kind ? kinds[kind].day : 'Your workout'}
        </span>
        <span className="mt-2 block font-semibold">
          {active
            ? 'Your ticked sets are waiting'
            : last
              ? `Last time ${shortDate(last.date)}${moves ? ` · ${plural(moves, 'exercise')}` : ''}`
              : 'Start from a clean slate'}
        </span>
        <span className="mt-4 inline-flex min-h-12 items-center gap-2 rounded-full bg-on-accent pr-6 pl-4 font-display text-xl font-black text-accent uppercase">
          <Icon name="play" className="size-5" />
          {active ? 'Resume' : 'Start'}
        </span>
      </span>
    </Link>
  );
}

/** Кольцо недельной цели. */
function Ring({ done, goal }: { done: number; goal: number }) {
  const length = 2 * Math.PI * 26;
  const share = Math.min(done / goal, 1);

  return (
    <span className="relative grid size-18 shrink-0 place-items-center">
      <svg aria-hidden="true" viewBox="0 0 64 64" className="absolute inset-0 -rotate-90">
        <defs>
          <linearGradient id="ring" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" style={{ stopColor: 'var(--chart-from)' }} />
            <stop offset="1" style={{ stopColor: 'var(--chart-to)' }} />
          </linearGradient>
        </defs>
        <circle cx="32" cy="32" r="26" fill="none" strokeWidth="8" className="stroke-raised" />
        {done > 0 && (
          <circle
            cx="32"
            cy="32"
            r="26"
            fill="none"
            stroke="url(#ring)"
            strokeWidth="8"
            strokeLinecap="round"
            strokeDasharray={`${share * length} ${length}`}
          />
        )}
      </svg>
      <span className="font-display text-2xl font-black">
        {done}
        <span className="text-muted">/{goal}</span>
      </span>
    </span>
  );
}

function Week({ userId, dates }: { userId: string; dates: Map<string, keyof typeof kinds> }) {
  const goal = useProfile(userId).data?.weeklyGoal ?? DEFAULT_WEEKLY_GOAL;
  const now = today();
  const days = weekDays(now);
  const done = days.filter((day) => dates.has(day)).length;
  const left = goal - done;

  return (
    <Card aria-label="This week" className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-black uppercase">This week</h2>
          <p className="text-muted">
            {left > 0 ? `${plural(left, 'workout')} to your goal` : 'Weekly goal done'}
          </p>
        </div>
        <Ring done={done} goal={goal} />
      </div>
      <ol className="grid grid-cols-7 gap-1.5">
        {days.map((day, index) => {
          const kind = dates.get(day);
          return (
            <li key={day} className="flex flex-col items-center gap-1">
              <span className="text-xs font-bold text-muted">{WEEKDAYS[index]}</span>
              <span
                className={`grid aspect-square w-full place-items-center rounded-full text-sm font-bold ${
                  kind ? kinds[kind].color : 'bg-raised text-muted'
                } ${day === now ? 'ring-2 ring-ink ring-offset-2 ring-offset-card' : ''}`}
              >
                {Number(day.slice(8))}
                {kind && <span className="sr-only">, {kinds[kind].day}</span>}
              </span>
            </li>
          );
        })}
      </ol>
    </Card>
  );
}

function Tile({ icon, value, label }: { icon: IconName; value: string; label: string }) {
  return (
    <div className="surface flex flex-col gap-1 rounded-card p-3">
      <span className="grad-accent grid size-8 place-items-center rounded-full text-on-accent">
        <Icon name={icon} className="size-4.5" />
      </span>
      <span className="font-display text-3xl leading-none font-black">{value}</span>
      <span className="text-sm leading-tight text-muted">{label}</span>
    </div>
  );
}

/** Сводка над историей: что делать сегодня и как идут дела. */
export function HomeSummary({ me }: { me: Me }) {
  const { plan } = usePlan(me.id);
  const log = useLog().data;
  const outbox = useStored(outboxKey(me.id), outboxSchema);

  // Законченное без сети тоже уже сделано.
  const dates = new Map(
    [...(log ?? []), ...(outbox ?? []).map((item) => item.input)].map((workout) => [
      workout.date,
      workout.kind,
    ]),
  );
  const record = useMemo(() => (log ? recordEvents(log).at(-1) : undefined), [log]);
  const recordName = plan?.exercises.find((item) => item.id === record?.exerciseId)?.name;
  const now = today();
  const totals = recentTotals(log ?? [], now);

  return (
    <>
      <Hero plan={plan} userId={me.id} />
      {(log || dates.size > 0) && <Week userId={me.id} dates={dates} />}
      {log && (
        <div className="grid grid-cols-3 gap-2">
          <Tile icon="list" value={String(totals.workouts)} label="workouts in 30 days" />
          <Tile icon="stats" value={tonnage(totals.volumeKg)} label="lifted in 30 days" />
          <Tile
            icon="flame"
            value={String(weekStreak([...dates.keys()], now))}
            label="week streak"
          />
        </div>
      )}
      {record && recordName && (
        <Link
          href={`/stats/${record.exerciseId}`}
          className="surface flex min-h-18 items-center gap-3 rounded-card p-3"
        >
          <span className="grad-upper grid size-12 shrink-0 place-items-center rounded-2xl text-on-upper">
            <Icon name="trophy" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm text-muted">
              Latest record · {shortDate(record.date)}
            </span>
            <span className="block truncate font-bold">{recordName}</span>
          </span>
          <span className="text-grad shrink-0 font-display text-3xl font-black">
            {kilos(record.value)}
          </span>
        </Link>
      )}
    </>
  );
}
