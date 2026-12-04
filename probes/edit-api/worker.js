// The probe's worker: holds the Verovio toolkit and times each call from the inside, so the page
// can tell Verovio's own cost from the cost of getting the result across.
// A classic worker, because the Verovio build is a script that defines `verovio`.

/* global verovio, importScripts */

let tk = null;
let page = 1;

const timed = (ms, name, f) => {
  const t = performance.now();
  const r = f();
  ms[name] = (ms[name] ?? 0) + performance.now() - t;
  return r;
};

const status = () => {
  try {
    return tk.editStatus?.() ?? {};
  } catch {
    return {};
  }
};

// The WebAssembly heap only grows, so this is the most Verovio has needed since the worker started.
const heapBytes = () => verovio.module.HEAPU8?.length ?? null;

// Set when a call threw inside Verovio: its state is then not to be trusted, so the next load
// starts from a new toolkit.
let broken = false;

const OPS = {
  load({ text, options }, ms) {
    if (broken) {
      tk = new verovio.toolkit();
      broken = false;
    }
    tk.setOptions(options);
    const ok = timed(ms, 'load', () => tk.loadData(text));
    page = 1;
    return { ok: !!ok, pages: ok ? tk.getPageCount() : 0 };
  },

  render(args, ms) {
    if (args.page) page = args.page;
    return { svg: timed(ms, 'render', () => tk.renderToSVG(page)) };
  },

  // `count` presses of one key on one element. Without `commit`, the pitch-position layout makes a
  // pitch step visible; a duration step shows only once committed.
  step({ id, key, count = 1, commit = false }, ms) {
    let ok = true;
    for (let i = 0; i < count; i++) ok = timed(ms, 'edit', () => tk.edit({ action: 'keyDown', param: { elementId: id, key } })) && ok;
    if (commit) timed(ms, 'commit', () => tk.edit({ action: 'commit' }));
    else timed(ms, 'layout', () => tk.redoPagePitchPosLayout());
    const svg = timed(ms, 'render', () => tk.renderToSVG(page));
    return { ok: !!ok, svg, invalidLayout: status().invalidLayout === true };
  },

  commit(args, ms) {
    timed(ms, 'commit', () => tk.edit({ action: 'commit' }));
    return { svg: timed(ms, 'render', () => tk.renderToSVG(page)) };
  },

  undo(args, ms) {
    const ok = timed(ms, 'undo', () => tk.edit({ action: 'undo' }));
    return { ok: !!ok, svg: timed(ms, 'render', () => tk.renderToSVG(page)) };
  },

  export(args, ms) {
    return { text: timed(ms, 'export', () => tk.getMEI()) };
  },

  relayout(args, ms) {
    timed(ms, 'relayout', () => tk.redoLayout());
    return { pages: tk.getPageCount(), svg: timed(ms, 'render', () => tk.renderToSVG(Math.min(page, tk.getPageCount()))) };
  },

  heap() {
    return { bytes: heapBytes() };
  },
};

const ready = new Promise((resolve, reject) => {
  try {
    importScripts('/verovio/verovio-toolkit-wasm.js');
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
    const result = OPS[op](args ?? {}, ms);
    postMessage({ id, result, ms });
  } catch (e) {
    broken = true;
    postMessage({ id, error: String(e?.message ?? e) });
  }
});
