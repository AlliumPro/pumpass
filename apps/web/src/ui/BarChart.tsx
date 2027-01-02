import { useState } from 'react';
import { DataTable } from './DataTable.tsx';

export type Bar = { key: string; label: string; name: string; value: number };

type Props = {
  title: string;
  bars: Bar[];
  format: (value: number) => string;
};

/** Столбики одного ряда. Значение выбранного столбика пишется над графиком. */
export function BarChart({ title, bars, format }: Props) {
  const [picked, setPicked] = useState<string | null>(null);
  const max = Math.max(...bars.map((bar) => bar.value), 1);
  const shown =
    bars.find((bar) => bar.key === picked) ?? bars.findLast((bar) => bar.value > 0) ?? bars.at(-1);
  const every = Math.ceil(bars.length / 12);

  return (
    <figure className="surface flex flex-col gap-2 rounded-card p-4">
      <figcaption className="flex items-baseline justify-between gap-3">
        <span className="font-display text-2xl font-black uppercase">{title}</span>
        {shown && (
          <span aria-live="polite" className="text-sm font-bold">
            {shown.name}: {format(shown.value)}
          </span>
        )}
      </figcaption>

      <div className="flex h-32 items-stretch gap-0.5 border-b border-line">
        {bars.map((bar) => (
          <button
            key={bar.key}
            type="button"
            aria-label={`${bar.name}: ${format(bar.value)}`}
            aria-pressed={bar.key === shown?.key}
            onClick={() => setPicked(bar.key)}
            onPointerEnter={() => setPicked(bar.key)}
            className="flex min-w-0 flex-1 items-end"
          >
            <span
              className={`w-full rounded-t-[6px] bg-linear-to-t from-chart-from to-chart-to ${bar.key === shown?.key ? '' : 'opacity-70 saturate-75'}`}
              style={{ height: `${(bar.value / max) * 100}%` }}
            />
          </button>
        ))}
      </div>
      <div aria-hidden="true" className="flex gap-0.5 text-xs text-muted">
        {bars.map((bar, index) => (
          <span key={bar.key} className="min-w-0 flex-1 overflow-visible text-center">
            {index % every === 0 ? bar.label : ''}
          </span>
        ))}
      </div>
      <DataTable head={['Period', title]} rows={bars.map((bar) => [bar.name, format(bar.value)])} />
    </figure>
  );
}
