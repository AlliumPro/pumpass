import { expect, test, type Page } from '@playwright/test';

/** Две прошлые тренировки с выдуманными цифрами: тягу берёт шаблон, бицепс — замена упражнения. */
const seed = (page: Page) =>
  page.evaluate(async () => {
    const plan = (await (await fetch('/api/plan')).json()) as {
      exercises: { id: string; name: string; muscle: string }[];
    };
    const [row, pulldown] = plan.exercises.filter((item) => item.muscle === 'back');
    const curl = plan.exercises.find((item) => item.muscle === 'biceps');
    if (!row || !pulldown || !curl) throw new Error('Catalog is empty');

    const set = (weight: number, reps: number) => ({
      weight,
      unit: 'kg',
      extraWeight: null,
      extraUnit: null,
      reps,
      durationSec: null,
      side: null,
      warmup: false,
      done: true,
      note: null,
    });
    const save = async (daysAgo: number, kind: string, entries: [string, number, number][]) => {
      const date = new Date(Date.now() - daysAgo * 86_400_000).toISOString().slice(0, 10);
      const response = await fetch(`/api/workouts/${crypto.randomUUID()}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          date,
          kind,
          title: null,
          note: null,
          exercises: entries.map(([exerciseId, weight, reps]) => ({
            exerciseId,
            skipped: false,
            note: null,
            sets: [set(weight, reps)],
          })),
        }),
      });
      if (!response.ok) throw new Error(`Seed failed: ${response.status}`);
    };

    await save(9, 'upper', [[curl.id, 20, 12]]);
    await save(7, 'pull', [
      [row.id, 60, 8],
      [pulldown.id, 50, 10],
    ]);
    return { row: row.name, pulldown: pulldown.name, curl: curl.name };
  });

const order = (page: Page) =>
  page
    .getByRole('button', { name: /^Replace / })
    .evaluateAll((buttons) => buttons.map((button) => button.getAttribute('aria-label')));

test('a pull day from the template survives a lost connection', async ({ page, context }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Continue as test user' }).click();
  await expect(page.getByRole('link', { name: 'New workout' })).toBeVisible();
  const names = await seed(page);

  // Со второго открытия страницей управляет service worker: без него офлайн не перезагрузиться.
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  await page.getByRole('link', { name: 'New workout' }).click();
  await page.getByRole('button', { name: /Pull day.*Last time/ }).click();

  await expect(page.getByLabel('Set 1 weight').first()).toHaveValue('60');

  await page.getByRole('button', { name: `Replace ${names.pulldown}` }).click();
  await page.getByRole('dialog').getByRole('searchbox').fill(names.curl);
  await page.getByRole('dialog').getByRole('button', { name: names.curl }).first().click();
  await expect(page.getByLabel('Set 1 weight').nth(1)).toHaveValue('20');

  await page.getByRole('button', { name: 'Move', exact: true }).first().click();
  await page.getByRole('button', { name: `Move ${names.row}.` }).press('ArrowDown');
  await page.getByRole('dialog').getByRole('button', { name: 'Close' }).click();
  expect(await order(page)).toEqual([`Replace ${names.curl}`, `Replace ${names.row}`]);

  await page.getByLabel('Set 1 weight').nth(1).fill('62.5');
  for (const tick of await page.getByRole('button', { name: 'Set 1 done' }).all()) {
    await tick.click();
  }

  await context.setOffline(true);
  await page.reload();
  await expect(page.getByLabel('Set 1 weight').nth(1)).toHaveValue('62.5');

  await page.getByRole('button', { name: 'Finish workout' }).click();
  const record = page.getByRole('dialog', { name: 'New record' });
  await expect(record).toContainText(names.row);
  await record.getByRole('button', { name: 'Nice' }).click();
  const waiting = page.getByText('Saved on this phone, waiting for a connection.');
  await expect(waiting).toBeVisible();

  await context.setOffline(false);
  await expect(waiting).toBeHidden();

  await page.reload();
  await expect(page.locator('a[href^="/workouts/"]')).toHaveCount(3);
});
