// What the rest of the editor looks up in the score, read from the DOM in one walk.
//
// A measure is named by its index: its place in the whole piece, counted from 0. Its @n is only for
// showing, because printed measure numbers can repeat.

import { idOf, idReferredTo } from './ids';
import { readElements } from './readings';

export interface Movement {
  /** The movement's <score>. */
  score: Element;
  firstMeasure: number;
  lastMeasure: number;
}

/** A slur, hairpin, trill line or the like: an element that starts at one place and ends at another. */
export interface Span {
  element: Element;
  /** The measure it is written in, which need not be the one it starts in. */
  home: number;
  startMeasure: number;
  endMeasure: number;
}

export interface ScoreIndex {
  /** The <measure>s of all movements, in order. */
  measures: readonly Element[];
  movements: readonly Movement[];
  spans: readonly Span[];
  element(id: string): Element | undefined;
  /** The measure an element is in, itself included. */
  measureOf(id: string): number | undefined;
}

export function indexScore(dom: XMLDocument): ScoreIndex {
  const measures: Element[] = [];
  const movements: Movement[] = [];
  const elements = new Map<string, Element>();
  const measureById = new Map<string, number>();
  const spanning: { element: Element; home: number }[] = [];

  for (const score of dom.querySelectorAll('music body score')) {
    const firstMeasure = measures.length;
    let measure: Element | null = null;
    for (const element of readElements(score)) {
      const id = idOf(element);
      elements.set(id, element);
      if (element.localName === 'measure') {
        measure = element;
        measures.push(element);
      }
      if (!measure?.contains(element)) continue;
      const home = measures.length - 1;
      measureById.set(id, home);
      if (isSpanning(element)) spanning.push({ element, home });
    }
    if (measures.length > firstMeasure) movements.push({ score, firstMeasure, lastMeasure: measures.length - 1 });
  }

  const measureOf = (id: string) => measureById.get(id);
  return {
    measures,
    movements,
    spans: spanning.map(({ element, home }) => ({ element, home, ...reach(element, home, measureOf) })),
    element: (id) => elements.get(id),
    measureOf,
  };
}

/** Elements inside a staff are left out: a <tuplet> can have an @endid too, but never leaves its measure. */
function isSpanning(element: Element): boolean {
  return (element.hasAttribute('endid') || element.hasAttribute('tstamp2')) && !element.closest('staff');
}

function reach(element: Element, home: number, measureOf: ScoreIndex['measureOf']): { startMeasure: number; endMeasure: number } {
  const startId = idReferredTo(element, 'startid');
  const endId = idReferredTo(element, 'endid');
  // @tstamp2 is "2m+3": two measures on, at the third beat; or only "3", in the same measure.
  const measuresOn = Number(/^(\d+)m/.exec(element.getAttribute('tstamp2') ?? '')?.[1] ?? 0);
  return {
    startMeasure: startId ? (measureOf(startId) ?? home) : home,
    endMeasure: endId ? (measureOf(endId) ?? home) : home + measuresOn,
  };
}
