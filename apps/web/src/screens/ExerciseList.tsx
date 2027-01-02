import type { Plan } from '@pumpass/shared';
import { useState } from 'react';
import { newExercise, newSet, plannedExercise, type DraftExercise } from '../draft.ts';
import { Button } from '../ui/Button.tsx';
import { Card } from '../ui/Card.tsx';
import { Icon } from '../ui/Icon.tsx';
import { ExercisePicker } from './ExercisePicker.tsx';
import { ReorderDialog } from './ReorderDialog.tsx';
import { SetEditor } from './SetEditor.tsx';

const action =
  'flex min-h-12 flex-1 items-center justify-center gap-1.5 rounded-control bg-raised font-bold disabled:opacity-40';

type EntryProps = {
  entry: DraftExercise;
  canMove: boolean;
  onChange: (entry: DraftExercise) => void;
  onMove: () => void;
  onRemove: () => void;
  onReplace: () => void;
};

function ExerciseEditor({ entry, canMove, onChange, ...actions }: EntryProps) {
  return (
    <Card className="flex flex-col gap-2">
      <button
        type="button"
        onClick={actions.onReplace}
        aria-label={`Replace ${entry.name}`}
        className="flex min-h-12 items-center justify-between gap-3 text-left"
      >
        <span
          className={`font-display text-3xl leading-tight font-bold uppercase ${entry.skipped ? 'text-muted' : ''}`}
        >
          {entry.name}
        </span>
        <span className="flex shrink-0 items-center gap-1 rounded-full bg-raised py-1.5 pr-3 pl-2 text-sm font-bold text-muted">
          <Icon name="swap" className="size-4" />
          Replace
        </span>
      </button>

      <div className="flex gap-1.5">
        <button type="button" disabled={!canMove} onClick={actions.onMove} className={action}>
          <Icon name="move" className="size-4.5" />
          Move
        </button>
        <button
          type="button"
          aria-pressed={entry.skipped}
          onClick={() => onChange({ ...entry, skipped: !entry.skipped })}
          className={`${action} ${entry.skipped ? 'grad-accent text-on-accent' : ''}`}
        >
          <Icon name="skip" className="size-4.5" />
          Skip
        </button>
        <button type="button" onClick={actions.onRemove} className={action}>
          <Icon name="trash" className="size-4.5" />
          Remove
        </button>
      </div>

      {entry.lastNote && <p className="text-muted">Last time: {entry.lastNote}</p>}
      <input
        value={entry.note}
        onChange={(event) => onChange({ ...entry, note: event.target.value })}
        placeholder="Note"
        aria-label={`Note for ${entry.name}`}
        maxLength={500}
        className="field min-h-12 text-base"
      />

      {entry.skipped ? (
        <p className="text-muted">Skipped exercises don’t count.</p>
      ) : (
        <>
          <ol>
            {entry.sets.map((set, index) => (
              <SetEditor
                key={index}
                number={index + 1}
                set={set}
                onChange={(next) => onChange({ ...entry, sets: entry.sets.with(index, next) })}
              />
            ))}
          </ol>
          <div className="flex gap-1.5">
            <button
              type="button"
              onClick={() =>
                onChange({ ...entry, sets: [...entry.sets, newSet(entry.sets.at(-1))] })
              }
              className={action}
            >
              <Icon name="plus" className="size-4.5" />
              Add set
            </button>
            <button
              type="button"
              disabled={!entry.sets.length}
              onClick={() => onChange({ ...entry, sets: entry.sets.slice(0, -1) })}
              className={action}
            >
              Remove last set
            </button>
          </div>
        </>
      )}
    </Card>
  );
}

type Props = {
  exercises: DraftExercise[];
  plan: Plan;
  /** В новой тренировке цифры подставляются из прошлого раза, при правке старой остаются как есть. */
  planned?: boolean;
  onChange: (exercises: DraftExercise[]) => void;
};

export function ExerciseList({ exercises, plan, planned, onChange }: Props) {
  const [picking, setPicking] = useState<{ replace: number | null } | null>(null);
  const [ordering, setOrdering] = useState(false);

  return (
    <>
      {exercises.map((entry, index) => (
        <ExerciseEditor
          key={entry.key}
          entry={entry}
          canMove={exercises.length > 1}
          onChange={(next) => onChange(exercises.with(index, next))}
          onMove={() => setOrdering(true)}
          onRemove={() => onChange(exercises.filter((item) => item !== entry))}
          onReplace={() => setPicking({ replace: index })}
        />
      ))}
      <Button variant="secondary" onClick={() => setPicking({ replace: null })}>
        Add exercise
      </Button>

      {ordering && (
        <ReorderDialog
          exercises={exercises}
          onChange={onChange}
          onClose={() => setOrdering(false)}
        />
      )}
      {picking && (
        <ExercisePicker
          title={picking.replace === null ? 'Add exercise' : 'Replace with'}
          exercises={plan.exercises}
          canCreate
          onClose={() => setPicking(null)}
          onPick={(exercise) => {
            const added = planned ? plannedExercise(plan, exercise) : newExercise(exercise);
            const index = picking.replace;
            setPicking(null);
            if (index === null) return onChange([...exercises, added]);

            const old = exercises[index]!;
            // Отмеченные подходы уже сделаны и остаются: меняется только название движения.
            const keep = !planned || old.sets.some((set) => set.done);
            onChange(
              exercises.with(index, {
                ...old,
                exerciseId: exercise.id,
                name: exercise.name,
                lastNote: null,
                sets: keep ? old.sets : added.sets,
              }),
            );
          }}
        />
      )}
    </>
  );
}
