// Finding out where pages begin, a piece of the music at a time. Verovio never sees all of it.

import type { MeiDocument, ScoreIndex } from '../../document/read';
import type { Engine, LayoutOptions, PageSystems } from '../../engine/types';
import { copyMeasures, type MeasureRange } from '../extract/copy-measures';
import type { PageMeasures } from '../extract/extract-page';
import { spellOutRepeatedClefs } from '../extract/repeated-clefs';

export interface PieceOfPages {
  /** The pages the piece fills. None, if it is too short to fill one. */
  pages: PageMeasures[];
  milliseconds: number;
}

/** Lays out `count` measures from `from` on. */
export async function layOutPiece(document: MeiDocument, engine: Engine, options: LayoutOptions, from: number, count: number): Promise<PieceOfPages> {
  const { index } = document;
  const endOfMusic = index.measures.length - 1;
  const to = Math.min(from + count - 1, endOfMusic);
  const { pages, milliseconds } = await engine.layOut(cutPiece(document, { from, to }), options);
  // The last page ends where the piece does, and not because it is full. It does not count, unless the music ends there too.
  const full = to === endOfMusic ? pages : pages.slice(0, -1);
  if (to === endOfMusic && full.length === 0) throw new Error('Verovio laid out no page for the end of the music.');
  return { pages: measuresOf(full, index, from), milliseconds };
}

/**
 * Unlike a page to be drawn, a piece has no measure before it and its slurs are not clipped: that
 * would take up room that the page itself does not have to give.
 */
function cutPiece({ dom, index }: MeiDocument, range: MeasureRange): string {
  const copy = copyMeasures(dom, index, range, new Map());
  spellOutRepeatedClefs(copy, index);
  return new XMLSerializer().serializeToString(copy.dom);
}

/** Each page begins right after the one before it, so no measure can fall between two. */
function measuresOf(pages: PageSystems[], index: ScoreIndex, from: number): PageMeasures[] {
  let firstMeasure = from;
  return pages.map((systems) => {
    const systemEnds = systems.map((ids) => {
      const end = index.measureOf(ids.at(-1) ?? '');
      if (end === undefined) throw new Error('Verovio laid out a measure that the document does not have.');
      return end;
    });
    const page = { firstMeasure, systemEnds };
    firstMeasure = (systemEnds.at(-1) ?? firstMeasure) + 1;
    return page;
  });
}
