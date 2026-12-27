import { indexScore, type ScoreIndex } from './score-index';
import { buildTimeline, type Timeline } from './timeline';

/** A piece of music, open in the editor. The MEI DOM is the document; the rest is read from it. */
export class MeiDocument {
  readonly index: ScoreIndex;
  #timeline: Timeline | null = null;

  constructor(
    /** The file as it was loaded, byte for byte. */
    readonly text: string,
    readonly dom: XMLDocument,
  ) {
    this.index = indexScore(dom);
  }

  /** Built when first asked for: opening a long score does not wait for it. */
  get timeline(): Timeline {
    return (this.#timeline ??= buildTimeline(this.index));
  }
}
