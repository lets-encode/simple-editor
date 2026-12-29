import { afterEach, beforeEach, expect, it } from 'vitest';
import { measure, mei, movement } from '../../tools/testing/mei';
import { startEngine } from './start';
import type { Engine } from './types';

const PAGE = { width: 400, height: 700, scale: 45 };
const twoPages = mei(movement(`${measure('a')}<pb/>${measure('b')}`));

let engine: Engine;
beforeEach(() => {
  engine = startEngine();
});
afterEach(() => engine.close());

it('draws the page asked for, and answers each call with its own', async () => {
  const [second, first] = await Promise.all([engine.draw(twoPages, 2, PAGE), engine.draw(twoPages, 1, PAGE)]);
  expect(first).toContain('id="a"');
  expect(first).not.toContain('id="b"');
  expect(second).toContain('id="b"');
});

it('breaks music into systems and pages, in all movements', async () => {
  const ids = Array.from({ length: 60 }, (_, i) => `m${i}`);
  const [one, two] = [ids.slice(0, 30), ids.slice(30)].map((half) => movement(half.map((id) => measure(id)).join('')));
  const { pages } = await engine.layOut(mei(one ?? '', two ?? ''), PAGE);
  expect(pages.length).toBeGreaterThan(1);
  expect(pages.flat(2)).toEqual(ids);
});

it('goes on after music that Verovio cannot load', async () => {
  await expect(engine.draw('<mei/>', 1, PAGE)).rejects.toThrow('could not load');
  await expect(engine.draw(twoPages, 1, PAGE)).resolves.toContain('id="a"');
});

it('rejects what is still waiting when it is closed', async () => {
  const drawing = engine.draw(twoPages, 1, PAGE);
  engine.close();
  await expect(drawing).rejects.toThrow('closed');
});
