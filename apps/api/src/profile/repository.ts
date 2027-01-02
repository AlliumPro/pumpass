import { DEFAULT_WEEKLY_GOAL, profileSchema, type Profile } from '@pumpass/shared';
import { eq } from 'drizzle-orm';
import type { Db } from '../db/client.ts';
import { athleteProfile, user } from '../db/schema/index.ts';

const fullName = ({ firstName, lastName }: Pick<Profile, 'firstName' | 'lastName'>) =>
  [firstName, lastName].filter(Boolean).join(' ');

/** Пока человек ничего не сохранял, имя и фамилия берутся из имени, пришедшего из Telegram. */
const fromName = (name: string): Profile => {
  const [firstName = '', ...rest] = name.trim().split(/\s+/);
  return {
    firstName: firstName.slice(0, 32),
    lastName: rest.join(' ').slice(0, 32),
    birthDate: null,
    heightCm: null,
    targetWeightKg: null,
    goal: null,
    weeklyGoal: DEFAULT_WEEKLY_GOAL,
    trainingSince: null,
    about: '',
  };
};

export async function getProfile(db: Db, userId: string): Promise<Profile> {
  const [saved] = await db.select().from(athleteProfile).where(eq(athleteProfile.userId, userId));
  const [owner] = await db
    .select({ name: user.name, nameEdited: user.nameEdited })
    .from(user)
    .where(eq(user.id, userId));
  const telegram = fromName(owner!.name);
  if (!saved) return telegram;
  // ID владельца наружу не нужен: схема ответа его не пропускает.
  const profile = profileSchema.parse(saved);
  // Пока имя не правили вручную, оно следует за Telegram, а не за тем, что сохранилось раньше.
  const outdated = !owner!.nameEdited && fullName(profile) !== fullName(telegram);
  return outdated
    ? { ...profile, firstName: telegram.firstName, lastName: telegram.lastName }
    : profile;
}

export async function saveProfile(db: Db, userId: string, profile: Profile): Promise<void> {
  const [owner] = await db.select({ name: user.name }).from(user).where(eq(user.id, userId));
  const name = fullName(profile);
  // Имя, которого не касались, следующий вход через Telegram по-прежнему может обновить.
  const renamed = name !== fullName(fromName(owner!.name));

  await db.transaction(async (tx) => {
    await tx
      .insert(athleteProfile)
      .values({ userId, ...profile })
      .onConflictDoUpdate({ target: athleteProfile.userId, set: profile });
    if (renamed) {
      await tx.update(user).set({ name, nameEdited: true }).where(eq(user.id, userId));
    }
  });
}
