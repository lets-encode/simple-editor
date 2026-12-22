// The page-extract probe: what opening, turning a page and editing cost on this device when the MEI
// DOM is the document and Verovio is only ever given one page of it.
// A probe, not the editor: it shares no code with spike/ or src/.

import { parse, index, cut, serialise, extract } from './extract.js';
import { SCORES } from './scores.js';

const SCALE = 45;
const FIRST_PIECE = 16; // bars laid out before the first page shows
const PIECE = 40; // bars per piece after that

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

const round = (x) => (x >= 100 ? Math.round(x) : Math.round(x * 10) / 10);
function stats(values) {
  const s = [...values].sort((a, b) => a - b);
  const q = (p) => s[Math.min(s.length - 1, Math.floor(p * s.length))];
  return { n: s.length, median: round(q(0.5)), p90: round(q(0.9)), max: round(s[s.length - 1]) };
}

/** Collects named samples and prints them as aligned rows. */
class Table {
  rows = new Map();
  notes = [];

  add(name, value) {
    if (!this.rows.has(name)) this.rows.set(name, []);
    this.rows.get(name).push(value);
  }

  text() {
    const line = (name, ...cells) => name.padEnd(42) + cells.map((c, i) => String(c).padStart(i ? 9 : 4)).join('');
    const rows = [...this.rows].map(([name, values]) => {
      const s = stats(values);
      return line(name, s.n, s.median, s.p90, s.max);
    });
    return [line('ms', 'n', 'median', 'p90', 'max'), ...rows, '', ...this.notes].join('\n');
  }
}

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
    header: 'none',
    footer: 'none',
  };
}

// The open score.

let version = '?';
let ix = null; // the document's index (extract.js)
let opts = null; // the layout its pages were worked out for
let pages = []; // { first, ends }: a page's first bar, and the last bar of each of its systems
let current = 0;
let target = null; // the id of the note to edit

const lastBar = (page) => page.ends.at(-1);
const barName = (i) => ix.bars[i].getAttribute('n') ?? `#${i + 1}`;

/** Puts a page on show and returns what that cost: inserting the SVG, then reading every box. */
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
  mark();
  return { insert: t1 - t0, read: t2 - t1, boxes };
}

function mark() {
  for (const el of stage.querySelectorAll('.target')) el.classList.remove('target');
  if (target) document.getElementById(target)?.classList.add('target');
}

/** Cuts out the current page, has it drawn and puts it on show. */
async function draw(t, name) {
  const t0 = performance.now();
  const x = extract(ix, pages[current]);
  const t1 = performance.now();
  const r = await call('draw', { ...x, options: opts });
  const s = show(r.svg);
  const total = performance.now() - t0;
  if (t) {
    t.add(`${name}: cutting the page out`, t1 - t0);
    t.add(`${name}: Verovio load`, r.ms.load);
    t.add(`${name}: Verovio render`, r.ms.render);
    t.add(`${name}: getting it across`, r.trip - r.inside);
    t.add(`${name}: SVG onto the page`, s.insert);
    t.add(`${name}: reading the boxes`, s.read);
    t.add(`${name}: TOTAL`, total);
  }
  where();
  return total;
}

function where() {
  const p = pages[current];
  if (!p) return;
  const known = lastBar(pages.at(-1)) + 1;
  $('where').textContent = `bars ${barName(p.first)}–${barName(lastBar(p))}${known < ix.bars.length ? ` · laid out ${known} of ${ix.bars.length}` : ''}`;
  $('jump').value = p.first + 1;
}

