// The assembled site, both paths: the editor at the root, the prototype under spike/.

import { cacheNames, controlled, editorIsUp, expect, spikeIsUp, test, workerScopes } from './site';

const SPIKE_CACHE = /^simple-editor-spike-[0-9a-f]{16}$/;

test('the root shows the editor, names its build, and leads to the prototype', async ({ page, site }) => {
  await page.goto(site.root);
  await editorIsUp(page);
  await expect(page.getByRole('img', { name: 'simple editor' })).toBeVisible();
  // The editor keeps nothing offline yet, so it registers no service worker.
  expect(await workerScopes(page)).toEqual([]);

  await page.getByRole('link', { name: /gesture prototype/ }).click();
  await expect(page).toHaveURL(site.spike);
  await spikeIsUp(page);
});

test('the prototype runs offline from a worker and a cache of its own', async ({ page, site }) => {
  await page.goto(site.spike);
  await spikeIsUp(page);
  await controlled(page);
  expect(await workerScopes(page)).toEqual([site.spike]);
  const names = await cacheNames(page);
  expect(names).toHaveLength(1);
  expect(names[0]).toMatch(SPIKE_CACHE);

  await site.goOffline();
  await page.reload();
  await spikeIsUp(page);
  await expect(page.locator('#build')).toHaveText(/^Build .+ · ([0-9a-f]{7}\+?|unknown)$/);
});

test("the prototype's worker and its Update button leave the editor's caches alone", async ({ page, site, browserName }) => {
  // The two share an origin. Something of the editor's is in the cache storage first.
  await page.goto(site.root);
  await page.evaluate(async () => {
    const cache = await caches.open('simple-editor-app-kept');
    await cache.add('./index.html');
  });

  await page.goto(site.spike);
  await spikeIsUp(page);
  await controlled(page);
  expect(await cacheNames(page)).toContain('simple-editor-app-kept');

  // Update drops the prototype's offline copy and loads it again. A mark in the old copy shows
  // that it went: the reload and the new copy are too quick to be caught in between.
  const entries = (name: RegExp | string) =>
    page.evaluate(async (pattern) => {
      const found = (await caches.keys()).filter((k) => (typeof pattern === 'string' ? k === pattern : new RegExp(pattern.source).test(k)));
      return Promise.all(found.map(async (k) => (await (await caches.open(k)).keys()).map((request) => new URL(request.url).pathname)));
    }, typeof name === 'string' ? name : { source: name.source });
  await page.evaluate(async () => {
    const [own] = (await caches.keys()).filter((k) => k !== 'simple-editor-app-kept');
    await (await caches.open(own as string)).put('./mark', new Response('old copy'));
  });
  expect((await entries(SPIKE_CACHE)).flat().filter((path) => path.endsWith('/mark'))).toHaveLength(1);

  await Promise.all([page.waitForEvent('load'), page.evaluate(() => document.getElementById('update')?.click())]);
  await spikeIsUp(page);
  await controlled(page);
  const spike = await entries(SPIKE_CACHE);
  expect(spike).toHaveLength(1);
  expect(spike.flat().length).toBeGreaterThan(10);
  expect(spike.flat().filter((path) => path.endsWith('/mark'))).toEqual([]);
  // The cache is still there, and so is what was in it. Playwright's WebKit is not asked the
  // second: it empties a cache that a page filled as soon as the page is reloaded, with no
  // service worker in play at all (tried on 2026-12-04).
  expect(await cacheNames(page)).toContain('simple-editor-app-kept');
  if (browserName !== 'webkit') {
    expect(await entries('simple-editor-app-kept')).toEqual([[expect.stringMatching(/\/simple-editor\/index\.html$/)]]);
  }
  expect(await workerScopes(page)).toEqual([site.spike]);
});
