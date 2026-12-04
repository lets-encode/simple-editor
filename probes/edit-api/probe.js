// The edit-API probe: what a step, a commit, an undo and an export cost on this device, through a
// worker as the editor will run them. Each row separates Verovio's own time (measured inside the
// worker) from the round trip (measured here) and from putting the SVG on the page.
// A probe, not the editor: it shares no code with spike/ and none of it is meant to be kept.

const FIXTURES = [
  ['Chopin, Mazurka op. 6 no. 1 (216 KB)', 'sample/5.1/Chopin_Mazurka_Op6_No1.mei'],
  ['Baumann, Mondnacht am Meer', 'demo/Baumann-Ludwig_Mondnacht-am-Meer.mei'],
  ['La Espero 1dd5630 (a Let\'s Encode file)', 'le/la-espero/piece-01/score@1dd5630.mei'],
  ['Strauss, Fledermaus overture (4 MB, 19 staves)', 'strauss/Fledermaus-Ouverture-Eulenburg.mei'],
  ['Beethoven, op. 120 (8 MB, 1995 bars)', 'trompa/Beethoven_Op120_default.mei'],
];

const KEY = { up: 38, down: 40, longer: 37, shorter: 39 };
const SCALE = 45;

const $ = (id) => document.getElementById(id);
const stage = $('stage');
const out = $('out');
const say = (text) => {
  $('status').textContent = text;
};

// The worker, as a promise per call. `trip` is the time from posting the request to having the reply.
const worker = new Worker('./worker.js');
const waiting = new Map();
let seq = 0;
worker.onmessage = ({ data }) => {
  const done = waiting.get(data.id);
  waiting.delete(data.id);
  done?.(data);
};
worker.onerror = (e) => say(`Worker failed: ${e.message}`);
function call(op, args) {
  return new Promise((resolve, reject) => {
    const id = ++seq;
    const t = performance.now();
    waiting.set(id, (data) => {
      if (data.error) return reject(new Error(`${op}: ${data.error}`));
      const inside = Object.values(data.ms).reduce((a, b) => a + b, 0);
      resolve({ ...data.result, ms: data.ms, inside, trip: performance.now() - t });
    });
    worker.postMessage({ id, op, args });
  });
}

// Statistics.

const round = (x) => (x >= 100 ? Math.round(x) : Math.round(x * 10) / 10);
function stats(values) {
  const s = [...values].sort((a, b) => a - b);
  const q = (p) => s[Math.min(s.length - 1, Math.floor(p * s.length))];
  return { n: s.length, median: round(q(0.5)), p90: round(q(0.9)), max: round(s[s.length - 1]) };
}

/** Collects named samples and prints them as aligned rows. */
class Table {
  constructor() {
    this.rows = new Map();
    this.notes = [];
  }

  add(name, value) {
    if (!this.rows.has(name)) this.rows.set(name, []);
    this.rows.get(name).push(value);
  }

  note(text) {
    this.notes.push(text);
  }

  text() {
    const lines = [`${'ms'.padEnd(46)}${'n'.padStart(4)}${'median'.padStart(9)}${'p90'.padStart(9)}${'max'.padStart(9)}`];
    for (const [name, values] of this.rows) {
      const s = stats(values);
      lines.push(`${name.padEnd(46)}${String(s.n).padStart(4)}${String(s.median).padStart(9)}${String(s.p90).padStart(9)}${String(s.max).padStart(9)}`);
    }
    return [...lines, '', ...this.notes].join('\n');
  }
}

// The page.

function options() {
  const k = 100 / SCALE;
  return {
    scale: SCALE,
    pageWidth: Math.max(Math.round(stage.clientWidth * k), 100),
    pageHeight: Math.max(Math.round(stage.clientHeight * k), 100),
    pageMarginTop: 40,
    pageMarginBottom: 40,
    pageMarginLeft: 30,
    pageMarginRight: 30,
    adjustPageHeight: false,
    breaks: 'auto',
    header: 'none',
    footer: 'none',
  };
}

let target = null;

/** Puts a page on show and returns what that cost: inserting the SVG, then reading every note's box. */
function show(svg) {
  const t0 = performance.now();
  stage.innerHTML = svg;
  const t1 = performance.now();
  // What the editor's page index does after each render: one box per navigable element.
  let boxes = 0;
  for (const el of stage.querySelectorAll('g.note, g.rest, g.mRest, g.clef')) {
    el.getBoundingClientRect();
    boxes++;
  }
  const t2 = performance.now();
  if (target) document.getElementById(target)?.classList.add('target');
  return { insert: t1 - t0, index: t2 - t1, boxes };
}

