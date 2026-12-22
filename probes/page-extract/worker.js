// The probe's worker: holds one Verovio toolkit, which only ever sees a cut of the score, and times
// each call from the inside. A classic worker, because this Verovio build defines a global.

/* global verovio, importScripts */

let tk = null;
let broken = false;

const timed = (ms, name, f) => {
  const t = performance.now();
  const r = f();
  ms[name] = (ms[name] ?? 0) + performance.now() - t;
  return r;
};

/** The ids of the bars in each system of a page. */
function systemsOf(svg) {
  const systems = [];
  for (const [tag, kind] of svg.matchAll(/<g\b[^>]*\bclass="(system|measure)\b[^>]*>/g)) {
    if (kind === 'system') systems.push([]);
    else systems.at(-1)?.push(/\bid="([^"]+)"/.exec(tag)?.[1]);
  }
  return systems.filter((s) => s.length);
}

function load(mei, options, ms) {
  if (broken) {
    tk = new verovio.toolkit();
    broken = false;
  }
  tk.setOptions(options);
  if (!timed(ms, 'load', () => tk.loadData(mei))) throw new Error('Verovio did not load this');
}

const OPS = {
  // Where lines and pages fall in a stretch of bars. The last page is only whole if the piece ends there.
  paginate({ mei, options, last }, ms) {
    load(mei, { ...options, breaks: 'auto' }, ms);
    const n = tk.getPageCount();
    const pages = [];
    for (let p = 1; p <= (last ? n : n - 1); p++) pages.push(systemsOf(timed(ms, 'render', () => tk.renderToSVG(p))));
    return { pages };
  },
  draw({ mei, page, options }, ms) {
    load(mei, { ...options, breaks: 'encoded' }, ms);
    return { svg: timed(ms, 'render', () => tk.renderToSVG(page)) };
  },
  whole({ mei, options }, ms) {
    load(mei, { ...options, breaks: 'auto' }, ms);
    return { pages: tk.getPageCount() };
  },
  // The WebAssembly memory only grows, so this is the most Verovio has needed since the start.
  heap: () => ({ bytes: verovio.module.HEAPU8?.length ?? null }),
};

const ready = new Promise((resolve, reject) => {
  try {
    importScripts('./verovio/verovio-toolkit-wasm.js');
    verovio.module.onRuntimeInitialized = () => {
      verovio.enableLog(verovio.LOG_OFF);
      tk = new verovio.toolkit();
      resolve();
    };
  } catch (e) {
    reject(e);
  }
});

addEventListener('message', async ({ data: { id, op, args } }) => {
  try {
    await ready;
    if (op === 'init') return postMessage({ id, result: { version: tk.getVersion() }, ms: {} });
    const ms = {};
    postMessage({ id, result: OPS[op](args ?? {}, ms), ms });
  } catch (e) {
    broken = true;
    postMessage({ id, error: String(e?.message ?? e) });
  }
});
