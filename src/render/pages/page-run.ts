import { lastMeasureOf, type PageMeasures } from '../extract/extract-page';

/** Pages that follow one another without a gap, from a given measure on. It grows at its end. */
export class PageRun {
  readonly #pages: PageMeasures[] = [];
  /** How many times the piece after it was too short to fill a page. */
  #tooShort = 0;

  constructor(readonly firstMeasure: number) {}

  /** The measure that the next page to be found begins with. */
  get nextMeasure(): number {
    const last = this.#pages.at(-1);
    return last ? lastMeasureOf(last) + 1 : this.firstMeasure;
  }

  /** Adds what a piece from `nextMeasure` on has filled, which may be nothing. */
  add(pages: PageMeasures[]): void {
    this.#pages.push(...pages);
    this.#tooShort = pages.length > 0 ? 0 : this.#tooShort + 1;
  }

  /** How long the next piece has to be: `usual`, or more where that did not fill a page. */
  pieceLength(usual: number): number {
    return usual * 2 ** this.#tooShort;
  }

  beginningWith(measure: number): PageMeasures | undefined {
    return this.#pages.find((page) => page.firstMeasure === measure);
  }

  endingWith(measure: number): PageMeasures | undefined {
    return this.#pages.find((page) => lastMeasureOf(page) === measure);
  }

  holding(measure: number): PageMeasures | undefined {
    return this.#pages.find((page) => page.firstMeasure <= measure && lastMeasureOf(page) >= measure);
  }
}
