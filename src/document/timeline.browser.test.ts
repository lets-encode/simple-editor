import { VerovioToolkit } from 'verovio/esm';
import createVerovioModule from 'verovio/wasm';
import { describe, expect, it } from 'vitest';
import { readFixture } from '../../tools/testing/fixtures';
import { mei, movement } from '../../tools/testing/mei';
import { loadMei, type MeiDocument } from './read';

const GRACE_DELAY = 1 / 16;

function open(text: string): MeiDocument {
  const result = loadMei(text);
  if (!result.ok) throw new Error(result.refusal.message);
  return result.document;
}

/** Notes and rests by id, with their onsets, for a measure with one layer. */
function onsets(layer: string, besideStaff = ''): Record<string, number> {
  const { timeline } = open(mei(movement(`<measure><staff n="1"><layer n="1">${layer}</layer></staff>${besideStaff}</measure>`)));
  return Object.fromEntries(timeline.elements.map(({ id, onset }) => [id, onset]));
}

const note = (id: string, dur: string, more = '') => `<note xml:id="${id}" dur="${dur}" oct="4" pname="c" ${more}/>`;

describe('score time', () => {
  it('adds up durations, dots and chords', () => {
    const chord = '<chord dur="4"><note xml:id="b1" oct="4" pname="c"/><note xml:id="b2" oct="4" pname="e"/></chord>';
    expect(onsets(note('a', '4', 'dots="1"') + chord + note('c', '8'))).toEqual({ a: 0, b1: 1.5, b2: 1.5, c: 2.5 });
  });

  it('shortens tuplets, however they are written', () => {
    const triplet = note('a', '8') + note('b', '8') + note('c', '8');
    const around = `<tuplet num="3" numbase="2">${triplet}</tuplet>${note('d', '4')}`;
    const beside = '<tupletSpan num="3" numbase="2" startid="#a" endid="#c"/>';
    const expected = { a: 0, b: 1 / 3, c: 2 / 3, d: 1 };
    for (const found of [onsets(around), onsets(triplet + note('d', '4'), beside), onsets(around, beside)]) {
      for (const [id, onset] of Object.entries(expected)) expect(found[id]).toBeCloseTo(onset);
    }
  });

  it('puts grace notes before the note they lead to', () => {
    expect(onsets(note('a', '4') + note('g', '8', 'grace="acc"') + note('b', '4'))).toEqual({ a: 0, g: 1 - 1 / 16, b: 1 });
  });

  it('has a slot for a layer with nothing in it', () => {
    const { timeline } = open(mei(movement('<measure><staff n="1"><layer n="2" xml:id="empty"/></staff></measure>')));
    expect(timeline.get('empty')).toMatchObject({ kind: 'slot', measure: 0, staff: 1, layer: 2, onset: 0 });
  });

  // Verovio works out onsets as well, and has to agree. Grace notes are left out: it plays them by
  // rules of its own, which can also delay the note after them by up to a sixteenth of a quarter.
  it.each(['sample/5.1/Schubert_Lindenbaum.mei', 'le/la-espero/piece-01/score@1dd5630.mei', 'trompa/Beethoven_Op126_Nr1-Breitkopf.mei'])(
    'agrees with Verovio on %s',
    async (path) => {
      const document = open(await readFixture(path));
      const toolkit = new VerovioToolkit(await createVerovioModule());
      toolkit.loadData(new XMLSerializer().serializeToString(document.dom));
      const timemap = toolkit.renderToTimemap({ includeMeasures: true, includeRests: true }) as unknown as TimemapEntry[];

      const wrong: string[] = [];
      let compared = 0;
      let measureStart = 0;
      for (const { qstamp, measureOn, on = [], restsOn = [] } of timemap) {
        if (measureOn) measureStart = qstamp;
        for (const id of [...on, ...restsOn]) {
          const timed = document.timeline.get(id);
          if (!timed || timed.element.closest('[grace], graceGrp')) continue;
          compared++;
          if (Math.abs(timed.onset - (qstamp - measureStart)) > GRACE_DELAY) wrong.push(`${id}: ${timed.onset}, not ${qstamp - measureStart}`);
        }
      }
      expect(wrong).toEqual([]);
      expect(compared).toBeGreaterThan(100);
    },
  );
});

interface TimemapEntry {
  qstamp: number;
  measureOn?: string;
  on?: string[];
  restsOn?: string[];
}
