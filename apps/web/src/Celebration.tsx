import { useLayoutEffect, useRef } from 'react';
import { celebrate, useCelebration, type Win } from './celebration.ts';
import { kilos } from './format.ts';
import { Button } from './ui/Button.tsx';
import { Fireworks } from './ui/Fireworks.tsx';

const labels = { weight: 'Top weight', oneRm: 'Est. 1RM' };
const still = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function Dialog({ wins }: { wins: Win[] }) {
  const ref = useRef<HTMLDialogElement>(null);

  // До эффектов салюта: пока диалог закрыт, у холста внутри него нет размеров.
  useLayoutEffect(() => {
    ref.current?.showModal();
  }, []);

  return (
    <dialog
      ref={ref}
      onClose={() => celebrate(null)}
      aria-label="New record"
      className="m-auto max-h-[85dvh] w-[min(22rem,calc(100vw-1.5rem))] rounded-card border border-line bg-card p-0 text-ink backdrop:bg-black/70"
    >
      {/* Внутри диалога: всё снаружи осталось бы под затемнением. */}
      {!still() && <Fireworks />}
      <div aria-hidden="true" className="hazard h-3" />
      <div className="flex flex-col gap-3 p-4">
        <p
          aria-hidden="true"
          className="mx-auto grid size-20 place-items-center grad-accent rounded-full font-display text-4xl font-black text-on-accent ring-8 ring-accent/30"
        >
          PR
        </p>
        <h2 className="text-center font-display text-5xl leading-none font-black uppercase">
          {wins.length === 1 ? 'New record' : `${wins.length} new records`}
        </h2>
        <ul>
          {wins.map((win) => (
            <li key={win.exerciseId} className="border-t border-line py-2">
              <p className="font-bold">
                {win.name}
                {win.gym && <span className="font-normal text-muted"> · at {win.gym}</span>}
              </p>
              {win.records.map((record) => (
                <p key={record.kind} className="flex items-baseline justify-between gap-3">
                  <span className="text-muted">{labels[record.kind]}</span>
                  <span>
                    <span className="font-display text-3xl font-black">{kilos(record.value)}</span>
                    <span className="text-sm text-muted"> was {kilos(record.previous)}</span>
                  </span>
                </p>
              ))}
            </li>
          ))}
        </ul>
        <Button onClick={() => ref.current?.close()}>Nice</Button>
      </div>
    </dialog>
  );
}

/** Показывается поверх любого экрана, когда законченная тренировка побила рекорд. */
export function Celebration() {
  const wins = useCelebration();
  return wins ? <Dialog wins={wins} /> : null;
}
