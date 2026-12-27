// From a file's text to a document, or to the reason why the editor cannot open it.

import { assignEphemeralIds, findRepeatedId } from './ids';
import { MeiDocument } from './mei-document';

const MEI_NS = 'http://www.music-encoding.org/ns/mei';

export interface LoadRefusal {
  code: 'not-xml' | 'doctype' | 'not-mei' | 'repeated-id' | 'notation' | 'no-measures';
  /** For the person who opened the file, who need not know what MEI is. */
  message: string;
}

export type LoadResult = { ok: true; document: MeiDocument } | { ok: false; refusal: LoadRefusal };

export function loadMei(text: string): LoadResult {
  const dom = new DOMParser().parseFromString(text, 'application/xml');
  const refusal = refusalOf(dom);
  if (refusal) return { ok: false, refusal };

  for (const music of dom.querySelectorAll('mei > music')) assignEphemeralIds(music);
  const document = new MeiDocument(text, dom);
  if (document.index.measures.length === 0) {
    return { ok: false, refusal: { code: 'no-measures', message: 'This score has no measures yet, so there is nothing to show.' } };
  }
  return { ok: true, document };
}

function refusalOf(dom: XMLDocument): LoadRefusal | null {
  if (dom.querySelector('parsererror')) {
    return { code: 'not-xml', message: 'This file is damaged or is not a score.' };
  }
  if (dom.doctype) {
    return { code: 'doctype', message: 'This file starts with a DOCTYPE, which the editor does not accept.' };
  }
  const root = dom.documentElement;
  if (root.localName !== 'mei' || root.namespaceURI !== MEI_NS) {
    return { code: 'not-mei', message: 'This file is not an MEI score.' };
  }
  if (findRepeatedId(root)) {
    return { code: 'repeated-id', message: 'Two parts of this score carry the same name, so edits could end up in the wrong place.' };
  }
  const notations = [...dom.querySelectorAll('music staffDef[notationtype]')].map((staff) => staff.getAttribute('notationtype'));
  if (notations.some((notation) => notation !== 'cmn')) {
    return { code: 'notation', message: 'This score uses a kind of notation the editor cannot show yet, such as tablature, mensural notation or neumes.' };
  }
  return null;
}
