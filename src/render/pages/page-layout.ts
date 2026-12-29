// Where pages begin, at one page size and zoom.
//
// They are worked out from the start of the music on. Whoever jumps ahead of that does not wait: a
// second run of pages begins right there. The two need not agree on where pages begin, so a page
// from one can share measures with a page from the other. Turning on never skips or repeats any:
// the next page begins right after the page on show.

import type { MeiDocument } from '../../document/read';
import type { Engine, LayoutOptions } from '../../engine/types';
import { lastMeasureOf, type PageMeasures } from '../extract/extract-page';
import { layOutPiece } from './lay-out-piece';
import { PageRun } from './page-run';
import { PieceSize } from './piece-size';

/** A page to look for: by a measure on it, the one it begins with, or, going back, the one it should end with. */
export type PageWanted = { holding: number } | { beginningWith: number } | { endingWith: number };

export function measureWanted(wanted: PageWanted): number {
  if ('holding' in wanted) return wanted.holding;
  return 'beginningWith' in wanted ? wanted.beginningWith : wanted.endingWith;
}

export class PageLayout {
  readonly #endOfMusic: number;
  readonly #fromStart = new PageRun(0);
  #fromJump: PageRun | null = null;
  readonly #pieceSize = new PieceSize();
  /** How many measures the page found last has. */
  #usualPage = 1;

  constructor(
    readonly document: MeiDocument,
    readonly engine: Engine,
    readonly options: LayoutOptions,
  ) {
    this.#endOfMusic = document.index.measures.length - 1;
  }

  /** Whether all pages from the start of the music are known. */
  get isComplete(): boolean {
    return this.#fromStart.nextMeasure > this.#endOfMusic;
  }

  /** The page, if it is known by now. */
  find(wanted: PageWanted): PageMeasures | undefined {
    const inEither = (look: (run: PageRun) => PageMeasures | undefined) => look(this.#fromStart) ?? (this.#fromJump ? look(this.#fromJump) : undefined);
    if ('holding' in wanted) return inEither((run) => run.holding(wanted.holding));
    if ('beginningWith' in wanted) return inEither((run) => run.beginningWith(wanted.beginningWith));
    const measure = wanted.endingWith;
    return inEither((run) => run.endingWith(measure)) ?? inEither((run) => run.holding(measure));
  }

  /** Lays out one piece on the way to a page that is not known yet. It can take several. */
  async workTowards(wanted: PageWanted): Promise<void> {
    await this.#extend(this.#runLeadingTo(wanted));
  }

  /** Lays out the next piece from the start of the music. */
  async workOn(): Promise<void> {
    await this.#extend(this.#fromStart);
  }

  #runLeadingTo(wanted: PageWanted): PageRun {
    const measure = measureWanted(wanted);
    const near = Math.max(this.#pieceSize.measures, this.#usualPage);
    const isNear = ({ nextMeasure }: PageRun) =>
      'beginningWith' in wanted ? nextMeasure === measure : nextMeasure <= measure && measure < nextMeasure + near;
    if (isNear(this.#fromStart)) return this.#fromStart;
    if (this.#fromJump && isNear(this.#fromJump)) return this.#fromJump;
    // Going back, begin about a page earlier.
    this.#fromJump = new PageRun('endingWith' in wanted ? Math.max(measure + 1 - this.#usualPage, 0) : measure);
    return this.#fromJump;
  }

  async #extend(run: PageRun): Promise<void> {
    const count = Math.min(run.pieceLength(this.#pieceSize.measures), this.#endOfMusic + 1 - run.nextMeasure);
    const { pages, milliseconds } = await layOutPiece(this.document, this.engine, this.options, run.nextMeasure, count);
    this.#pieceSize.learn(count, milliseconds);
    run.add(pages);
    const last = pages.at(-1);
    if (last) this.#usualPage = lastMeasureOf(last) + 1 - last.firstMeasure;
  }
}
