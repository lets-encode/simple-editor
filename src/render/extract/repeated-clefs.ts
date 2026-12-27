import { idOf, idReferredTo, type ScoreIndex } from '../../document/read';
import type { MeasureCopy } from './copy-measures';

/**
 * A clef may only say that it is the same as another one (@sameas). Verovio draws it only if that
 * one comes first, so where it comes later or was left out, the clef has to say itself what it is.
 */
export function spellOutRepeatedClefs(copy: MeasureCopy, index: ScoreIndex): void {
  for (const clef of copy.dom.querySelectorAll('music clef[sameas]')) {
    const originalId = idReferredTo(clef, 'sameas') ?? '';
    const original = index.element(originalId);
    if (!original) continue;
    const comesLater = (index.measureOf(originalId) ?? 0) > (index.measureOf(idOf(clef)) ?? 0);
    if (copy.element(originalId) && !comesLater) continue;

    clef.removeAttribute('sameas');
    for (const { name, value } of original.attributes) {
      if (name !== 'xml:id' && !clef.hasAttribute(name)) clef.setAttribute(name, value);
    }
  }
}
