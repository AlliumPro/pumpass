import { navigate } from '../router.ts';

type Props = { label: string; active: boolean; color?: string; to: string };

/** Выбранный фильтр не должен прятаться за краем ряда; страницу это не прокручивает. */
function reveal(chip: HTMLElement | null) {
  const row = chip?.parentElement;
  if (!chip || !row) return;
  row.scrollLeft = chip.offsetLeft - row.offsetLeft - (row.clientWidth - chip.offsetWidth) / 2;
}

export function Chip({ label, active, color = 'bg-ink text-bg', to }: Props) {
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
