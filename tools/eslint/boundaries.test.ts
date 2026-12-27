// The import rules are the editor's boundaries. A rule that matched nothing would fail quietly,
// so this lints small sources through the repository's own ESLint configuration.

import { ESLint } from 'eslint';
import { existsSync, readdirSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { MAY_IMPORT } from './boundaries.js';

const repo = join(dirname(fileURLToPath(import.meta.url)), '../..');
const eslint = new ESLint({ cwd: repo });

/** The ids of the boundary rules that `code` breaks when it stands in `file`. */
async function broken(file: string, code: string): Promise<string[]> {
  const [result] = await eslint.lintText(code, { filePath: join(repo, file) });
  return (result?.messages ?? []).map((m) => m.ruleId ?? 'parse').filter((id) => id.startsWith('boundaries/'));
}

describe('which module may import which', () => {
  it('lets a module import what the table lists for it', async () => {
    expect(await broken('src/render/page.ts', "import type { Engine } from '../engine/types';\nexport type E = Engine;")).toEqual([]);
    expect(await broken('src/shell/bar.ts', "import type { Profile } from '../profile/types';\nexport type P = Profile;")).toEqual([]);
  });

  it('lets a module import from itself', async () => {
    expect(await broken('src/engine/bridge.ts', "import type { Engine } from './types';\nexport type E = Engine;")).toEqual([]);
  });

  it('refuses an import against the table', async () => {
    // The shell never calls a command: a button is an input to the binding table.
    expect(await broken('src/shell/bar.ts', "import { step } from '../commands/pitch';\nstep();")).toEqual(['boundaries/module-boundaries']);
    // The interaction layer reaches the engine only through what is on show.
    expect(await broken('src/interaction/undo.ts', "import type { Engine } from '../engine/types';\nexport type E = Engine;")).toEqual([
      'boundaries/module-boundaries',
    ]);
    // A leaf imports nothing of ours.
    expect(await broken('src/input/table.ts', "import type { ModeId } from '../profile/types';\nexport type M = ModeId;")).toEqual([
      'boundaries/module-boundaries',
    ]);
  });

  it('lets every module that may import the document read it, and only the commands change it', async () => {
    const read = "import type { MeiDocument } from '../document/read';\nexport type D = MeiDocument;";
    const change = "import type { Transaction } from '../document/change';\nexport type T = Transaction;";
    expect(await broken('src/render/page.ts', read)).toEqual([]);
    expect(await broken('src/commands/pitch.ts', read)).toEqual([]);
    expect(await broken('src/commands/pitch.ts', change)).toEqual([]);
    expect(await broken('src/render/page.ts', change)).toEqual(['boundaries/module-boundaries']);
    expect(await broken('src/interaction/scrub.ts', change)).toEqual(['boundaries/module-boundaries']);
    expect(await broken('src/input/table.ts', read)).toEqual(['boundaries/module-boundaries']);
    expect(await broken('src/mount.ts', change.replace('../', './'))).toEqual([]);
  });

  it("lets nobody past the document's two entrances", async () => {
    const inner = "import { load } from '../document/load';\nload();";
    expect(await broken('src/commands/pitch.ts', inner)).toEqual(['boundaries/module-boundaries']);
    expect(await broken('src/mount.ts', inner.replace('../', './'))).toEqual(['boundaries/module-boundaries']);
    expect(await broken('src/document/read.ts', "export { load } from './load';")).toEqual([]);
  });

  it('sees re-exports and dynamic imports too', async () => {
    expect(await broken('src/shell/bar.ts', "export * from '../commands/pitch';")).toEqual(['boundaries/module-boundaries']);
    expect(await broken('src/shell/bar.ts', "export const load = () => import('../commands/pitch');")).toEqual(['boundaries/module-boundaries']);
  });

  it('lets the wiring import every module, and no module import the wiring', async () => {
    expect(await broken('src/mount.ts', "import { step } from './commands/pitch';\nimport { draw } from './shell/bar';\nstep(); draw();")).toEqual([]);
    expect(await broken('src/shell/bar.ts', "import { mount } from '../mount';\nmount();")).toEqual(['boundaries/module-boundaries']);
  });

  it('refuses a folder the table does not name', async () => {
    expect(await broken('src/helpers/misc.ts', 'export const x = 1;')).toEqual(['boundaries/module-boundaries']);
  });

  it('names every folder that exists under src/', () => {
    const src = join(repo, 'src');
    const folders = existsSync(src) ? readdirSync(src).filter((n) => statSync(join(src, n)).isDirectory()) : [];
    for (const folder of folders) expect(Object.keys(MAY_IMPORT)).toContain(folder);
  });

  it('lists only modules that exist in the table, and no cycles', () => {
    const table: Record<string, readonly string[]> = MAY_IMPORT;
    const names = Object.keys(table);
    const reaches = (from: string, to: string, seen = new Set<string>()): boolean =>
      (table[from] ?? []).some((next) => next === to || (!seen.has(next) && reaches(next, to, seen.add(next))));
    for (const name of names) {
      for (const dep of table[name] ?? []) expect(names).toContain(dep);
      expect(reaches(name, name), `${name} reaches itself`).toBe(false);
    }
  });
});

describe('where Verovio may be loaded', () => {
  it('lets only the worker load it', async () => {
    expect(await broken('src/engine/worker.ts', "import createVerovioModule from 'verovio/wasm';\ncreateVerovioModule();")).toEqual([]);
    expect(await broken('src/engine/bridge.ts', "import createVerovioModule from 'verovio/wasm';\ncreateVerovioModule();")).toEqual([
      'boundaries/verovio-in-worker',
    ]);
    expect(await broken('src/render/page.ts', "import { VerovioToolkit } from 'verovio/esm';\nnew VerovioToolkit({});")).toEqual([
      'boundaries/verovio-in-worker',
    ]);
    expect(await broken('src/main.ts', "export const load = () => import('verovio/wasm');")).toEqual(['boundaries/verovio-in-worker']);
  });

  it('lets only the engine name its types', async () => {
    const code = "import type { VerovioOptions } from 'verovio';\nexport type O = VerovioOptions;";
    expect(await broken('src/engine/worker.ts', code)).toEqual([]);
    expect(await broken('src/engine/types.ts', code)).toEqual([]);
    expect(await broken('src/render/page.ts', code)).toEqual(['boundaries/verovio-in-worker']);
  });

  it('lets a test load it', async () => {
    expect(await broken('src/render/extract.test.ts', "import createVerovioModule from 'verovio/wasm';\ncreateVerovioModule();")).toEqual([]);
  });
});
