// The engine: a worker that holds the one Verovio toolkit, and with it the document.
//
// Everything here is asynchronous, because Verovio never runs on the main thread. Each reply
// says which revision of the document it shows, so that a reply overtaken by a newer one can be
// dropped.
//
// Two interfaces, because two kinds of caller exist. What draws and what reads (the render
// controller, the mirror) get `EngineView`. Only the commands get `Engine`, which can also
// change the document.
//
// A FIRST CUT. The viewer builds `EngineView`; editing builds the rest, and settles there how
// the steps of a scrub are shown and committed.

import type { EditorAction } from 'verovio';

/** A change to the document, in Verovio's own vocabulary. Commit, undo and redo are the engine's, below. */
export type EditAction = Exclude<EditorAction, { action: 'commit' | 'undo' | 'redo' }>;

/** The page a score is laid out for, in CSS pixels, and its zoom. */
export interface LayoutOptions {
  width: number;
  height: number;
  /** Verovio's scale, in percent. */
  scale: number;
}

/** Counts every change to the document, undo and redo included. */
export type Revision = number;

export type LoadResult =
  | { ok: true; pages: number; revision: Revision }
  /** The file is refused; `reason` is for the person who opened it. */
  | { ok: false; reason: string };

export interface RenderedPage {
  page: number;
  svg: string;
  revision: Revision;
}

export interface EngineStatus {
  revision: Revision;
  pages: number;
  canUndo: boolean;
  canRedo: boolean;
  /** An edit has changed what a full layout would give, and none has run since. */
  layoutStale: boolean;
}

/** What draws and what reads may ask of the engine. */
export interface EngineView {
  /** Lays the document out afresh, for a new page size or zoom. */
  layout(options: LayoutOptions): Promise<{ pages: number; revision: Revision }>;
  /** Pages count from 1. */
  renderPage(page: number): Promise<RenderedPage>;
  /** The page an element is on, or 0 if it is on none. */
  pageOf(id: string): Promise<number>;
  /** The document as MEI. This is what a save hands over. */
  exportMei(): Promise<{ text: string; revision: Revision }>;
  status(): Promise<EngineStatus>;
}

export interface EditResult {
  /** False if Verovio refused an action; the document is then as it was. */
  ok: boolean;
  revision: Revision;
}

/** The whole engine. Only the commands change the document. */
export interface Engine extends EngineView {
  load(text: string, options: LayoutOptions): Promise<LoadResult>;
  /**
   * Applies the actions, in order. Committed, they become one step of the undo history.
   * Uncommitted edits join the next commit's step.
   */
  edit(actions: readonly EditAction[], how: { commit: boolean }): Promise<EditResult>;
  /** Closes the uncommitted edits into one step of the undo history. */
  commit(): Promise<EditResult>;
  undo(): Promise<EditResult>;
  redo(): Promise<EditResult>;
}
