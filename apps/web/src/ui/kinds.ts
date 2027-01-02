import type { WorkoutKind } from '@pumpass/shared';

/** Цвета типов тренировок — как у соревновательных блинов. */
export const kinds: Record<WorkoutKind, { label: string; day: string; color: string }> = {
  push: { label: 'Push', day: 'Push day', color: 'grad-push text-on-push' },
  pull: { label: 'Pull', day: 'Pull day', color: 'grad-pull text-on-pull' },
  leg: { label: 'Legs', day: 'Leg day', color: 'grad-leg text-on-leg' },
  upper: { label: 'Upper', day: 'Upper body', color: 'grad-upper text-on-upper' },
  lower: { label: 'Lower', day: 'Lower body', color: 'grad-lower text-on-lower' },
};

export const kindList = Object.keys(kinds) as WorkoutKind[];
