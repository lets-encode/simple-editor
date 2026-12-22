// A task profile, as the rest of the editor sees it once it has been checked.
// The ids come from ./vocabulary.ts, which is provisional; so are these types.

import type { BRING_OUT, GROUPS, HAND_BACK, KINDS, MODES, SHIPPED, VOCABULARY } from './vocabulary';

export type ModeId = (typeof MODES)[number];
export type GroupId<M extends ModeId = ModeId> = (typeof GROUPS)[M][number];
export type KindId<M extends ModeId = ModeId> = (typeof KINDS)[M][number];
export type BringOutId = (typeof BRING_OUT)[number];
export type HandBackId = (typeof HAND_BACK)[number];
export type ShippedProfileName = (typeof SHIPPED)[number];

/** What the task tells the user, in one language. An entry is taken whole, never mixed with another. */
export interface ProfileTexts {
  /** The entry's language, as a BCP 47 tag. */
  lang: string;
  /** Spells the task out: "Are the slurs and ties right?" */
  title: string;
  /** Short, for where room is scarce: "Check slurs and ties" */
  label: string;
  /** For the strip's first button. Left out, the label stands there. */
  name?: string;
}

/** One mode of a task. */
export type ProfileMode = {
  [M in ModeId]: {
    mode: M;
    /** The mode's groups that are on. Left out: the whole mode. */
    groups?: GroupId<M>[];
    /** The mode's kinds that are on. Left out: all of them. */
    kinds?: KindId<M>[];
  };
}[ModeId];

/**
 * A task profile. Its four parts are independent of each other: none is derived from another,
 * and no combination is refused. A profile says what is done, not where: it carries no scope,
 * schema or document.
 *
 * There is no "check" flag. A check is a profile that hands something back; whether it may also
 * correct is whether its `edit` is empty. With neither, the profile is the viewer.
 */
export interface Profile {
  vocabulary: typeof VOCABULARY;
  /** One entry per language, at least one. The editor shows the entry in its own language, else the first. */
  texts: [ProfileTexts, ...ProfileTexts[]];
  /** What can be edited: modes, in the strip's order. Left out or empty: nothing. */
  edit?: ProfileMode[];
  /** The kinds of element the score brings out. Left out or empty: none. */
  bringOut?: BringOutId[];
  /** What the user hands back beside the document. Left out or empty: nothing. */
  handBack?: HandBackId[];
}

/** Why what a host sent is not a profile. PROVISIONAL, like the ids. */
export interface ProfileRefusal {
  code: 'profile-version' | 'profile-unknown-id' | 'profile-unknown-field' | 'profile-malformed';
  /** For a person: names the id or field. */
  message: string;
  /** Where in what was sent: `edit[0].groups[2]` */
  path?: string;
}

/**
 * What the checker makes of what a host sent, which is either a whole profile or a shipped
 * profile's name, and is not trusted to be either.
 */
export type CheckedProfile = { profile: Profile; refusal?: never } | { refusal: ProfileRefusal; profile?: never };
