import { profileSchema, type Profile } from '@pumpass/shared';
import { useQuery } from '@tanstack/react-query';
import { getProfile } from './api.ts';
import { profileKey } from './offline.ts';
import { readStored, writeStored } from './storage.ts';

/** Рассказанное о себе: сначала сохранённое на телефоне, чтобы главная открывалась и без сети. */
export const useProfile = (userId: string) =>
  useQuery({
    queryKey: ['profile'],
    queryFn: async (): Promise<Profile> => {
      const profile = await getProfile();
      writeStored(profileKey(userId), profile);
      return profile;
    },
    initialData: () => readStored(profileKey(userId), profileSchema) ?? undefined,
    initialDataUpdatedAt: 0,
  });
