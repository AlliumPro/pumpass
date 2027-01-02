import { useSyncExternalStore } from 'react';

/** Тот же ключ читает скрипт в index.html, чтобы тема встала до первой отрисовки. */
const KEY = 'pumpass.theme';

export const themePreferences = ['light', 'system', 'dark'] as const;
export type ThemePreference = (typeof themePreferences)[number];

const isPreference = (value: unknown): value is ThemePreference =>
  themePreferences.includes(value as ThemePreference);

export const resolveTheme = (preference: ThemePreference, systemDark: boolean) =>
  preference === 'system' ? (systemDark ? 'dark' : 'light') : preference;

const system = () => window.matchMedia('(prefers-color-scheme: dark)');
const listeners = new Set<() => void>();

// Если телефон не даёт писать в память, выбор живёт до закрытия приложения.
let chosen: ThemePreference | null = null;

function preference(): ThemePreference {
  if (chosen) return chosen;
  try {
    const stored = localStorage.getItem(KEY);
    return isPreference(stored) ? stored : 'system';
  } catch {
    return 'system';
  }
}

function apply() {
  const root = document.documentElement;
  root.dataset.theme = resolveTheme(preference(), system().matches);
  // Цвет строки состояния телефона совпадает с фоном приложения.
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute('content', getComputedStyle(root).getPropertyValue('--bg').trim());
}

export function setThemePreference(next: ThemePreference) {
  chosen = next;
  try {
    localStorage.setItem(KEY, next);
  } catch {
    // Память занята или запрещена: выбор всё равно применится.
  }
  apply();
  listeners.forEach((listener) => listener());
}

/** Вызывается один раз при запуске: применяет выбор и следит за темой телефона. */
export function watchTheme() {
  apply();
  system().addEventListener('change', apply);
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};

export const useThemePreference = () => useSyncExternalStore(subscribe, preference);