/** The first measure of each system on the page: whether these move is whether the page reflowed. */
const systemStarts = () => [...stage.querySelectorAll('g.system')].map((s) => s.querySelector('g.measure')?.id ?? '?').join(' ');

function device() {
  const n = navigator;
  return [
    n.userAgent,
    `viewport ${innerWidth} × ${innerHeight} at ${devicePixelRatio}x, stage ${stage.clientWidth} × ${stage.clientHeight}`,
    `cores ${n.hardwareConcurrency ?? '?'}, memory ${n.deviceMemory ?? '?'} GB (as the browser reports it)`,
  ];
}

const MB = (bytes) => (bytes == null ? '?' : `${Math.round(bytes / 1048576)} MB`);

let version = '?';
let busy = false;

async function run() {
  if (busy) return;
  busy = true;
  $('run').disabled = true;
  $('feel').disabled = true;
  const [label, path] = FIXTURES[$('fixture').value];
  const runs = Math.min(Math.max(Number($('runs').value) || 20, 3), 60);
  const t = new Table();
  try {
    say(`Fetching ${label}…`);
    let t0 = performance.now();
    const text = await (await fetch(`/fixtures/${path}`)).text();
    t.note(`fetched ${Math.round(text.length / 1024)} KB in ${round(performance.now() - t0)} ms (network, not Verovio)`);

    say('Loading into Verovio…');
    const loaded = await call('load', { text, options: options() });
    if (!loaded.ok) throw new Error('Verovio did not load this file');
    t.add('load: Verovio', loaded.ms.load);
    t.add('load: round trip', loaded.trip);

    const first = await call('render', { page: 1 });
    target = null;
    let shown = show(first.svg);
    t.add('first render: Verovio', first.ms.render);
    target = stage.querySelector('g.note')?.id ?? null;
    if (!target) throw new Error('No note on the first page to edit');
    document.getElementById(target)?.classList.add('target');
    const startsBefore = systemStarts();

    // One step, measured three ways.
    const step = async (prefix, args) => {
      const r = await call('step', { id: target, ...args });
      shown = show(r.svg);
      for (const [k, v] of Object.entries(r.ms)) t.add(`${prefix}: Verovio ${k}`, v);
      t.add(`${prefix}: round trip`, r.trip);
      t.add(`${prefix}: getting it across`, r.trip - r.inside);
      t.add(`${prefix}: SVG onto the page`, shown.insert);
      t.add(`${prefix}: reading ${shown.boxes} boxes`, shown.index);
      t.add(`${prefix}: TOTAL`, r.trip + shown.insert + shown.index);
      return r;
    };

    // Rendering after an uncommitted edit can crash this Verovio build on some notes (found on
    // 2026-11-13). A crash is reported, the file is loaded again, and the probe carries on.
    const crashes = [];
    const uncommitted = async (what, f) => {
      try {
        await f();
      } catch (e) {
        crashes.push(`${what}: ${e.message}`);
        await call('load', { text, options: options() });
        show((await call('render', { page: 1 })).svg);
      }
    };

    // The first edit after loading costs more than any later one; it is kept out of the medians.
    say('Pitch steps, uncommitted (a scrub)…');
    await uncommitted('the scrub', async () => {
      await step('first edit after loading', { key: KEY.up });
      await call('step', { id: target, key: KEY.down });
      for (let i = 0; i < runs; i++) await step('scrub step', { key: i % 2 ? KEY.down : KEY.up });
      if (runs % 2) await call('step', { id: target, key: KEY.down });
      const closed = await call('commit');
      t.add('commit after the scrub: Verovio', closed.ms.commit);
    });

    say('Pitch steps, each committed (flicks)…');
    for (let i = 0; i < runs; i++) await step('pitch flick', { key: i % 2 ? KEY.down : KEY.up, commit: true });

    // What a gesture's first step costs: an uncommitted step straight after a commit.
    await uncommitted('a first step after a commit', async () => {
      for (let i = 0; i < 4; i++) {
        await step('first step of a scrub', { key: i % 2 ? KEY.down : KEY.up });
        await call('commit');
      }
    });
    t.note(crashes.length ? `UNCOMMITTED STEPS CRASHED VEROVIO on ${target}: ${crashes.join('; ')}` : `uncommitted steps on ${target}: no crash`);

    say('Duration steps, each committed…');
    let reflowed = 0;
    let invalid = 0;
    for (let i = 0; i < runs; i++) {
      const r = await step('duration step', { key: i % 2 ? KEY.longer : KEY.shorter, commit: true });
      if (systemStarts() !== startsBefore) reflowed++;
      if (r.invalidLayout) invalid++;
    }
    t.note(`line breaks: the page's system starts changed after ${reflowed} of ${runs} duration steps; Verovio flagged the layout invalid after ${invalid}`);

    say('Undo…');
    for (let i = 0; i < Math.min(runs, 10); i++) {
      const r = await call('undo');
      shown = show(r.svg);
      t.add('undo: Verovio', r.ms.undo);
      t.add('undo: TOTAL', r.trip + shown.insert + shown.index);
    }

    say('Export, and parsing it here (the mirror)…');
    let exported = '';
    let elements = 0;
    for (let i = 0; i < Math.min(runs, 8); i++) {
      const r = await call('export');
      exported = r.text;
      t.add('export: Verovio getMEI', r.ms.export);
      t.add('export: getting it across', r.trip - r.inside);
      t0 = performance.now();
      const doc = new DOMParser().parseFromString(r.text, 'application/xml');
      t.add('mirror: DOMParser on this thread', performance.now() - t0);
      t0 = performance.now();
      elements = doc.getElementsByTagName('*').length;
      for (const m of doc.getElementsByTagName('note')) m.getAttribute('pname');
      t.add('mirror: one walk over the notes', performance.now() - t0);
    }
    t.note(`export ${Math.round(exported.length / 1024)} KB, ${elements} elements`);

    say('Full layout…');
    for (let i = 0; i < 3; i++) {
      const r = await call('relayout');
      t.add('full layout (redoLayout): Verovio', r.ms.relayout);
    }

    const heap = await call('heap');
    t.note(`Verovio's memory in the worker, at its largest since the page opened: ${MB(heap.bytes)}; this page's JS heap: ${MB(performance.memory?.usedJSHeapSize)} (Chrome only)`);
    t.note(`pages ${loaded.pages}`);

    out.textContent = [`Edit-API probe, ${new Date().toISOString().slice(0, 16).replace('T', ' ')} UTC`, `Verovio ${version}`, label, ...device(), '', t.text()].join('\n');
    $('copy').disabled = false;
    say('Done. Copy the results, or drag the slider to feel a scrub.');
    feelReset();
    $('feel').disabled = false;
  } catch (e) {
    say(`Failed: ${e.message}`);
    out.textContent = `${t.text()}\n\nFAILED: ${e.message}`;
  } finally {
    busy = false;
    $('run').disabled = false;
  }
}

