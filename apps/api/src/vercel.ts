// Точка входа сервиса `api` на Vercel, см. `vercel.json`.
import { createApp } from './app.ts';

export default createApp({ env: process.env });
