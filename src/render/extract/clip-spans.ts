// Slurs, hairpins, trill lines and the like that reach past an extract's ends. They are pulled in to
// its first and last measure, which are not shown, so that on the page they run on to its edge.

import { idOf, idReferredTo, type ScoreIndex, type Span } from '../../document/read';
import type { MeasureCopy, MeasureRange } from './copy-measures';

export function clipSpans(copy: MeasureCopy, index: ScoreIndex, range: MeasureRange): void {
  const inRange = (measure: number) => measure >= range.from && measure <= range.to;
  for (const span of index.spans) {
    if (span.endMeasure < range.from || span.startMeasure > range.to) continue;
    if (inRange(span.home) && inRange(span.startMeasure) && inRange(span.endMeasure)) continue;
    clip(span, copy, index, range);
  }
}

function clip(span: Span, copy: MeasureCopy, index: ScoreIndex, range: MeasureRange): void {
  const { element, startMeasure, endMeasure } = span;
  const copied = copy.element(idOf(element));
  // Written in a measure outside the extract, it moves to the first one inside.
  const clipped = copied ?? copy.add(element, copy.firstMeasure);
  const home = copied ? span.home : range.from;

  if (startMeasure < range.from) {
    const startId = idReferredTo(element, 'startid');
    if (startId) addAnchor(startId, copy.firstMeasure, copy, index);
    else clipped.setAttribute('tstamp', '1');
  }

  const beat = element.getAttribute('tstamp2')?.split('+').at(-1);
  if (endMeasure > range.to) {
    const endId = idReferredTo(element, 'endid');
    if (endId) addAnchor(endId, copy.lastMeasure, copy, index);
    else clipped.setAttribute('tstamp2', `${range.to - home}m+1`);
  } else if (beat) {
    clipped.setAttribute('tstamp2', `${endMeasure - home}m+${beat}`);
  }
}

/** Puts a copy of the note a span starts or ends on into the same staff of a measure that is not shown. */
function addAnchor(noteId: string, measure: Element, copy: MeasureCopy, index: ScoreIndex): void {
  const note = index.element(noteId);
  if (!note || copy.element(noteId)) return;
  const staffNumber = note.closest('staff')?.getAttribute('n');
  const staff = [...measure.children].find((child) => child.localName === 'staff' && child.getAttribute('n') === staffNumber);
  const layer = staff?.querySelector('layer');
  if (layer) copy.add(note, layer);
}