/** Works out where the next lines and pages fall, from `size` more bars. */
async function piece(size, t, name) {
  const from = pages.length ? lastBar(pages.at(-1)) + 1 : 0;
  for (;;) {
    const to = Math.min(from + size, ix.bars.length) - 1;
    const last = to === ix.bars.length - 1;
    const t0 = performance.now();
    const mei = serialise(cut(ix, from, to));
    const t1 = performance.now();
    const r = await call('paginate', { mei, options: opts, last });
    t?.add(`${name}: cutting it out`, t1 - t0);
    t?.add(`${name}: Verovio`, r.inside);
    const found = r.pages.map((systems) => {
      const bars = systems.map((s) => s.map((id) => ix.at.get(id)));
      return { first: bars[0][0], ends: bars.map((b) => b.at(-1)) };
    });
    if (found.length) {
      pages.push(...found);
      return !last;
    }
    // Not even one page is full: take in more bars.
    size *= 2;
  }
}

// A step on the DOM. Pitch by the diatonic step, as the letter and octave; accidentals are left alone.

const NAMES = 'cdefgab';
function stepPitch(id, delta) {
  const note = ix.els.get(id);
  const d = Number(note.getAttribute('oct')) * 7 + NAMES.indexOf(note.getAttribute('pname')) + delta;
  note.setAttribute('pname', NAMES[((d % 7) + 7) % 7]);
  note.setAttribute('oct', Math.floor(d / 7));
}

function scaleDuration(id, factor) {
  const note = ix.els.get(id);
  const el = note.closest('chord') ?? note;
  if (el.hasAttribute('dur')) el.setAttribute('dur', Number(el.getAttribute('dur')) * factor);
}

const editable = (g) => {
  const el = ix.els.get(g.id);
  return el?.hasAttribute('pname') && Number((el.closest('chord') ?? el).getAttribute('dur')) >= 1;
};

function device() {
  const n = navigator;
  return [
    n.userAgent,
    `viewport ${innerWidth} × ${innerHeight} at ${devicePixelRatio}x, stage ${stage.clientWidth} × ${stage.clientHeight}`,
    `cores ${n.hardwareConcurrency ?? '?'}, memory ${n.deviceMemory ?? '?'} GB (as the browser reports it)`,
  ];
}

const MB = (bytes) => (bytes == null ? '?' : `${Math.round(bytes / 1048576)} MB`);
let busy = false;
const controls = (on) => {
  for (const id of ['prev', 'next', 'jump', 'feel']) $(id).disabled = !on;
};

async function fetchText(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`the score could not be fetched (${res.status})`);
  return res.text();
}

async function run() {
  if (busy) return;
  busy = true;
  $('run').disabled = true;
  controls(false);
  const [label, path] = SCORES[$('fixture').value];
  const runs = Math.min(Math.max(Number($('runs').value) || 20, 3), 60);
  const t = new Table();
  try {
    say(`Fetching ${label}…`);
    let t0 = performance.now();
    const text = await fetchText(`./fixtures/${path}`);
    t.notes.push(`fetched ${Math.round(text.length / 1024)} KB in ${round(performance.now() - t0)} ms (network)`);

    // Opening: from the file's text to the first page on show.
    say('Opening…');
    pages = [];
    current = 0;
    target = null;
    opts = options();
    const open = performance.now();
    const doc = parse(text);
    t.add('open: parsing, and ids', performance.now() - open);
    t0 = performance.now();
    ix = index(doc);
    t.add('open: indexing the whole piece', performance.now() - t0);
    let more = await piece(FIRST_PIECE);
    await draw(t, 'open: first page');
    t.add('open: TOTAL to the first page', performance.now() - open);
    $('jump').max = ix.bars.length;

    say('Working out the other pages…');
    t0 = performance.now();
    while (more) {
      more = await piece(PIECE, t, 'a piece of the layout');
      where();
    }
    t.notes.push(`${ix.bars.length} bars on ${pages.length} pages; working out all but the first took ${round(performance.now() - t0)} ms`);

    say('Turning pages, all through the piece…');
    for (let i = 0; i < runs; i++) {
      current = Math.round((i * (pages.length - 1)) / (runs - 1));
      await draw(t, 'page turn');
    }

    // Edits, on a page in the middle.
    current = Math.floor(pages.length / 2);
    await draw();
    for (let tries = 0; tries < pages.length && !target; tries++) {
      target = [...stage.querySelectorAll('g.note')].find(editable)?.id ?? null;
      if (!target) {
        current = (current + 1) % pages.length;
        await draw();
      }
    }
    if (!target) throw new Error('No note to edit');
    say('Pitch steps…');
    for (let i = 0; i < runs * 2; i++) {
      stepPitch(target, i % 2 ? -1 : 1);
      await draw(t, 'pitch step');
    }
    say('Duration steps…');
    for (let i = 0; i < runs * 2; i++) {
      scaleDuration(target, i % 2 ? 0.5 : 2);
      const total = await draw();
      t.add('duration step: TOTAL', total);
    }
    for (let i = 0; i < 5; i++) {
      t0 = performance.now();
      index(doc);
      t.add('indexing again (after an insertion)', performance.now() - t0);
    }
    t.notes.push(`Verovio's memory, at its largest since this page opened: ${MB((await call('heap')).bytes)}`);

    if ($('whole').checked) {
      say('Loading the whole file, to compare…');
      const r = await call('whole', { mei: serialise(doc), options: opts });
      t.add('whole file: Verovio load', r.ms.load);
      t.notes.push(`whole file: ${r.pages} pages; memory after it ${MB((await call('heap')).bytes)}`);
    }
    out.textContent = [`Page-extract probe, ${new Date().toISOString().slice(0, 16).replace('T', ' ')} UTC`, `Verovio ${version}`, label, ...device(), '', t.text()].join('\n');
    $('copy').disabled = false;
    say('Done. Copy the results, then turn pages and drag.');
    controls(true);
  } catch (e) {
    say(`Failed: ${e.message}`);
    out.textContent = `${t.text()}\n\nFAILED: ${e.message}`;
    $('copy').disabled = false;
  } finally {
    busy = false;
    $('run').disabled = false;
  }
}

