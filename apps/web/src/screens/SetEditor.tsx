import type { DraftSet } from '../draft.ts';

type Props = {
  number: number;
  set: DraftSet;
  onChange: (set: DraftSet) => void;
};

const box =
  'h-13 w-full min-w-0 rounded-control border border-line bg-raised px-2 text-center focus:border-sun';

export function SetEditor({ number, set, onChange }: Props) {
  const digits = `${box} font-display text-3xl font-black ${set.done ? 'text-ink' : 'text-ghost'}`;
  const name = `Set ${number}`;

  return (
    <li className="border-t border-line py-1.5">
      <div className="grid grid-cols-[1.25rem_minmax(0,1fr)_3.25rem_minmax(0,1fr)_3.5rem] items-center gap-1.5">
        <span className="font-display text-xl font-bold text-muted">{number}</span>
        <input
          inputMode="decimal"
          aria-label={`${name} weight`}
          value={set.weight}
          onChange={(event) => onChange({ ...set, weight: event.target.value })}
          onFocus={(event) => event.target.select()}
          className={digits}
        />
        <button
          type="button"
          aria-label={`${name} unit: ${set.unit}`}
          onClick={() => onChange({ ...set, unit: set.unit === 'kg' ? 'lbs' : 'kg' })}
          className="h-13 rounded-control border border-line font-bold text-muted"
        >
          {set.unit}
        </button>
        {set.time ? (
          <label className="relative">
            <input
              inputMode="decimal"
              aria-label={`${name} time, ${set.time.unit === 'min' ? 'minutes' : 'seconds'}`}
              value={set.time.value}
              onChange={(event) =>
                onChange({ ...set, time: { ...set.time!, value: event.target.value } })
              }
              onFocus={(event) => event.target.select()}
              className={digits}
            />
            <span className="pointer-events-none absolute right-1.5 bottom-1 text-xs text-muted">
              {set.time.unit}
            </span>
          </label>
        ) : (
          <input
            inputMode="decimal"
            aria-label={`${name} reps`}
            value={set.reps}
            onChange={(event) => onChange({ ...set, reps: event.target.value })}
            onFocus={(event) => event.target.select()}
            className={digits}
          />
        )}
        <button
          type="button"
          aria-pressed={set.done}
          aria-label={`${name} done`}
          onClick={() => onChange({ ...set, done: !set.done })}
          className={`grid h-13 place-items-center rounded-control border-2 ${
            set.done ? 'grad-accent border-transparent text-on-accent' : 'border-ghost text-ghost'
          }`}
        >
          <svg aria-hidden="true" viewBox="0 0 24 24" className="size-6.5" fill="none">
            <path
              d="M5 13l4 4L19 7"
              stroke="currentColor"
              strokeWidth="3.4"
              strokeLinecap="square"
            />
          </svg>
        </button>
      </div>
      {(set.extraWeight !== null || set.note) && (
        <p className="pl-7 text-sm text-muted">
          {[set.extraWeight !== null && `+ ${set.extraWeight} ${set.extraUnit} extra`, set.note]
            .filter(Boolean)
            .join(' · ')}
        </p>
      )}
    </li>
  );
}
