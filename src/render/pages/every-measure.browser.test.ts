// Whether the pages found piece by piece hold every measure of every score, and are drawn as found.
//
// Checked on a few pages of every score. `npm run test:every-page` draws them all.

import { afterAll, expect, it } from 'vitest';
import { FIXTURES, readFixture } from '../../../tools/testing/fixtures';
import { idOf, loadMei } from '../../document/read';
import { startEngine } from '../../engine/start';
import { systemsIn } from '../../engine/systems';
import type { LayoutOptions } from '../../engine/types';
import { extractPage, lastMeasureOf, type PageMeasures } from '../extract/extract-page';
import { PageLayout } from './page-layout';

const EVERY_PAGE = import.meta.env['VITE_EVERY_PAGE'] === '1';
const SAMPLE = 4;
/** The score's area on the phone the probe was tried on. */
const PHONE: LayoutOptions = { width: 358, height: 626, scale: 45 };

const engine = startEngine();
afterAll(() => engine.close());

it.each(FIXTURES)('%s', { timeout: 60_000 }, async (path) => {
  const loaded = loadMei(await readFixture(path));
  if (!loaded.ok) throw new Error(loaded.refusal.message);
  const { document } = loaded;
  const { measures } = document.index;

  const layout = new PageLayout(document, engine, PHONE);
  while (!layout.isComplete) await layout.workOn();
  const pages: PageMeasures[] = [];
  for (let next = 0; next < measures.length; ) {
    const page = layout.find({ beginningWith: next });
    if (!page) throw new Error(`No page begins with measure ${next}.`);
    pages.push(page);
    next = lastMeasureOf(page) + 1;
  }

  const step = EVERY_PAGE ? 1 : Math.max(Math.floor(pages.length / SAMPLE), 1);
  for (const page of pages.filter((_, i) => i % step === 0)) {
    const extract = extractPage(document, page);
    const drawn = systemsIn(await engine.draw(extract.mei, extract.page, PHONE));
    let first = page.firstMeasure;
    const found = page.systemEnds.map((end) => {
      const system = measures.slice(first, end + 1).map(idOf);
      first = end + 1;
      return system;
    });
    expect(drawn).toEqual(found);
  }
});
