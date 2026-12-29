import { describe, expect, it, vi } from 'vitest';
import { measure, mei, movement } from '../../tools/testing/mei';
import { loadMei } from '../document/read';
import { type PageOnShow, Pager } from './pager';
import { FakeEngine } from './testing/fake-engine';

/** 3 measures in a system, 2 systems on a page: the pages begin with measures 0, 6, 12, … */
const SIX = { width: 3, height: 2, scale: 45 };
const FOUR = { width: 2, height: 2, scale: 45 };

function open(measureCount: number, { milliseconds = 10, options = SIX } = {}) {
  const ids = Array.from({ length: measureCount }, (_, i) => `m${i}`);
  const loaded = loadMei(mei(movement(ids.map((id) => measure(id)).join(''))));
  if (!loaded.ok) throw new Error(loaded.refusal.message);
  const engine = new FakeEngine(milliseconds);
  const shown: PageOnShow[] = [];
  const onFailure = vi.fn();
  const pager = new Pager(loaded.document, engine, options, { onPage: (page) => shown.push(page), onFailure });
  const onShow = () => {
    const page = shown.at(-1);
    return page && [page.firstMeasure, page.lastMeasure];
  };
  /** Answers until the page on show is up to date: until the next call is background work. */
  const untilDrawn = async () => {
    const before = shown.length;
    while (shown.length === before && engine.waiting.length > 0) await engine.answerNext();
  };
  return { pager, engine, shown, onShow, onFailure, untilDrawn };
}

describe('opening', () => {
  it('shows the first page before the rest is laid out', async () => {
    const { engine, onShow, shown } = open(1000);
    await engine.answerNext();
    await engine.answerNext();
    expect(onShow()).toEqual([0, 5]);
    expect(shown[0]?.svg).toBe('m0 m1 m2 m3 m4 m5');
    expect(engine.calls.at(-1)?.kind).toBe('layOut');
  });

  it('shows a score that does not fill a page', async () => {
    const { engine, onShow } = open(2);
    await engine.answerAll();
    expect(onShow()).toEqual([0, 1]);
  });

  it('takes in more measures until a page is full', async () => {
    const { engine, onShow } = open(200, { options: { width: 10, height: 5, scale: 45 } });
    await engine.answerAll();
    expect(onShow()).toEqual([0, 49]);
  });
});

describe('the background layout', () => {
  it('finds every measure once, in order', async () => {
    const { pager, engine, shown } = open(100);
    await engine.answerAll();
    for (let i = 0; i < 20; i++) {
      pager.turn(1);
      await engine.answerAll();
    }
    expect(shown.flatMap(({ svg }) => svg.split(' '))).toEqual(Array.from({ length: 100 }, (_, i) => `m${i}`));
  });

  it('asks for one thing at a time', async () => {
    const { pager, engine, onShow } = open(300);
    for (let i = 0; engine.waiting.length > 0; i++) {
      expect(engine.waiting).toHaveLength(1);
      if (i % 3 === 0) pager.turn(1);
      await engine.answerNext();
    }
    expect(onShow()?.[0]).toBeGreaterThan(0);
  });

  it('sizes its pieces to take about 100 ms', async () => {
    for (const [milliseconds, measures] of [[2, 50], [10, 10]] as const) {
      const { engine } = open(400, { milliseconds });
      await engine.answerAll();
      const pieces = engine.calls.filter(({ kind }) => kind === 'layOut');
      expect(pieces.at(-2)?.measures).toHaveLength(measures);
    }
  });

  it('stops after an error, and leaves the pages it found', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { pager, engine, onShow, onFailure, untilDrawn } = open(300);
    await untilDrawn();
    await engine.failNext();
    expect(engine.waiting).toHaveLength(0);
    expect(error).toHaveBeenCalled();
    expect(onFailure).not.toHaveBeenCalled();
    error.mockRestore();

    pager.turn(1);
    await engine.answerAll();
    expect(onShow()).toEqual([6, 11]);
  });
});

describe('turning pages', () => {
  it('goes before the next piece of layout', async () => {
    const { pager, engine, untilDrawn } = open(1000);
    await untilDrawn();
    pager.turn(1);
    expect(engine.waiting[0]?.kind).toBe('layOut'); // already under way
    await engine.answerNext();
    expect(engine.waiting[0]?.kind).toBe('draw');
  });

  it('draws only the last of several turns made in the meantime', async () => {
    const { pager, engine, onShow, shown } = open(100);
    await engine.answerAll();
    pager.turn(1);
    for (let i = 0; i < 5; i++) pager.turn(1);
    pager.turn(-1);
    await engine.answerAll();
    expect(shown.map(({ firstMeasure }) => firstMeasure)).toEqual([0, 6, 30]);
    expect(onShow()).toEqual([30, 35]);
  });

  it('stops at either end', async () => {
    const { pager, engine, onShow } = open(20);
    pager.turn(-1);
    await engine.answerAll();
    expect(onShow()).toEqual([0, 5]);
    pager.turn(50);
    await engine.answerAll();
    expect(onShow()).toEqual([18, 19]);
    pager.turn(-1);
    await engine.answerAll();
    expect(onShow()).toEqual([12, 17]);
  });
});

