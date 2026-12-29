// What a page of SVG shows, element by element, so that two drawings of it can be compared.

import type { ScoreIndex } from '../../../document/read';

const SHAPES = 'use, path, polygon, polyline, rect, ellipse, text';
/** Marks where the file has its own breaks, which an extract leaves out. */
const INVISIBLE = ['sb', 'pb'];

/** How often each element is drawn: "note #n12" for one of the document's, "clef" for Verovio's own. */
export type DrawnElements = Map<string, number>;

export function drawnElements(svg: string, index: ScoreIndex): DrawnElements {
  const page = new DOMParser().parseFromString(svg, 'image/svg+xml');
  const drawn: DrawnElements = new Map();
  const tiesSeen = new Set<string>();
  for (const group of page.querySelectorAll('g[class]')) {
    const name = group.getAttribute('class')?.split(' ')[0] ?? '';
    // Verovio leaves an empty group for an element it could not draw.
    if (INVISIBLE.includes(name) || !group.querySelector(SHAPES)) continue;
    if (name === 'tie') {
      // In a whole file, Verovio can draw the same tie twice in the same place.
      const curve = group.querySelector('path')?.getAttribute('d') ?? '';
      if (tiesSeen.has(curve)) continue;
      tiesSeen.add(curve);
    }
    // Verovio gives its own signs random ids, and now and then one is the id of something else in the file.
    const isInDocument = index.element(group.id)?.localName === name;
    const key = isInDocument ? `${name} #${group.id}` : name;
    drawn.set(key, (drawn.get(key) ?? 0) + 1);
  }
  return drawn;
}

/** "- tie" for a tie that `actual` lacks, "+ clef" for a clef too many; each kind once. */
export function differences(expected: DrawnElements, actual: DrawnElements): string[] {
  return [...new Set([...expected.keys(), ...actual.keys()])].flatMap((key) => {
    const surplus = (actual.get(key) ?? 0) - (expected.get(key) ?? 0);
    if (surplus === 0) return [];
    return `${surplus > 0 ? '+' : '-'} ${key}`;
  });
}
