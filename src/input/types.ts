// From fingers to actions: what the recogniser emits, and the table that binds it.
//
//   recogniser ──► gesture event ──► binding table ──► action + params
//                                    per mode, data
//
// The recogniser knows nothing of modes or of MEI. Keys and the control bar's buttons are inputs
// to the binding table like gestures, so a button never calls an operation directly.
//
// A FIRST CUT, written from the prototype's recogniser before it is ported. The port, tested
// against pointer traces recorded on a phone, will adjust it.

export type Direction = 'left' | 'right' | 'up' | 'down';
export type Axis = 'h' | 'v';
/** Which of two fingers, by where it touched down. */
export type Side = 'left' | 'right';

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * What the recogniser emits. One finger navigates and selects; two fingers edit.
 * Coordinates and distances are CSS pixels of the element the recogniser listens on.
 */
export type GestureEvent =
  /** A touch that did not move. */
  | { kind: 'tap'; fingers: 1; x: number; y: number }
  /** A quick stroke: one step. `long` marks the fast, long flick (two fingers: the bigger jump). */
  | { kind: 'flick'; fingers: 1 | 2; direction: Direction; long: boolean }
  /**
   * A slow slide: one step per stretch of travel, and sliding back walks back. `steps` is signed
   * (negative: leftwards or upwards) and counted from where the segment began. A `turn` starts a
   * new segment along the other axis.
   */
  | { kind: 'scrub'; fingers: 1 | 2; phase: 'start' | 'step' | 'turn' | 'end' | 'cancel'; axis: Axis; steps: number }
  /** Press and hold still, then drag: a box. */
  | { kind: 'box'; fingers: 1; phase: 'move' | 'end' | 'cancel'; rect: Rect }
  /** One finger holds still while the other slides sideways. `out` is the mover's travel away from the still finger. */
  | { kind: 'side'; fingers: 2; phase: 'start' | 'move' | 'end'; mover: Side; out: number }
  /** Two fingers held still, one lifted; each tap while the other stays down counts. */
  | { kind: 'hold-tap'; fingers: 2; phase: 'armed' | 'tap' | 'end' };

/**
 * An input to the binding table, by name:
 *
 *   one.tap  one.flick.left  one.scrub.h  one.box
 *   two.flick.up  two.flick.up.long  two.scrub.v  two.side.left  two.hold-tap
 *   key.Alt+ArrowUp
 *   button.note.pitch-up
 */
export type InputName = `one.${string}` | `two.${string}` | `key.${string}` | `button.${string}`;

/**
 * How an action takes its input. A one-shot action runs once (a flick, a key, a button). A
 * stepped action takes a signed whole number, and can be bound to a scrub as well.
 */
export type ActionInput = 'one-shot' | 'stepped';

/** What the table's checker needs to know of an action. The actions themselves are declared elsewhere. */
export interface ActionShape {
  id: string;
  accepts: ActionInput;
}

/** One line of the table: this input runs that action. */
export interface Binding {
  input: InputName;
  action: string;
  /** Fixed parameters for the action: `{ delta: 1 }`. */
  params?: Readonly<Record<string, string | number | boolean>>;
}

/**
 * The binding table: data, per mode. What a gesture means in a mode is the table's to say, and
 * nothing else's.
 */
export interface BindingTable<Mode extends string = string> {
  /** Bound in every mode: navigation, selection, undo and redo, the view. */
  always: readonly Binding[];
  modes: Readonly<Record<Mode, readonly Binding[]>>;
}