describe('a jump ahead of the background layout', () => {
  it('starts a page right there, without waiting', async () => {
    const { pager, engine, onShow, untilDrawn } = open(1000);
    await untilDrawn();
    pager.goTo(500);
    await untilDrawn();
    expect(onShow()).toEqual([500, 505]);
    // For the first page, the piece under way at the jump, for the page at 500, and what comes after it.
    expect(engine.calls.filter(({ kind }) => kind === 'layOut')).toHaveLength(4);
  });

  it('turns on from there without skipping or repeating a measure, also once the background has caught up', async () => {
    const { pager, engine, onShow, untilDrawn } = open(1000);
    await untilDrawn();
    pager.goTo(500);
    await untilDrawn();
    pager.turn(1);
    await untilDrawn();
    expect(onShow()).toEqual([506, 511]);
    await engine.answerAll();
    expect(onShow()).toEqual([506, 511]);
    pager.turn(1);
    await engine.answerAll();
    expect(onShow()).toEqual([512, 517]);
  });

  it('turns back from there to a page that holds the measure before', async () => {
    const { pager, onShow, untilDrawn } = open(1000);
    await untilDrawn();
    pager.goTo(500);
    await untilDrawn();
    for (let first = 500; first > 470; first = onShow()?.[0] ?? 0) {
      pager.turn(-1);
      await untilDrawn();
      expect(onShow()?.[0]).toBeLessThan(first);
      expect(onShow()?.[1]).toBeGreaterThanOrEqual(first - 1);
    }
  });

  it('shows pages on the way while the user keeps moving, and ends where they stop', async () => {
    const { pager, engine, shown, onShow, untilDrawn } = open(2000);
    await untilDrawn();
    // The next position comes before each answer, as when dragging fast.
    for (let measure = 500; measure < 1500; measure += 50) {
      pager.goTo(measure);
      await engine.answerNext();
    }
    expect(shown.length).toBeGreaterThan(5);
    const firsts = shown.map(({ firstMeasure }) => firstMeasure);
    expect(firsts).toEqual([...firsts].sort((a, b) => a - b));
    await engine.answerAll();
    expect(onShow()).toEqual([1450, 1455]);
  });

  it('goes on to where the user is when a page on the way cannot be drawn', async () => {
    const { pager, engine, onShow, onFailure, untilDrawn } = open(2000);
    await untilDrawn();
    pager.goTo(500);
    await engine.answerNext(); // the piece that was under way
    pager.goTo(900);
    await engine.answerNext();
    expect(engine.waiting[0]?.measures[0]).toBe('m500');
    expect(engine.waiting[0]?.kind).toBe('draw');
    await engine.failNext();
    await engine.answerAll();
    expect(onFailure).not.toHaveBeenCalled();
    expect(onShow()).toEqual([900, 905]);
  });

  it('follows the latest of many', async () => {
    const { pager, engine, onShow } = open(1000);
    for (const measure of [900, 200, 640, 333]) pager.goTo(measure);
    await engine.answerAll();
    expect(onShow()).toEqual([333, 338]);
  });
});

