import {
  measureFields,
  measurementInputSchema,
  type Measurement,
  type MeasurementInput,
} from '@pumpass/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import {
  createMeasurement,
  deleteMeasurement,
  getMeasurements,
  updateMeasurement,
} from '../api.ts';
import { shortDate, today } from '../format.ts';
import { latestMeasures, measureLabels, measureUnit } from '../measure.ts';
import { Button } from '../ui/Button.tsx';
import { Card } from '../ui/Card.tsx';
import { LineChart } from '../ui/LineChart.tsx';
import { BackButton, Page, Pending } from '../ui/Page.tsx';
import { Sheet } from '../ui/Sheet.tsx';

const field = 'h-12 w-full min-w-0 rounded-control border-2 border-line bg-card px-3 text-lg';
const heading = 'font-display text-2xl font-black uppercase';

/** Пустая строка — замера нет, запятая вместо точки тоже годится. */
function toInput(form: FormData): MeasurementInput | null {
  const text = (name: string) => String(form.get(name) ?? '').trim();
  const result = measurementInputSchema.safeParse({
    date: text('date'),
    note: text('note') || null,
    ...Object.fromEntries(
      measureFields.map((name) => {
        const value = text(name).replace(',', '.');
        return [name, value ? Number(value) : null];
      }),
    ),
  });
  return result.success ? result.data : null;
}

type FormProps = { entry: Measurement | null; onClose: () => void };

function MeasurementForm({ entry, onClose }: FormProps) {
  const client = useQueryClient();
  const [invalid, setInvalid] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const done = async () => {
    await client.invalidateQueries({ queryKey: ['measurements'] });
    onClose();
  };
  const save = useMutation({
    mutationFn: (input: MeasurementInput) =>
      entry ? updateMeasurement(entry.id, input) : createMeasurement(input),
    onSuccess: done,
  });
  const remove = useMutation({
    mutationFn: () => deleteMeasurement(entry!.id),
    onSuccess: done,
  });

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const input = toInput(new FormData(event.currentTarget));
    setInvalid(!input);
    if (input) save.mutate(input);
  };

  return (
    <Sheet title={entry ? 'Edit entry' : 'New entry'} onClose={onClose}>
      <form onSubmit={submit} noValidate className="flex flex-col gap-3 px-3 pb-6">
        <input
          type="date"
          name="date"
          aria-label="Date"
          defaultValue={entry?.date ?? today()}
          className={field}
        />
        <p className="text-muted">Weight in kg, everything else in cm. Fill in what you have.</p>
        <div className="grid grid-cols-2 gap-2">
          {measureFields.map((name) => (
            <label key={name} className="flex flex-col gap-1 text-sm font-bold">
              {measureLabels[name]}
              <input
                name={name}
                inputMode="decimal"
                defaultValue={entry?.[name] ?? ''}
                className={field}
              />
            </label>
          ))}
        </div>
        <textarea
          name="note"
          aria-label="Note"
          placeholder="Note"
          defaultValue={entry?.note ?? ''}
          maxLength={500}
          rows={2}
          className={`${field} h-auto py-2`}
        />
        {(invalid || save.isError || remove.isError) && (
          <p role="alert" className="font-bold">
            {invalid
              ? 'Fill in at least one value, numbers only.'
              : 'Could not save. Check your connection and try again.'}
          </p>
        )}
        <Button type="submit" disabled={save.isPending}>
          Save
        </Button>
        {entry &&
          (deleting ? (
            <Button variant="secondary" disabled={remove.isPending} onClick={() => remove.mutate()}>
              Delete for good
            </Button>
          ) : (
            <button
              type="button"
              onClick={() => setDeleting(true)}
              className="min-h-12 font-bold text-muted underline"
            >
              Delete entry
            </button>
          ))}
      </form>
    </Sheet>
  );
}

const signed = (value: number) => (value > 0 ? `+${value}` : String(value));

function Entries({ list, onPick }: { list: Measurement[]; onPick: (entry: Measurement) => void }) {
  const weights = list
    .toReversed()
    .flatMap((entry) =>
      entry.weightKg === null ? [] : [{ date: entry.date, value: entry.weightKg }],
    );

  return (
    <>
      {weights.length > 1 && (
        <LineChart title="Body weight" points={weights} format={(value) => `${value} kg`} />
      )}
      <Card>
        <h2 className={heading}>Latest</h2>
        <ul>
          {latestMeasures(list).map((item) => (
            <li key={item.field} className="flex justify-between gap-3 border-t border-line py-2">
              <span>{measureLabels[item.field]}</span>
              <span className="text-right">
                {item.change !== null && item.change !== 0 && (
                  <span className="mr-2 text-sm text-muted">{signed(item.change)}</span>
                )}
                <span className="font-bold tabular-nums">
                  {item.value} {measureUnit(item.field)}
                </span>
              </span>
            </li>
          ))}
        </ul>
      </Card>
      <Card>
        <h2 className={heading}>History</h2>
        <ul>
          {list.map((entry) => (
            <li key={entry.id} className="border-t border-line">
              <button
                type="button"
                onClick={() => onPick(entry)}
                className="flex min-h-14 w-full items-center justify-between gap-3 text-left"
              >
                <span className="font-bold">
                  {entry.dateApproximate && '≈ '}
                  {shortDate(entry.date)}
                </span>
                <span className="text-sm text-muted">
                  {entry.weightKg !== null && `${entry.weightKg} kg · `}
                  {measureFields.filter((name) => entry[name] !== null).length} values · Edit
                </span>
              </button>
            </li>
          ))}
        </ul>
      </Card>
    </>
  );
}

export function BodyScreen() {
  const query = useQuery({ queryKey: ['measurements'], queryFn: getMeasurements });
  const [editing, setEditing] = useState<Measurement | 'new' | null>(null);

  return (
    <Page>
      <BackButton to="/profile" label="Profile" />
      <h1 className="font-display text-5xl leading-none font-black uppercase">Body</h1>
      <Button onClick={() => setEditing('new')}>Add entry</Button>
      {!query.data ? (
        <Pending error={query.error} retry={() => void query.refetch()} />
      ) : query.data.length ? (
        <Entries list={query.data} onPick={setEditing} />
      ) : (
        <p className="py-6 text-center text-muted">No measurements yet.</p>
      )}
      {editing && (
        <MeasurementForm
          entry={editing === 'new' ? null : editing}
          onClose={() => setEditing(null)}
        />
      )}
    </Page>
  );
}
