import { serve } from '@hono/node-server';
import { createApp } from './app.ts';

const app = createApp({ env: process.env });

serve({ fetch: app.fetch, port: Number(process.env.API_PORT ?? 3000) }, ({ port }) => {
  console.log(`API: http://localhost:${port}/api/health`);
});
