// The document's entrance for changing it. Only the commands may import this file.

/**
 * A group of changes that undo takes back as one. Four primitives carry every change to the MEI
 * DOM, and each records how to reverse itself.
 *
 * A FIRST CUT: the first command that edits builds it.
 */
export interface Transaction {
  /** Null removes the attribute. */
  setAttribute(element: Element, name: string, value: string | null): void;
  /** Puts a new element before `before`, or last in `parent` if that is null. */
  insert(element: Element, parent: Element, before: Element | null): void;
  remove(element: Element): void;
  /** Like `insert`, for an element that is already in the document. */
  move(element: Element, parent: Element, before: Element | null): void;
}
