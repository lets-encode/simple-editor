// Commands: the closed set of operations on the music. Pitch step, duration step, dots,
// accidentals, delete, insert, and undo and redo.
//
// A command knows nothing of tasks. Whether an action is part of the task in force is decided
// before a command is reached.
//
// A FIRST CUT. What a command reads the music through is left out until the first one is built.

import type { Transaction } from '../document/change';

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
  /** Carries the command out. Called only where `refusal` gave null. */
  run(transaction: Transaction, input: CommandInput<Params>): void;
}