// Feel: the slider's position is a number of pitch steps from where the note started. At most one
// request is in flight; positions passed meanwhile collapse into the latest (architecture A2).

let feelAt = 0;
let feelWant = 0;
let feelBusy = false;

function feelReset() {
  feelAt = 0;
  feelWant = 0;
  $('feel').value = 0;
  $('feelMs').textContent = '';
}

// Committing every step is the path that has not crashed; without it a step is far cheaper.
const feelCommits = () => $('feelMode').value === 'commit';

async function feelPump() {
  if (feelBusy) return;
  feelBusy = true;
  try {
    while (feelWant !== feelAt && target) {
      const delta = feelWant - feelAt;
      const t0 = performance.now();
      const r = await call('step', { id: target, key: delta > 0 ? KEY.up : KEY.down, count: Math.abs(delta), commit: feelCommits() });
      show(r.svg);
      feelAt += delta;
      $('feelMs').textContent = `${round(performance.now() - t0)} ms`;
    }
  } catch (e) {
    say(`Verovio crashed on that step (${e.message}). Press Run to load the score again.`);
    $('feel').disabled = true;
  }
  feelBusy = false;
}

$('feel').addEventListener('input', (e) => {
  feelWant = Number(e.target.value);
  feelPump();
});

// Letting go closes the drag: uncommitted steps are committed, and become one undo step.
$('feel').addEventListener('change', async () => {
  while (feelBusy) await new Promise((r) => setTimeout(r, 10));
  if (!feelCommits() && !$('feel').disabled) show((await call('commit')).svg);
  feelAt = 0;
  feelWant = 0;
  $('feel').value = 0;
});

$('run').addEventListener('click', run);
$('copy').addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(out.textContent);
    say('Copied.');
  } catch {
    // The clipboard needs a secure context, which a phone on the LAN does not have: select instead.
    getSelection().selectAllChildren(out);
    say('Selected: copy it from the menu.');
  }
});

for (const [i, [label]] of FIXTURES.entries()) $('fixture').add(new Option(label, i));
$('run').disabled = true;
call('init')
  .then((r) => {
    version = r.version;
    say(`Verovio ${version} is ready. Choose a score and press Run.`);
    $('run').disabled = false;
  })
  .catch((e) => say(`Verovio did not start: ${e.message}`));
