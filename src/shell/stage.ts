// The area the score is shown in, and the one owner of its size.

/** In CSS pixels. */
export interface StageSize {
  width: number;
  height: number;
}

/** Turning a phone changes the size several times in a row. Only the last one counts. */
const SETTLED_MS = 150;

export class Stage {
  readonly element = document.createElement('div');
  readonly #observer: ResizeObserver;
  #timer: ReturnType<typeof setTimeout> | undefined;

  constructor(onNewSize: () => void) {
    this.element.className = 'stage';
    this.element.tabIndex = 0;
    this.element.setAttribute('role', 'img');
    this.element.setAttribute('aria-label', 'Score');
    this.#observer = new ResizeObserver(() => {
      clearTimeout(this.#timer);
      this.#timer = setTimeout(onNewSize, SETTLED_MS);
    });
    this.#observer.observe(this.element, { box: 'border-box' });
  }

  /** With the room a scroll bar takes, which must not lead to a new layout by coming or going. */
  get size(): StageSize {
    return { width: this.element.offsetWidth, height: this.element.offsetHeight };
  }

  /** Shows a page from its top. It can be taller than the stage, if a single system is. */
  show(svg: string, label: string): void {
    this.element.innerHTML = svg;
    this.element.scrollTop = 0;
    this.element.setAttribute('aria-label', label);
  }

  destroy(): void {
    clearTimeout(this.#timer);
    this.#observer.disconnect();
  }
}
