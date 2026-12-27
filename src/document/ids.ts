// Every element of the music has an xml:id, so that what Verovio draws can be traced back to it.
// Elements that come without one get an ephemeral one, which is never saved.

const XML_NS = 'http://www.w3.org/XML/1998/namespace';

/** An element's xml:id, or '' if it has none. */
export function idOf(element: Element): string {
  return element.getAttributeNS(XML_NS, 'id') ?? '';
}

/** The id that a reference such as `startid="#note1"` names, or null if there is no such attribute. */
export function idReferredTo(element: Element, attribute: string): string | null {
  return element.getAttribute(attribute)?.replace(/^#/, '') ?? null;
}

/** Gives every element in `music` that has no id an ephemeral one. */
export function assignEphemeralIds(music: Element): void {
  const elements = [...music.querySelectorAll('*')];
  const taken = new Set(elements.map(idOf));
  let count = 0;
  for (const element of elements) {
    if (idOf(element)) continue;
    let id: string;
    do id = `eph-${element.localName}-${++count}`;
    while (taken.has(id));
    element.setAttributeNS(XML_NS, 'xml:id', id);
  }
}

/** An id that two elements share, or null. */
export function findRepeatedId(root: Element): string | null {
  const seen = new Set<string>();
  for (const element of root.querySelectorAll('*')) {
    const id = idOf(element);
    if (id && seen.has(id)) return id;
    seen.add(id);
  }
  return null;
}
