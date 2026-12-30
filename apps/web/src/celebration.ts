import type { ExerciseRecords } from '@pumpass/shared';
import { useSyncExternalStore } from 'react';

export type Win = ExerciseRecords & { name: string };

// Салют не привязан к экрану: тренировку заканчивают на одном, а открывается уже другой.
let current: Win[] | null = null;
const listeners = new Set<() => void>();

export function celebrate(wins: Win[] | null) {
  current = wins?.length ? wins : null;
  listeners.forEach((listener) => listener());
}

export const useCelebration = () =>
  useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    () => current,
  );
