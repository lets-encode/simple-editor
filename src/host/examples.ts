// The scores that the standalone page offers to try. Where they come from, and their licences:
// fixtures/README.md.

export interface Example {
  /** Its address on the page, after the #. */
  id: string;
  title: string;
  about: string;
  url: string;
}

export const EXAMPLES: Example[] = [
  {
    id: 'chopin',
    title: 'Chopin, Mazurka op. 6 no. 1',
    about: '75 measures',
    url: new URL('../../fixtures/sample/5.1/Chopin_Mazurka_Op6_No1.mei', import.meta.url).href,
  },
  {
    id: 'baumann',
    title: 'Baumann, Mondnacht am Meer',
    about: '40 measures, voice and piano',
    url: new URL('../../fixtures/demo/Baumann-Ludwig_Mondnacht-am-Meer.mei', import.meta.url).href,
  },
  {
    id: 'la-espero',
    title: 'De Menil, La Espero',
    about: '17 measures, from Let’s Encode',
    url: new URL('../../fixtures/le/la-espero/piece-01/score@1dd5630.mei', import.meta.url).href,
  },
  {
    id: 'woo-68',
    title: 'Beethoven, Variations WoO 68',
    about: '302 measures in 13 movements, a Let’s Encode draft',
    url: new URL('../../fixtures/le/beethoven-woo68/piece-01/score@encode-T0001-f872832.mei', import.meta.url).href,
  },
  {
    id: 'fledermaus',
    title: 'Strauss, Fledermaus overture',
    about: '420 measures, 19 staves, 4 MB',
    url: new URL('../../fixtures/strauss/Fledermaus-Ouverture-Eulenburg.mei', import.meta.url).href,
  },
  {
    id: 'op-120',
    title: 'Beethoven, Diabelli Variations op. 120',
    about: '1,995 measures, 8 MB',
    url: new URL('../../fixtures/trompa/Beethoven_Op120_default.mei', import.meta.url).href,
  },
];