// Trying it by hand. One drawing at a time: whatever is asked for meanwhile collapses into the latest.

let feelAt = 0;
let feelWant = 0;
let pageWant = null;
let pumping = false;

async function pump() {
  if (pumping || busy) return;
  pumping = true;
  try {
    while (feelWant !== feelAt || pageWant !== null) {
      if (pageWant !== null) {
        current = pageWant;
        pageWant = null;
      } else {
        stepPitch(target, feelWant - feelAt);
        feelAt = feelWant;
      }
      $('feelMs').textContent = `${round(await draw())} ms`;
    }
  } catch (e) {
    say(`Failed: ${e.message}. Press Run to open the score again.`);
    controls(false);
  }
  pumping = false;
}

const go = (page) => {
  pageWant = Math.min(Math.max(page, 0), pages.length - 1);
  pump();
};
$('prev').addEventListener('click', () => go((pageWant ?? current) - 1));
$('next').addEventListener('click', () => go((pageWant ?? current) + 1));
$('jump').addEventListener('input', (e) => go(pages.findIndex((p) => lastBar(p) >= Number(e.target.value) - 1)));

stage.addEventListener('click', (e) => {
  if (busy || !ix) return;
  let best = 40;
  for (const g of stage.querySelectorAll('g.note')) {
    const r = (g.querySelector('g.notehead') ?? g).getBoundingClientRect();
    const d = Math.hypot(e.clientX - r.x - r.width / 2, e.clientY - r.y - r.height / 2);
    if (d < best && editable(g)) {
      best = d;
      target = g.id;
    }
  }
  mark();
});
$('feel').addEventListener('input', (e) => {
  if (!target) return;
  feelWant = Number(e.target.value);
  pump();
});
$('feel').addEventListener('change', async () => {
  while (pumping) await new Promise((r) => setTimeout(r, 10));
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

for (const [i, [label]] of SCORES.entries()) $('fixture').add(new Option(label, i));
call('init')
  .then((r) => {
    version = r.version;
    say(`Verovio ${version} is ready. Choose a score and press Run.`);
    $('run').disabled = false;
  })
  .catch((e) => say(`Verovio did not start: ${e.message}`));
