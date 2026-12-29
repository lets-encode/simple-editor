// The editor as a viewer: opening a score, turning its pages, zooming, turning the phone.

import type { Page } from '@playwright/test';
import { editorIsUp, expect, test } from './site';

const PORTRAIT = { width: 384, height: 719 };
const LANDSCAPE = { width: 719, height: 384 };

test.use({ viewport: PORTRAIT });

const stage = (page: Page) => page.locator('.stage');
const where = (page: Page) => page.locator('.viewer .where');
const press = (page: Page, name: string) => page.getByRole('button', { name, exact: true }).click();

/** The ids of the measures on show, in order. */
const measures = (page: Page) => page.locator('.stage g.measure').evaluateAll((all) => all.map((measure) => measure.id));

/** Does something that leads to a new page, and waits for that. */
async function untilRedrawn(page: Page, act: () => Promise<unknown>): Promise<void> {
  await page.locator('.stage svg').first().evaluate((svg) => svg.setAttribute('data-old', ''));
  await act();
  await expect(page.locator('.stage svg[data-old]')).toHaveCount(0);
  await expect(page.locator('.stage g.measure').first()).toBeAttached();
}

const jumpTo = (page: Page, measure: number) => page.getByRole('slider', { name: 'Go to measure' }).fill(`${measure}`);

test('opens a score, and every measure comes once from the first page to the last', async ({ page, site }) => {
  await page.goto(site.root);
  await page.getByRole('link', { name: /Mazurka/ }).click();
  await expect(where(page)).toHaveText(/^Measures\s+1–/);
  await expect(page.getByRole('button', { name: 'Previous page' })).toBeDisabled();

  const seen = await measures(page);
  const next = page.getByRole('button', { name: 'Next page' });
  while (await next.isEnabled()) {
    await untilRedrawn(page, () => next.click());
    seen.push(...(await measures(page)));
  }
  expect(seen).toHaveLength(75);
  expect(new Set(seen).size).toBe(75);
});

test('turns pages by key, and goes back to the list', async ({ page, site }) => {
  await page.goto(`${site.root}#chopin`);
  await expect(stage(page).locator('svg').first()).toBeVisible();
  const first = await measures(page);
  await untilRedrawn(page, () => page.keyboard.press('PageDown'));
  expect(await measures(page)).not.toEqual(first);
  await untilRedrawn(page, () => page.keyboard.press('ArrowLeft'));
  expect(await measures(page)).toEqual(first);

  await press(page, 'Back to the scores');
  await editorIsUp(page);
  await expect(stage(page)).toHaveCount(0);

  // The browser's own Back does the same.
  await page.getByRole('link', { name: /Mondnacht/ }).click();
  await expect(stage(page)).toBeVisible();
  await page.goBack();
  await expect(stage(page)).toHaveCount(0);
  await expect(page.getByRole('link', { name: /Mazurka/ })).toBeVisible();
});

test('keeps the place in a long score when it is zoomed and when the phone is turned', async ({ page, site }) => {
  await page.goto(`${site.root}#op-120`);
  await expect(stage(page).locator('svg').first()).toBeVisible({ timeout: 30_000 });

  // Far ahead of what can have been laid out by now.
  await untilRedrawn(page, () => jumpTo(page, 1900));
  const place = (await measures(page))[0];
  await untilRedrawn(page, () => press(page, 'Larger'));
  expect(await measures(page)).toContain(place);
  await untilRedrawn(page, () => page.setViewportSize(LANDSCAPE));
  expect(await measures(page)).toContain(place);
  await untilRedrawn(page, () => press(page, 'Smaller'));
  await untilRedrawn(page, () => page.setViewportSize(PORTRAIT));
  expect(await measures(page)).toContain(place);
});

test('lays a score out for the size it is shown at, from the first page on', async ({ page, site }) => {
  await page.goto(site.root);
  await page.getByRole('link', { name: /Mazurka/ }).click();
  const svg = stage(page).locator('> svg');
  await expect(svg).toBeVisible();
  await svg.evaluate((element) => element.setAttribute('data-first', ''));
  expect(await svg.getAttribute('width')).toBe(`${PORTRAIT.width}px`);
  // Longer than the stage waits for its size to settle.
  await page.waitForTimeout(500);
  await expect(page.locator('.stage svg[data-first]')).toHaveCount(1);
});

test('a system taller than the stage can be scrolled', async ({ page, site }) => {
  await page.goto(`${site.root}#fledermaus`);
  await expect(stage(page).locator('svg').first()).toBeVisible({ timeout: 30_000 });
  const { top, bottom } = await stage(page).evaluate((element) => {
    element.scrollTop = element.scrollHeight;
    const staffs = [...element.querySelectorAll('g.staff')].map((staff) => staff.getBoundingClientRect().bottom);
    return { top: element.scrollTop, bottom: element.getBoundingClientRect().bottom - Math.max(...staffs) };
  });
  expect(top).toBeGreaterThan(0);
  expect(bottom).toBeGreaterThanOrEqual(0);

  // The next page is shown from its top.
  await untilRedrawn(page, () => press(page, 'Next page'));
  expect(await stage(page).evaluate((element) => element.scrollTop)).toBe(0);
});

test('opens a file of the user’s own, and says why if it cannot', async ({ page, site }) => {
  await page.goto(site.root);
  const file = page.getByLabel(/Open a file/);
  await file.setInputFiles({ name: 'letter.mei', mimeType: 'application/xml', buffer: Buffer.from('<letter/>') });
  await expect(page.locator('#status')).toHaveText('letter.mei: This file is not an MEI score.');
  await expect(stage(page)).toHaveCount(0);

  await file.setInputFiles('fixtures/sample/5.1/grace.mei');
  await expect(stage(page).locator('svg').first()).toBeVisible();
  expect(await measures(page)).toHaveLength(2);
});
