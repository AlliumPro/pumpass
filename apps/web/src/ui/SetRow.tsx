type Props = {
  number: number;
  weight: number;
  unit: 'кг' | 'lbs';
  reps: number;
  done: boolean;
  record?: boolean;
  onToggle: () => void;
};

/** Пока подход не подтверждён, цифры бледные: это прошлый результат, а не сегодняшний. */
export function SetRow({ number, weight, unit, reps, done, record = false, onToggle }: Props) {
  const value = `font-display text-5xl leading-none font-black ${done ? 'text-ink' : 'text-ghost'}`;

  return (
    <div className="grid grid-cols-[1.25rem_1fr_1fr_4rem] items-center gap-2 border-t border-line py-1.5">
      <span className="font-display text-xl font-bold text-muted">{number}</span>
      <span className={value}>
        {weight}
        <span className="ml-1 font-sans text-sm font-semibold text-muted">{unit}</span>
      </span>
      <span className={value}>
        {reps}
        {done && record && (
          <span className="ml-2 rounded-sm bg-accent px-1.5 py-0.5 align-middle font-sans text-sm font-bold text-on-accent">
            PR
          </span>
        )}
      </span>
      <button
        type="button"
        aria-pressed={done}
        aria-label={`Подход ${number} выполнен`}
        onClick={onToggle}
        className={`grid h-13 place-items-center rounded-control border-2 ${
          done ? 'border-accent bg-accent text-on-accent' : 'border-ghost text-ghost'
        }`}
      >
        <svg aria-hidden="true" viewBox="0 0 24 24" className="size-6.5" fill="none">
          <path d="M5 13l4 4L19 7" stroke="currentColor" strokeWidth="3.4" strokeLinecap="square" />
        </svg>
      </button>
    </div>
  );
}
