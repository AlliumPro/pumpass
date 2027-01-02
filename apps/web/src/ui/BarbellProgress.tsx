import { platesPerSide } from './plates.ts';

const heights = ['h-10', 'h-10', 'h-8.5', 'h-8.5', 'h-7', 'h-7', 'h-6', 'h-6'];

/** Прогресс тренировки: с каждым упражнением на гриф встаёт ещё пара блинов. */
export function BarbellProgress({ done, total }: { done: number; total: number }) {
  const { plates, filled } = platesPerSide(done, total);
  const side = heights
    .slice(0, plates)
    .map((height, index) => (
      <span
        key={index}
        className={`w-2.5 shrink-0 rounded-[3px] border-2 ${height} ${
          index < filled ? 'grad-accent border-transparent' : 'border-line'
        }`}
      />
    ));
  const end = <span className="size-2 shrink-0 bg-muted" />;
  const collar = <span className="h-5 w-1.5 shrink-0 rounded-sm bg-muted" />;

  return (
    <div
      role="progressbar"
      aria-label="Workout progress"
      aria-valuemin={0}
      aria-valuemax={total}
      aria-valuenow={done}
      aria-valuetext={`${done} of ${total} done`}
      className="flex h-10 items-center gap-0.5"
    >
      {end}
      <span className="flex flex-row-reverse items-center gap-0.5">{side}</span>
      {collar}
      <span className="knurl grid h-3.5 flex-1 place-items-center bg-line">
        <span className="bg-bg px-2.5 font-display text-lg leading-none font-bold whitespace-nowrap uppercase">
          {done} of {total}
        </span>
      </span>
      {collar}
      <span className="flex items-center gap-0.5">{side}</span>
      {end}
    </div>
  );
}
