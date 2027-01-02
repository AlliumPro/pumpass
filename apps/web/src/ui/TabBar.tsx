import type { Tab } from '../routes.ts';
import { Icon, type IconName } from './Icon.tsx';
import { Link } from './Link.tsx';
import { SlideTrack } from './SlideTrack.tsx';

const tabs: { tab: Tab; href: string; label: string; icon: IconName }[] = [
  { tab: 'home', href: '/', label: 'Home', icon: 'home' },
  { tab: 'stats', href: '/stats', label: 'Stats', icon: 'stats' },
  { tab: 'profile', href: '/profile', label: 'Profile', icon: 'user' },
];

/** Нижняя навигация и кнопка главного действия: обе в зоне большого пальца. */
export function TabBar({ active, training }: { active: Tab; training: boolean }) {
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-20 flex justify-center bg-linear-to-t from-bg to-transparent px-3 pt-6 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
      <div className="flex w-full max-w-md items-center gap-2.5">
        <nav aria-label="Sections" className="pointer-events-auto flex-1">
          <SlideTrack
            count={tabs.length}
            index={tabs.findIndex((item) => item.tab === active)}
            className="surface shadow-float"
          >
            {tabs.map((item) => (
              <Link
                key={item.tab}
                href={item.href}
                replace
                aria-current={item.tab === active ? 'page' : undefined}
                className={`relative flex min-h-13 flex-col items-center justify-center rounded-full text-xs font-bold ${
                  item.tab === active ? 'text-on-accent' : 'text-muted'
                }`}
              >
                <Icon name={item.icon} className="size-5.5" />
                {item.label}
              </Link>
            ))}
          </SlideTrack>
        </nav>
        <Link
          href="/new"
          aria-label={training ? 'Continue workout' : 'New workout'}
          className="grad-accent pointer-events-auto relative grid size-15 shrink-0 place-items-center rounded-full text-on-accent shadow-float"
        >
          <Icon name={training ? 'play' : 'plus'} className="size-7" />
          {training && (
            <span
              aria-hidden="true"
              className="absolute top-0.5 right-0.5 size-3.5 rounded-full border-2 border-bg bg-leg motion-safe:animate-pulse"
            />
          )}
        </Link>
      </div>
    </div>
  );
}
