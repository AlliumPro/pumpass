import { numeric, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { user } from './auth.ts';

export const id = () => uuid().primaryKey().defaultRandom();

/** Владелец строки: вместе с пользователем удаляются все его данные. */
export const ownerId = () =>
  text()
    .notNull()
    .references(() => user.id, { onDelete: 'cascade' });

/** Владелец записи справочника; `null` у общих записей, видимых всем. */
export const optionalOwnerId = () => text().references(() => user.id, { onDelete: 'cascade' });

export const decimal = () => numeric({ precision: 7, scale: 2, mode: 'number' });

export const createdAt = () => timestamp({ withTimezone: true }).notNull().defaultNow();
export const updatedAt = () =>
  timestamp({ withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date());
