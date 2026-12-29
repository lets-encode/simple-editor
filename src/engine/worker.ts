// The worker: the one place that loads and calls Verovio. Its warnings go to the console.

import { VerovioToolkit } from 'verovio/esm';
import createVerovioModule from 'verovio/wasm';
import type { EngineRequest, EngineResult, ReplyMessage, RequestMessage } from './messages';
import { systemsIn } from './systems';
import type { LaidOut, LayoutOptions, PageSystems } from './types';
import { verovioOptions } from './verovio-options';

const startToolkit = async () => new VerovioToolkit(await createVerovioModule());
let toolkit = startToolkit();

addEventListener('message', async ({ data: { id, request } }: MessageEvent<RequestMessage>) => {
  let reply: ReplyMessage;
  try {
    reply = { id, result: answer(await toolkit, request) };
  } catch (error) {
    // Verovio may have stopped halfway, so the next call gets a fresh one.
    toolkit = startToolkit();
    reply = { id, error: error instanceof Error ? error.message : String(error) };
  }
  postMessage(reply);
});

function answer(verovio: VerovioToolkit, request: EngineRequest): EngineResult {
  switch (request.call) {
    case 'layOut':
      return layOut(verovio, request.mei, request.options);
    case 'draw':
      load(verovio, request.mei, request.options, 'encoded');
      return verovio.renderToSVG(request.page);
  }
}

function layOut(verovio: VerovioToolkit, mei: string, options: LayoutOptions): LaidOut {
  const start = performance.now();
  load(verovio, mei, options, 'auto');
  const pages: PageSystems[] = [];
  for (let page = 1; page <= verovio.getPageCount(); page++) pages.push(systemsIn(verovio.renderToSVG(page)));
  return { pages, milliseconds: performance.now() - start };
}

function load(verovio: VerovioToolkit, mei: string, options: LayoutOptions, breaks: 'auto' | 'encoded'): void {
  verovio.setOptions(verovioOptions(options, breaks));
  if (!verovio.loadData(mei)) throw new Error('Verovio could not load this music.');
}
