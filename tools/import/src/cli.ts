import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { isAbsolute, join, resolve as resolvePath } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { put } from '@vercel/blob';
import { createDb } from '../../../apps/api/src/db/client.ts';
import { loadData } from './load.ts';
import { exportSchema, parseExport } from './parse.ts';
import { buildReport } from './report.ts';
import { mappingSchema, resolve } from './resolve.ts';

const root = fileURLToPath(new URL('../../../', import.meta.url));
const out = join(root, 'tools/import/out');

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    export: { type: 'string', default: 'result.json' },
    'telegram-id': { type: 'string' },
    'no-photos': { type: 'boolean', default: false },
  },
});

const [command] = positionals;
if (command !== 'parse' && command !== 'load') {
  console.error('Команды: parse (пробный прогон) и load (загрузка в базу)');
  process.exit(1);
}

const exportPath = isAbsolute(values.export) ? values.export : resolvePath(root, values.export);
const readJson = async (path: string) => JSON.parse(await readFile(path, 'utf8')) as unknown;

const mappingPath = join(out, 'mapping.json');
const mapping = mappingSchema.parse(existsSync(mappingPath) ? await readJson(mappingPath) : {});
const channel = exportSchema.parse(await readJson(exportPath));
const data = resolve(parseExport(channel, mapping.measurementLabels), mapping);

console.log(
  `Тренировок: ${data.workouts.length}, замеров: ${data.measurements.length}, фото: ${data.photos.length}`,
);
console.log(`Названий без пары: ${data.unresolved.length}`);

if (command === 'parse') {
  await mkdir(out, { recursive: true });
  await writeFile(join(out, 'parsed.json'), JSON.stringify(data, null, 2));
  await writeFile(join(out, 'report.md'), buildReport(data, mapping.doubtful));
  console.log(`Отчёт: ${join(out, 'report.md')}`);
} else {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('В .env нет DATABASE_URL');
  const token = process.env.BLOB_READ_WRITE_TOKEN;
  if (!token && !values['no-photos']) {
    throw new Error(
      'В .env нет BLOB_READ_WRITE_TOKEN. Добавьте его или запустите с --no-photos, а фото загрузите позже',
    );
  }

  const db = createDb(url);
  try {
    const stats = await loadData(db, data, {
      telegramId: values['telegram-id'],
      uploadPhoto:
        values['no-photos'] || !token
          ? undefined
          : async (photo, blobPath) => {
              await put(blobPath, await readFile(join(exportPath, '..', photo.file)), {
                access: 'private',
                contentType: 'image/jpeg',
                allowOverwrite: true,
                token,
              });
            },
      onProgress: (message) => console.log(message),
    });
    console.log('Добавлено:', stats);
  } finally {
    await db.$client.end();
  }
}
