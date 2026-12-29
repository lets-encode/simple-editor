// The page on show, and all the work the worker is given.
//
// The worker is asked for one thing at a time, and what comes next is decided only when the answer is
// in: first the page the user wants, then the page after it, then the rest of the music. So a page
// turn waits for one piece of layout at most, and of several turns made meanwhile only the last is drawn.
//
// A new size or zoom starts a new layout. An answer that was asked for the old one still arrives, and
// finds nobody who looks at it.

import type { MeiDocument } from '../document/read';
import type { Engine, LayoutOptions } from '../engine/types';
import { extractPage, lastMeasureOf, type PageMeasures } from './extract/extract-page';
import { measureWanted, PageLayout, type PageWanted } from './pages/page-layout';

export interface PageOnShow {
  svg: string;
  /** Measures by their index in the document. */
  firstMeasure: number;
  lastMeasure: number;
}

export interface PagerEvents {
  onPage(page: PageOnShow): void;
  /** A page the user asked for cannot be shown. The one on show stays. */
  onFailure(error: unknown): void;
}

export class Pager {
  readonly #document: MeiDocument;
  readonly #engine: Engine;
  readonly #events: PagerEvents;

  #layout: PageLayout;
  /** What to look for: a page asked for that is not known yet. */
  #wanted: PageWanted | null = { holding: 0 };
  /** How many pages to turn from there, or back if negative. */
  #turns = 0;
  /** The page to show. It is drawn once `#wanted` is found and `#turns` are made. */
  #page: PageMeasures | null = null;
  /** The page on show. Null once it is out of date. */
  #drawn: PageMeasures | null = null;
  /** The measure that stays on show when the size or zoom changes. */
  #place = 0;
  /** After an error, only what the user asks for is worked on. */
  #backgroundStopped = false;
  #isWorking = false;
  #isClosed = false;

  constructor(document: MeiDocument, engine: Engine, options: LayoutOptions, events: PagerEvents) {
    this.#document = document;
    this.#engine = engine;
    this.#events = events;
    this.#layout = new PageLayout(document, engine, options);
    void this.#work();
  }

  /** Shows the page that a measure is on. */
  goTo(measure: number): void {
    this.#want({ holding: Math.min(Math.max(measure, 0), this.#endOfMusic) });
    this.#turns = 0;
    void this.#work();
  }

  /** Turns `by` pages on, or back if it is negative. */
  turn(by: number): void {
    // Nothing to turn from, after a failure: look for the place again.
    if (!this.#page && !this.#wanted) this.#want({ holding: this.#place });
    this.#turns += by;
    void this.#work();
  }

  /** Lays the music out anew, and keeps the user's place in it. */
  setLayout(options: LayoutOptions): void {
    const { width, height, scale } = this.#layout.options;
    if (options.width === width && options.height === height && options.scale === scale) return;
    this.#layout = new PageLayout(this.#document, this.#engine, options);
    this.#wanted = { holding: this.#place };
    this.#page = null;
    this.#drawn = null;
    this.#backgroundStopped = false;
    void this.#work();
  }

  close(): void {
    this.#isClosed = true;
  }

  get #endOfMusic(): number {
    return this.#document.index.measures.length - 1;
  }

  #want(wanted: PageWanted): void {
    this.#wanted = wanted;
    this.#place = measureWanted(wanted);
  }

  async #work(): Promise<void> {
    if (this.#isWorking) return;
    this.#isWorking = true;
    for (let task = this.#nextTask(); task; task = this.#nextTask()) await task;
    this.#isWorking = false;
  }

  /** Starts what is most urgent, or returns null if there is nothing left to do. */
  #nextTask(): Promise<void> | null {
    if (this.#isClosed) return null;
    this.#settle();
    if (this.#wanted) return this.#lookFor(this.#wanted);
    if (this.#page && this.#page !== this.#drawn) return this.#draw(this.#page);
    if (this.#backgroundStopped) return null;

    const following = this.#page ? lastMeasureOf(this.#page) + 1 : 0;
    if (following <= this.#endOfMusic && !this.#layout.find({ beginningWith: following })) {
      return this.#inBackground(this.#layout.workTowards({ beginningWith: following }));
    }
    return this.#layout.isComplete ? null : this.#inBackground(this.#layout.workOn());
  }

  /** Finds the wanted page and makes the turns, as far as pages are known. */
  #settle(): void {
    for (;;) {
      if (this.#wanted) {
        const found = this.#layout.find(this.#wanted);
        if (!found) return;
        // After a turn the place is the top of the page; otherwise it is the measure asked for.
        if (!('holding' in this.#wanted)) this.#place = found.firstMeasure;
        this.#page = found;
        this.#wanted = null;
      }
      if (this.#turns === 0 || !this.#page) return;
      const next = this.#turns > 0 ? lastMeasureOf(this.#page) + 1 : this.#page.firstMeasure - 1;
      if (next < 0 || next > this.#endOfMusic) {
        this.#turns = 0;
        return;
      }
      this.#want(this.#turns > 0 ? { beginningWith: next } : { endingWith: next });
      this.#turns -= Math.sign(this.#turns);
    }
  }

  async #lookFor(wanted: PageWanted): Promise<void> {
    const layout = this.#layout;
    try {
      await layout.workTowards(wanted);
    } catch (error) {
      if (layout === this.#layout && wanted === this.#wanted) this.#giveUp(error);
      return;
    }
    if (layout !== this.#layout || !this.#wanted || wanted === this.#wanted) return;
    // The user has moved on, as when dragging. Without a look at what was found on the way, a drag
    // that is faster than the layout would show nothing until it ends.
    const onTheWay = layout.find(wanted);
    if (onTheWay && !layout.find(this.#wanted)) await this.#draw(onTheWay);
  }

  async #draw(page: PageMeasures): Promise<void> {
    const layout = this.#layout;
    try {
      const extract = extractPage(this.#document, page);
      const svg = await this.#engine.draw(extract.mei, extract.page, layout.options);
      if (this.#isClosed || layout !== this.#layout) return;
      this.#drawn = page;
      this.#events.onPage({ svg, firstMeasure: page.firstMeasure, lastMeasure: lastMeasureOf(page) });
    } catch (error) {
      if (layout !== this.#layout) return;
      this.#drawn = page; // not again
      // If the user has moved on, nobody waits for this page any more.
      if (page === this.#page && !this.#wanted) this.#giveUp(error);
    }
  }

  /** The user can still turn on or back from here. */
  #giveUp(error: unknown): void {
    this.#wanted = null;
    this.#turns = 0;
    if (this.#page) this.#place = this.#page.firstMeasure;
    if (!this.#isClosed) this.#events.onFailure(error);
  }

  async #inBackground(work: Promise<void>): Promise<void> {
    const layout = this.#layout;
    try {
      await work;
    } catch (error) {
      if (this.#isClosed || layout !== this.#layout) return;
      console.error('The background layout stopped.', error);
      this.#backgroundStopped = true;
    }
  }
}
