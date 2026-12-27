// The scores in fixtures/, for tests that run in a browser.

const urls = import.meta.glob<string>('/fixtures/**/*.mei', { query: '?url', import: 'default', eager: true });

/** Those the editor does not open, and the code of its refusal. */
export const REFUSED_FIXTURES: Record<string, string> = {
  'le/la-espero/piece-01/score@b787b95.mei': 'no-measures',
  'notation/e-laute/65djn-82c38/A-Wn_Cod._9704_n15_15r_enc_dipl_FLT.mei': 'notation',
  'notation/e-laute/65djn-82c38/A-Wn_Cod._9704_n15_15r_enc_dipl_GLT.mei': 'notation',
  'notation/e-laute/65djn-82c38/A-Wn_Cod._9704_n15_15r_enc_dipl_ILT.mei': 'notation',
  'notation/e-laute/65djn-82c38/A-Wn_Cod._9704_n15_15r_enc_ed_FLT.mei': 'notation',
  'notation/e-laute/65djn-82c38/A-Wn_Cod._9704_n15_15r_enc_ed_GLT.mei': 'notation',
  'notation/e-laute/65djn-82c38/A-Wn_Cod._9704_n15_15r_enc_ed_ILT.mei': 'notation',
  'notation/mensural/ars_antiqua.mei': 'notation',
  'notation/mensural/notes_rests.mei': 'notation',
  'synthetic/neumes.mei': 'notation',
  'trompa/Beethoven_Op28-HenleUrtext.mei': 'no-measures',
  'trompa/Beethoven_Op53-HenleUrtext.mei': 'not-mei',
};

const allFixtures = Object.keys(urls).map((path) => path.replace('/fixtures/', ''));
/** The scores the editor opens, as paths under fixtures/: 'sample/5.1/grace.mei'. */
export const FIXTURES = allFixtures.filter((path) => !(path in REFUSED_FIXTURES));

export async function readFixture(path: string): Promise<string> {
  const url = urls[`/fixtures/${path}`];
  if (!url) throw new Error(`There is no fixture ${path}`);
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Fixture ${path}: ${response.status}`);
  return response.text();
}
