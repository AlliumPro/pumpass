import type { Me, WorkoutSummary } from '@pumpass/shared';
import { useInfiniteQuery } from '@tanstack/react-query';
import { getWorkouts, type HistoryFilter } from '../api.ts';
import { dayOfMonth, groupByMonth, weekday } from '../format.ts';
import { Avatar } from '../ui/Avatar.tsx';
import { Button } from '../ui/Button.tsx';
import { Chip } from '../ui/Chip.tsx';
import { Icon } from '../ui/Icon.tsx';
import { kindList, kinds } from '../ui/kinds.ts';
import { Link } from '../ui/Link.tsx';
import { Page, Pending } from '../ui/Page.tsx';
import { greeting } from '../home.ts';
import { HomeSummary } from './HomeSummary.tsx';
import { PendingList } from './PendingList.tsx';

const SHOWN_EXERCISES = 3;

function WorkoutRow({ workout }: { workout: WorkoutSummary }) {
  const { label, color } = kinds[workout.kind];
  const more = workout.exercises.length - SHOWN_EXERCISES;

  return (
    <Link href={`/workouts/${workout.id}`} className="surface flex gap-3 rounded-card p-2.5">
      <span
        className={`flex w-15 shrink-0 flex-col items-center justify-center self-stretch rounded-2xl py-2 ${color}`}
      >
        <span className="font-display text-4xl leading-none font-black">
          {dayOfMonth(workout.date)}
        </span>
        <span className="text-xs font-bold uppercase">{weekday(workout.date)}</span>
      </span>
      <span className="min-w-0 flex-1 self-center">
        <span className="flex items-baseline justify-between gap-2">
          <span className="font-display text-2xl leading-tight font-black uppercase">{label}</span>
          <span className="shrink-0 rounded-full bg-raised px-2 py-0.5 text-xs font-bold text-muted">
            {workout.doneSets} {workout.doneSets === 1 ? 'set' : 'sets'}
          </span>
        </span>
        {workout.title && <span className="block truncate font-bold">{workout.title}</span>}
        <span className="flex gap-2 text-sm text-muted">
          <span className="truncate">
            {workout.exercises.slice(0, SHOWN_EXERCISES).join(' · ') || 'No confirmed exercises'}
          </span>
          {more > 0 && <span className="shrink-0">+{more}</span>}
        </span>
        {workout.needsReview && (
          <span className="mt-1 flex items-center gap-2 text-sm font-bold">
            <span aria-hidden="true" className="hazard h-2.5 w-6 rounded-full" />
            Needs a check
          </span>
        )}
      </span>
      <Icon name="next" className="size-4 self-center text-ghost" />
    </Link>
  );
}

type Props = { me: Me; filter: HistoryFilter; onSignedOut: () => void };

export function HistoryScreen({ me, filter, onSignedOut }: Props) {
  const query = useInfiniteQuery({
    queryKey: ['workouts', filter.kind, filter.review],
    queryFn: ({ pageParam }) => getWorkouts(filter, pageParam),
    initialPageParam: 0,
    getNextPageParam: (page) => page.next,
  });
  const first = query.data?.pages[0];
  const items = query.data?.pages.flatMap((page) => page.items) ?? [];
  const reviewCount = first?.reviewCount ?? 0;
  const filtered = filter.kind !== null || filter.review;

  return (
    <Page>
      <header className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-muted">{greeting(new Date().getHours())},</p>
          <h1 className="truncate font-display text-4xl leading-none font-black uppercase">
            {me.name.split(' ')[0]}
          </h1>
        </div>
        <Link
          href="/profile"
          replace
          aria-label="Your profile"
          className="grad-accent grid size-14 shrink-0 place-items-center rounded-full p-0.5"
        >
          <Avatar me={me} className="size-13 border-2 border-bg text-2xl" />
        </Link>
      </header>

      <PendingList userId={me.id} onSignedOut={onSignedOut} />
      <HomeSummary me={me} />

      <h2 className="mt-3 font-display text-3xl font-black uppercase">History</h2>
      <nav
        aria-label="Filter"
        className="-mx-3 flex gap-2 overflow-x-auto px-3 py-1 [scrollbar-width:none]"
      >
        <Chip label="All" to="/" active={!filtered} />
        {kindList.map((kind) => (
          <Chip
            key={kind}
            label={kinds[kind].label}
            color={kinds[kind].color}
            to={`/?kind=${kind}`}
            active={filter.kind === kind}
          />
        ))}
        {(reviewCount > 0 || filter.review) && (
          <Chip label={`To check · ${reviewCount}`} to="/?review=1" active={filter.review} />
        )}
      </nav>

      {!query.data && <Pending error={query.error} retry={() => void query.refetch()} />}

      {first?.total === 0 && (
        <p className="surface rounded-card p-6 text-center text-muted">
          {filtered ? 'Nothing matches this filter.' : 'Your workouts will show up here.'}
        </p>
      )}

      {groupByMonth(items).map((group) => (
        <section key={group.month} className="flex flex-col gap-2">
          <h3 className="mt-2 font-display text-xl font-bold text-muted uppercase">
            {group.month}
          </h3>
          {group.items.map((workout) => (
            <WorkoutRow key={workout.id} workout={workout} />
          ))}
        </section>
      ))}

      {query.hasNextPage && (
        <Button
          variant="secondary"
          disabled={query.isFetchingNextPage}
          onClick={() => void query.fetchNextPage()}
        >
          {query.isFetchingNextPage ? 'Loading…' : 'Show more'}
        </Button>
      )}
    </Page>
  );
}
