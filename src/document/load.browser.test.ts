import { describe, expect, it } from 'vitest';
import { FIXTURES, readFixture, REFUSED_FIXTURES } from '../../tools/testing/fixtures';
import { measure, mei, movement } from '../../tools/testing/mei';
import { idOf, loadMei } from './read';

const refusalOf = (text: string) => {
  const result = loadMei(text);
  return result.ok ? null : result.refusal.code;
};

describe('opening a file', () => {
  it.each(Object.entries(REFUSED_FIXTURES))('refuses %s: %s', async (path, code) => {
    expect(refusalOf(await readFixture(path))).toBe(code);
  });

  it('opens every other fixture', { timeout: 60_000 }, async () => {
    const refused = [];
    for (const path of FIXTURES) if (refusalOf(await readFixture(path))) refused.push(path);
    expect(refused).toEqual([]);
  });

  it('refuses what is not a sound MEI file', () => {
    const score = mei(movement(measure('a')));
    expect(refusalOf(score.replace('</mei>', ''))).toBe('not-xml');
    expect(refusalOf(`<!DOCTYPE mei>${score}`)).toBe('doctype');
    expect(refusalOf('<score-partwise/>')).toBe('not-mei');
    expect(refusalOf(mei(movement(measure('a') + measure('a'))))).toBe('repeated-id');
    expect(refusalOf(mei(movement('')))).toBe('no-measures');
  });

  it('gives every element of the music an id, keeps those it has, and keeps the text', () => {
    const text = mei(movement(`${measure('eph-section-1')}<measure/>`));
    const result = loadMei(text);
    if (!result.ok) throw new Error(result.refusal.message);
    const ids = [...result.document.dom.querySelectorAll('music *')].map(idOf);
    expect(ids).not.toContain('');
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).toContain('eph-section-1-note');
    expect(result.document.text).toBe(text);
  });
});
