const kinds = {
  push: { label: 'Push', color: 'bg-push text-on-push' },
  pull: { label: 'Pull', color: 'bg-pull text-on-pull' },
  leg: { label: 'Legs', color: 'bg-leg text-on-leg' },
  upper: { label: 'Upper', color: 'bg-upper text-on-upper' },
  lower: { label: 'Lower', color: 'bg-lower text-on-lower' },
};

export type WorkoutKind = keyof typeof kinds;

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
