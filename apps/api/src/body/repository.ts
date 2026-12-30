import type { Measurement, MeasurementInput } from '@pumpass/shared';
import { and, desc, eq, getTableColumns } from 'drizzle-orm';
import type { Db } from '../db/client.ts';
import { bodyMeasurement } from '../db/schema/index.ts';

/** Служебные поля наружу не отдаются. */
const columns = Object.fromEntries(
  Object.entries(getTableColumns(bodyMeasurement)).filter(
    ([name]) => !['userId', 'sourceMessageId', 'createdAt'].includes(name),
  ),
) as Omit<
  ReturnType<typeof getTableColumns<typeof bodyMeasurement>>,
  'userId' | 'sourceMessageId' | 'createdAt'
>;

const owned = (userId: string, id: string) =>
  and(eq(bodyMeasurement.userId, userId), eq(bodyMeasurement.id, id));

export const listMeasurements = (db: Db, userId: string): Promise<Measurement[]> =>
  db
    .select(columns)
    .from(bodyMeasurement)
    .where(eq(bodyMeasurement.userId, userId))
    .orderBy(desc(bodyMeasurement.date), desc(bodyMeasurement.createdAt));

export async function createMeasurement(db: Db, userId: string, input: MeasurementInput) {
  await db.insert(bodyMeasurement).values({ ...input, userId });
}

export async function updateMeasurement(
  db: Db,
  userId: string,
  id: string,
  input: MeasurementInput,
) {
  const rows = await db
    .update(bodyMeasurement)
    // Дату поправил сам владелец, так что она больше не приблизительная.
    .set({ ...input, dateApproximate: false })
    .where(owned(userId, id))
    .returning({ id: bodyMeasurement.id });
  return rows.length > 0;
}

export async function deleteMeasurement(db: Db, userId: string, id: string) {
  const rows = await db
    .delete(bodyMeasurement)
    .where(owned(userId, id))
    .returning({ id: bodyMeasurement.id });
  return rows.length > 0;
}
