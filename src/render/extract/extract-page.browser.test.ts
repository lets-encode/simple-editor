import { describe, expect, it } from 'vitest';
import { measure, mei, movement } from '../../../tools/testing/mei';
import { idOf, loadMei } from '../../document/read';
import { extractPage, type PageMeasures } from './extract-page';

function extract(movements: string[], page: PageMeasures) {
  const result = loadMei(mei(...movements));
  if (!result.ok) throw new Error(result.refusal.message);
  const { mei: text, page: number } = extractPage(result.document, page);
  const dom = new DOMParser().parseFromString(text, 'application/xml');
  const byId = (id: string) => [...dom.querySelectorAll('*')].find((element) => idOf(element) === id);
  /** Measures by id, and breaks by name, in order. */
  const order = [...dom.querySelectorAll('measure, sb, pb')].map((e) => (e.localName === 'measure' ? idOf(e) : e.localName));
  return { dom, byId, order, page: number };
}

const measures = (...ids: string[]) => ids.map((id) => measure(id)).join('');
const slur = (from: string, to: string) => `<slur xml:id="slur" startid="#${from}-note" endid="#${to}-note"/>`;

describe('a page extract', () => {
  it('is the page between its neighbours, with its own breaks and not the file’s', () => {
    const music = `${measures('a', 'b')}<sb/>${measures('c', 'd')}<pb/>${measures('e', 'f')}`;
    const middle = extract([movement(music)], { firstMeasure: 2, systemEnds: [2, 3] });
    expect(middle.order).toEqual(['b', 'pb', 'c', 'sb', 'd', 'pb', 'e']);
    expect(middle.page).toBe(2);
  });

  it('has no neighbour before the first page or after the last', () => {
    const music = [movement(measures('a', 'b', 'c'))];
    expect(extract(music, { firstMeasure: 0, systemEnds: [0] })).toMatchObject({ order: ['a', 'pb', 'b'], page: 1 });
    expect(extract(music, { firstMeasure: 2, systemEnds: [2] })).toMatchObject({ order: ['b', 'pb', 'c'], page: 2 });
  });

  it('runs on from one movement into the next', () => {
    const { dom, order } = extract([movement(measures('a', 'b')), movement(measures('c', 'd'))], { firstMeasure: 1, systemEnds: [1, 2] });
    expect(order).toEqual(['a', 'pb', 'b', 'sb', 'c', 'pb', 'd']);
    expect(dom.querySelectorAll('mdiv')).toHaveLength(2);
  });

  it('keeps the part of an ending that is on it', () => {
    const music = `${measures('a')}<ending xml:id="ending">${measures('b', 'c', 'd')}</ending>${measures('e')}`;
    const { byId, order } = extract([movement(music)], { firstMeasure: 2, systemEnds: [2] });
    expect(order).toEqual(['b', 'pb', 'c', 'pb', 'd']);
    expect(byId('c')?.closest('ending')).toBe(byId('ending'));
  });
});

describe('what reaches past an extract', () => {
  it('holds on to a copy of its note in a neighbour', () => {
    const music = measure('a', { besideStaff: slur('a', 'f') }) + measures('b', 'c', 'd', 'e', 'f');
    const { byId } = extract([movement(music)], { firstMeasure: 2, systemEnds: [3] });
    expect(byId('slur')?.closest('measure')).toBe(byId('b'));
    expect(byId('a-note')?.closest('measure')).toBe(byId('b'));
    expect(byId('f-note')?.closest('measure')).toBe(byId('e'));
  });

  it('is counted in the measures of the extract', () => {
    const music = measure('a', { besideStaff: '<hairpin xml:id="long" tstamp="2" tstamp2="5m+3"/><hairpin xml:id="short" tstamp="2" tstamp2="3m+3"/>' })
      + measures('b', 'c', 'd', 'e', 'f');
    const { byId } = extract([movement(music)], { firstMeasure: 2, systemEnds: [3] });
    const reach = (id: string) => [byId(id)?.getAttribute('tstamp'), byId(id)?.getAttribute('tstamp2')];
    expect(reach('long')).toEqual(['1', '3m+1']);
    expect(reach('short')).toEqual(['1', '2m+3']);
  });

  it('is left out where it does not touch the page', () => {
    const music = measure('a', { besideStaff: slur('a', 'b') }) + measures('b', 'c', 'd', 'e');
    expect(extract([movement(music)], { firstMeasure: 3, systemEnds: [3] }).byId('slur')).toBeUndefined();
  });
});

describe('the clefs, keys and meters an extract starts with', () => {
  /** The opening <staffDef> of an extract that starts after `music`. */
  function startAfter(music: string): Element | null {
    const passed = music.match(/<measure/g)?.length ?? 0;
    const page = passed + 1; // after its neighbour
    return extract([movement(music + measures('x', 'y', 'z'))], { firstMeasure: page, systemEnds: [page] }).dom.querySelector('staffDef');
  }

  it('are the movement’s own where nothing changes them', () => {
    expect(startAfter(measure('a'))?.getAttribute('clef.shape')).toBe('G');
  });

  it('are those of the last change before it', () => {
    const music = measure('a', { inLayer: '<clef xml:id="alto" shape="C" line="3"/>' })
      + '<scoreDef keysig="2f" meter.count="3" meter.unit="4"/>' + measure('b');
    const start = startAfter(music);
    expect(start?.querySelector('clef')?.getAttribute('shape')).toBe('C');
    expect(start?.hasAttribute('clef.shape')).toBe(false);
    expect(start?.getAttribute('keysig')).toBe('2f');
    expect(start?.getAttribute('meter.count')).toBe('3');
  });

  it('do not come from a reading that is not drawn', () => {
    const inLayer = '<app><lem><clef shape="F" line="4"/></lem><rdg><clef shape="C" line="3"/></rdg></app>';
    expect(startAfter(measure('a', { inLayer }))?.querySelector('clef')?.getAttribute('shape')).toBe('F');
  });

  it('take a clef that says it is the same as a later one from there', () => {
    const music = measure('a', { inLayer: '<clef sameas="#later"/>' }) + measure('b', { inLayer: '<clef xml:id="later" shape="F" line="4"/>' });
    expect(startAfter(music)?.querySelector('clef')?.getAttribute('shape')).toBe('F');
  });
});
