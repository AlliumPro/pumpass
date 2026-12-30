import type { Inbody, InbodyInput } from '@pumpass/shared';
import { and, desc, eq } from 'drizzle-orm';
import type { Db } from '../db/client.ts';
import { inbodyScan, photo } from '../db/schema/index.ts';

const view = {
  id: inbodyScan.id,
  date: inbodyScan.date,
  photoId: inbodyScan.photoId,
  weightKg: inbodyScan.weightKg,
  muscleKg: inbodyScan.muscleKg,
  fatKg: inbodyScan.fatKg,
  fatPercent: inbodyScan.fatPercent,
  bmi: inbodyScan.bmi,
  visceralFat: inbodyScan.visceralFat,
  basalMetabolicRate: inbodyScan.basalMetabolicRate,
  note: inbodyScan.note,
};

const owned = (userId: string, id: string) =>
  and(eq(inbodyScan.userId, userId), eq(inbodyScan.id, id));

export const listScans = (db: Db, userId: string): Promise<Inbody[]> =>
  db
    .select(view)
    .from(inbodyScan)
    .where(eq(inbodyScan.userId, userId))
    .orderBy(desc(inbodyScan.date), desc(inbodyScan.createdAt));

/** Внешний ключ не знает о владельце фото, поэтому чужое отсекается здесь. */
async function ownPhoto(db: Db, userId: string, id: string | null) {
  if (!id) return true;
  const rows = await db
    .select({ id: photo.id })
    .from(photo)
    .where(and(eq(photo.userId, userId), eq(photo.id, id)));
  return rows.length > 0;
}

export type SaveResult = 'saved' | 'not-found' | 'unknown-photo';

export async function createScan(db: Db, userId: string, input: InbodyInput): Promise<SaveResult> {
  if (!(await ownPhoto(db, userId, input.photoId))) return 'unknown-photo';
  await db.insert(inbodyScan).values({ ...input, userId });
  return 'saved';
}

export async function updateScan(
  db: Db,
  userId: string,
  id: string,
  input: InbodyInput,
): Promise<SaveResult> {
  if (!(await ownPhoto(db, userId, input.photoId))) return 'unknown-photo';
  const rows = await db
    .update(inbodyScan)
    .set(input)
    .where(owned(userId, id))
    .returning({ id: inbodyScan.id });
  return rows.length ? 'saved' : 'not-found';
}

export async function deleteScan(db: Db, userId: string, id: string) {
  const rows = await db
    .delete(inbodyScan)
    .where(owned(userId, id))
    .returning({ id: inbodyScan.id });
  return rows.length > 0;
}
