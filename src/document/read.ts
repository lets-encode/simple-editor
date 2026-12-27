// The document's entrance for reading it. The elements it hands out are the document's own: to
// change them is for the commands alone, through ./change.

export { idOf, idReferredTo } from './ids';
export { loadMei } from './load';
export type { LoadRefusal, LoadResult } from './load';
export type { MeiDocument } from './mei-document';
export { isRead } from './readings';
export type { Movement, ScoreIndex, Span } from './score-index';
export type { TimedElement, Timeline } from './timeline';
