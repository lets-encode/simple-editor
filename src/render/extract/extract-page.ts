// One page of the document, cut out for Verovio to draw.
//
// Verovio gets the page with one real measure on either side, each on a page of its own that is never
// shown. So a tie, slur or hairpin that crosses the page's edge has both its ends to hold on to.

import type { MeiDocument } from '../../document/read';
import { clipSpans } from './clip-spans';
import { type Break, copyMeasures } from './copy-measures';
import { spellOutRepeatedClefs } from './repeated-clefs';

/** Which measures a page shows. Measures are named by their index in the document. */
export interface PageMeasures {
  firstMeasure: number;
  /** The last measure of each of the page's systems. */
  systemEnds: readonly number[];
}

export function lastMeasureOf({ firstMeasure, systemEnds }: PageMeasures): number {
  return systemEnds.at(-1) ?? firstMeasure;
}

export interface PageExtract {
  mei: string;
  /** Which page of `mei` is the one asked for, counted from 1. */
  page: number;
}

export function extractPage({ dom, index }: MeiDocument, page: PageMeasures): PageExtract {
  const { firstMeasure, systemEnds } = page;
  const lastMeasure = lastMeasureOf(page);
  const range = {
    from: Math.max(firstMeasure - 1, 0),
    to: Math.min(lastMeasure + 1, index.measures.length - 1),
  };
  const hasMeasureBefore = range.from < firstMeasure;
  const breaks = new Map<number, Break>(systemEnds.map((measure) => [measure, 'sb']));
  breaks.set(lastMeasure, 'pb');
  if (hasMeasureBefore) breaks.set(range.from, 'pb');
  breaks.delete(index.measures.length - 1); // nothing follows the last measure of all

  const copy = copyMeasures(dom, index, range, breaks);
  clipSpans(copy, index, range);
  spellOutRepeatedClefs(copy, index);
  return { mei: new XMLSerializer().serializeToString(copy.dom), page: hasMeasureBefore ? 2 : 1 };
}
