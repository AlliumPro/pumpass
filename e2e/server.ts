// Сервер для сквозных тестов: собранный фронт и настоящий API на пустом Postgres в памяти.
import { serve } from '@hono/node-server';
import { serveStatic } from '@hono/node-server/serve-static';
import { Hono } from 'hono';
import { createApp } from '../apps/api/src/app.ts';
import { seedCatalog } from '../apps/api/src/db/seed.ts';
import { createTestDb } from '../apps/api/src/test/db.ts';

const db = await createTestDb();
await seedCatalog(db);

// Локальный адрес включает вход тестовым пользователем; настоящих сервисов здесь нет.
const app = createApp({
  db,
  photos: null,
  recognize: null,
  env: { APP_URL: 'http://localhost:4310', AUTH_SECRET: 'e2e-only-'.repeat(4) },
});

const site = new Hono()
  .all('/api/*', (c) => app.fetch(c.req.raw))
  .use(serveStatic({ root: './apps/web/dist' }))
  .get('*', serveStatic({ path: './apps/web/dist/index.html' }));

serve({ fetch: site.fetch, port: 4310 });
