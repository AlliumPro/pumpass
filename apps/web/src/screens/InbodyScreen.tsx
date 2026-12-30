import { inbodyFields, type Inbody, type InbodyField, type InbodyInput } from '@pumpass/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import {
  ApiError,
  createInbody,
  deleteInbody,
  getInbody,
  getInbodyConfig,
  getPhotos,
  photoUrl,
  readInbodyPhoto,
  updateInbody,
  uploadPhoto,
} from '../api.ts';
import { longDate, shortDate, today } from '../format.ts';
import { shrinkPhoto } from '../image.ts';
import {
  applyReading,
  formatInbody,
  inbodyLabels,
  toInbodyInput,
  type InbodyDraft,
} from '../inbody.ts';
import { latestValues } from '../measure.ts';
import { Button } from '../ui/Button.tsx';
import { buttonClass } from '../ui/button.ts';
import { Card } from '../ui/Card.tsx';
import { LineChart } from '../ui/LineChart.tsx';
import { BackButton, Page, Pending } from '../ui/Page.tsx';
import { Sheet } from '../ui/Sheet.tsx';

const field = 'h-12 w-full min-w-0 rounded-control border-2 border-line bg-card px-3 text-lg';
const heading = 'font-display text-2xl font-black uppercase';

const startDraft = (entry: Inbody | null): InbodyDraft => ({
  date: entry?.date ?? today(),
  photoId: entry?.photoId ?? null,
  note: entry?.note ?? '',
  values: Object.fromEntries(inbodyFields.map((name) => [name, String(entry?.[name] ?? '')])),
});

type PhotoProps = {
  draft: InbodyDraft;
  isNew: boolean;
  onChange: (change: (draft: InbodyDraft) => InbodyDraft) => void;
};

