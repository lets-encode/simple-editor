// The types against the profiles they are meant to describe. Most of this is checked by the
// compiler, not at run time: a profile that should be accepted is written with `satisfies`, and
// one that should be refused carries `@ts-expect-error`, which fails the type-check if the types
// come to accept it.

import { describe, expect, it } from 'vitest';
import type { Profile } from './types';
import { BRING_OUT, GROUPS, KINDS, MODES, RESERVED_MODES } from './vocabulary';

describe('a task profile', () => {
  it('holds a check of the slurs and ties that may also correct', () => {
    const profile = {
      vocabulary: 1,
      texts: [
        { lang: 'en', title: 'Are the slurs and ties right?', label: 'Check slurs and ties', name: 'Check lines' },
        { lang: 'de', title: 'Stimmen die Binde- und Haltebögen?', label: 'Bögen prüfen' },
      ],
      edit: [{ mode: 'slur', groups: ['start', 'end', 'placement'], kinds: ['slur', 'tie'] }],
      bringOut: ['slur', 'tie'],
      handBack: ['verdict', 'flag-measure'],
    } satisfies Profile;
    expect(profile.edit).toHaveLength(1);
  });

  it('holds the viewer: nothing to edit, nothing handed back', () => {
    const viewer = { vocabulary: 1, texts: [{ lang: 'en', title: 'Look at the score', label: 'View' }] } satisfies Profile;
    expect(viewer.texts).toHaveLength(1);
  });

  it('refuses, at compile time, what the vocabulary does not hold', () => {
    const texts: Profile['texts'] = [{ lang: 'en', title: 't', label: 'l' }];
    const wrong: Profile[] = [
      // @ts-expect-error a group of another mode
      { vocabulary: 1, texts, edit: [{ mode: 'slur', groups: ['pitch'] }] },
      // @ts-expect-error a kind of another mode
      { vocabulary: 1, texts, edit: [{ mode: 'beam', kinds: ['slur'] }] },
      // @ts-expect-error a reserved mode has no groups yet
      { vocabulary: 1, texts, edit: [{ mode: 'dynamics' }] },
      // @ts-expect-error MEI's own layer is not something a profile brings out
      { vocabulary: 1, texts, bringOut: ['layer'] },
      // @ts-expect-error a version the editor does not know
      { vocabulary: 2, texts },
      // @ts-expect-error at least one entry of texts is needed
      { vocabulary: 1, texts: [] },
    ];
    expect(wrong).toHaveLength(6);
  });
});

describe('the vocabulary', () => {
  it('gives every mode its groups and kinds, and every mode the delete group', () => {
    for (const mode of MODES) {
      expect(GROUPS[mode], mode).toContain('delete');
      expect(KINDS[mode], mode).toBeDefined();
    }
  });

  it('keeps reserved modes apart from the designed ones', () => {
    for (const mode of RESERVED_MODES) expect(MODES as readonly string[]).not.toContain(mode);
  });

  it('lists no id twice', () => {
    const lists: readonly (readonly string[])[] = [MODES, BRING_OUT, ...Object.values(GROUPS), ...Object.values(KINDS)];
    for (const list of lists) expect(new Set(list).size).toBe(list.length);
  });
});
