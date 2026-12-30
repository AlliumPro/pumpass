import { useMemo, useSyncExternalStore } from 'react';
import type { z } from 'zod';

const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  // Изменения из другой вкладки.
  window.addEventListener('storage', listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('storage', listener);
  };
}

function readRaw(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

/** Повреждённое или записанное старой версией приложения значение считается пустым. */
function parse<T>(raw: string | null, schema: z.ZodType<T>): T | null {
  if (raw === null) return null;
  try {
    const result = schema.safeParse(JSON.parse(raw));
    return result.success ? result.data : null;
  } catch {
    return null;
  }
}

export const readStored = <T>(key: string, schema: z.ZodType<T>): T | null =>
  parse(readRaw(key), schema);

/** `null` стирает запись. Возвращает `false`, если телефон не дал записать. */
export function writeStored(key: string, value: unknown): boolean {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(value));
  } catch {
    return false;
  }
  listeners.forEach((listener) => listener());
  return true;
}

export function useStored<T>(key: string, schema: z.ZodType<T>): T | null {
  const raw = useSyncExternalStore(subscribe, () => readRaw(key));
  return useMemo(() => parse(raw, schema), [raw, schema]);
}
