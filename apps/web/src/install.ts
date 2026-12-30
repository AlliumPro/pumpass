import { useSyncExternalStore } from 'react';

/** Приглашение браузера установить приложение. Его присылают один раз и очень рано. */
type InstallEvent = Event & { prompt: () => Promise<unknown> };

let offer: InstallEvent | null = null;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((listener) => listener());

window.addEventListener('beforeinstallprompt', (event) => {
  event.preventDefault();
  offer = event as InstallEvent;
  notify();
});

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};

const installed = () =>
  window.matchMedia('(display-mode: standalone)').matches ||
  ('standalone' in navigator && navigator.standalone === true);

/**
 * Как поставить приложение на этот телефон: кнопкой (Android, компьютер), по инструкции (iPhone и
 * iPad, где кнопки не бывает) или никак, если оно уже установлено.
 */
export function useInstall() {
  const event = useSyncExternalStore(subscribe, () => offer);
  if (installed()) return null;
  if (event) {
    return {
      install: () => {
        offer = null;
        notify();
        void event.prompt();
      },
    };
  }
  return /iphone|ipad|ipod/i.test(navigator.userAgent) ? { install: null } : null;
}
