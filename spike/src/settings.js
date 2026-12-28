// Tunable gesture thresholds, kept per browser in localStorage.

// Staged by scripts/prepare.mjs into public/fixtures/ with their folder structure intact, so facsimile
// images resolve against these URLs (relative paths in `<graphic target>`) in dev, build and offline.
const F = (path) => `${import.meta.env.BASE_URL}fixtures/${path}`;
const chopin = F('Chopin_Mazurka_Op6_No1.mei');
const beethoven = F('Beethoven_WoOAnh5_Nr1_1-Breitkopf.mei');
const baumann = F('demo/Baumann-Ludwig_Mondnacht-am-Meer.mei');
const esperoFacs = F('le/la-espero/piece-01/score@1dd5630.mei');
const esperoSetup = F('le/la-espero/piece-01/score@ec3585b.mei');

export const FIXTURES = [
  { key: 'chopin', label: 'Chopin, Mazurka op. 6 no. 1', url: chopin },
  { key: 'beethoven', label: 'Beethoven, Sonatina in G, WoO Anh. 5 no. 1', url: beethoven },
  { key: 'baumann', label: 'Baumann, Mondnacht am Meer (facsimile)', url: baumann },
  { key: 'espero-facs', label: 'La Espero, encoded stage 1dd5630 (facsimile)', url: esperoFacs },
  { key: 'espero-setup', label: 'La Espero, score-setup stage ec3585b (empty bars, facsimile)', url: esperoSetup },
];

export const DEFAULTS = {
  fixture: 'baumann',
  swipeWindowMs: 220,
  holdMs: 300,
  axisPx: 20,
  scrubStepPx: 24,
  scrubBackPx: 6,
  turnPx: 30,
  swipeMinPx: 35,
  slopPx: 10,
  tapReachPx: 16,
  twoStepPx: 24,
  // From the recording of 2026-12-27: short flicks were 102–156 px long, long ones 256–339 px, and
  // their speeds overlapped. So the length decides, and the speed is as good as off.
  octaveMinPx: 180,
  octaveSpeed: 0.3,
  // From the same recording: at 20 and 8 px, 5 of 52 two-finger gestures were taken for the wrong kind.
  sideMovePx: 28,
  sideStillPx: 12,
  sideAccidPx: 30,
  dotHoldMs: 0,
  dotTapMs: 1000,
  dotStillPx: 24,
  twoRestMs: 250,
  // true: the behaviour before two-finger sessions (no turns, no rests, dots only from a still hold)
  twoModeLock: false,
  renderMode: 'auto',
  autoFakeMs: 150,
  fakeIdleMs: 350,
  reloadScope: 'page',
  stripPct: 40,
  facFit: 'screen',
  paneSide: 'right',
  paneStepPx: 16,
  paneGhostDelayMs: 70,
  paneAccidPx: 30,
  // The control bar: 'drawer' is the prototype of 2026-11-10 (src/drawer.js), 'classic' the bar before it,
  // 'tasks' the drawer with one task profile at a time (a prototype of 2026-12-03).
  barLayout: 'drawer',
  // The task profile on show under 'tasks'.
  barTask: 'notes',
  // '' for standalone, where the user chooses the task; a profile's id when a host sets it.
  barHost: '',
  // The drawer's resting size: closed, pad or full.
  barRest: 'pad',
};

const KEY = 'simple-editor-spike-settings';

export function loadSettings() {
  try {
    return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') };
  } catch {
    return { ...DEFAULTS };
  }
}

export function saveSettings(s) {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    // Storage unavailable (private mode); settings last for this page load.
  }
}

const EDITS = 'simple-editor-spike-edits:';

/** The edited copy of a fixture kept in this browser, or null. */
export function loadEdits(key) {
  try {
    return localStorage.getItem(EDITS + key);
  } catch {
    return null;
  }
}

/** Keeps `text` as the edited copy of a fixture; returns false when storage refuses it. */
export function saveEdits(key, text) {
  try {
    localStorage.setItem(EDITS + key, text);
    return true;
  } catch {
    return false;
  }
}

export function discardEdits(key) {
  try {
    localStorage.removeItem(EDITS + key);
  } catch {
    // nothing kept
  }
}

export function discardAllEdits() {
  try {
    // By prefix, not by FIXTURES: this also clears copies of scores no longer offered.
    for (const key of Object.keys(localStorage)) if (key.startsWith(EDITS)) localStorage.removeItem(key);
  } catch {
    // nothing kept
  }
}

/** Binds the settings dialog to `s`; calls `onFixture` when the score choice changes, `onChange` for anything else. */
export function bindSettingsDialog(dialog, s, onFixture, onChange = () => {}) {
  const form = dialog.querySelector('form');
  const fixture = form.elements.fixture;
  for (const f of FIXTURES) fixture.add(new Option(f.label, f.key));

  const sync = () => {
    for (const [name, value] of Object.entries(s)) {
      const input = form.elements[name];
      if (!input) continue;
      if (input.type === 'checkbox') input.checked = !!value;
      else input.value = value;
      const out = input.closest('label')?.querySelector('output');
      if (out) out.textContent = value;
    }
  };

  form.addEventListener('input', (e) => {
    const { name, value, type, checked } = e.target;
    if (!(name in s)) return;
    const prev = s[name];
    s[name] = type === 'range' ? Number(value) : type === 'checkbox' ? checked : value;
    saveSettings(s);
    sync();
    if (name === 'fixture' && prev !== value) onFixture(value);
    else if (name !== 'fixture') onChange(name);
  });

  dialog.querySelector('#settings-reset').addEventListener('click', () => {
    const fixtureBefore = s.fixture;
    Object.assign(s, DEFAULTS, { fixture: fixtureBefore });
    saveSettings(s);
    sync();
  });

  sync();
}
