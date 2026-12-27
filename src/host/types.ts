// The host seam: where a document comes from, and where it goes.
//
// The editor never saves. A host hands it a document and asks for the text back when it wants
// to keep it. There are two kinds of host: the standalone app's own (a local file, a URL, a
// draft in the browser), and the hosted one, which speaks the editor host protocol to a page
// that frames the editor. The editor's core cannot tell them apart.
//
// For a task that edits, the document is the whole exchange: MEI in, edited MEI out. A task
// that checks hands back a data object beside the MEI, never in it.
//
// A FIRST CUT. The hosted check is the first thing built on it.

import type { HandBackId } from '../profile/types';

/** The part of a file a task is about. `facs` names a page: the span from that `<pb>` to the next. */
export interface Scope {
  facs: string;
}

/** The schema a save must be valid against. */
export interface Schema {
  url: string;
  digest: string;
}

/** What a host hands over to be edited. */
export interface Loaded {
  text: string;
  /** For the person: a file name, a task's title. */
  name: string;
  /** Null: the whole file. */
  scope: Scope | null;
  /** Null: the version the file declares. */
  schema: Schema | null;
  /**
   * The task, as the host sent it: a whole profile, or a shipped profile's name. Not trusted to
   * be either until it is checked. Left out: the user chooses among the shipped tasks, as in the
   * standalone app.
   */
  profile?: unknown;
}

/** The document controls the editor draws. A framing host draws its own, so all are off there. */
export interface HostControls {
  open: boolean;
  save: boolean;
}

/** Names one state of the document, so that "saved" can mean that state and no later one. */
export type TextToken = string;

/**
 * What the user hands back beside the document: a verdict, flags on measures. Which values there
 * are is not settled, so they are not typed yet.
 */
export type HandBack = Partial<Record<HandBackId, unknown>>;

/** Why the editor gives up on a document. */
export interface ExitReason {
  code: string;
  message: string;
  /** True if the fault is the editor's, not the file's. */
  editorFault: boolean;
}

/** What the editor tells its host. */
export type HostReport =
  /** The document is on show. */
  | { type: 'ready' }
  /** The text now differs, or no longer differs, from the last save. */
  | { type: 'dirty'; dirty: boolean }
  /** The user asked for a save (Ctrl/Cmd-S). */
  | { type: 'save' }
  /** What the user hands back has changed. It is reported apart from `dirty`: a check changes no text. */
  | { type: 'hand-back' }
  /** `refused`: the file cannot be opened. `failed`: the task cannot be completed here. */
  | { type: 'exit'; status: 'refused' | 'failed'; reason: ExitReason };

/** What a host may ask of the editor. */
export interface EditorForHost {
  /**
   * The current text, with a summary of the session's changes for a commit message. Until a
   * change has been made, this is the text as it was loaded, byte for byte.
   */
  getText(): Promise<{ text: string; summary?: string; token: TextToken }>;
  /** The state named by this token is saved. Edits made after it was given stay unsaved. */
  markSaved(token: TextToken): void;
  getHandBack(): HandBack;
}

export interface Host {
  readonly controls: HostControls;
  load(): Promise<Loaded>;
  /** Called once, when the editor can answer. */
  attach(editor: EditorForHost): void;
  report(report: HostReport): void;
}
