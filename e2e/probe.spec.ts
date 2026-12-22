// The page-extract probe, on the assembled site: that it is there with all it needs, and runs.

import { controlled, expect, OLD_SITE, SITE, test, workerScopes } from './site';

test('the page-extract probe opens, edits and turns pages', async ({ page, site }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`${site.root}probes/page-extract/`);
  const status = page.locator('#status');
  await expect(status).toHaveText(/ is ready\./, { timeout: 30_000 });

  await page.locator('#runs').fill('3');
  await page.getByRole('button', { name: 'Run' }).click();
  await expect(status).toHaveText(/^(Done|Failed)/, { timeout: 30_000 });
  await expect(status).toHaveText(/^Done/);
  await expect(page.locator('#out')).toContainText('75 bars on ');
  await expect(page.locator('#stage g.note.target')).toHaveCount(1);

  const where = page.locator('#where');
  const before = (await where.textContent()) ?? '';
  await page.getByRole('button', { name: 'Next page' }).click();
  await expect(where).not.toHaveText(before);
  await expect(page.locator('#stage g.measure').first()).toBeAttached();

  // Every score it offers was copied beside it.
  const missing = await page.evaluate(async () => {
    const { SCORES } = (await import(new URL('./scores.js', location.href).href)) as { SCORES: [string, string][] };
    const found = await Promise.all(SCORES.map(async ([, path]) => ((await fetch(`./fixtures/${path}`, { method: 'HEAD' })).ok ? '' : path)));
    return found.filter(Boolean);
  });
  expect(missing).toEqual([]);

  // Nothing here is kept offline, and no service worker answers for it.
  expect(await workerScopes(page)).toEqual([]);
  expect(errors).toEqual([]);
});

test('a phone that still has the old prototype at the root gets the probe all the same', async ({ page, site }) => {
  site.deploy(OLD_SITE);
  await page.goto(site.root);
  await controlled(page);

  // The old worker answers for this address too. It is replaced, and the page is loaded again once.
  site.deploy(SITE);
  await page.goto(`${site.root}probes/page-extract/`);
  await expect.poll(() => workerScopes(page).catch(() => null), { timeout: 15_000 }).toEqual([]);
  await expect(page.locator('#status')).toHaveText(/ is ready\./, { timeout: 30_000 });
});
