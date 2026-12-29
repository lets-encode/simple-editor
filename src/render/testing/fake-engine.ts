// An engine for tests. It answers only when told to, so that a test can decide what happens between
// a question and its answer.

import type { Engine, LaidOut, LayoutOptions } from '../../engine/types';

interface Call {
  kind: 'layOut' | 'draw';
  options: LayoutOptions;
  /** The measures it is given to lay out, or that are on the page to draw. */
  measures: string[];
  answer(): void;
  fail(): void;
}

export class FakeEngine implements Engine {
  /** Every call so far, answered or not. */
  readonly calls: Call[] = [];
  readonly #waiting: Call[] = [];

  /** `milliseconds`: what laying out one measure takes. */
  constructor(private readonly milliseconds = 10) {}

  get waiting(): readonly Call[] {
    return this.#waiting;
  }

  /** Here `width` is the number of measures in a system, and `height` the number of systems on a page. */
  layOut(mei: string, options: LayoutOptions): Promise<LaidOut> {
    const measures = measuresIn(mei);
    const pages = inGroups(inGroups(measures, options.width), options.height);
    return this.#ask('layOut', options, measures, { pages, milliseconds: measures.length * this.milliseconds });
  }

  /** The "drawing" lists the page's measures. */
  draw(mei: string, page: number, options: LayoutOptions): Promise<string> {
    const measures = measuresIn(mei.split(/<pb\b[^>]*>/)[page - 1] ?? '');
    return this.#ask('draw', options, measures, measures.join(' '));
  }

  close(): void {}

  /** Answers the call that has waited longest, and lets the caller go on. */
  async answerNext(): Promise<void> {
    this.#waiting[0]?.answer();
    await settled();
  }

  async failNext(): Promise<void> {
    this.#waiting[0]?.fail();
    await settled();
  }

  /** Answers until nothing more is asked. */
  async answerAll(): Promise<void> {
    for (let answers = 0; this.#waiting.length > 0; answers++) {
      if (answers > 5000) throw new Error('The engine is asked without end.');
      await this.answerNext();
    }
  }

  #ask<Result>(kind: Call['kind'], options: LayoutOptions, measures: string[], result: Result): Promise<Result> {
    return new Promise((resolve, reject) => {
      const done = () => this.#waiting.splice(this.#waiting.indexOf(call), 1);
      const call: Call = {
        kind,
        options,
        measures,
        answer: () => (done(), resolve(result)),
        fail: () => (done(), reject(new Error('The fake engine failed.'))),
      };
      this.calls.push(call);
      this.#waiting.push(call);
    });
  }
}

/** Until everything that waits on answered promises has run. Browsers slow down repeated timers, but not messages. */
function settled(): Promise<void> {
  const { port1, port2 } = new MessageChannel();
  return new Promise((resolve) => {
    port1.onmessage = () => {
      port1.close();
      resolve();
    };
    port2.postMessage(null);
  });
}

const measuresIn = (mei: string) => [...mei.matchAll(/<measure\b[^>]*\bxml:id="([^"]+)"/g)].map(([, id]) => id ?? '');

function inGroups<Item>(items: Item[], size: number): Item[][] {
  return Array.from({ length: Math.ceil(items.length / size) }, (_, i) => items.slice(i * size, (i + 1) * size));
}
