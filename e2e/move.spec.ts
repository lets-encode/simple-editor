// The move: the prototype used to be published at the site's root, and is now under spike/,
// with the editor at the root.
//
// A browser that visited the old site holds its service worker, which answers for the root from
// a cache. These tests visit the old site, deploy the present one at the same address, and look
// at what such a browser then gets.

import { OLD_SITE, SITE, cacheNames, controlled, editorIsUp, expect, spikeIsUp, test, workerScopes } from './site';

const OLD_CACHE = /^spike-\d{4}-/;

test.beforeEach(async ({ page, site }) => {
  site.deploy(OLD_SITE);
  await page.goto(site.root);
  await expect(page.locator('#old')).toBeVisible();
  await controlled(page);
  expect(await workerScopes(page)).toEqual([site.root]);
  expect((await cacheNames(page)).filter((name) => OLD_CACHE.test(name))).toHaveLength(1);
  site.deploy(SITE);
});

test('a browser that had the prototype at the root gets the editor there', async ({ page, site }) => {
  // The old worker answers this from its cache, then finds itself replaced.
  await page.goto(site.root);
  await editorIsUp(page);
  await expect(page.locator('#old')).toHaveCount(0);
  await expect.poll(() => workerScopes(page)).toEqual([]);
  expect(await cacheNames(page)).toEqual([]);

  // And it stays: the next visit comes from the network, with no worker in between.
  await page.reload();
  await editorIsUp(page);
  expect(await page.evaluate(() => navigator.serviceWorker.controller)).toBeNull();
});

test('the same browser then gets the prototype at its new address, offline too', async ({ page, site }) => {
  await page.goto(site.root);
  await editorIsUp(page);
  await expect.poll(() => workerScopes(page)).toEqual([]);

  await page.goto(site.spike);
  await spikeIsUp(page);
  await controlled(page);
  expect(await workerScopes(page)).toEqual([site.spike]);

  await site.goOffline();
  await page.reload();
  await spikeIsUp(page);
});

test('opening the new address of the prototype first retires the old worker as well', async ({ page, site }) => {
  // The old worker is in charge of everything under the root, spike/ included, until it is replaced.
  await page.goto(site.spike);
  await spikeIsUp(page);
  await expect.poll(() => workerScopes(page), { timeout: 30_000 }).toEqual([site.spike]);
  await expect.poll(async () => (await cacheNames(page)).filter((name) => OLD_CACHE.test(name))).toEqual([]);
  // The prototype's page was not thrown out by the retiring worker.
  await spikeIsUp(page);
});
