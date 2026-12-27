// Small scores for tests, written out as MEI.

/** One staff in G clef, unless `scoreDef` says otherwise. */
export function movement(music: string, scoreDef = '<staffDef n="1" lines="5" clef.shape="G" clef.line="2" keysig="0"/>'): string {
  return `<mdiv><score><scoreDef><staffGrp>${scoreDef}</staffGrp></scoreDef><section>${music}</section></score></mdiv>`;
}

export function mei(...movements: string[]): string {
  return `<mei xmlns="http://www.music-encoding.org/ns/mei" meiversion="5.1"><meiHead/><music><body>${movements.join('')}</body></music></mei>`;
}

/** A measure called `id` with a whole note called `id`-note, and more in its layer or beside its staff. */
export function measure(id: string, { inLayer = '', besideStaff = '' } = {}): string {
  const note = `<note xml:id="${id}-note" dur="1" oct="4" pname="c"/>`;
  return `<measure xml:id="${id}" n="1"><staff n="1"><layer n="1">${inLayer}${note}</layer></staff>${besideStaff}</measure>`;
}
