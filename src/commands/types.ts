// Commands: the closed set of operations on the music. Pitch step, duration step, dots,
// accidentals, delete, insert, and undo and redo.
//
// This module is the one place that builds Verovio edit actions, so a change in Verovio's API
// touches nothing else. Two rules hold for every command:
//
// - A command never passes on a value it did not make. Verovio checks nothing: an attribute set
//   to a value it does not know is deleted, and the edit reports success. So every value in an
//   action comes from the command's own closed vocabulary (durations, pitch names, accidentals),
//   never from a string that arrived from outside.
// - A command knows nothing of tasks. Whether an action is part of the task in force is decided
//   before a command is reached.
//
// A FIRST CUT, and deliberately small. Two things are left out until they are built: what a
// command reads the music through, and how the steps of a scrub are shown and committed.

import type { EditAction } from '../engine/types';

/** What a command is asked to work on. Fields are added here, not as further arguments. */
export interface CommandInput<Params> {
  /** The ids of the elements addressed, in score order. */
  targets: readonly string[];
  params: Params;
}

/** Why a command cannot run here. */
export interface CommandRefusal {
  /** Stable, for tests and logs: `out-of-scope`, `not-a-note`. */
  code: string;
  /** For the person: shown where the command was asked for. */
  message: string;
}

export interface Command<Params = void> {
  /** `pitch.step`, `duration.step`. */
  readonly id: string;
  /**
   * The precondition: why the command cannot run on these elements, or null if it can. A refusal
   * also disables the command's button, so this is asked often and must be cheap.
   */
  refusal(input: CommandInput<Params>): CommandRefusal | null;
  /** The edit actions that carry the command out. Asked only where `refusal` gave null. */
  actions(input: CommandInput<Params>): EditAction[];
}
