import { fileURLToPath } from 'node:url';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { createDb } from './client.ts';
import { seedCatalog } from './seed.ts';

const url = process.env.DATABASE_URL;
if (!url) {
  console.error('DATABASE_URL не задан: добавьте строку подключения в .env в корне проекта.');
  process.exit(1);
}

const db = createDb(url);
await migrate(db, { migrationsFolder: fileURLToPath(new URL('../../drizzle', import.meta.url)) });
await seedCatalog(db);
await db.$client.end();
console.log('База готова: миграции применены, справочник обновлён.');
