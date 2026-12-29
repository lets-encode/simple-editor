// What passes between the page and the worker.

import type { LaidOut, LayoutOptions } from './types';

export type EngineRequest =
  | { call: 'layOut'; mei: string; options: LayoutOptions }
  | { call: 'draw'; mei: string; page: number; options: LayoutOptions };

export type EngineResult = LaidOut | string;

/** `id` pairs a reply with its request. */
export type RequestMessage = { id: number; request: EngineRequest };
export type ReplyMessage = { id: number; result: EngineResult } | { id: number; error: string };
