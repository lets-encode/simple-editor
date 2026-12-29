// The first shell: the stage, and plain buttons to turn pages and zoom. The control bar will take
// their place.

import type { MeiDocument } from '../document/read';
import { Stage, type StageSize } from './stage';
import { USUAL_ZOOM, zoomBy } from './zoom';
import './viewer.css';

export interface PageLook extends StageSize {
  scale: number;
}

/** What the viewer asks of whoever finds and draws the pages. The wiring provides it. */
export interface Pages {
  goTo(measure: number): void;
  turn(by: number): void;
  setLayout(look: PageLook): void;
  close(): void;
}

/** What the viewer is told in return. Measures are named by their index in the document. */
export interface PagesEvents {
  onPage(page: { svg: string; firstMeasure: number; lastMeasure: number }): void;
  onFailure(error: unknown): void;
}

export type OpenPages = (look: PageLook, events: PagesEvents) => Pages;

export class Viewer {
  readonly #measureNames: string[];
  readonly #element = document.createElement('div');
  readonly #stage = new Stage(() => this.#layOut());
  readonly #back = button('‹', 'Previous page', () => this.#pages.turn(-1));
  readonly #on = button('›', 'Next page', () => this.#pages.turn(1));
  readonly #smaller = button('−', 'Smaller', () => this.#zoom(-1));
  readonly #larger = button('+', 'Larger', () => this.#zoom(1));
  readonly #where = document.createElement('p');
  readonly #slider = document.createElement('input');
  #isSliding = false;
  #scale = USUAL_ZOOM;
  readonly #pages: Pages;

  constructor(container: HTMLElement, { index }: MeiDocument, openPages: OpenPages, onClose: () => void) {
    this.#measureNames = index.measures.map((measure, i) => measure.getAttribute('n') ?? `${i + 1}`);

    this.#where.className = 'where';
    this.#where.setAttribute('role', 'status');
    this.#setUpSlider();
    const controls = document.createElement('div');
    controls.className = 'controls';
    controls.append(button('Scores', 'Back to the scores', onClose), this.#back, this.#where, this.#on, this.#smaller, this.#larger);
    this.#element.className = 'viewer';
    this.#element.append(this.#stage.element, this.#slider, controls);
    container.append(this.#element);
    window.addEventListener('keydown', this.#onKey);

    this.#pages = openPages(this.#look, {
      onPage: ({ svg, firstMeasure, lastMeasure }) => {
        const where = this.#nameOf(firstMeasure, lastMeasure);
        this.#stage.show(svg, `Score, ${where}`);
        this.#where.textContent = where;
        this.#back.disabled = firstMeasure === 0;
        this.#on.disabled = lastMeasure === this.#measureNames.length - 1;
        // Not under the finger that moves it.
        if (!this.#isSliding) this.#slider.value = `${firstMeasure}`;
      },
      onFailure: (error) => {
        console.error(error);
        this.#where.textContent = 'This page cannot be shown.';
      },
    });
  }

  destroy(): void {
    window.removeEventListener('keydown', this.#onKey);
    this.#pages.close();
    this.#stage.destroy();
    this.#element.remove();
  }

  get #look(): PageLook {
    return { ...this.#stage.size, scale: this.#scale };
  }

  #layOut(): void {
    const look = this.#look;
    if (look.width > 0 && look.height > 0) this.#pages.setLayout(look);
  }

  #zoom(by: 1 | -1): void {
    const scale = zoomBy(this.#scale, by);
    if (scale === null) return;
    this.#scale = scale;
    this.#smaller.disabled = zoomBy(scale, -1) === null;
    this.#larger.disabled = zoomBy(scale, 1) === null;
    this.#layOut();
  }

  /** Shows how far into the music the page is, and jumps. */
  #setUpSlider(): void {
    this.#slider.type = 'range';
    this.#slider.className = 'position';
    this.#slider.max = `${this.#measureNames.length - 1}`;
    this.#slider.value = '0';
    this.#slider.setAttribute('aria-label', 'Go to measure');
    this.#slider.addEventListener('input', () => {
      this.#isSliding = true;
      this.#pages.goTo(Number(this.#slider.value));
    });
    this.#slider.addEventListener('change', () => {
      this.#isSliding = false;
    });
  }

  #nameOf(firstMeasure: number, lastMeasure: number): string {
    const [first, last] = [this.#measureNames[firstMeasure], this.#measureNames[lastMeasure]];
    return firstMeasure === lastMeasure ? `Measure\n${first}` : `Measures\n${first}–${last}`;
  }

  readonly #onKey = (event: KeyboardEvent): void => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const onSlider = event.target === this.#slider;
    const act = {
      PageDown: () => this.#pages.turn(1),
      PageUp: () => this.#pages.turn(-1),
      // On the slider, the arrow keys go from measure to measure.
      ArrowRight: onSlider ? undefined : () => this.#pages.turn(1),
      ArrowLeft: onSlider ? undefined : () => this.#pages.turn(-1),
      '+': () => this.#zoom(1),
      '=': () => this.#zoom(1),
      '-': () => this.#zoom(-1),
    }[event.key];
    if (!act) return;
    event.preventDefault();
    act();
  };
}

function button(text: string, label: string, onClick: () => void): HTMLButtonElement {
  const element = document.createElement('button');
  element.type = 'button';
  element.textContent = text;
  element.setAttribute('aria-label', label);
  element.addEventListener('click', onClick);
  return element;
}
