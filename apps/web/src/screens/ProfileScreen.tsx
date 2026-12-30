import type { Me } from '@pumpass/shared';
import { useState } from 'react';
import { signOut } from '../api.ts';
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
  onSignedOut: () => void;
};

export function ProfileScreen({ me, onSignedOut }: Props) {
  const [failed, setFailed] = useState(false);

  const leave = async () => {
    setFailed(false);
    try {
      await signOut();
      writeStored(meKey, null);
      onSignedOut();
    } catch {
      setFailed(true);
    }
  };

  return (
    <Page>
      <BackButton to="/" label="Workouts" />
      <Card className="flex items-center gap-4">
        <Avatar me={me} className="size-16 text-3xl" />
        <h1 className="min-w-0 flex-1 truncate font-display text-3xl font-bold uppercase">
          {me.name}
        </h1>
      </Card>
      <Link href="/exercises" className={buttonClass('secondary')}>
        My exercises
      </Link>

      <div className="mt-auto flex flex-col gap-2">
        {failed && (
          <p role="alert" className="font-bold">
            Could not sign out. Check your connection and try again.
          </p>
        )}
        <Button variant="secondary" onClick={leave}>
          Sign out
        </Button>
      </div>
    </Page>
  );
}
