import type { Log, WorkoutKind } from '@pumpass/shared';
import { monthShort, today } from '../format.ts';
import { kindList, kinds } from '../ui/kinds.ts';

const pad = (value: number) => String(value).padStart(2, '0');

/** Двенадцать месяцев года: день тренировки закрашен цветом её типа. */
export function Calendar({ year, log }: { year: string; log: Log }) {
  const days = new Map<string, WorkoutKind>();
  for (const workout of log) {
    if (workout.date.startsWith(year)) days.set(workout.date, workout.kind);
  }
  const now = today();

  return (
    <figure className="flex flex-col gap-3 rounded-card bg-card p-3">
      <figcaption className="flex items-baseline justify-between gap-3">
        <span className="font-display text-2xl font-black uppercase">Calendar</span>
        <span className="text-sm font-bold">
          {days.size} {days.size === 1 ? 'day' : 'days'}
        </span>
      </figcaption>

      <div aria-hidden="true" className="grid grid-cols-3 gap-x-3 gap-y-2">
        {Array.from({ length: 12 }, (_, index) => {
          const month = `${year}-${pad(index + 1)}`;
          const length = new Date(Date.UTC(Number(year), index + 1, 0)).getUTCDate();
          // Неделя начинается с понедельника.
          const offset = (new Date(Date.UTC(Number(year), index, 1)).getUTCDay() + 6) % 7;
          return (
            <div key={month}>
              <p className="text-xs font-bold text-muted">{monthShort(month)}</p>
              <div className="grid grid-cols-7 gap-0.5">
                {Array.from({ length: offset }, (_, i) => (
                  <span key={`empty-${i}`} />
                ))}
                {Array.from({ length }, (_, i) => {
                  const date = `${month}-${pad(i + 1)}`;
                  const kind = days.get(date);
                  return (
                    <span
                      key={date}
                      className={`aspect-square rounded-[2px] ${kind ? kinds[kind].color : 'bg-line/60'} ${
                        date === now ? 'ring-1 ring-ink' : ''
                      }`}
                    />
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      <ul className="flex flex-wrap gap-x-3 gap-y-1 text-sm">
        {kindList.map((kind) => (
          <li key={kind} className="flex items-center gap-1.5">
            <span aria-hidden="true" className={`size-3 rounded-[2px] ${kinds[kind].color}`} />
            {kinds[kind].label}
          </li>
        ))}
      </ul>
    </figure>
  );
}
