// The ids a task profile is written in.
//
// A task profile says what one task shows: which modes and groups of buttons can be used, which
// kinds of mark the score brings out, and what the user hands back. A host may send a whole
// profile, so these ids are an interface to another party.
//
// PROVISIONAL. This is the base to iterate on, not a settled list: there is no version 1 to rely
// on until it is agreed. Within a version ids may be added; removing one, or changing what one
// means, makes a new version.
//
// Ids are lower case with a hyphen between words. The ids of what is brought out are the
// exception: they are spelled as MEI spells the element (`keySig`).

/** The version these ids belong to. */
export const VOCABULARY = 1;

/** The modes that are designed. A mode gathers what is edited in the same way. */
export const MODES = ['note', 'beam', 'slur', 'marks'] as const;

/** Modes that are planned and not designed. A profile that names one is refused. */
export const RESERVED_MODES = ['dynamics', 'text', 'signs', 'measure', 'layout'] as const;

/**
 * A mode's groups. A group carries its gesture, its keys and its buttons together: leaving it
 * out of a profile removes all three. An id is local to its mode (`note.pitch`), and the same id
 * means the same thing in every mode that has it.
 */
export const GROUPS = {
  note: ['pitch', 'octave', 'duration', 'accidentals', 'dots', 'entry', 'rest', 'tie', 'grace', 'swap', 'delete'],
  beam: ['apply', 'start', 'end', 'placement', 'ratio', 'staff', 'chord', 'graces', 'delete'],
  slur: ['apply', 'start', 'end', 'placement', 'glissando', 'line-style', 'delete'],
  marks: ['apply', 'end', 'placement', 'delete'],
} as const satisfies Record<(typeof MODES)[number], readonly string[]>;

/** The kinds of mark a mode edits, selectable one by one. Note mode has none. */
export const KINDS = {
  note: [],
  beam: ['beam', 'tuplet'],
  slur: ['slur', 'tie', 'octave', 'hairpin', 'pedal'],
  marks: [
    'staccato',
    'accent',
    'tenuto',
    'marcato',
    'staccatissimo',
    'spiccato',
    'fermata',
    'trill',
    'mordent',
    'turn',
    'arpeggio',
  ],
} as const satisfies Record<(typeof MODES)[number], readonly string[]>;

/**
 * The kinds of element the score can bring out, in the task's one colour. Each is the MEI
 * element's name. What is brought out need not match what can be edited.
 */
export const BRING_OUT = [
  'slur',
  'tie',
  'octave',
  'pedal',
  'hairpin',
  'gliss',
  'artic',
  'fermata',
  'trill',
  'mordent',
  'turn',
  'arpeg',
  'ornam',
  'verse',
  'note',
  'rest',
  'accid',
  'beam',
  'tuplet',
  'dynam',
  'tempo',
  'dir',
  'clef',
  'keySig',
  'meterSig',
] as const;

/** What the user can hand back beside the document. Expected to change. */
export const HAND_BACK = ['verdict', 'flag-measure'] as const;

/** The profiles that ship with the editor, by name: what standalone offers. */
export const SHIPPED = ['notes', 'lines', 'marks'] as const;
