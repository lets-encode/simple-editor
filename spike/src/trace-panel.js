// The panel that asks for one gesture after another while touches are recorded (traces.js). It
// lies over the control bar, which leaves the score free.

import { PROMPTS } from './trace-prompts.js';

/** @param {import('./traces.js').TraceRecorder} recorder @param {() => void} onClose */
export function openTracePanel(recorder, onClose) {
  const panel = document.getElementById('trace-panel');
  const part = (name) => panel.querySelector(`[data-part="${name}"]`);
  let current = 0;
  let saved = 0;

  const show = () => {
    const prompt = PROMPTS[current];
    const done = recorder.count(prompt.ask);
    recorder.asked = prompt.ask;
    part('progress').textContent = `Recording touches · ${current + 1} of ${PROMPTS.length}`;
    part('text').textContent = prompt.text;
    part('count').textContent = `${done} of ${prompt.times}`;
    part('drop').disabled = !done;
    part('back').disabled = current === 0;
    part('next').disabled = current === PROMPTS.length - 1;
    part('next').classList.toggle('ready', done >= prompt.times);
    part('save').disabled = !recorder.traces.length;
  };
  const go = (step) => {
    current += step;
    show();
  };

  part('drop').onclick = () => {
    recorder.dropLast(PROMPTS[current].ask);
    show();
  };
  part('back').onclick = () => go(-1);
  part('next').onclick = () => go(1);
  part('save').onclick = () => {
    download(recorder.toFile());
    saved = recorder.traces.length;
  };
  part('close').onclick = () => {
    if (recorder.traces.length !== saved && !confirm('Close without saving the latest touches?')) return;
    recorder.end();
    panel.hidden = true;
    onClose();
  };

  recorder.onSession = show;
  recorder.begin();
  panel.hidden = false;
  show();
}

function download(text) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  link.download = `pointer-traces-${new Date().toISOString().slice(0, 16).replace(/[-:]/g, '')}.json`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 10000);
}
