import type { Me, WorkoutSummary } from '@pumpass/shared';
import { useInfiniteQuery } from '@tanstack/react-query';
import { getWorkouts, type HistoryFilter } from '../api.ts';
import { activeKey, activeSchema } from '../offline.ts';
import { dayOfMonth, groupByMonth, weekday } from '../format.ts';
import { navigate } from '../router.ts';
import { useStored } from '../storage.ts';
import { Avatar } from '../ui/Avatar.tsx';
import { Button } from '../ui/Button.tsx';
import { buttonClass } from '../ui/button.ts';
import { kindList, kinds } from '../ui/kinds.ts';
import { Link } from '../ui/Link.tsx';
import { Logo } from '../ui/Logo.tsx';
import { Page, Pending } from '../ui/Page.tsx';
import { PendingList } from './PendingList.tsx';

const SHOWN_EXERCISES = 3;

type ChipProps = { label: string; active: boolean; color?: string; to: string };

/** Выбранный фильтр не должен прятаться за краем ряда; страницу это не прокручивает. */
function reveal(chip: HTMLElement | null) {
  const row = chip?.parentElement;
  if (!chip || !row) return;
  row.scrollLeft = chip.offsetLeft - row.offsetLeft - (row.clientWidth - chip.offsetWidth) / 2;
}

function Chip({ label, active, color = 'bg-ink text-bg', to }: ChipProps) {
  return (
    <button
      ref={active ? reveal : undefined}
      type="button"
      aria-pressed={active}
      onClick={() => navigate(to, { replace: true })}
      className={`min-h-12 shrink-0 rounded-control px-4 font-display text-xl font-bold whitespace-nowrap uppercase ${
        active ? color : 'border-2 border-line'
      }`}
    >
      {label}
    </button>
  );
}

function WorkoutRow({ workout }: { workout: WorkoutSummary }) {
  const { label, color } = kinds[workout.kind];
  const more = workout.exercises.length - SHOWN_EXERCISES;

  return (
    <Link href={`/workouts/${workout.id}`} className="flex overflow-hidden rounded-card bg-card">
      <span className={`flex w-16 shrink-0 flex-col items-center justify-center ${color}`}>
        <span className="font-display text-4xl leading-none font-black">
          {dayOfMonth(workout.date)}
        </span>
        <span className="text-sm font-bold uppercase">{weekday(workout.date)}</span>
      </span>
      <span className="min-w-0 flex-1 p-3">
        <span className="flex items-baseline justify-between gap-2">
          <span className="font-display text-2xl leading-tight font-black uppercase">{label}</span>
          <span className="shrink-0 text-sm text-muted">
            {workout.doneSets} {workout.doneSets === 1 ? 'set' : 'sets'}
          </span>
        </span>
        {workout.title && <span className="block truncate font-bold">{workout.title}</span>}
        <span className="flex gap-2 text-muted">
          <span className="truncate">
            {workout.exercises.slice(0, SHOWN_EXERCISES).join(' · ') || 'No confirmed exercises'}
          </span>
          {more > 0 && <span className="shrink-0">+{more}</span>}
        </span>
        {workout.needsReview && (
          <span className="mt-1 flex items-center gap-2 text-sm font-bold">
            <span aria-hidden="true" className="hazard h-3 w-8" />
            Needs a check
          </span>
        )}
      </span>
    </Link>
  );
}

type Props = { me: Me; filter: HistoryFilter; onSignedOut: () => void };

export function HistoryScreen({ me, filter, onSignedOut }: Props) {
  const active = useStored(activeKey(me.id), activeSchema);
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
        <h1>
          <Logo compact />
        </h1>
        <Link
          href="/profile"
          aria-label="Profile"
          className="grid size-12 shrink-0 place-items-center rounded-full"
        >
          <Avatar me={me} className="size-11 text-2xl" />
        </Link>
      </header>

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
          <Chip
            label={`To check · ${reviewCount}`}
            color="bg-accent text-on-accent"
            to="/?review=1"
            active={filter.review}
          />
        )}
      </nav>

      <PendingList userId={me.id} onSignedOut={onSignedOut} />

      {!query.data && <Pending error={query.error} retry={() => void query.refetch()} />}

      {first?.total === 0 && (
        <p className="py-6 text-center text-muted">
          {filtered ? 'Nothing matches this filter.' : 'Your workouts will show up here.'}
        </p>
      )}

      {groupByMonth(items).map((group) => (
        <section key={group.month} className="flex flex-col gap-2">
          <h2 className="mt-2 font-display text-xl font-bold text-muted uppercase">
            {group.month}
          </h2>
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

      <footer className="sticky bottom-0 -mx-3 mt-auto flex flex-col bg-bg px-3 pt-2 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <Link href="/new" className={buttonClass()}>
          {active ? 'Continue workout' : 'New workout'}
        </Link>
      </footer>
    </Page>
  );
}
