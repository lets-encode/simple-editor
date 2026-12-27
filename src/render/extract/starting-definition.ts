// The clefs, keys and meters in force where an extract starts. The movement opens with a <scoreDef>;
// each measure that is passed over on the way to the extract may change it.
//
// After mei-friend's foldIntoScoreDef() (app/static/lib/speed.js, at 61d44152), AGPL-3.0 like this
// repository. https://github.com/mei-friend/mei-friend

import { idReferredTo, isRead, type ScoreIndex } from '../../document/read';

const XML_NS = 'http://www.w3.org/XML/1998/namespace';

/** A clef, key or meter can be written as an element, or as attributes of a definition. */
interface Sign {
  elements: string[];
  /** What the names of its attributes start with. */
  attributes: string[];
}
const CLEF: Sign = { elements: ['clef'], attributes: ['clef.'] };
const KEY: Sign = { elements: ['keySig'], attributes: ['keysig', 'key.sig'] };
const METER: Sign = { elements: ['meterSig', 'meterSigGrp'], attributes: ['meter.'] };
const SIGNS = [CLEF, KEY, METER];

const CHANGES = ['scoreDef', 'staffDef', ...SIGNS.flatMap((sign) => sign.elements)].join(', ');
/** Attributes that only make sense where the original stands. */
const TIED_TO_PLACE = ['facs', 'sameas', 'tstamp', 'staff', 'layer', 'cautionary'];

export class StartingDefinition {
  readonly #index: ScoreIndex;
  readonly #staffs: Element[];

  constructor(scoreDef: Element, index: ScoreIndex) {
    this.#index = index;
    this.#staffs = [...scoreDef.querySelectorAll('staffDef')];
  }

  /** Takes over what an element from before the extract changes, itself or anywhere inside it. */
  pass(element: Element): void {
    const changes = [...element.querySelectorAll(CHANGES)];
    if (element.matches(CHANGES)) changes.unshift(element);
    for (const change of changes) if (isRead(change)) this.#apply(change);
  }

  #apply(change: Element): void {
    if (change.localName === 'scoreDef') {
      for (const staff of this.#staffs) takeOverDefinition(staff, change);
    } else if (change.localName === 'staffDef') {
      for (const staff of this.#numbered(change)) takeOverDefinition(staff, change);
    } else if (!change.parentElement?.closest('scoreDef, staffDef, meterSigGrp')) {
      // Signs inside a definition were taken over with it, above.
      this.#takeOverSign(change);
    }
  }

  /** A sign among the notes changes the staff it stands in. */
  #takeOverSign(element: Element): void {
    // A clef may only say that it is the same as another one.
    const repeated = idReferredTo(element, 'sameas');
    const source = repeated ? this.#index.element(repeated) : element;
    const sign = SIGNS.find(({ elements }) => elements.includes(element.localName));
    const around = element.closest('staff');
    if (!source || !sign || !around) return;
    for (const staff of this.#numbered(around)) replace(staff, sign, [source], []);
  }

  /** The starting <staffDef>s for the staff that `element` belongs to. */
  #numbered(element: Element): Element[] {
    return this.#staffs.filter((staff) => staff.getAttribute('n') === element.getAttribute('n'));
  }
}

/** Takes over each sign that a <scoreDef> or <staffDef> sets, and leaves the others as they are. */
function takeOverDefinition(staff: Element, definition: Element): void {
  for (const sign of SIGNS) {
    const elements = [...definition.children].filter((child) => sign.elements.includes(child.localName));
    const attributes = attributesOf(definition, sign);
    if (elements.length > 0 || attributes.length > 0) replace(staff, sign, elements, attributes);
  }
}

function replace(staff: Element, sign: Sign, elements: Element[], attributes: Attr[]): void {
  for (const child of [...staff.children]) if (sign.elements.includes(child.localName)) child.remove();
  for (const { name } of attributesOf(staff, sign)) staff.removeAttribute(name);
  staff.append(...elements.map(copyOfState));
  for (const { name, value } of attributes) staff.setAttribute(name, value);
}

function attributesOf(element: Element, sign: Sign): Attr[] {
  return [...element.attributes].filter(({ name }) => sign.attributes.some((start) => name.startsWith(start)));
}

function copyOfState(element: Element): Element {
  const copy = element.cloneNode(true) as Element;
  for (const part of [copy, ...copy.querySelectorAll('*')]) {
    part.removeAttributeNS(XML_NS, 'id');
    for (const name of TIED_TO_PLACE) part.removeAttribute(name);
  }
  return copy;
}
