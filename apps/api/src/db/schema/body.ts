import {
  boolean,
  date,
  index,
  integer,
  pgEnum,
  pgTable,
  text,
  unique,
  uuid,
} from 'drizzle-orm/pg-core';
import { createdAt, decimal, id, ownerId } from './columns.ts';

export const photoKind = pgEnum('photo_kind', ['progress', 'inbody', 'other']);

/** Замер: вес в килограммах и обхваты в сантиметрах, заполняется любая часть. */
export const bodyMeasurement = pgTable(
  'body_measurement',
  {
    id: id(),
    userId: ownerId(),
    date: date().notNull(),
    dateApproximate: boolean().notNull().default(false),
    weightKg: decimal(),
    bicepsRight: decimal(),
    bicepsLeft: decimal(),
    forearmRight: decimal(),
    forearmLeft: decimal(),
    wristRight: decimal(),
    wristLeft: decimal(),
    waist: decimal(),
    quadRight: decimal(),
    quadLeft: decimal(),
    calfRight: decimal(),
    calfLeft: decimal(),
    chest: decimal(),
    back: decimal(),
    shoulders: decimal(),
    glutes: decimal(),
    note: text(),
    sourceMessageId: integer(),
    createdAt: createdAt(),
  },
  (table) => [
    unique().on(table.userId, table.sourceMessageId),
    index().on(table.userId, table.date),
  ],
);

export const photo = pgTable(
  'photo',
  {
    id: id(),
    userId: ownerId(),
    // Путь в приватном хранилище; наружу фото отдаёт только API после проверки владельца.
    blobPath: text().notNull().unique(),
    contentType: text().notNull(),
    kind: photoKind().notNull().default('progress'),
    takenOn: date().notNull(),
    dateApproximate: boolean().notNull().default(false),
    note: text(),
    sourceMessageId: integer(),
    createdAt: createdAt(),
  },
  (table) => [
    unique().on(table.userId, table.sourceMessageId),
    index().on(table.userId, table.takenOn),
  ],
);

export const inbodyScan = pgTable(
  'inbody_scan',
  {
    id: id(),
    userId: ownerId(),
    photoId: uuid().references(() => photo.id, { onDelete: 'set null' }),
    date: date().notNull(),
    weightKg: decimal(),
    muscleKg: decimal(),
    fatKg: decimal(),
    fatPercent: decimal(),
    bmi: decimal(),
    visceralFat: decimal(),
    basalMetabolicRate: integer(),
    note: text(),
    createdAt: createdAt(),
  },
  (table) => [index().on(table.userId, table.date)],
);
