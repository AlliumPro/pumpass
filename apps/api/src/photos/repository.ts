import type { Photo, PhotoInput } from '@pumpass/shared';
import { and, desc, eq } from 'drizzle-orm';
import type { Db } from '../db/client.ts';
import { photo } from '../db/schema/index.ts';

const view = {
  id: photo.id,
  kind: photo.kind,
  takenOn: photo.takenOn,
  dateApproximate: photo.dateApproximate,
};

const owned = (userId: string, id: string) => and(eq(photo.userId, userId), eq(photo.id, id));

export const listPhotos = (db: Db, userId: string): Promise<Photo[]> =>
  db
    .select(view)
    .from(photo)
    .where(eq(photo.userId, userId))
    .orderBy(desc(photo.takenOn), desc(photo.sourceMessageId), desc(photo.createdAt));

export async function findPhoto(db: Db, userId: string, id: string) {
  const [row] = await db
    .select({ blobPath: photo.blobPath, contentType: photo.contentType })
    .from(photo)
    .where(owned(userId, id));
  return row ?? null;
}

export async function createPhoto(
  db: Db,
  userId: string,
  input: PhotoInput & { blobPath: string; contentType: string },
): Promise<Photo> {
  const [row] = await db
    .insert(photo)
    .values({ ...input, userId })
    .returning(view);
  return row!;
}

export async function updatePhoto(db: Db, userId: string, id: string, input: PhotoInput) {
  const rows = await db
    .update(photo)
    .set({ ...input, dateApproximate: false })
    .where(owned(userId, id))
    .returning({ id: photo.id });
  return rows.length > 0;
}

export async function deletePhoto(db: Db, userId: string, id: string) {
  await db.delete(photo).where(owned(userId, id));
}
