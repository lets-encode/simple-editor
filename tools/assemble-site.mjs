// Assembles the site that is published: the editor at the root, the gesture prototype under spike/,
// and the page-extract probe under probes/page-extract/.
//
//   npm run build:site
//
// The first two are built before (dist/ and spike/dist/); this copies them into dist-site/. The probe
// is plain files: it is copied with the pinned Verovio and the scores it offers. It is not under
// spike/, because the prototype's service worker is in charge of everything there.

import { cpSync, existsSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SCORES } from '../probes/page-extract/scores.js';

const repo = join(dirname(fileURLToPath(import.meta.url)), '..');
const editor = join(repo, 'dist');
const spike = join(repo, 'spike/dist');
const site = join(repo, 'dist-site');

for (const [name, dir] of [['The editor', editor], ['The prototype', spike]]) {
  if (!existsSync(join(dir, 'index.html'))) {
    console.error(`${name} is not built: no ${join(dir, 'index.html')}. Run "npm run build:site".`);
    process.exit(1);
  }
}
for (const name of ['spike', 'probes']) {
  if (existsSync(join(editor, name))) {
    console.error(`The editor's build has a ${name}/ of its own, which would be overwritten.`);
    process.exit(1);
  }
}

rmSync(site, { recursive: true, force: true });
cpSync(editor, site, { recursive: true });
cpSync(spike, join(site, 'spike'), { recursive: true });

const probe = join(site, 'probes/page-extract');
for (const file of ['index.html', 'probe.js', 'extract.js', 'fold.js', 'scores.js', 'worker.js']) {
  cpSync(join(repo, 'probes/page-extract', file), join(probe, file));
}
cpSync(join(repo, 'node_modules/verovio/dist/verovio-toolkit-wasm.js'), join(probe, 'verovio/verovio-toolkit-wasm.js'));
for (const [, score] of SCORES) cpSync(join(repo, 'fixtures', score), join(probe, 'fixtures', score));

console.log(`Assembled ${site}: the editor at the root, the prototype under spike/, the probe under probes/page-extract/.`);
