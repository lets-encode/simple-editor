import { describe, expect, it } from 'vitest';
import { measure, mei, movement } from '../../tools/testing/mei';
import { idOf, loadMei, type ScoreIndex } from './read';

function indexOf(...movements: string[]): ScoreIndex {
  const result = loadMei(mei(...movements));
  if (!result.ok) throw new Error(result.refusal.message);
  return result.document.index;
}

describe('the score index', () => {
  it('counts the measures of all movements on', () => {
    const index = indexOf(movement(measure('a') + measure('b')), movement(measure('c')));
    expect(index.measures.map(idOf)).toEqual(['a', 'b', 'c']);
    expect(index.movements.map(({ firstMeasure, lastMeasure }) => [firstMeasure, lastMeasure])).toEqual([[0, 1], [2, 2]]);
    expect(index.measureOf('c-note')).toBe(2);
    expect(index.measureOf('nothing')).toBeUndefined();
  });

  it('counts only the reading that is drawn', () => {
    const index = indexOf(movement(`
      <app><rdg>${measure('first')}</rdg><rdg>${measure('second')}</rdg></app>
      <app><rdg>${measure('reading')}</rdg><lem>${measure('lemma')}</lem></app>
      <choice><orig>${measure('original')}</orig><reg>${measure('regular')}</reg></choice>
      <subst><add>${measure('added')}</add><del>${measure('deleted')}</del></subst>`));
    expect(index.measures.map(idOf)).toEqual(['first', 'lemma', 'original', 'added']);
  });

  it('knows which measures a spanning element reaches', () => {
    const index = indexOf(movement(
      measure('a', { besideStaff: '<slur xml:id="slur" startid="#a-note" endid="#d-note"/>' }) +
      measure('b', { besideStaff: '<hairpin xml:id="hairpin" tstamp="1" tstamp2="2m+3"/><trill xml:id="trill" tstamp="1" tstamp2="4"/>' }) +
      measure('c', { besideStaff: '<supplied><slur xml:id="late" startid="#a-note" endid="#b-note"/></supplied>' }) +
      measure('d'),
    ));
    const reached = index.spans.map(({ element, home, startMeasure, endMeasure }) => [idOf(element), home, startMeasure, endMeasure]);
    expect(reached).toEqual([
      ['slur', 0, 0, 3],
      ['hairpin', 1, 1, 3],
      ['trill', 1, 1, 1],
      ['late', 2, 0, 1],
    ]);
  });
});
