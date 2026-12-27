// Whether an extracted page shows what the same page shows when Verovio lays out the whole file.
//
// Checked on a few pages of every score. `npm run test:every-page` checks them all, at two page sizes.

import { VerovioToolkit } from 'verovio/esm';
import createVerovioModule from 'verovio/wasm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { FIXTURES, readFixture } from '../../../tools/testing/fixtures';
import { loadMei, type MeiDocument, type ScoreIndex } from '../../document/read';
import { startEngine } from '../../engine/start';
import { systemsIn } from '../../engine/systems';
import type { LayoutOptions } from '../../engine/types';
import { verovioOptions } from '../../engine/verovio-options';
import { extractPage, type PageMeasures } from './extract-page';
import { differences, drawnElements } from './testing/drawn-elements';
import { KNOWN_DIFFERENCES } from './testing/known-differences';

const EVERY_PAGE = import.meta.env['VITE_EVERY_PAGE'] === '1';
const SAMPLE = 4;
const PHONE: LayoutOptions = { width: 412, height: 700, scale: 45 };
const TABLET: LayoutOptions = { width: 820, height: 1100, scale: 45 };

/** Verovio cannot load these whole: their <scoreDef> is inside the section. Extracts put it right. */
const NO_WHOLE_LAYOUT = ['sample/3.0/Weber_op73_Editorial_markup.mei', 'sample/5.1/Weber_op73_Editorial_markup.mei'];

const engine = startEngine();
let toolkit: VerovioToolkit;

beforeAll(async () => {
  const module = await createVerovioModule();
  // Whole scores bring up thousands of warnings. 0 is LOG_OFF.
  module.cwrap('enableLog', null, ['number'])(0);
  toolkit = new VerovioToolkit(module);
});
afterAll(() => engine.close());

describe.each(EVERY_PAGE ? [PHONE, TABLET] : [PHONE])('on a page of $width × $height', (size) => {
  it.each(FIXTURES.filter((path) => !NO_WHOLE_LAYOUT.includes(path)))('%s', { timeout: 60_000 }, async (path) => {
    const document = await open(path);
    toolkit.setOptions(verovioOptions(size, 'auto'));
    expect(toolkit.loadData(new XMLSerializer().serializeToString(document.dom))).toBeTruthy();

    const known = (KNOWN_DIFFERENCES[path] ?? []).map(({ difference }) => difference);
    const unexpected: string[] = [];
    for (const page of pagesToCheck(toolkit.getPageCount())) {
      const found = await compare(document, toolkit.renderToSVG(page), size);
      unexpected.push(...found.filter((each) => !known.includes(each)).map((each) => `page ${page}: ${each}`));
    }
    expect(unexpected).toEqual([]);
  });
});

it.each(NO_WHOLE_LAYOUT)('draws %s, which Verovio cannot load whole', async (path) => {
  const document = await open(path);
  const everyMeasure = document.index.measures.map((_, measure) => measure);
  const extract = extractPage(document, { firstMeasure: 0, systemEnds: everyMeasure });
  const svg = await engine.draw(extract.mei, extract.page, PHONE);
  expect(systemsIn(svg).flat()).toHaveLength(document.index.measures.length);
});

async function open(path: string): Promise<MeiDocument> {
  const result = loadMei(await readFixture(path));
  if (!result.ok) throw new Error(result.refusal.message);
  return result.document;
}

/** Page numbers from 1: all of them, or a few spread from the first to the last. */
function pagesToCheck(count: number): number[] {
  const all = Array.from({ length: count }, (_, i) => i + 1);
  if (EVERY_PAGE || count <= SAMPLE) return all;
  return Array.from({ length: SAMPLE }, (_, i) => 1 + Math.round((i * (count - 1)) / (SAMPLE - 1)));
}

async function compare(document: MeiDocument, wholeLayout: string, size: LayoutOptions): Promise<string[]> {
  const { index } = document;
  const extract = extractPage(document, measuresOn(wholeLayout, index));
  const drawn = await engine.draw(extract.mei, extract.page, size);
  const sameSystems = JSON.stringify(systemsIn(drawn)) === JSON.stringify(systemsIn(wholeLayout));
  return [...(sameSystems ? [] : ['other measures']), ...differences(drawnElements(wholeLayout, index), drawnElements(drawn, index))];
}

function measuresOn(svg: string, index: ScoreIndex): PageMeasures {
  const systems = systemsIn(svg).map((ids) => ids.map((id) => index.measureOf(id) ?? Number.NaN));
  return {
    firstMeasure: systems[0]?.[0] ?? Number.NaN,
    systemEnds: systems.map((measures) => measures.at(-1) ?? Number.NaN),
  };
}
