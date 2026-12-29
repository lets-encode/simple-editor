import { expect, it } from 'vitest';
import { measure, mei, movement } from '../../../../tools/testing/mei';
import { loadMei } from '../../../document/read';
import { drawnElements } from './drawn-elements';

it('does not take a sign of Verovio’s own for the element whose id it happens to have', () => {
  const loaded = loadMei(mei(movement(measure('a'))));
  if (!loaded.ok) throw new Error(loaded.refusal.message);
  const drawn = (kind: string, id: string) => `<g class="${kind}" id="${id}"><path d="M0 0"/></g>`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg">${drawn('note', 'a-note')}${drawn('stem', 'a-note')}${drawn('stem', 'random')}</svg>`;
  expect([...drawnElements(svg, loaded.document.index)]).toEqual([['note #a-note', 1], ['stem', 2]]);
});
