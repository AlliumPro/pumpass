import type { Photo, PhotoKind } from '@pumpass/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { deletePhoto, getPhotos, photoUrl, updatePhoto, uploadPhoto } from '../api.ts';
import { groupByMonth, longDate, today } from '../format.ts';
import { shrinkPhoto } from '../image.ts';
import { Button } from '../ui/Button.tsx';
import { buttonClass } from '../ui/button.ts';
import { Chip } from '../ui/Chip.tsx';
import { BackButton, Page, Pending } from '../ui/Page.tsx';
import { Sheet } from '../ui/Sheet.tsx';

const photoKinds: Record<PhotoKind, string> = {
  progress: 'Progress',
  inbody: 'InBody',
  other: 'Other',
};
const kinds = Object.keys(photoKinds) as PhotoKind[];

function Viewer({ photo, onClose }: { photo: Photo; onClose: () => void }) {
  const client = useQueryClient();
  const [kind, setKind] = useState(photo.kind);
  const [takenOn, setTakenOn] = useState(photo.takenOn);
  const [deleting, setDeleting] = useState(false);
  const done = async () => {
    await client.invalidateQueries({ queryKey: ['photos'] });
    onClose();
  };
  const save = useMutation({
    mutationFn: () => updatePhoto(photo.id, { kind, takenOn }),
    onSuccess: done,
  });
  const remove = useMutation({ mutationFn: () => deletePhoto(photo.id), onSuccess: done });
  const changed = kind !== photo.kind || takenOn !== photo.takenOn;

  return (
    <Sheet title="Photo" onClose={onClose}>
      <div className="flex flex-col gap-3 px-3 pb-6">
        <img src={photoUrl(photo.id)} alt="" className="w-full rounded-card" />
        <p className="text-muted">
          {photo.dateApproximate && 'About '}
          {longDate(photo.takenOn)}
        </p>
        <input
          type="date"
          value={takenOn}
          onChange={(event) => setTakenOn(event.target.value)}
          aria-label="Date"
          className="h-12 w-full rounded-control border-2 border-line bg-card px-3 text-lg"
        />
        <div role="group" aria-label="Kind" className="grid grid-cols-3 gap-1.5">
          {kinds.map((item) => (
            <button
              key={item}
              type="button"
              aria-pressed={kind === item}
              onClick={() => setKind(item)}
              className={`min-h-12 rounded-control font-bold ${
                kind === item ? 'bg-ink text-bg' : 'border-2 border-line'
              }`}
            >
              {photoKinds[item]}
            </button>
          ))}
        </div>
        {(save.isError || remove.isError) && (
          <p role="alert" className="font-bold">
            Could not save. Check your connection and try again.
          </p>
        )}
        {changed && (
          <Button disabled={save.isPending || !takenOn} onClick={() => save.mutate()}>
            Save
          </Button>
        )}
        {deleting ? (
          <Button variant="secondary" disabled={remove.isPending} onClick={() => remove.mutate()}>
            Delete for good
          </Button>
        ) : (
          <button
            type="button"
            onClick={() => setDeleting(true)}
            className="min-h-12 font-bold text-muted underline"
          >
            Delete photo
          </button>
        )}
      </div>
    </Sheet>
  );
}

function Grid({ photos, onPick }: { photos: Photo[]; onPick: (photo: Photo) => void }) {
  return groupByMonth(photos.map((photo) => ({ ...photo, date: photo.takenOn }))).map(
    ({ month, items }) => (
      <section key={month} className="flex flex-col gap-1.5">
        <h2 className="font-display text-2xl font-black text-muted uppercase">{month}</h2>
        <div className="grid grid-cols-3 gap-1.5">
          {items.map((photo) => (
            <button
              key={photo.id}
              type="button"
              onClick={() => onPick(photo)}
              aria-label={`Photo of ${longDate(photo.takenOn)}`}
              className="aspect-[3/4] overflow-hidden rounded-control bg-card"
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
      </section>
    ),
  );
}

export function PhotosScreen({ kind }: { kind: PhotoKind | null }) {
  const client = useQueryClient();
  const query = useQuery({ queryKey: ['photos'], queryFn: getPhotos });
  const [open, setOpen] = useState<Photo | null>(null);
  const add = useMutation({
    mutationFn: async (files: File[]) => {
      for (const file of files) {
        const input = { kind: kind ?? 'progress', takenOn: today() };
        await uploadPhoto(input, await shrinkPhoto(file));
      }
    },
    // И после ошибки: часть фото из нескольких могла успеть загрузиться.
    onSettled: () => client.invalidateQueries({ queryKey: ['photos'] }),
  });
  const shown = query.data?.filter((photo) => !kind || photo.kind === kind);

  return (
    <Page>
      <BackButton to="/profile" label="Profile" />
      <h1 className="font-display text-5xl leading-none font-black uppercase">Photos</h1>
      <nav
        aria-label="Kind"
        className="-mx-3 flex gap-2 overflow-x-auto px-3 py-1 [scrollbar-width:none]"
      >
        <Chip label="All" active={!kind} to="/photos" />
        {kinds.map((item) => (
          <Chip
            key={item}
            label={photoKinds[item]}
            active={kind === item}
            to={`/photos?kind=${item}`}
          />
        ))}
      </nav>
      <label className={`${buttonClass()} cursor-pointer`}>
        {add.isPending ? 'Uploading…' : 'Add photos'}
        <input
          type="file"
          accept="image/*"
          multiple
          className="sr-only"
          disabled={add.isPending}
          onChange={(event) => {
            const files = [...(event.target.files ?? [])];
            event.target.value = '';
            if (files.length) add.mutate(files);
          }}
        />
      </label>
      {add.isError && (
        <p role="alert" className="font-bold">
          Could not upload. Check your connection and try again.
        </p>
      )}
      {!shown ? (
        <Pending error={query.error} retry={() => void query.refetch()} />
      ) : shown.length ? (
        <Grid photos={shown} onPick={setOpen} />
      ) : (
        <p className="py-6 text-center text-muted">No photos here yet.</p>
      )}
      {open && <Viewer key={open.id} photo={open} onClose={() => setOpen(null)} />}
    </Page>
  );
}
