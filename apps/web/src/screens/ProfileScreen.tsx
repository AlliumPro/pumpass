import type { Me, Profile } from '@pumpass/shared';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { getMeasurements, signOut, updateAvatar } from '../api.ts';
import { today } from '../format.ts';
import { avatarImage } from '../image.ts';
import { useInstall } from '../install.ts';
import { latestMeasures } from '../measure.ts';
import { meKey, profileKey } from '../offline.ts';
import { age, goalLabels } from '../profile-form.ts';
import { useProfile } from '../profile.ts';
import { writeStored } from '../storage.ts';
import { Avatar } from '../ui/Avatar.tsx';
import { Button } from '../ui/Button.tsx';
import { Card } from '../ui/Card.tsx';
import { Icon, type IconName } from '../ui/Icon.tsx';
import { Link } from '../ui/Link.tsx';
import { Page, PageTitle } from '../ui/Page.tsx';
import { ThemeSwitch } from '../ui/ThemeSwitch.tsx';
import { ProfileForm } from './ProfileForm.tsx';

type Props = {
  me: Me;
  /** Имя или фото поменялись: приложение перечитывает профиль. */
  onChanged: () => void;
  onSignedOut: () => void;
};

const links: [href: string, label: string, icon: IconName][] = [
  ['/body', 'Body measurements', 'ruler'],
  ['/inbody', 'InBody results', 'scan'],
  ['/photos', 'Progress photos', 'image'],
  ['/exercises', 'My exercises', 'list'],
];

const heading = 'px-1 font-display text-2xl font-black uppercase';

function InstallCard() {
  const way = useInstall();
  if (!way) return null;

  return (
    <Card className="flex flex-col gap-3">
      <p className="font-bold">Put PumpAss on your home screen</p>
      {way.install ? (
        <Button onClick={way.install}>
          <Icon name="download" />
          Install app
        </Button>
      ) : (
        <p className="text-muted">In Safari, tap Share, then “Add to Home Screen”.</p>
      )}
    </Card>
  );
}

/** Цифры о себе: вес берётся из последнего замера, остальное из профиля. */
function Facts({ profile }: { profile: Profile }) {
  const measurements = useQuery({ queryKey: ['measurements'], queryFn: getMeasurements });
  const weight = latestMeasures(measurements.data ?? []).find((item) => item.field === 'weightKg');

  const facts = [
    ['Weight', weight ? `${weight.value} kg` : '—'],
    ['Target', profile.targetWeightKg ? `${profile.targetWeightKg} kg` : '—'],
    ['Height', profile.heightCm ? `${profile.heightCm} cm` : '—'],
    ['Age', profile.birthDate ? String(age(profile.birthDate, today())) : '—'],
    ['Goal', profile.goal ? goalLabels[profile.goal] : '—'],
    ['Per week', `${profile.weeklyGoal}×`],
  ];

  return (
    <dl className="grid grid-cols-3 gap-2">
      {facts.map(([label, value]) => (
        <div
          key={label}
          className="flex flex-col justify-between gap-1 rounded-control bg-raised p-2.5"
        >
          <dt className="text-xs font-bold text-muted">{label}</dt>
          <dd className="font-display text-xl leading-none font-black">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

export function ProfileScreen({ me, onChanged, onSignedOut }: Props) {
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const query = useProfile(me.id);
  const profile = query.data;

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

  const leave = () =>
    void attempt(async () => {
      await signOut();
      writeStored(meKey, null);
      writeStored(profileKey(me.id), null);
      onSignedOut();
    }, 'Could not sign out. Check your connection and try again.');

  return (
    <Page>
      <PageTitle>Profile</PageTitle>

      <div className="surface overflow-hidden rounded-card">
        <div aria-hidden="true" className="grad-accent h-24" />
        <div className="flex flex-col gap-3 px-4 pb-4">
          <div className="-mt-12 flex items-end justify-between gap-3">
            <label className="relative rounded-full has-focus-visible:outline-3 has-focus-visible:outline-ink">
              <Avatar me={me} className="size-24 border-4 border-card text-5xl" />
              <span className="surface absolute right-0 bottom-0 grid size-9 place-items-center rounded-full">
                <Icon name="camera" className="size-5" />
              </span>
              <span className="sr-only">Change photo</span>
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
            {profile && (
              <Button variant="secondary" onClick={() => setEditing(true)}>
                <Icon name="pencil" className="size-4.5" />
                Edit
              </Button>
            )}
          </div>

          <div>
            <h2 className="font-display text-4xl leading-none font-black break-words uppercase">
              {me.name}
            </h2>
            {profile?.trainingSince && (
              <p className="mt-1 text-muted">Lifting since {profile.trainingSince}</p>
            )}
          </div>

          {profile ? (
            <>
              <Facts profile={profile} />
              {profile.about && <p className="whitespace-pre-wrap">{profile.about}</p>}
            </>
          ) : (
            <p role="status" className="text-muted">
              {query.isError ? 'Could not load your details. Check your connection.' : 'Loading…'}
            </p>
          )}
        </div>
      </div>

      {problem && (
        <p role="alert" className="font-bold">
          {problem}
        </p>
      )}

      <h2 className={`mt-2 ${heading}`}>Your data</h2>
      <Card className="divide-y divide-line px-4 py-1">
        {links.map(([href, label, icon]) => (
          <Link key={href} href={href} className="flex min-h-16 items-center gap-3 font-bold">
            <span className="grid size-10 place-items-center rounded-2xl bg-raised">
              <Icon name={icon} className="size-5" />
            </span>
            <span className="flex-1">{label}</span>
            <Icon name="next" className="size-4 text-ghost" />
          </Link>
        ))}
      </Card>

      <h2 className={`mt-2 ${heading}`}>Appearance</h2>
      <div className="surface rounded-card p-2">
        <ThemeSwitch />
      </div>

      <InstallCard />

      <Button variant="secondary" disabled={busy} onClick={leave} className="mt-2">
        <Icon name="exit" className="size-5" />
        Sign out
      </Button>

      {editing && profile && (
        <ProfileForm
          userId={me.id}
          profile={profile}
          onSaved={onChanged}
          onClose={() => setEditing(false)}
        />
      )}
    </Page>
  );
}
