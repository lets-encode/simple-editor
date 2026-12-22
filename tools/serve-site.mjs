// Serves the assembled site as GitHub Pages does: under /simple-editor/, not at the server's root.
// No dependencies.
//
//   npm run build:site
//   npm run serve:site        (PORT changes the port, 4180)
//
// The end-to-end tests use createSiteServer() directly, and swap the folder it serves to try
// what a new deployment does to a browser that holds the old one.

import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { dirname, extname, join, normalize, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const BASE = '/simple-editor/';

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.mei': 'application/xml; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.wasm': 'application/wasm',
};

const isFile = (f) => existsSync(f) && statSync(f).isFile();
const isDir = (f) => existsSync(f) && statSync(f).isDirectory();

/**
 * @param {{ root: string }} options the folder served under BASE
 * @returns {import('node:http').Server & { setRoot(root: string): void }}
 */
export function createSiteServer({ root }) {
  let dir = root;
  const server = createServer((req, res) => {
    const { pathname } = new URL(req.url ?? '/', 'http://x');
    const path = decodeURIComponent(pathname);
    if (path === '/' || path === BASE.slice(0, -1)) {
      res.writeHead(302, { location: BASE }).end();
      return;
    }
    if (!path.startsWith(BASE)) {
      res.writeHead(404, { 'content-type': 'text/plain' }).end(`Not found: ${path}\n`);
      return;
    }
    let file = normalize(join(dir, path.slice(BASE.length)));
    // Nothing above the folder is served.
    if (file !== dir && !file.startsWith(dir + sep)) file = '';
    if (file && isDir(file)) {
      // As Pages does: a folder without its slash is redirected, so that relative links resolve.
      if (!path.endsWith('/')) {
        res.writeHead(301, { location: `${path}/` }).end();
        return;
      }
      file = join(file, 'index.html');
    }
    if (!file || !isFile(file)) {
      res.writeHead(404, { 'content-type': 'text/plain' }).end(`Not found: ${path}\n`);
      return;
    }
    res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream', 'cache-control': 'no-cache' });
    createReadStream(file).pipe(res);
  });
  return Object.assign(server, {
    setRoot(next) {
      dir = next;
    },
  });
}

// Run directly: serve dist-site/.
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const root = join(dirname(fileURLToPath(import.meta.url)), '../dist-site');
  const port = Number(process.env.PORT ?? 4180);
  if (!isFile(join(root, 'index.html'))) {
    console.error(`No site at ${root}. Run "npm run build:site" first.`);
    process.exit(1);
  }
  createSiteServer({ root }).listen(port, '0.0.0.0', () => {
    console.log(`The assembled site: http://localhost:${port}${BASE}`);
    console.log(`  the prototype:    http://localhost:${port}${BASE}spike/`);
    console.log(`  the probe:        http://localhost:${port}${BASE}probes/page-extract/`);
  });
}
