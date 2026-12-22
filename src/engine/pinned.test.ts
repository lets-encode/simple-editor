// The pinned Verovio build, run under Node. The editor's operations are written against one
// exact version of Verovio, whose edit API is labelled experimental and is still moving. This
// test says which version that is and that it runs here; the tests of each operation follow it.
//
// To move to a newer Verovio: change the version in package.json, change it here, and run the
// tests. A step that silently changed its behaviour then fails a test, not a user's task.

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { VerovioToolkit } from 'verovio/esm';
import createVerovioModule from 'verovio/wasm';
import { beforeAll, describe, expect, it } from 'vitest';

const PINNED = '6.4.1';
const fixture = (path: string) => readFileSync(fileURLToPath(new URL(`../../fixtures/${path}`, import.meta.url)), 'utf8');

let tk: VerovioToolkit;

beforeAll(async () => {
  const module = await createVerovioModule();
  // Silences Verovio's warnings about the fixture. The package exports enableLog() for this, but
  // its types leave it out; this is what it does. 0 is LOG_OFF.
  module.cwrap('enableLog', null, ['number'])(0);
  tk = new VerovioToolkit(module);
});

// Verovio's types promise booleans from loadData() and edit(); at run time they are 1 and 0.
// So these are tested as truthy, and the engine turns them into booleans.
describe('the pinned Verovio build', () => {
  it('is the version package.json names, exactly', () => {
    const declared = (JSON.parse(readFileSync(fileURLToPath(new URL('../../package.json', import.meta.url)), 'utf8')) as {
      dependencies: Record<string, string>;
    }).dependencies['verovio'];
    expect(declared).toBe(PINNED);
    expect(tk.getVersion()).toMatch(new RegExp(`^${PINNED.replaceAll('.', '\\.')}(-|$)`));
  });

  it('loads and draws a score', () => {
    tk.setOptions({ scale: 45, pageWidth: 776, pageHeight: 1443, breaks: 'auto', header: 'none', footer: 'none' });
    expect(tk.loadData(fixture('sample/5.1/Chopin_Mazurka_Op6_No1.mei'))).toBeTruthy();
    expect(tk.getPageCount()).toBeGreaterThan(1);
    expect(tk.renderToSVG(1)).toContain('class="note"');
  });

  it('has the edit API: a committed pitch step, undone, leaves the note as it was', () => {
    const id = /<g [^>]*id="([^"]+)"[^>]*class="note"/.exec(tk.renderToSVG(1))?.[1];
    expect(id).toBeDefined();
    const pitch = () => tk.getElementAttr(id as string) as { pname?: string; oct?: string };
    const before = pitch();

    expect(tk.edit({ action: 'keyDown', param: { elementId: id as string, key: 38 } })).toBeTruthy(); // 38: arrow up
    expect(tk.edit({ action: 'commit' })).toBeTruthy();
    expect(pitch().pname).not.toBe(before.pname);
    expect(tk.editStatus()).toMatchObject({ canUndo: true });

    expect(tk.edit({ action: 'undo' })).toBeTruthy();
    expect(pitch()).toMatchObject({ pname: before.pname, oct: before.oct });
  });
});
