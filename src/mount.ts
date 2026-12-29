// The wiring: puts the modules together into an editor inside an element of the page.

import { loadMei, type MeiDocument } from './document/read';
import { startEngine } from './engine/start';
import type { Host } from './host/types';
import { Pager } from './render/pager';
import { Viewer } from './shell/viewer';

/** What the viewer needs of a host. Editing will need the rest. */
export type ViewerHost = Pick<Host, 'load' | 'report'>;

export interface Mounted {
  destroy(): void;
}

/** `onClose`: the user is done with this score. */
export function mount(container: HTMLElement, host: ViewerHost, onClose: () => void): Mounted {
  // Verovio gets ready while the score is still on its way.
  const engine = startEngine();
  let viewer: Viewer | null = null;
  let isDestroyed = false;

  async function open(): Promise<void> {
    const { text } = await host.load();
    if (isDestroyed) return;
    const loaded = loadMei(text);
    if (loaded.ok) show(loaded.document);
    else host.report({ type: 'exit', status: 'refused', reason: { ...loaded.refusal, editorFault: false } });
  }

  function show(document: MeiDocument): void {
    let isReady = false;
    viewer = new Viewer(
      container,
      document,
      (look, events) =>
        new Pager(document, engine, look, {
          onPage(page) {
            events.onPage(page);
            if (!isReady) host.report({ type: 'ready' });
            isReady = true;
          },
          onFailure: events.onFailure,
        }),
      onClose,
    );
  }

  open().catch((error: unknown) => {
    if (isDestroyed) return;
    const message = error instanceof Error ? error.message : String(error);
    host.report({ type: 'exit', status: 'failed', reason: { code: 'not-opened', message, editorFault: true } });
  });

  return {
    destroy() {
      isDestroyed = true;
      viewer?.destroy();
      engine.close();
    },
  };
}
