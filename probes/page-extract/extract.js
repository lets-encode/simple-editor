// One page of the MEI DOM, cut out for Verovio. The DOM is the document and is only read here.
//
// The cut is the page with one real bar on either side, each on a page of its own that is never
// shown, so that ties, slurs and hairpins over the page's edges have something to hold on to. A
// spanning element that reaches further is clipped to the cut by counting bars.

import { fold as foldInto } from './fold.js';

const XML = 'http://www.w3.org/XML/1998/namespace';
const MEI = 'http://www.music-encoding.org/ns/mei';
const idOf = (e) => e.getAttributeNS(XML, 'id');
const ref = (v) => v?.replace('#', '') ?? null;
const find = (root, id) => root.querySelector(`[*|id="${id}"]`);

/** Whether Verovio leaves this element out: an <app>'s other readings, a <choice>'s other children. */
function unread(el) {
  for (let a = el; a.parentElement; a = a.parentElement) {
    const p = a.parentElement;
    if (p.localName === 'app' && a !== (p.querySelector(':scope > lem') ?? p.querySelector(':scope > rdg'))) return true;
    if (p.localName === 'choice' && a !== p.firstElementChild) return true;
  }
  return false;
}

/** Parses a file and gives every element of the music an id. Those ids would never be saved. */
export function parse(text) {
  const doc = new DOMParser().parseFromString(text, 'application/xml');
  if (doc.querySelector('parsererror')) throw new Error('not well-formed XML');
  let n = 0;
  for (const el of doc.querySelectorAll('music *')) if (!idOf(el)) el.setAttributeNS(XML, 'xml:id', `eph${n++}`);
  return doc;
}

/** The bars in order, and every spanning element by the bars it starts and ends in: one walk. */
export function index(doc) {
  const bars = [...doc.querySelectorAll('music body score measure')].filter((m) => !unread(m));
  const at = new Map(bars.map((m, i) => [idOf(m), i]));
  const barOf = new Map();
  const els = new Map();
  const found = [];
  let n = -1;
  const walk = doc.createTreeWalker(doc.querySelector('music'), NodeFilter.SHOW_ELEMENT);
  for (let e = walk.nextNode(); e; e = walk.nextNode()) {
    const id = idOf(e);
    if (e.localName === 'measure') n = at.get(id) ?? -1;
    barOf.set(id, n);
    els.set(id, e);
    if (n >= 0 && e.parentNode.localName === 'measure' && (e.hasAttribute('endid') || e.hasAttribute('tstamp2'))) found.push([e, n]);
  }
  const spans = found.map(([e, home]) => {
    const startid = ref(e.getAttribute('startid'));
    const endid = ref(e.getAttribute('endid'));
    const tstamp2 = e.getAttribute('tstamp2');
    const start = startid ? (barOf.get(startid) ?? home) : home;
    const end = endid ? (barOf.get(endid) ?? home) : home + Number(/^(\d+)m/.exec(tstamp2)?.[1] ?? 0);
    return { e, home, startid, endid, tstamp2, start, end };
  });
  return { doc, bars, at, els, spans };
}

/**
 * Copies bars from..to with everything around them, cutting sections, endings and readings where
 * the range ends. `sb` and `pb` hold the bars a system or a page ends with.
 */