/** Фото листа: снять новое или взять из раздела фото, а затем по желанию прочитать с него цифры. */
function SheetPhoto({ draft, isNew, onChange }: PhotoProps) {
  const client = useQueryClient();
  const photos = useQuery({ queryKey: ['photos'], queryFn: getPhotos });
  const config = useQuery({ queryKey: ['inbody-config'], queryFn: getInbodyConfig });
  const sheets = photos.data?.filter((photo) => photo.kind === 'inbody') ?? [];

  const add = useMutation({
    mutationFn: async (file: File) =>
      uploadPhoto({ kind: 'inbody', takenOn: draft.date || today() }, await shrinkPhoto(file)),
    onSuccess: async (photo) => {
      onChange((current) => ({ ...current, photoId: photo.id }));
      await client.invalidateQueries({ queryKey: ['photos'] });
    },
  });
  const read = useMutation({
    mutationFn: readInbodyPhoto,
    onSuccess: (reading) => onChange((current) => applyReading(current, reading)),
  });

  if (draft.photoId) {
    const id = draft.photoId;
    return (
      <div className="flex flex-col gap-2">
        <a href={photoUrl(id)} target="_blank" rel="noreferrer" aria-label="Open the sheet photo">
          <img src={photoUrl(id)} alt="" className="max-h-64 w-full rounded-card object-contain" />
        </a>
        {config.data?.recognition && (
          <>
            <Button variant="secondary" disabled={read.isPending} onClick={() => read.mutate(id)}>
              {read.isPending ? 'Reading…' : 'Read numbers from photo'}
            </Button>
            <p className="text-sm text-muted">
              This sends the photo to Anthropic (Claude). Check every number before saving.
            </p>
          </>
        )}
        {read.isError && (
          <p role="alert" className="font-bold">
            {read.error instanceof ApiError && read.error.status === 429
              ? 'Too many photos in an hour. Try again later or type the numbers.'
              : 'Could not read the photo. Type the numbers instead.'}
          </p>
        )}
        <button
          type="button"
          onClick={() => {
            read.reset();
            onChange((current) => ({ ...current, photoId: null }));
          }}
          className="min-h-12 font-bold text-muted underline"
        >
          Use another photo
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      <label className={`${buttonClass('secondary')} cursor-pointer`}>
        {add.isPending ? 'Uploading…' : 'Add photo of the sheet'}
        <input
          type="file"
          accept="image/*"
          className="sr-only"
          disabled={add.isPending}
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = '';
            if (file) add.mutate(file);
          }}
        />
      </label>
      {add.isError && (
        <p role="alert" className="font-bold">
          Could not upload. Check your connection and try again.
        </p>
      )}
      {sheets.length > 0 && (
        <div role="group" aria-label="Saved sheet photos" className="flex gap-2 overflow-x-auto">
          {sheets.map((photo) => (
            <button
              key={photo.id}
              type="button"
              aria-label={`Sheet of ${longDate(photo.takenOn)}`}
              onClick={() =>
                onChange((current) => ({
                  ...current,
                  photoId: photo.id,
                  date: isNew ? photo.takenOn : current.date,
                }))
              }
              className="h-24 w-18 shrink-0 overflow-hidden rounded-control bg-card"
            >
              <img
                src={photoUrl(photo.id)}
                alt=""
                loading="lazy"
                className="size-full object-cover"
              />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

type FormProps = { entry: Inbody | null; onClose: () => void };

function InbodyForm({ entry, onClose }: FormProps) {
  const client = useQueryClient();
  const [draft, setDraft] = useState(() => startDraft(entry));
  const [invalid, setInvalid] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const done = async () => {
    await client.invalidateQueries({ queryKey: ['inbody'] });
    onClose();
  };
  const save = useMutation({
    mutationFn: (input: InbodyInput) =>
      entry ? updateInbody(entry.id, input) : createInbody(input),
    onSuccess: done,
  });
  const remove = useMutation({ mutationFn: () => deleteInbody(entry!.id), onSuccess: done });

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const input = toInbodyInput(draft);
    setInvalid(!input);
    if (input) save.mutate(input);
  };

  return (
    <Sheet title={entry ? 'Edit result' : 'New result'} onClose={onClose}>
      <form onSubmit={submit} noValidate className="flex flex-col gap-3 px-3 pb-6">
        <SheetPhoto draft={draft} isNew={!entry} onChange={setDraft} />
        <input
          type="date"
          aria-label="Date"
          value={draft.date}
          onChange={(event) => setDraft({ ...draft, date: event.target.value })}
          className={field}
        />
        <div className="grid grid-cols-2 gap-2">
          {inbodyFields.map((name) => (
            <label key={name} className="flex flex-col gap-1 text-sm font-bold">
              {inbodyLabels[name]}
              {formatInbody(name, 0).slice(1) && `, ${formatInbody(name, 0).slice(1).trim()}`}
              <input
                inputMode="decimal"
                value={draft.values[name] ?? ''}
                onChange={(event) =>
                  setDraft({ ...draft, values: { ...draft.values, [name]: event.target.value } })
                }
                className={field}
              />
            </label>
          ))}
        </div>
        <textarea
          aria-label="Note"
          placeholder="Note"
          value={draft.note}
          onChange={(event) => setDraft({ ...draft, note: event.target.value })}
          maxLength={500}
          rows={2}
          className={`${field} h-auto py-2`}
        />
        {(invalid || save.isError || remove.isError) && (
          <p role="alert" className="font-bold">
            {invalid
              ? 'Add a photo or at least one number. The basal rate is a whole number.'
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
              Delete result
            </button>
          ))}
      </form>
    </Sheet>
  );
}

const signed = (value: number) => (value > 0 ? `+${value}` : String(value));

/** Один показатель на графике: у килограммов и процентов разные шкалы. */
function Trend({ list }: { list: Inbody[] }) {
  const [picked, setPicked] = useState<InbodyField>('muscleKg');
  const series = (name: InbodyField) =>
    list
      .toReversed()
      .flatMap((entry) => (entry[name] === null ? [] : [{ date: entry.date, value: entry[name] }]));
  const available = inbodyFields.filter((name) => series(name).length > 1);
  if (!available.length) return null;
  const shown = available.includes(picked) ? picked : available[0]!;

  return (
    <div className="flex flex-col gap-2">
      <div role="group" aria-label="Chart" className="flex flex-wrap gap-1.5">
        {available.map((name) => (
          <button
            key={name}
            type="button"
            aria-pressed={shown === name}
            onClick={() => setPicked(name)}
            className={`min-h-12 rounded-control px-3 font-bold ${
              shown === name ? 'bg-ink text-bg' : 'border-2 border-line'
            }`}
          >
            {inbodyLabels[name]}
          </button>
        ))}
      </div>
      <LineChart
        key={shown}
        title={inbodyLabels[shown]}
        points={series(shown)}
        format={(value) => formatInbody(shown, value)}
      />
    </div>
  );
}

function Results({ list, onPick }: { list: Inbody[]; onPick: (entry: Inbody) => void }) {
  const latest = latestValues(inbodyFields, list);

  return (
    <>
      <Trend list={list} />
      {latest.length > 0 && (
        <Card>
          <h2 className={heading}>Latest</h2>
          <ul>
            {latest.map((item) => (
              <li key={item.field} className="flex justify-between gap-3 border-t border-line py-2">
                <span>{inbodyLabels[item.field]}</span>
                <span className="text-right">
                  {item.change !== null && item.change !== 0 && (
                    <span className="mr-2 text-sm text-muted">{signed(item.change)}</span>
                  )}
                  <span className="font-bold tabular-nums">
                    {formatInbody(item.field, item.value)}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        </Card>
      )}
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
                <span className="font-bold">{shortDate(entry.date)}</span>
                <span className="text-sm text-muted">
                  {entry.weightKg !== null && `${entry.weightKg} kg · `}
                  {entry.photoId ? 'Photo · ' : ''}Edit
                </span>
              </button>
            </li>
          ))}
        </ul>
      </Card>
    </>
  );
}

export function InbodyScreen() {
  const query = useQuery({ queryKey: ['inbody'], queryFn: getInbody });
  const [editing, setEditing] = useState<Inbody | 'new' | null>(null);

  return (
    <Page>
      <BackButton to="/profile" label="Profile" />
      <h1 className="font-display text-5xl leading-none font-black uppercase">InBody</h1>
      <Button onClick={() => setEditing('new')}>Add result</Button>
      {!query.data ? (
        <Pending error={query.error} retry={() => void query.refetch()} />
      ) : query.data.length ? (
        <Results list={query.data} onPick={setEditing} />
      ) : (
        <p className="py-6 text-center text-muted">
          No results yet. Take a photo of your InBody sheet or type the numbers in.
        </p>
      )}
      {editing && (
        <InbodyForm
          key={editing === 'new' ? 'new' : editing.id}
          entry={editing === 'new' ? null : editing}
          onClose={() => setEditing(null)}
        />
      )}
    </Page>
  );
}
