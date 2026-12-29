// How many measures to lay out at a time. A page turn may have to wait for one piece, so a piece is
// sized by the time it takes: 40 measures are quick for a piano and slow for an orchestra.

const AIM_MS = 100;
const FIRST = 16;
const SMALLEST = 4;

export class PieceSize {
  #measures = FIRST;

  get measures(): number {
    return this.#measures;
  }

  /** Learns from a piece. It at most doubles or halves, because music is not equally dense throughout. */
  learn(measures: number, milliseconds: number): void {
    const ideal = (measures * AIM_MS) / Math.max(milliseconds, 1);
    this.#measures = Math.max(Math.round(Math.min(Math.max(ideal, measures / 2), measures * 2)), SMALLEST);
  }
}
