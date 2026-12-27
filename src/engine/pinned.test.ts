// The pinned Verovio build, run under Node: which version it is, and the behaviour that drawing
// page extracts rests on. To move to a newer Verovio, change the version in package.json and here,
// and run the tests.

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { VerovioToolkit } from 'verovio/esm';
import createVerovioModule from 'verovio/wasm';
import { beforeAll, describe, expect, it } from 'vitest';

const PINNED = '6.4.1';

let toolkit: VerovioToolkit;

beforeAll(async () => {
  toolkit = new VerovioToolkit(await createVerovioModule());
});

const measure = (id: string, extra = '') =>
  `<measure xml:id="${id}"><staff n="1"><layer n="1"><note xml:id="${id}-note" dur="1" oct="4" pname="c"/></layer></staff>${extra}</measure>`;

const movement = (music: string) =>
  `<mdiv><score><scoreDef><staffGrp><staffDef n="1" lines="5" clef.shape="G" clef.line="2"/></staffGrp></scoreDef>
  <section>${music}</section></score></mdiv>`;

function load(...movements: string[]) {
  toolkit.setOptions({ scale: 45, pageWidth: 800, pageHeight: 1400, breaks: 'encoded', mdivAll: true, header: 'none', footer: 'none' });
  const music = movements.map(movement).join('');
  return toolkit.loadData(`<mei xmlns="http://www.music-encoding.org/ns/mei" meiversion="5.1"><meiHead/><music><body>${music}</body></music></mei>`);
}

/** The ids of the measures drawn on a page, by system. */
function systemsOn(page: number): string[][] {
  const systems = toolkit.renderToSVG(page).split('class="system"').slice(1);
  return systems.map((system) => [...system.matchAll(/id="([^"]+)" class="measure"/g)].map((match) => match[1] ?? ''));
}

describe('the pinned Verovio build', () => {
  it('is the version package.json names, exactly', () => {
    const packageJson = readFileSync(fileURLToPath(new URL('../../package.json', import.meta.url)), 'utf8');
    const declared = (JSON.parse(packageJson) as { dependencies: Record<string, string> }).dependencies['verovio'];
    expect(declared).toBe(PINNED);
    expect(toolkit.getVersion()).toMatch(new RegExp(`^${PINNED.replaceAll('.', '\\.')}(-|$)`));
  });

  it('draws an extract: the page between its neighbours, with what reaches in from them', () => {
    const slur = '<slur xml:id="slur" startid="#before-note" endid="#b-note"/>';
    // Verovio's types promise a boolean here; at run time it is 1 or 0.
    expect(load(`${measure('before', slur)}<pb/>${measure('a')}<sb/>${measure('b')}<pb/>${measure('after')}`)).toBeTruthy();
    expect(toolkit.getPageCount()).toBe(3);
    expect(systemsOn(2)).toEqual([['a'], ['b']]);
    expect(toolkit.renderToSVG(2)).toContain('slur');
  });

  it('draws every movement', () => {
    load(`${measure('a')}<sb/>${measure('b')}`, measure('c'));
    expect(systemsOn(1)).toEqual([['a'], ['b'], ['c']]);
  });
});
