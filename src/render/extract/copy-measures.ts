// Copies a run of measures with everything around them. Sections, endings and readings are cut where
// the run ends. What comes before it leaves only its clefs, keys and meters behind.

import { idOf, type Movement, type ScoreIndex } from '../../document/read';
import { StartingDefinition } from './starting-definition';

const MEI_NS = 'http://www.music-encoding.org/ns/mei';
/** The file's own line and page breaks, and its order of repeats, have no say on screen. */
const NO_SAY = ['sb', 'pb', 'expansion'];

/** A run of measures, both ends included. */
export interface MeasureRange {
  from: number;
  to: number;
}

/** What follows a measure: a new system or a new page. */
export type Break = 'sb' | 'pb';

export interface MeasureCopy {
  dom: XMLDocument;
  /** The copies of the run's first and last measure. */
  firstMeasure: Element;
  lastMeasure: Element;
  /** A copied element, by its id. */
  element(id: string): Element | undefined;
  /** Adds a copy of an element of the document. */
  add(original: Element, parent: Element): Element;
}

export function copyMeasures(source: XMLDocument, index: ScoreIndex, range: MeasureRange, breaks: ReadonlyMap<number, Break>): MeasureCopy {
  const { dom, body } = emptyLike(source);
  for (const movement of index.movements) {
    if (movement.lastMeasure >= range.from && movement.firstMeasure <= range.to) copyMovement(movement, body, index, range, breaks);
  }

  const copies = new Map([...body.querySelectorAll('*')].map((element) => [idOf(element), element]));
  const copyOfMeasure = (measure: number) => {
    const original = index.measures[measure];
    const copy = original && copies.get(idOf(original));
    if (!copy) throw new Error(`Measure ${measure} is missing from its own extract.`);
    return copy;
  };
  return {
    dom,
    firstMeasure: copyOfMeasure(range.from),
    lastMeasure: copyOfMeasure(range.to),
    element: (id) => copies.get(id),
    add(original, parent) {
      const copy = dom.importNode(original, true);
      parent.append(copy);
      for (const element of [copy, ...copy.querySelectorAll('*')]) copies.set(idOf(element), element);
      return copy;
    },
  };
}

/** A document with the source's version and header, and no music yet. */
function emptyLike(source: XMLDocument): { dom: XMLDocument; body: Element } {
  const dom = document.implementation.createDocument(MEI_NS, 'mei');
  const version = source.documentElement.getAttribute('meiversion');
  if (version) dom.documentElement.setAttribute('meiversion', version);
  const header = source.querySelector('meiHead');
  if (header) dom.documentElement.append(dom.importNode(header, true));
  return { dom, body: append(append(dom.documentElement, 'music'), 'body') };
}

function append(parent: Element, name: string): Element {
  const element = parent.ownerDocument.createElementNS(MEI_NS, name);
  parent.append(element);
  return element;
}

function copyMovement(movement: Movement, body: Element, index: ScoreIndex, range: MeasureRange, breaks: ReadonlyMap<number, Break>): void {
  const dom = body.ownerDocument;
  const score = append(append(body, 'mdiv'), 'score');
  // It should come before the first section. Verovio refuses files where it is inside one.
  const originalDefinition = movement.score.querySelector('scoreDef');
  const definition = originalDefinition ? dom.importNode(originalDefinition, true) : dom.createElementNS(MEI_NS, 'scoreDef');
  score.append(definition);
  const starting = new StartingDefinition(definition, index);

  let place: 'before' | 'inside' | 'after' = movement.firstMeasure >= range.from ? 'inside' : 'before';

  /** Returns whether any measure was copied. */
  function copyContents(original: Element, copy: Element): boolean {
    let anyMeasure = false;
    for (const child of original.children) {
      if (place === 'after') break;
      if (child === originalDefinition || NO_SAY.includes(child.localName)) continue;

      if (child.localName === 'measure') {
        const measure = index.measureOf(idOf(child));
        if (measure === undefined) continue; // in a reading that is not drawn
        if (measure < range.from) {
          starting.pass(child);
          continue;
        }
        place = measure < range.to ? 'inside' : 'after';
        copy.append(copyWithoutBreaks(child, dom));
        const following = breaks.get(measure);
        if (following) append(copy, following);
        anyMeasure = true;
      } else if (child.querySelector('measure')) {
        const container = dom.importNode(child, false);
        if (copyContents(child, container)) {
          copy.append(container);
          anyMeasure = true;
        }
      } else if (place === 'inside') {
        copy.append(copyWithoutBreaks(child, dom));
      } else {
        starting.pass(child);
      }
    }
    return anyMeasure;
  }
  copyContents(movement.score, score);
}

function copyWithoutBreaks(original: Element, dom: XMLDocument): Element {
  const copy = dom.importNode(original, true);
  for (const encoded of copy.querySelectorAll('sb, pb')) encoded.remove();
  return copy;
}
