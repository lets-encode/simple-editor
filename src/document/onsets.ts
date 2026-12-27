// When things sound within a measure, counted in quarter notes from its start. Read from the written
// durations, so that it holds for the whole piece whatever is drawn.

import { idReferredTo } from './ids';
import { readElements } from './readings';
import type { ScoreIndex } from './score-index';

const FILLS_THE_MEASURE = new Set(['mRest', 'mRpt', 'mSpace', 'multiRest']);
const TAKES_TIME = new Set(['note', 'chord', 'rest', 'space', 'beatRpt', 'halfmRpt']);
/** Verovio puts a grace note this long before the next grace note or the main note. */
const GRACE_LEAD = 1 / 16;

/** A tuplet written as a <tupletSpan> beside the staves, by the element it starts with. */
export type TupletSpans = Map<Element, { end: Element; factor: number }>;

export function tupletSpansIn(measure: Element, index: ScoreIndex): TupletSpans {
  const spans: TupletSpans = new Map();
  for (const span of measure.querySelectorAll('tupletSpan')) {
    const start = index.element(idReferredTo(span, 'startid') ?? '');
    const end = index.element(idReferredTo(span, 'endid') ?? '');
    // Some files write a tuplet both ways. Then the <tuplet> around the notes counts.
    if (start?.closest('tuplet')) continue;
    // Verovio takes a missing @numbase as 1 here, and as 2 on a <tuplet>.
    if (start && end) spans.set(start, { end, factor: tupletFactor(span, 1) });
  }
  return spans;
}

/** The onset of every element that is read in a layer. */
export function onsetsIn(layer: Element, tupletSpans: TupletSpans): Map<Element, number> {
  const onsets = new Map<Element, number>();
  let now = 0;
  let lastDuration = 1;
  let graceNotes: Element[] = [];
  let openSpans: { end: Element; factor: number }[] = [];

  const placeGraceNotes = () => {
    graceNotes.forEach((note, i) => onsets.set(note, now - (graceNotes.length - i) * GRACE_LEAD));
    graceNotes = [];
  };

  for (const element of readElements(layer)) {
    const tupletSpan = tupletSpans.get(element);
    if (tupletSpan) openSpans.push(tupletSpan);

    const chord = element.localName === 'note' ? element.closest('chord') : null;
    if (FILLS_THE_MEASURE.has(element.localName)) {
      onsets.set(element, 0);
    } else if (chord) {
      onsets.set(element, onsets.get(chord) ?? now);
    } else if (!TAKES_TIME.has(element.localName)) {
      onsets.set(element, now);
    } else if (isGrace(element)) {
      graceNotes.push(element);
    } else {
      placeGraceNotes();
      onsets.set(element, now);
      // Where no duration is written, the one before goes on.
      lastDuration = writtenDuration(element) ?? lastDuration;
      now += lastDuration * tupletsAround(element, layer) * openSpans.reduce((product, span) => product * span.factor, 1);
      openSpans = openSpans.filter(({ end }) => !element.contains(end));
    }
  }
  placeGraceNotes();
  return onsets;
}

/** In quarter notes, dots included; null if none is written. */
function writtenDuration(element: Element): number | null {
  const source = element.localName === 'chord' && !element.hasAttribute('dur') ? (element.querySelector('note[dur]') ?? element) : element;
  const written = source.getAttribute('dur');
  if (!written) return null;
  if (written === 'long') return 16;
  if (written === 'breve') return 8;
  const dots = Number(source.getAttribute('dots') ?? 0);
  const duration = (4 / Number(written)) * (2 - 0.5 ** dots);
  return Number.isFinite(duration) ? duration : null;
}

function isGrace(element: Element): boolean {
  return element.hasAttribute('grace') || element.closest('graceGrp') !== null;
}

function tupletsAround(element: Element, layer: Element): number {
  let factor = 1;
  for (let e = element.parentElement; e && e !== layer; e = e.parentElement) {
    if (e.localName === 'tuplet') factor *= tupletFactor(e, 2);
  }
  return factor;
}

function tupletFactor(tuplet: Element, defaultBase: number): number {
  return Number(tuplet.getAttribute('numbase') ?? defaultBase) / Number(tuplet.getAttribute('num') ?? 3);
}
