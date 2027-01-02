import { useState, type PointerEvent } from 'react';
import { moveTo, type DraftExercise } from '../draft.ts';
import { Sheet } from '../ui/Sheet.tsx';

/** Высота строки вместе с зазором: по ней считается, куда переехал палец. */
const ROW = 60;

type Props = {
  exercises: DraftExercise[];
  onChange: (exercises: DraftExercise[]) => void;
  onClose: () => void;
};

export function ReorderDialog({ exercises, onChange, onClose }: Props) {
  const [drag, setDrag] = useState<{ from: number; start: number; offset: number } | null>(null);
  const last = exercises.length - 1;
  const target = drag
    ? Math.max(0, Math.min(drag.from + Math.round(drag.offset / ROW), last))
    : null;

  // Пока палец не отпущен, порядок в списке не меняется: строки только сдвигаются.
  const shift = (index: number) => {
    if (!drag || target === null) return 0;
    if (index === drag.from) return drag.offset;
    if (drag.from < index && index <= target) return -ROW;
    if (target <= index && index < drag.from) return ROW;
    return 0;
  };

  const start = (event: PointerEvent<HTMLButtonElement>, from: number) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    setDrag({ from, start: event.clientY, offset: 0 });
  };
  const finish = () => {
    if (drag && target !== null) onChange(moveTo(exercises, drag.from, target));
    setDrag(null);
  };

  return (
    <Sheet title="Order" onClose={onClose}>
      <ul className="flex flex-col gap-1 px-3 pb-6">
        {exercises.map((entry, index) => (
          <li
            key={entry.key}
            style={{ transform: `translateY(${shift(index)}px)` }}
            className={`surface flex h-14 items-center gap-2 rounded-control pl-3 ${
              drag?.from === index ? 'relative z-10 ring-2 ring-accent' : ''
            }`}
          >
            <span className="min-w-0 flex-1 truncate font-bold">{entry.name}</span>
            <button
              type="button"
              aria-label={`Move ${entry.name}. Drag, or use the arrow keys.`}
              onPointerDown={(event) => start(event, index)}
              onPointerMove={(event) =>
                drag && setDrag({ ...drag, offset: event.clientY - drag.start })
              }
              onPointerUp={finish}
              onPointerCancel={() => setDrag(null)}
              onKeyDown={(event) => {
                const step = { ArrowUp: -1, ArrowDown: 1 }[event.key];
                if (!step) return;
                event.preventDefault();
                onChange(moveTo(exercises, index, index + step));
              }}
              className="grid size-14 shrink-0 cursor-grab touch-none place-items-center text-2xl text-muted"
            >
              <span aria-hidden="true">≡</span>
            </button>
          </li>
        ))}
      </ul>
    </Sheet>
  );
}