describe('a new size or zoom', () => {
  it('keeps the page that the user’s place is on', async () => {
    const { pager, engine, onShow } = open(100);
    await engine.answerAll();
    pager.goTo(40);
    await engine.answerAll();
    expect(onShow()).toEqual([36, 41]);
    pager.setLayout(FOUR);
    await engine.answerAll();
    expect(onShow()?.[0]).toBeLessThanOrEqual(40);
    expect(onShow()?.[1]).toBeGreaterThanOrEqual(40);
  });

  it('does not drift, however often it changes', async () => {
    const { pager, engine, onShow } = open(200);
    await engine.answerAll();
    pager.goTo(100);
    for (let i = 0; i < 10; i++) {
      pager.setLayout(i % 2 ? SIX : FOUR);
      await engine.answerAll();
      expect(onShow()?.[0]).toBeLessThanOrEqual(100);
      expect(onShow()?.[1]).toBeGreaterThanOrEqual(100);
    }
  });

  it.each(['draw', 'layOut'] as const)('drops a %s that was asked for the old one', async (kind) => {
    const { pager, engine, onShow, shown, untilDrawn } = open(300);
    await untilDrawn();
    if (kind === 'draw') {
      pager.turn(1);
      await engine.answerNext();
    }
    expect(engine.waiting[0]?.kind).toBe(kind);
    const before = shown.length;
    pager.setLayout(FOUR);
    await engine.answerNext();
    expect(shown).toHaveLength(before);

    await engine.answerAll();
    const old = engine.calls.findIndex(({ options }) => options === FOUR);
    expect(engine.calls.slice(old).every(({ options }) => options === FOUR)).toBe(true);
    expect(onShow()).toEqual(kind === 'draw' ? [4, 7] : [0, 3]);
  });

  it('does nothing if nothing changed', async () => {
    const { pager, engine } = open(100);
    await engine.answerAll();
    pager.setLayout({ ...SIX });
    expect(engine.waiting).toHaveLength(0);
  });

  it('leaves the page on show alone while the background catches up', async () => {
    const { pager, engine, shown, onShow } = open(1000);
    pager.goTo(500);
    pager.setLayout(FOUR);
    await engine.answerAll();
    expect(shown).toHaveLength(1);
    expect(onShow()).toEqual([500, 503]);
  });
});

describe('failures', () => {
  it('reports a page that cannot be drawn, once, and goes on from there', async () => {
    const { pager, engine, onShow, onFailure } = open(100);
    await engine.answerAll();
    pager.turn(1);
    await engine.failNext();
    await engine.answerAll();
    expect(onFailure).toHaveBeenCalledTimes(1);
    pager.turn(1);
    await engine.answerAll();
    expect(onShow()).toEqual([12, 17]);
  });

  it('reports a page that cannot be found, and stays where it is', async () => {
    const { pager, engine, onShow, onFailure, untilDrawn } = open(1000);
    await untilDrawn();
    pager.goTo(500);
    await engine.answerNext(); // the piece that was under way
    await engine.failNext();
    expect(onFailure).toHaveBeenCalledTimes(1);
    await engine.answerAll();
    expect(onShow()).toEqual([0, 5]);
  });

  it('looks for the first page again when a page is turned', async () => {
    const { pager, engine, onShow, onFailure } = open(1);
    await engine.failNext();
    expect(onFailure).toHaveBeenCalledTimes(1);
    pager.turn(1);
    await engine.answerAll();
    expect(onShow()).toEqual([0, 0]);
  });

  it('is silent once closed', async () => {
    const { pager, engine, shown, onFailure } = open(100);
    pager.close();
    await engine.failNext();
    await engine.answerAll();
    expect(shown).toEqual([]);
    expect(onFailure).not.toHaveBeenCalled();
  });
});

it('ends on the right page whatever is asked in whatever order', async () => {
  const random = seeded(7);
  const pick = (count: number) => Math.floor(random() * count);
  for (let round = 0; round < 40; round++) {
    const length = 1 + pick(150);
    const { pager, engine, shown, onShow } = open(length, { milliseconds: 1 + pick(40) });
    let options = SIX;
    for (let step = 0; step < 30; step++) {
      const action = pick(4);
      if (action === 0) pager.goTo(pick(length));
      if (action === 1) pager.turn(pick(5) - 2);
      if (action === 2) pager.setLayout((options = { width: 1 + pick(4), height: 1 + pick(3), scale: 45 }));
      for (let answers = pick(4); answers > 0; answers--) await engine.answerNext();
    }
    const asked = pick(length);
    pager.goTo(asked);
    await engine.answerAll();
    expect(onShow()?.[0]).toBeLessThanOrEqual(asked);
    expect(onShow()?.[1]).toBeGreaterThanOrEqual(asked);
    expect(engine.calls.filter(({ kind }) => kind === 'draw').at(-1)?.options).toEqual(options);

    // From here to the end, every measure comes once.
    const from = shown.length - 1;
    for (let last = -1; last !== onShow()?.[1]; ) {
      last = onShow()?.[1] ?? -1;
      pager.turn(1);
      await engine.answerAll();
    }
    const first = shown[from]?.firstMeasure ?? 0;
    const seen = shown.slice(from).flatMap(({ svg }) => svg.split(' '));
    expect(seen).toEqual(Array.from({ length: length - first }, (_, i) => `m${first + i}`));
  }
});

function seeded(seed: number): () => number {
  let state = seed;
  return () => (state = (state * 16807) % 2147483647) / 2147483647;
}
