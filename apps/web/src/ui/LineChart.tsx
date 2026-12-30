import { useState, type KeyboardEvent, type PointerEvent } from 'react';
import { shortDate } from '../format.ts';
import { DataTable } from './DataTable.tsx';
import { axis } from './scale.ts';

export type Point = { date: string; value: number };

type Props = {
  title: string;
  points: Point[];
  format: (value: number) => string;
};

const WIDTH = 340;
const HEIGHT = 180;
const LEFT = 34;
const RIGHT = 8;
const TOP = 8;
const BOTTOM = 22;

/** Один ряд по датам. Палец или стрелки выбирают точку, её значение пишется над графиком. */
export function LineChart({ title, points, format }: Props) {
  const [picked, setPicked] = useState<number | null>(null);
  if (!points.length) return null;

  const current = Math.min(picked ?? points.length - 1, points.length - 1);
  const [low, middle, high] = axis(points.map((point) => point.value));
  const times = points.map((point) => Date.parse(point.date));
  const span = times.at(-1)! - times[0]!;
  const x = (index: number) =>
    LEFT + (span ? (times[index]! - times[0]!) / span : 0.5) * (WIDTH - LEFT - RIGHT);
  const y = (value: number) => TOP + (1 - (value - low) / (high - low)) * (HEIGHT - TOP - BOTTOM);

  const point = (event: PointerEvent<SVGSVGElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const at = ((event.clientX - box.left) / box.width) * WIDTH;
    const distance = (index: number) => Math.abs(x(index) - at);
    setPicked(points.reduce((best, _, i) => (distance(i) < distance(best) ? i : best), 0));
  };
  const step = (event: KeyboardEvent) => {
    const move = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    if (!move) return;
    event.preventDefault();
    setPicked(Math.max(0, Math.min(current + move, points.length - 1)));
  };

  return (
    <figure className="flex flex-col gap-2 rounded-card bg-card p-3">
      <figcaption className="flex items-baseline justify-between gap-3">
        <span className="font-display text-2xl font-black uppercase">{title}</span>
        <span aria-live="polite" className="text-sm font-bold">
          {shortDate(points[current]!.date)}: {format(points[current]!.value)}
        </span>
      </figcaption>
      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        role="img"
        aria-label={`${title} over time. Use the arrow keys to read each point.`}
        tabIndex={0}
        onPointerDown={point}
        onPointerMove={point}
        onKeyDown={step}
        className="w-full touch-pan-y"
      >
        {[low, middle, high].map((value) => (
          <g key={value}>
            <line
              x1={LEFT}
              x2={WIDTH - RIGHT}
              y1={y(value)}
              y2={y(value)}
              className="stroke-line"
            />
            <text x={LEFT - 6} y={y(value) + 4} textAnchor="end" className="fill-muted text-[11px]">
              {Math.round(value * 10) / 10}
            </text>
          </g>
        ))}
        <line
          x1={x(current)}
          x2={x(current)}
          y1={TOP}
          y2={HEIGHT - BOTTOM}
          className="stroke-ghost"
        />
        <polyline
          points={points.map((item, i) => `${x(i)},${y(item.value)}`).join(' ')}
          fill="none"
          strokeWidth={2}
          strokeLinejoin="round"
          className="stroke-mark"
        />
        {points.map(
          (item, i) =>
            (points.length <= 30 || i === current) && (
              <circle
                key={i}
                cx={x(i)}
                cy={y(item.value)}
                r={i === current ? 5 : 4}
                strokeWidth={2}
                className="fill-mark stroke-card"
              />
            ),
        )}
        <text x={LEFT} y={HEIGHT - 6} className="fill-muted text-[11px]">
          {shortDate(points[0]!.date)}
        </text>
        {points.length > 1 && (
          <text
            x={WIDTH - RIGHT}
            y={HEIGHT - 6}
            textAnchor="end"
            className="fill-muted text-[11px]"
          >
            {shortDate(points.at(-1)!.date)}
          </text>
        )}
      </svg>
      <DataTable
        head={['Date', title]}
        rows={points.map((item) => [shortDate(item.date), format(item.value)])}
      />
    </figure>
  );
}