export function cut({ doc, at }, from, to, sb = new Set(), pb = new Set()) {
  const d = document.implementation.createDocument(MEI, 'mei');
  const version = doc.documentElement.getAttribute('meiversion');
  if (version) d.documentElement.setAttribute('meiversion', version);
  d.documentElement.append(d.importNode(doc.querySelector('meiHead'), true));
  const add = (name, parent) => {
    const el = d.createElementNS(MEI, name);
    parent.append(el);
    return el;
  };
  const body = add('body', add('music', d.documentElement));
  const barAt = (m) => at.get(idOf(m)) ?? -1;

  for (const score of doc.querySelectorAll('music body score')) {
    const inScore = [...score.querySelectorAll('measure')].map(barAt).filter((i) => i >= 0);
    if (!inScore.length || inScore.at(-1) < from || inScore[0] > to) continue;
    const copy = add('score', add('mdiv', body));
    const def = [...score.children].find((c) => c.localName === 'scoreDef');
    copy.append(def ? d.importNode(def, true) : d.createElementNS(MEI, 'scoreDef'));
    const staffDefs = copy.querySelectorAll('staffDef');
    const fold = (el) => foldInto(el, copy, staffDefs, version ?? '5.1');
    let inside = inScore[0] >= from;
    let done = false;

    const walk = (source, dest) => {
      let any = false;
      for (const c of source.children) {
        if (done) break;
        // The file's own breaks and expansions have no say in the screen layout.
        if (c.localName === 'sb' || c.localName === 'pb' || c.localName === 'expansion') continue;
        if (c.localName === 'measure') {
          const i = barAt(c);
          if (i < 0) continue;
          if (i > to) {
            done = true;
            break;
          }
          if (i < from) {
            fold(c);
            continue;
          }
          inside = true;
          any = true;
          dest.append(d.importNode(c, true));
          if (pb.has(i)) add('pb', dest);
          else if (sb.has(i)) add('sb', dest);
          if (i === to) done = true;
        } else if (c.querySelector('measure')) {
          const box = d.importNode(c, false);
          if (walk(c, box)) {
            dest.append(box);
            any = true;
          }
        } else if (inside) dest.append(d.importNode(c, true));
        else fold(c);
      }
      return any;
    };
    for (const c of score.children) {
      if (done) break;
      if (c === def || !c.querySelector('measure')) continue;
      const box = d.importNode(c, false);
      if (walk(c, box)) copy.append(box);
    }
  }
  return d;
}

export const serialise = (d) => new XMLSerializer().serializeToString(d);

/**
 * The page whose systems end with the bars `ends`, starting at bar `first`.
 * @returns {{ mei: string, page: number }} what to load, and which page of it to render
 */
export function extract(ix, { first, ends }) {
  const last = ends.at(-1);
  const before = first > 0;
  const after = last < ix.bars.length - 1;
  const from = before ? first - 1 : first;
  const to = after ? last + 1 : last;
  const pb = new Set();
  if (before) pb.add(from);
  if (after) pb.add(last);
  const d = cut(ix, from, to, new Set(ends.slice(0, -1)), pb);
  const body = d.querySelector('music body');
  const copies = new Map([...body.querySelectorAll('measure')].map((m) => [idOf(m), m]));
  const firstBar = copies.get(idOf(ix.bars[from]));
  const lastBar = copies.get(idOf(ix.bars[to]));

  /** A copy of the note a clipped element starts or ends on, in the same staff of an unseen bar. */
  const anchor = (id, bar) => {
    const note = ix.els.get(id);
    const n = note?.closest('staff')?.getAttribute('n');
    const staff = [...bar.children].find((c) => c.localName === 'staff' && c.getAttribute('n') === n);
    const layer = staff?.querySelector('layer');
    if (layer && !find(d, id)) layer.append(d.importNode(note, true));
  };

  for (const s of ix.spans) {
    if (s.end < from || s.start > to) continue;
    const homeInside = s.home >= from && s.home <= to;
    if (homeInside && s.start >= from && s.end <= to) continue;
    let copy = find(body, idOf(s.e));
    if (!copy) {
      copy = d.importNode(s.e, true);
      firstBar.append(copy);
    }
    const home = homeInside ? s.home : from;
    if (s.start < from) {
      if (s.startid) anchor(s.startid, firstBar);
      else copy.setAttribute('tstamp', '1');
    }
    if (s.end > to) {
      if (s.endid) anchor(s.endid, lastBar);
      else copy.setAttribute('tstamp2', `${to - home}m+1`);
    } else if (s.tstamp2) {
      copy.setAttribute('tstamp2', `${s.end - home}m+${s.tstamp2.split('+')[1] ?? s.tstamp2}`);
    }
  }

  // A clef in the bar before that only points at one outside the cut has to say it itself.
  for (const e of before ? firstBar.querySelectorAll('[sameas]') : []) {
    const id = ref(e.getAttribute('sameas'));
    const source = ix.els.get(id);
    if (!source || find(body, id)) continue;
    e.removeAttribute('sameas');
    for (const a of source.attributes) if (a.name !== 'xml:id' && !e.hasAttribute(a.name)) e.setAttribute(a.name, a.value);
  }
  return { mei: serialise(d), page: before ? 2 : 1 };
}
