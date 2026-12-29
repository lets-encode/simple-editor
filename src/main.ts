// The page's entry, for the editor on its own: a list of scores to open, and the score that is open.

import { EXAMPLES } from './host/examples';
import type { HostReport } from './host/types';
import { mount, type Mounted } from './mount';

const element = <E extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as E;
const frontPage = element('front-page');
const editor = element('editor');
const status = element('status');
const file = element<HTMLInputElement>('file');

element('build').textContent = `Build ${__BUILD__}`;

let mounted: Mounted | null = null;

function open(name: string, getText: () => Promise<string>): void {
  close();
  status.textContent = `Opening ${name}…`;
  let textArrived = 0;
  mounted = mount(
    editor,
    {
      async load() {
        const text = await getText();
        textArrived = performance.now();
        return { text, name, scope: null, schema: null };
      },
      report(report: HostReport) {
        if (report.type === 'exit') {
          leave();
          status.textContent = `${name}: ${report.reason.message}`;
        } else if (report.type === 'ready') {
          frontPage.hidden = true;
          status.textContent = `${name}: first page after ${Math.round(performance.now() - textArrived)} ms, not counting the download.`;
        }
      },
    },
    leave,
  );
}

function close(): void {
  mounted?.destroy();
  mounted = null;
  frontPage.hidden = false;
}

/** An example has an address of its own, so that the browser's Back leads to the list. */
function leave(): void {
  close();
  if (location.hash) history.replaceState(null, '', location.pathname + location.search);
}

async function download(url: string): Promise<string> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`The score could not be downloaded (${response.status}).`);
  return response.text();
}

function openFromAddress(): void {
  const example = EXAMPLES.find(({ id }) => `#${id}` === location.hash);
  if (example) open(example.title, () => download(example.url));
  else close();
}

for (const { id, title, about } of EXAMPLES) {
  const link = document.createElement('a');
  link.href = `#${id}`;
  link.append(Object.assign(document.createElement('strong'), { textContent: title }), Object.assign(document.createElement('span'), { textContent: about }));
  const item = document.createElement('li');
  item.append(link);
  element('scores').append(item);
}
file.addEventListener('change', () => {
  const chosen = file.files?.[0];
  if (chosen) open(chosen.name, () => chosen.text());
  file.value = ''; // so that the same file can be chosen again
});
window.addEventListener('hashchange', openFromAddress);
openFromAddress();
