import type { Me } from '@pumpass/shared';
import { useState, type FormEvent } from 'react';
import { signOut, updateAvatar, updateProfile } from '../api.ts';
import { avatarImage } from '../image.ts';
import { useInstall } from '../install.ts';
import { meKey } from '../offline.ts';
import { writeStored } from '../storage.ts';
import { Avatar } from '../ui/Avatar.tsx';
import { Button } from '../ui/Button.tsx';
import { buttonClass } from '../ui/button.ts';
import { Card } from '../ui/Card.tsx';
import { Link } from '../ui/Link.tsx';
import { BackButton, Page } from '../ui/Page.tsx';

type Props = {
  me: Me;
  /** Имя или фото поменялись: приложение перечитывает профиль. */
  onChanged: () => void;
  onSignedOut: () => void;
};

const links = [
  ['/body', 'Body measurements'],
  ['/inbody', 'InBody results'],
  ['/photos', 'Progress photos'],
  ['/exercises', 'My exercises'],
] as const;

function InstallCard() {
  const way = useInstall();
  if (!way) return null;

  return (
    <Card className="flex flex-col gap-2">
      <p className="font-bold">Put PumpAss on your home screen</p>
      {way.install ? (
        <Button onClick={way.install}>Install app</Button>
      ) : (
        <p className="text-muted">In Safari, tap Share, then “Add to Home Screen”.</p>
      )}
    </Card>
  );
}

export function ProfileScreen({ me, onChanged, onSignedOut }: Props) {
  const [name, setName] = useState(me.name);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const attempt = async (action: () => Promise<unknown>, message: string) => {
    setBusy(true);
    setProblem(null);
    try {
      await action();
    } catch {
      setProblem(message);
    } finally {
      setBusy(false);
    }
  };

  const changePhoto = (file: File | undefined) => {
    if (!file) return;
    void attempt(async () => {
      await updateAvatar(await avatarImage(file));
      onChanged();
    }, 'Could not change the photo. Try another picture or check your connection.');
  };

  const rename = (event: FormEvent) => {
    event.preventDefault();
    void attempt(async () => {
      await updateProfile(name.trim());
      onChanged();
    }, 'Could not save the name. Check your connection and try again.');
  };

  const leave = () =>
    void attempt(async () => {
      await signOut();
      writeStored(meKey, null);
      onSignedOut();
    }, 'Could not sign out. Check your connection and try again.');

  const changed = name.trim() !== '' && name.trim() !== me.name;

  return (
    <Page>
      <BackButton to="/" label="Workouts" />
      <h1 className="font-display text-5xl leading-none font-black uppercase">Profile</h1>

      <Card className="flex flex-col items-center gap-3">
        <Avatar me={me} className="size-28 text-5xl" />
        <label className={`${buttonClass('secondary')} cursor-pointer`}>
          Change photo
          <input
            type="file"
            accept="image/*"
            className="sr-only"
            disabled={busy}
            onChange={(event) => {
              changePhoto(event.target.files?.[0]);
              event.target.value = '';
            }}
          />
        </label>
        <form onSubmit={rename} className="flex w-full gap-2">
          <input
            value={name}
            onChange={(event) => setName(event.target.value)}
            aria-label="Name"
            maxLength={64}
            className="h-12 min-w-0 flex-1 rounded-control border-2 border-line bg-bg px-3 text-lg font-bold"
          />
          {changed && (
            <Button type="submit" variant="secondary" disabled={busy}>
              Save
            </Button>
          )}
        </form>
      </Card>

      <InstallCard />

      {links.map(([href, label]) => (
        <Link key={href} href={href} className={buttonClass('secondary')}>
          {label}
        </Link>
      ))}

      <div className="mt-auto flex flex-col gap-2">
        {problem && (
          <p role="alert" className="font-bold">
            {problem}
          </p>
        )}
        <Button variant="secondary" disabled={busy} onClick={leave}>
          Sign out
        </Button>
      </div>
    </Page>
  );
}
