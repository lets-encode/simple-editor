// What the end-to-end tests share: the assembled site, served as GitHub Pages serves it, on a
// port of the test's own.

import { test as base, expect, type Page } from '@playwright/test';
import { existsSync } from 'node:fs';
import type { AddressInfo } from 'node:net';
import { fileURLToPath } from 'node:url';
import { BASE, createSiteServer } from '../tools/serve-site.mjs';

/** The site as it is published now: the editor at the root, the prototype under spike/. */
export const SITE = fileURLToPath(new URL('../dist-site', import.meta.url));
/** The site as it was published before: the prototype at the root. A stand-in; see its files. */
export const OLD_SITE = fileURLToPath(new URL('./fixtures/old-root', import.meta.url));

export interface Site {
  /** The address of the site's root, with its closing slash. */
  root: string;
  /** The address of the prototype. */
  spike: string;
  /** Deploys another folder at the same address, as a push to the repository does. */
  deploy(folder: string): void;
  /** Takes the server away, as losing the connection does. */
  goOffline(): Promise<void>;
}

export const test = base.extend<{ site: Site }>({
  // Playwright wants the first argument destructured, even when nothing is taken from it.
  // eslint-disable-next-line no-empty-pattern
  site: async ({}, use) => {
    if (!existsSync(`${SITE}/index.html`)) throw new Error('No dist-site/: run "npm run build:site" first, or "npm run e2e".');
    const server = createSiteServer({ root: SITE });
    await new Promise<void>((done) => server.listen(0, done));
    const stop = () =>
      new Promise<void>((done) => {
        if (!server.listening) return done();
        server.closeAllConnections();
        server.close(() => done());
      });
    const root = `http://localhost:${(server.address() as AddressInfo).port}${BASE}`;
    await use({ root, spike: `${root}spike/`, deploy: (folder) => server.setRoot(folder), goOffline: stop });
    await stop();
  },
});

export { expect };

/** The service workers registered at this origin, by the address they are in charge of. */
export const workerScopes = (page: Page) =>
  page.evaluate(async () => (await navigator.serviceWorker.getRegistrations()).map((r) => r.scope));

/** The names of the caches at this origin. */
export const cacheNames = (page: Page) => page.evaluate(() => caches.keys());

/** Waits until a service worker answers for this page. */
export const controlled = (page: Page) => page.waitForFunction(() => navigator.serviceWorker.controller !== null);

/** The prototype has drawn a score. */
export const spikeIsUp = (page: Page) => expect(page.locator('#score svg').first()).toBeVisible({ timeout: 30_000 });

/** The editor's placeholder is on show, with the build it names. */
export const BUILD = /^Build \d{4}-\d\d-\d\d \d\d:\d\d UTC · [0-9a-f]{7}\+?$/;
export const editorIsUp = (page: Page) => expect(page.locator('#build')).toHaveText(BUILD, { timeout: 30_000 });
