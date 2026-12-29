// The engine: a worker that holds one Verovio toolkit. It is handed MEI and draws it, and knows
// nothing of the document the MEI was cut from.

/** The page a score is laid out for, in CSS pixels, and its zoom. */
export interface LayoutOptions {
  width: number;
  height: number;
  /** Verovio's scale, in percent. */
  scale: number;
}

/** The ids of a system's measures, in order. */
export type SystemMeasures = string[];
/** A page's systems, from the top. */
export type PageSystems = SystemMeasures[];

export interface LaidOut {
  pages: PageSystems[];
  /** What it cost the worker, without the time spent waiting for it. */
  milliseconds: number;
}

/** Every call is answered on its own, in the order asked; one that Verovio cannot carry out rejects. */
export interface Engine {
  /** Breaks the music into systems and pages, as many as it fills. */
  layOut(mei: string, options: LayoutOptions): Promise<LaidOut>;
  /**
   * Draws one page, counted from 1, of music that says itself where its systems and pages end.
   * The drawing is as tall as the music on it, which can be more than the page if a system is.
   */
  draw(mei: string, page: number, options: LayoutOptions): Promise<string>;
  /** Ends the worker. Calls not yet answered reject. */
  close(): void;
}
