// Which of several encoded alternatives counts as the music. Verovio draws one and skips the
// others, and what it skips must not be counted here. These are its defaults: if the engine ever
// sets appXPathQuery, choiceXPathQuery or substXPathQuery, this has to follow.

/** The child that is read, for an element whose children are alternatives. */
function chosenChild(alternatives: Element): Element | null {
  const named = (name: string) => [...alternatives.children].find((child) => child.localName === name);
  if (alternatives.localName === 'app') return named('lem') ?? named('rdg') ?? null;
  return alternatives.firstElementChild;
}

function isPassedOver(element: Element): boolean {
  const parent = element.parentElement;
  if (!parent || !['app', 'choice', 'subst'].includes(parent.localName)) return false;
  return element !== chosenChild(parent);
}

/** Whether an element is part of the music as drawn: no alternative around it was passed over. */
export function isRead(element: Element): boolean {
  for (let e: Element | null = element; e; e = e.parentElement) if (isPassedOver(e)) return false;
  return true;
}

/** Everything inside `root` that is read, in document order. */
export function* readElements(root: Element): Generator<Element> {
  const walker = root.ownerDocument.createTreeWalker(root, NodeFilter.SHOW_ELEMENT, (node) =>
    isPassedOver(node as Element) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT,
  );
  while (walker.nextNode()) yield walker.currentNode as Element;
}
