import { useSyncExternalStore } from 'react';

type State = { depth?: number; scroll?: number } | null;

const listeners = new Set<() => void>();
const state = () => window.history.state as State;
const read = () => window.location.pathname + window.location.search;

// Прокрутку восстанавливает приложение: браузер делает это раньше, чем появится список.
window.history.scrollRestoration = 'manual';

function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener('popstate', listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('popstate', listener);
  };
}

export const useLocation = () => useSyncExternalStore(subscribe, read);

export const savedScroll = () => state()?.scroll ?? 0;

export function navigate(to: string, { replace = false, keepScroll = false } = {}) {
  const depth = state()?.depth ?? 0;
  if (replace) {
    window.history.replaceState({ depth, scroll: keepScroll ? window.scrollY : 0 }, '', to);
  } else {
    window.history.replaceState({ ...state(), scroll: window.scrollY }, '');
    window.history.pushState({ depth: depth + 1 }, '', to);
  }
  listeners.forEach((listener) => listener());
}

/** Назад по истории приложения; по прямой ссылке открывает `fallback`. */
export function goBack(fallback: string) {
  if (state()?.depth) window.history.back();
  else navigate(fallback, { replace: true });
}
