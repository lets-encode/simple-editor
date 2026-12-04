// Serves the edit-API probe to a phone on the same network: this folder, the corpus, and a
// Verovio build with the edit API. No dependencies.
//
//   node probes/edit-api/serve.mjs
//
// The Verovio build is not in this repository. By default it is taken from a checkout of Verovio
// Officina beside this one (../verovio-officina/public/verovio); VEROVIO_DIR names another folder
// holding verovio-toolkit-wasm.js. PORT changes the port (5174).

import { createServer } from 'node:http';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { networkInterfaces } from 'node:os';
import { dirname, extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const repo = join(here, '../..');
const PORT = Number(process.env.PORT ?? 5174);

// URL prefix → folder; the first match wins.
const ROOTS = [
  ['/verovio/', process.env.VEROVIO_DIR ?? join(repo, '../verovio-officina/public/verovio')],
  ['/fixtures/', join(repo, 'fixtures')],
  ['/', here],
];

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.mei': 'application/xml; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
};

function resolve(pathname) {
  for (const [prefix, root] of ROOTS) {
    if (!pathname.startsWith(prefix)) continue;
    const file = normalize(join(root, pathname.slice(prefix.length) || 'index.html'));
    // Nothing above the root is served.
    return file === root || file.startsWith(root + sep) ? file : null;
  }
  return null;
}

const isFile = (f) => existsSync(f) && statSync(f).isFile();

createServer((req, res) => {
  const { pathname } = new URL(req.url, 'http://x');
  const file = resolve(decodeURIComponent(pathname));
  if (!file || !isFile(file)) {
    res.writeHead(404, { 'content-type': 'text/plain' }).end(`Not found: ${pathname}\n`);
    return;
  }
  const headers = { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream', 'cache-control': 'no-store' };
  // Officina ships its build gzipped beside the plain file: 2.4 MB against 7.4 MB.
  const gz = `${file}.gz`;
  if (/\bgzip\b/.test(req.headers['accept-encoding'] ?? '') && isFile(gz)) {
    res.writeHead(200, { ...headers, 'content-encoding': 'gzip' });
    createReadStream(gz).pipe(res);
    return;
  }
  res.writeHead(200, headers);
  createReadStream(file).pipe(res);
}).listen(PORT, '0.0.0.0', () => {
  const verovio = join(ROOTS[0][1], 'verovio-toolkit-wasm.js');
  if (!isFile(verovio)) console.warn(`No Verovio build at ${verovio}: set VEROVIO_DIR.`);
  console.log(`Edit-API probe: http://localhost:${PORT}/`);
  for (const list of Object.values(networkInterfaces())) {
    for (const a of list ?? []) if (a.family === 'IPv4' && !a.internal) console.log(`  on the network: http://${a.address}:${PORT}/`);
  }
});
