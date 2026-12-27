// Everything one can move to or select, in score time. It covers the whole document, not the page
// on show, because a selection may reach over many pages.

import { idOf } from './ids';
import { onsetsIn, tupletSpansIn } from './onsets';
import { readElements } from './readings';
import type { ScoreIndex } from './score-index';

const NAVIGABLE = new Set(['note', 'rest', 'mRest', 'beatRpt', 'halfmRpt', 'mRpt', 'clef']);
const STEPS = 'cdefgab';

export interface TimedElement {
  id: string;
  element: Element;
  /** The element's name; 'slot' for a layer with nothing in it, which can be selected too. */
  kind: string;
  measure: number;
  /** The @n of its staff and layer. */
  staff: number;
  layer: number;
  chordId: string | null;
  /** Quarter notes from the start of the measure. */
  onset: number;
  /** Diatonic steps from C0; null for all but notes. */
  pitch: number | null;
}

export interface Timeline {
  /** In document order. */
  elements: readonly TimedElement[];
  get(id: string): TimedElement | undefined;
}

export function buildTimeline(index: ScoreIndex): Timeline {
  const elements = index.measures.flatMap((measure, i) => elementsOfMeasure(measure, i, index));
  const byId = new Map(elements.map((timed) => [timed.id, timed]));
  return { elements, get: (id) => byId.get(id) };
}

function elementsOfMeasure(measure: Element, measureIndex: number, index: ScoreIndex): TimedElement[] {
  const tupletSpans = tupletSpansIn(measure, index);
  const layers = [...readElements(measure)].filter((element) => element.localName === 'layer');
  return layers.flatMap((layer) => {
    const place = {
      measure: measureIndex,
      staff: Number(layer.closest('staff')?.getAttribute('n') ?? 0),
      layer: Number(layer.getAttribute('n') ?? 1),
    };
    const navigable = [...readElements(layer)].filter((element) => NAVIGABLE.has(element.localName));
    if (navigable.length === 0) {
      return [{ ...place, id: idOf(layer), element: layer, kind: 'slot', chordId: null, onset: 0, pitch: null }];
    }
    const onsets = onsetsIn(layer, tupletSpans);
    return navigable.map((element) => ({
      ...place,
      id: idOf(element),
      element,
      kind: element.localName,
      chordId: chordIdOf(element),
      onset: onsets.get(element) ?? 0,
      pitch: pitchOf(element),
    }));
  });
}

function chordIdOf(element: Element): string | null {
  const chord = element.localName === 'note' ? element.closest('chord') : null;
  return chord ? idOf(chord) : null;
}

function pitchOf(element: Element): number | null {
  const step = element.getAttribute('pname');
  const octave = element.getAttribute('oct');
  return step && octave ? Number(octave) * 7 + STEPS.indexOf(step) : null;
}
