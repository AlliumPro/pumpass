import { goals, type Profile } from '@pumpass/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent, type ReactNode } from 'react';
import { updateProfile } from '../api.ts';
import { profileKey } from '../offline.ts';
import {
  fromProfileDraft,
  goalLabels,
  toProfileDraft,
  type ProfileDraft,
} from '../profile-form.ts';
import { writeStored } from '../storage.ts';
import { Button } from '../ui/Button.tsx';
import { Sheet } from '../ui/Sheet.tsx';

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="flex min-w-0 flex-col gap-1 text-sm font-bold text-muted">
      {label}
      {children}
    </label>
  );
}

function Choice({ selected, ...props }: { selected: boolean } & React.ComponentProps<'button'>) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      className={`min-h-12 rounded-control font-bold ${
        selected ? 'grad-accent text-on-accent' : 'surface'
      }`}
      {...props}
    />
  );
}

type Props = {
  userId: string;
  profile: Profile;
  /** Имя поменялось: приложение перечитывает профиль. */
  onSaved: () => void;
  onClose: () => void;
};

export function ProfileForm({ userId, profile, onSaved, onClose }: Props) {
  const client = useQueryClient();
  const [draft, setDraft] = useState(() => toProfileDraft(profile));
  const [problem, setProblem] = useState<string | null>(null);
  const save = useMutation({
    mutationFn: updateProfile,
    onSuccess: (_, saved) => {
      writeStored(profileKey(userId), saved);
      client.setQueryData(['profile'], saved);
      onSaved();
      onClose();
    },
  });

  const set = (name: keyof ProfileDraft) => (value: string) =>
    setDraft((current) => ({ ...current, [name]: value }));
  const input = (name: keyof ProfileDraft, props: React.ComponentProps<'input'> = {}) => (
    <input
      value={draft[name]}
      onChange={(event) => set(name)(event.target.value)}
      className="field text-ink"
      {...props}
    />
  );

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const result = fromProfileDraft(draft);
    if ('error' in result) return setProblem(result.error);
    setProblem(null);
    save.mutate(result.profile);
  };

  return (
    <Sheet title="About you" onClose={onClose}>
      <form onSubmit={submit} noValidate className="flex flex-col gap-4 px-3">
        <div className="grid grid-cols-2 gap-2">
          <Field label="First name">
            {input('firstName', { maxLength: 32, autoComplete: 'given-name' })}
          </Field>
          <Field label="Last name">
            {input('lastName', { maxLength: 32, autoComplete: 'family-name' })}
          </Field>
        </div>
        <Field label="Birth date">{input('birthDate', { type: 'date' })}</Field>
        <div className="grid grid-cols-2 gap-2">
          <Field label="Height, cm">{input('heightCm', { inputMode: 'numeric' })}</Field>
          <Field label="Target weight, kg">
            {input('targetWeightKg', { inputMode: 'decimal' })}
          </Field>
        </div>

        <div role="group" aria-label="Goal" className="flex flex-col gap-1">
          <span className="text-sm font-bold text-muted">Goal</span>
          <div className="grid grid-cols-2 gap-2">
            {goals.map((goal) => (
              <Choice
                key={goal}
                selected={draft.goal === goal}
                onClick={() => set('goal')(draft.goal === goal ? '' : goal)}
              >
                {goalLabels[goal]}
              </Choice>
            ))}
          </div>
        </div>

        <div role="group" aria-label="Workouts per week" className="flex flex-col gap-1">
          <span className="text-sm font-bold text-muted">Workouts per week</span>
          <div className="grid grid-cols-7 gap-1">
            {[1, 2, 3, 4, 5, 6, 7].map((count) => (
              <Choice
                key={count}
                selected={draft.weeklyGoal === String(count)}
                onClick={() => set('weeklyGoal')(String(count))}
              >
                {count}
              </Choice>
            ))}
          </div>
        </div>

        <Field label="Training since (year)">
          {input('trainingSince', { inputMode: 'numeric', maxLength: 4 })}
        </Field>
        <Field label="About">
          <textarea
            value={draft.about}
            onChange={(event) => set('about')(event.target.value)}
            maxLength={500}
            rows={3}
            placeholder="Injuries, favourite lifts, anything to remember"
            className="field py-3 text-ink"
          />
        </Field>

        <div className="sticky bottom-0 -mx-3 flex flex-col gap-2 bg-linear-to-t from-bg from-75% to-transparent px-3 pt-6 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          {(problem || save.isError) && (
            <p role="alert" className="font-bold">
              {problem ?? 'Could not save. Check your connection and try again.'}
            </p>
          )}
          <Button type="submit" disabled={save.isPending}>
            {save.isPending ? 'Saving…' : 'Save'}
          </Button>
        </div>
      </form>
    </Sheet>
  );
}
