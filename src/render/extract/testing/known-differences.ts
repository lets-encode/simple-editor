// Where an extracted page is known to differ from Verovio's layout of the whole file, and why that
// is accepted. A difference that is not listed here fails the comparison.

interface KnownDifference {
  /** As `differences()` writes it. */
  difference: string;
  reason: string;
}

const hiddenClef = (id: string): KnownDifference => ({
  difference: `+ clef #clef-000000${id}`,
  reason: 'The clef says it is the same as one in the last measure. The whole layout leaves it out; the notes after it need it.',
});

export const KNOWN_DIFFERENCES: Record<string, KnownDifference[]> = {
  'trompa/Beethoven_Op120_default.mei': [
    { difference: '- octave #octave-0000002098480587-rend2', reason: 'The file has this octave sign end before it starts.' },
  ],
  'strauss/IMSLP77157-Donauwalzer-Peters-basic.mei': [
    { difference: '+ trill', reason: "A trill's line is drawn once more at the start of the page." },
  ],
  'sample/5.1/Beethoven_Hymn_to_joy.mei': [
    { difference: '+ syl', reason: 'The hyphen of a word that runs over the page break is repeated on the new page.' },
  ],
  'trompa/Mahler_No4_1-Doblinger-4hands.mei': [
    '1670937845', '0061080291', '0718006370', '0915621251', '1193228997', '2129893752', '0430553468',
  ].map(hiddenClef),
};
