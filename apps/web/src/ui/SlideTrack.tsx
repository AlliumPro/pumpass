import type { CSSProperties, ReactNode } from 'react';

type Props = {
  /** Сколько равных делений в переключателе. */
  count: number;
  /** Выбранное деление; -1 — ни одного. */
  index: number;
  className?: string;
  children: ReactNode;
};

/** Переключатель-капсула: подсветка переезжает к выбранному делению. */
export function SlideTrack({ count, index, className = '', children }: Props) {
  return (
    <div
      className={`relative grid rounded-full p-1 ${className}`}
      style={{ gridTemplateColumns: `repeat(${count}, minmax(0, 1fr))` }}
    >
      {index >= 0 && (
        <span
          aria-hidden="true"
          className="grad-accent absolute inset-y-1 left-1 w-[calc((100%-0.5rem)/var(--count))] translate-x-[calc(var(--index)*100%)] rounded-full transition-transform duration-300 ease-out motion-reduce:transition-none"
          style={{ '--count': count, '--index': index } as CSSProperties}
        />
      )}
      {children}
    </div>
  );
}
