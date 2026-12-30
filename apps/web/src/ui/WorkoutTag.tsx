import type { WorkoutKind } from '@pumpass/shared';
import { kinds } from './kinds.ts';

export function WorkoutTag({ kind }: { kind: WorkoutKind }) {
  const { label, color } = kinds[kind];

  return (
    <span
      className={`rounded-[3px] px-2 py-0.5 text-[13px] font-bold tracking-wider uppercase ${color}`}
    >
      {label}
    </span>
  );
}
