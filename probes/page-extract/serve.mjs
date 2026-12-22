// Serves the page-extract probe to a phone on the same network: this folder, the corpus, and the
// pinned Verovio build from node_modules (run `npm ci` first).
//
//   node probes/page-extract/serve.mjs        (PORT changes the port, 5176)
//
// The published site has the same page under probes/page-extract/ (tools/assemble-site.mjs).

import { createServer } from 'node:http';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { networkInterfaces } from 'node:os';
import { dirname, extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';

const here = dirname(fileURLToPath(import.meta.url));
const repo = join(here, '../..');
const PORT = Number(process.env.PORT ?? 5176);

// URL prefix → folder; the first match wins.
const ROOTS = [
  ['/verovio/', join(repo, 'node_modules/verovio/dist')],
  ['/fixtures/', join(repo, 'fixtures')],
  ['/', here],
];

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.mei': 'application/xml; charset=utf-8',
};

function resolve(pathname) {
  for (const [prefix, root] of ROOTS) {
    if (!pathname.startsWith(prefix)) continue;
    const file = normalize(join(root, pathname.slice(prefix.length) || 'index.html'));
    // Nothing above the root is served.
    return file.startsWith(normalize(root) + sep) && existsSync(file) && statSync(file).isFile() ? file : null;
  }
  return null;
}

const zipped = new Map();

createServer((req, res) => {
  const pathname = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  const file = resolve(pathname);
  if (!file) {
    res.writeHead(404, { 'content-type': 'text/plain' }).end(`Not found: ${pathname}\n`);
    return;
  }
  const body = readFileSync(file);
  const headers = { 'content-type': TYPES[extname(pathname) || '.html'] ?? 'application/octet-stream', 'cache-control': 'no-store' };
  if (/\bgzip\b/.test(req.headers['accept-encoding'] ?? '') && body.length > 1e5) {
    if (!zipped.has(pathname)) zipped.set(pathname, gzipSync(body, { level: 4 }));
    res.writeHead(200, { ...headers, 'content-encoding': 'gzip' }).end(zipped.get(pathname));
    return;
  }
  res.writeHead(200, headers).end(body);
}).listen(PORT, '0.0.0.0', () => {
  if (!resolve('/verovio/verovio-toolkit-wasm.js')) console.warn('No Verovio in node_modules: run npm ci.');
  console.log(`Page-extract probe: http://localhost:${PORT}/`);
  for (const list of Object.values(networkInterfaces())) {
    for (const a of list ?? []) if (a.family === 'IPv4' && !a.internal) console.log(`  on the network: http://${a.address}:${PORT}/`);
  }
});
