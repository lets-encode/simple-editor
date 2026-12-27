import type { EngineRequest, EngineResult, ReplyMessage, RequestMessage } from './messages';
import type { Engine, PageSystems } from './types';

interface Waiting {
  resolve(result: EngineResult): void;
  reject(error: Error): void;
}

/** Starts the worker. Calls made before Verovio is ready wait for it. */
export function startEngine(): Engine {
  const worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
  const waiting = new Map<number, Waiting>();
  let lastId = 0;

  function ask(request: EngineRequest): Promise<EngineResult> {
    return new Promise((resolve, reject) => {
      const message: RequestMessage = { id: ++lastId, request };
      waiting.set(message.id, { resolve, reject });
      worker.postMessage(message);
    });
  }

  function rejectAll(reason: string): void {
    for (const { reject } of waiting.values()) reject(new Error(reason));
    waiting.clear();
  }

  worker.onmessage = ({ data }: MessageEvent<ReplyMessage>) => {
    const call = waiting.get(data.id);
    waiting.delete(data.id);
    if ('error' in data) call?.reject(new Error(data.error));
    else call?.resolve(data.result);
  };
  worker.onerror = (event) => rejectAll(`The engine failed: ${event.message}`);

  return {
    layOut: (mei, options) => ask({ call: 'layOut', mei, options }) as Promise<PageSystems[]>,
    draw: (mei, page, options) => ask({ call: 'draw', mei, page, options }) as Promise<string>,
    close() {
      worker.terminate();
      rejectAll('The engine was closed.');
    },
  };
}
