import { useEffect, useRef, type ReactNode } from 'react';
import { Button } from './Button.tsx';

type Props = {
  title: string;
  onClose: () => void;
  /** Остаётся на виду, пока список прокручивается. */
  header?: ReactNode;
  children: ReactNode;
};

/** Окно во весь экран поверх текущего. */
export function Sheet({ title, onClose, header, children }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    dialog.current?.showModal();
  }, []);

  return (
    <dialog
      ref={dialog}
      aria-label={title}
      onClose={onClose}
      className="mx-auto my-0 h-dvh max-h-none w-full max-w-md bg-bg text-ink"
    >
      <div className="sticky top-0 z-10 flex flex-col gap-2 bg-bg/90 p-3 pt-[max(0.75rem,env(safe-area-inset-top))] backdrop-blur">
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-display text-3xl font-black uppercase">{title}</h2>
          <Button variant="secondary" onClick={onClose}>
            Close
          </Button>
        </div>
        {header}
      </div>
      {children}
    </dialog>
  );
}
