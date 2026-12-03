// The drawer bar: a prototype of the layout proposed on 2026-11-10, to be judged on a phone.
// A strip that never moves lists the modes, undo, redo and the view button. A drawer slides out of
// it with three resting sizes, like the facsimile sheet: closed (the strip alone), pad and full.
// Closed and pad resize the stage; full covers the score, so it never re-lays out.
// The pad is two rows of six: a button for every two-finger gesture, dashed where the gesture does
// nothing for the current kind. Buttons that belong together sit in a hairline frame, as on the
// classic bar; rows mean nothing, so slots that are free for every kind of a mode go to the mode's
// kinds, and the rows above have less to hold.
// Only the Note pad works: every other button says in the HUD what it stands for.
//
// Task profiles (agreed in outline on 2026-12-03, a first guess at how they look): with
// `actions.tasks` the bar shows one task at a time. A profile names the modes the task may edit
// with (none for a check), the layer the score brings out, and what the user hands back. The
// strip's first button names the task and swaps the pad for the list of tasks, as ⋯ swaps it for
// page, size and settings. A task with one mode draws no mode tabs. The task's label stands on
// the drawer's handle. Whether the user or a host chose the task is not the user's concern, so
// nothing on screen says so.

import { noteIcon } from './icons.js';

const noteSlot = (key, arrow, icon, title, extra = {}) => ({ key, face: () => [arrow, noteIcon(icon)], title, cls: 'icon', ...extra });
const slot = (label, title, extra = {}) => ({ face: () => label, title, ...extra });
const none = (gesture) => ({ face: () => '', title: `${gesture}: nothing in this mode`, dead: true });
const pair = (gesture) => [none(gesture), none(gesture)];
/** Buttons that belong together, drawn in one frame. */
const frame = (...slots) => ({ frame: slots });

const ACROSS = 'Two fingers left / right';
const UPDOWN = 'Two fingers up / down';
const FLICK = 'Fast two-finger flick up / down';
const SIDE = 'One-sided slide';

// The one-sided slide outside Note mode: the left finger owns the start, the right finger the end.
const START = frame(slot('|←', 'Start one note earlier'), slot('|→', 'Start one note later'));
const END = frame(slot('←|', 'End one note earlier'), slot('→|', 'End one note later'));
const PLACE = frame(slot('below', 'Below (then auto, then above)'), slot('above', 'Above (then auto, then below)'));
const nothing = (gesture) => frame(...pair(gesture));
// Filled in when the pad is drawn: the mode's current kind, Delete, and the buttons that choose a
// kind.
const KIND = { kindSlot: true };
const LAST = { lastSlot: true };
const choose = (...keys) => frame(...keys.map((kindKey) => ({ kindKey })));

const MODES = {
  note: {
    label: 'Note',
    pad: () => [
      frame(noteSlot('longer', '←', { dur: 4 }, 'Longer duration'), noteSlot('shorter', '→', { dur: 16 }, 'Shorter duration')),
      frame(noteSlot('down', '↓', { dur: 8, pos: 'bottom' }, 'Pitch down a step'), noteSlot('up', '↑', { dur: 8, pos: 'top' }, 'Pitch up a step')),
      frame(slot('8↓', 'Octave down', { key: 'octaveDown' }), slot('8↑', 'Octave up', { key: 'octaveUp' })),
      frame(
        slot('♭', 'Flat (again to remove)', { key: 'flat', cls: 'accid' }),
        slot('♮', 'Natural (again to remove)', { key: 'natural', cls: 'accid' }),
        slot('♯', 'Sharp (again to remove)', { key: 'sharp', cls: 'accid' }),
      ),
      noteSlot('insert', '', { dur: 4, sparkle: true }, 'Insert notes (entry pane)', { toggle: true }),
      slot('•', 'Dots: none, one, two', { key: 'dots', cls: 'accid' }),
      LAST,
    ],
    more: [
      slot('rest', 'Note ↔ rest'),
      slot('tie', 'Tie to the next note'),
      slot('grace', 'Grace note'),
      slot('x ♭♭', 'Double sharp and double flat'),
      frame(slot('swap←', 'Swap with the note before'), slot('swap→', 'Swap with the note after')),
    ],
  },
  beam: {
    label: 'Beam',
    kinds: [
      ['beam', 'beam'],
      ['tuplet', 'tuplet'],
    ],
    pad: (kind) => [
      kind === 'tuplet' ? frame(slot('−', 'Tuplet ratio: fewer'), slot('+', 'Tuplet ratio: more')) : nothing(ACROSS),
      frame(slot('stem↓', kind === 'tuplet' ? 'Number below' : 'Stems down (then auto, then up)'), slot('stem↑', kind === 'tuplet' ? 'Number above' : 'Stems up (then auto, then down)')),
      kind === 'beam' ? frame(slot('staff↓', 'Move to the staff below'), slot('staff↑', 'Move to the staff above')) : nothing(FLICK),
      START,
      END,
      KIND,
      LAST,
    ],
    more: [choose('beam', 'tuplet'), slot('chord', 'Notes ↔ chord'), slot('graces', 'Grace group')],
  },
  slur: {
    label: 'Slur',
    kinds: [
      ['slur', 'slur'],
      ['tie', 'tie'],
      ['8va', '8va'],
      ['hairpin', '< >'],
      ['pedal', 'pedal'],
    ],
    // Left / right and the fast flick do nothing to any kind of line, so the kinds take their slots.
    pad: (kind) => [
      choose('slur', 'tie', '8va', 'hairpin'),
      kind === 'pedal' ? nothing(UPDOWN) : PLACE,
      ...(kind === 'tie' ? [nothing(SIDE), nothing(SIDE)] : [START, END]),
      KIND,
      LAST,
    ],
    // Hairpins are edited by their two ends, as a slur is, so they are a kind here (David,
    // 2026-12-03). The pad has no slot to spare: the pedal gave up its own and sits above.
    more: [choose('pedal'), slot('gliss', 'Glissando'), slot('- - -', 'Dashed or dotted line')],
  },
  marks: {
    label: 'Marks',
    kinds: [
      ['staccato', 'stacc'],
      ['accent', 'acc'],
      ['tenuto', 'ten'],
      ['marcato', 'marc'],
      ['staccatissimo', 'stmo'],
      ['spiccato', 'spicc'],
      ['fermata', 'ferm'],
      ['trill', 'tr'],
      ['mordent', 'mord'],
      ['turn', 'turn'],
      ['arpeggio', 'arp'],
    ],
    // A mark has a placement and, for a trill, the end of its wavy line: they share one row, and
    // the palette's first six marks take the other. The palette is the direct route to a mark, so
    // there are no buttons for stepping to its neighbour.
    pad: (kind) => [
      choose('staccato', 'accent', 'tenuto', 'marcato', 'staccatissimo', 'spiccato'),
      kind === 'trill' ? END : nothing(SIDE),
      PLACE,
      KIND,
      LAST,
    ],
    more: [choose('fermata', 'trill', 'mordent', 'turn', 'arpeggio')],
  },
};

// The starting guesses of modes.md T3, as far as the spike can show them. `layer` names what the
// score brings out (style.css, `#app[data-layer]`); the notes have none, being most of the ink
// already. A profile with `check` edits nothing and hands back a verdict. Standalone the user
// chooses among the profiles that correct; a check has no place there, having nobody to hand a
// verdict to (David, 2026-12-03), so it shows only when a host sets it (⚙, `barHost`).
// Not here: directives and signs (their modes are not designed) and the check of system and page
// beginnings (the spike lays out its own systems).
// Three texts per profile: `name` on the strip's button, `label` on the drawer's handle (short, set
// in small capitals), `title` wherever the task is spelled out (the HUD, the list, a check's pad).
const PROFILES = [
  { id: 'notes', name: 'Notes', label: 'Correct notes', title: 'Correct the notes', modes: ['note', 'beam'] },
  { id: 'lines', name: 'Lines', label: 'Correct slurs and lines', title: 'Place the slurs and lines', modes: ['slur'], layer: 'lines' },
  { id: 'marks', name: 'Marks', label: 'Correct ornaments', title: 'Articulation and ornaments', modes: ['marks'], layer: 'marks' },
  { id: 'check-notes', check: true, name: 'Check notes', label: 'Check notes', title: 'Are the notes right?', modes: [] },
  { id: 'check-lines', check: true, name: 'Check lines', label: 'Check slurs and ties', title: 'Are the slurs and ties right?', modes: [], layer: 'lines' },
  { id: 'check-marks', check: true, name: 'Check marks', label: 'Check ornaments', title: 'Are the articulations and ornaments right?', modes: [], layer: 'marks' },
  { id: 'check-lyrics', check: true, name: 'Check lyrics', label: 'Check lyrics', title: 'Is the text spelled correctly?', modes: [], layer: 'lyrics' },
];

const RESTS = ['closed', 'pad', 'full'];
const FLICK_SPEED = 0.5; // px per ms: faster than this, the drawer goes on to the next size that way
const TAP_PX = 6;

/**
 * @param {HTMLElement} bar
 * @param {{ page: (d: number) => void, zoom: (d: number) => void, settings: () => void, pages: () => {page: number, count: number}, goto: (page: number) => void,
 *   note: (command: string) => void, pressed: (command: string) => boolean, hud: (text: string) => void,
 *   covers: (px: number, animate: boolean) => void,
 *   prefs: {barRest: string, barTask: string, barHost: string}, savePrefs: () => void, tasks?: boolean }} actions
 */
export function createDrawerBar(bar, actions) {
  const app = bar.parentElement;
  const portrait = matchMedia('(orientation: portrait)');
  const kinds = Object.fromEntries(Object.entries(MODES).filter(([, m]) => m.kinds).map(([k, m]) => [k, m.kinds[0][0]]));
  // With tasks, one profile at a time; without, every mode, as before.
  // A host sets the task and it stays; standalone the user chooses among the tasks that correct.
  const hosted = actions.tasks ? PROFILES.find((p) => p.id === actions.prefs.barHost) : undefined;
  let profile = actions.tasks ? (hosted ?? PROFILES.find((p) => p.id === actions.prefs.barTask && !p.check) ?? PROFILES[0]) : null;
  const modeKeys = () => (profile ? profile.modes : Object.keys(MODES));
  /** The mode on show, or null in a task that edits nothing. */
  let active = modeKeys()[0] ?? null;
  let rest = RESTS.includes(actions.prefs.barRest) ? actions.prefs.barRest : 'pad';
  // What stands in the pad's place: '' (the pad), 'view' (page, size, settings) or 'tasks'.
  let view = '';
  let sizes = { closed: 0, pad: 0, full: 0 };
  let timer;
  // What the panel shows and what the grid gives the bar; the difference lies over the score.
  let shown = 0;
  let flowSize = 0;

  const el = (tag, className) => {
    const e = document.createElement(tag);
    if (className) e.className = className;
    return e;
  };
  const panel = el('div');
  panel.id = 'drawer';
  const more = el('div', 'sec more');
  const pad = el('div', 'sec pad');
  const strip = el('div', 'sec strip');
  const handle = el('div');
  handle.id = 'drawer-handle';
  handle.title = 'Drag, or tap for the next size';
  // Like the sheet's handle, the drawer's carries a label: the task's, on show at every size.
  const taskLabel = el('span', 'label');
  handle.append(el('span', 'grip'), taskLabel);
  panel.append(more, pad, strip, handle);
  app.classList.add('drawer');
  bar.replaceChildren(panel);

  const button = (s) => {
    const b = el('button', s.cls);
    b.type = 'button';
    b.append(...[s.face()].flat());
    b.title = s.title;
    b.setAttribute('aria-label', s.title);
    if (s.dead) {
      b.classList.add('dead');
      b.setAttribute('aria-disabled', 'true');
    }
    if (s.pressed !== undefined) b.setAttribute('aria-pressed', String(s.pressed));
    if (s.span) b.style.setProperty('--span', String(s.span));
    b.addEventListener('click', () => {
      if (s.dead) return actions.hud(s.title);
      if (s.run) return s.run();
      if (s.key && active === 'note') {
        actions.note(s.key);
        if (s.toggle) b.setAttribute('aria-pressed', String(actions.pressed(s.key)));
        return;
      }
      actions.hud(`${s.title} — not built in this prototype`);
    });
    return b;
  };

  // Ruled on 2026-11-10: the view button closes the strip, and Delete is the pad's last slot.
  const deleteSlot = () => slot('⌫', 'Delete', { cls: 'glyph' });
  const viewSlot = () => slot('⋯', 'Page, size and settings', { cls: 'glyph', pressed: view === 'view', run: () => ((view = view === 'view' ? '' : 'view'), draw()) });

  const showLayer = () => {
    if (profile?.layer) app.dataset.layer = profile.layer;
    else delete app.dataset.layer;
  };
  const setProfile = (p) => {
    profile = p;
    active = p.modes[0] ?? null;
    view = '';
    actions.prefs.barTask = p.id;
    actions.savePrefs();
    // A command outside the profile is unavailable, the entry pane included.
    if (!p.modes.includes('note') && actions.pressed('insert')) actions.note('insert');
    showLayer();
    actions.hud(`Task: ${p.title}`);
    draw();
  };
  /** The strip's first button under tasks: it names the task and, standalone, opens the list. It takes the slots the task's tabs leave free. */
  const taskSlot = (tabs) =>
    hosted
      ? slot(profile.name, `Task: ${profile.title}`, { cls: 'task span', span: 4 - tabs, run: () => actions.hud(`Task: ${profile.title}`) })
      : slot(`${profile.name} ▾`, `Task: ${profile.title}. Change the task`, {
          cls: 'task span',
          span: 4 - tabs,
          pressed: view === 'tasks',
          run: () => ((view = view === 'tasks' ? '' : 'tasks'), draw()),
        });
  /** In the pad's place and at its size: the tasks to choose from, each with what it tells the user. */
  const taskList = () =>
    PROFILES.filter((p) => !p.check).map((p) => {
      const name = el('strong');
      name.textContent = p.name;
      const title = el('small');
      title.textContent = p.title;
      return button({ face: () => [name, title], title: p.title, cls: 'task-choice', pressed: p === profile, run: () => setProfile(p) });
    });
  /** A task that edits nothing: its question, and what the user hands back. */
  const checkPad = () => {
    const title = el('span', 'task-title span');
    title.style.setProperty('--span', '6');
    title.textContent = profile.title;
    return [
      title,
      button(slot('⚑ bar', 'Flag the bar of the selection', { cls: 'span', span: 2 })),
      button(slot('✗ no', 'Verdict: not right', { cls: 'span', span: 2 })),
      button(slot('✓ yes', 'Verdict: right', { cls: 'span', span: 2 })),
    ];
  };

  const kindLabel = (mode) => MODES[mode].kinds.find(([k]) => k === kinds[mode])[1];
  const setKind = (k) => {
    kinds[active] = k;
    actions.hud(`${MODES[active].label}: ${k} is the current kind — applying it is not built in this prototype`);
    draw();
  };
  /** Page, size and settings, in the pad's place and at the pad's size. */
  const viewRow = () => {
    const pageSelect = el('select');
    pageSelect.id = 'page-select';
    pageSelect.title = 'Go to page';
    pageSelect.setAttribute('aria-label', 'Go to page');
    pageSelect.addEventListener('change', () => actions.goto(Number(pageSelect.value)));
    const label = el('span', 'view-label');
    label.textContent = 'Page, size, settings';
    return [
      button(slot('◀', 'Previous page', { run: () => actions.page(-1) })),
      pageSelect,
      button(slot('▶', 'Next page', { run: () => actions.page(1) })),
      button(slot('−', 'Smaller', { run: () => actions.zoom(-1) })),
      button(slot('+', 'Larger', { run: () => actions.zoom(1) })),
      button(slot('⚙', 'Gesture settings', { run: () => actions.settings() })),
      label,
    ];
  };

  const refreshPages = () => {
    const select = bar.querySelector('#page-select');
    if (!select) return;
    const { page, count } = actions.pages();
    if (select.options.length !== count) {
      select.replaceChildren(...Array.from({ length: count }, (_, i) => new Option(`${i + 1}/${count}`, String(i + 1))));
    }
    select.value = String(page);
  };

  const draw = () => {
    const m = active ? MODES[active] : { more: [] };
    taskLabel.textContent = profile?.label ?? '';
    // A task with one mode has no other mode to change to, so it draws no tabs.
    const tabs = profile && profile.modes.length < 2 ? [] : modeKeys();
    strip.replaceChildren(
      ...(profile ? [button(taskSlot(tabs.length))] : []),
      ...tabs.map((k) => {
        const mode = MODES[k];
        return button(
          slot(mode.label, k === active ? `${mode.label}: open or close the drawer` : mode.label, {
            cls: 'tab',
            pressed: k === active,
            run: () => {
              if (k === active) return settle(rest === 'closed' ? 'pad' : 'closed');
              active = k;
              view = '';
              draw();
            },
          }),
        );
      }),
      button(slot('↶', 'Undo')),
      button(slot('↷', 'Redo')),
      button(viewSlot()),
    );
    pad.classList.toggle('view', view === 'view');
    pad.classList.toggle('tasks', view === 'tasks');
    const resolve = (s) => {
      if (s === LAST) return deleteSlot();
      if (s === KIND) return slot(kindLabel(active), `${kinds[active]}: on / off`, { cls: 'kind' });
      if (s.kindKey) return slot(m.kinds.find(([k]) => k === s.kindKey)[1], s.kindKey, { pressed: s.kindKey === kinds[active], run: () => setKind(s.kindKey) });
      return s.key === 'insert' ? { ...s, pressed: actions.pressed('insert') } : s;
    };
    const item = (s) => {
      if (!s.frame) return button(resolve(s));
      const f = el('div', s.frame.length > 2 ? 'frame wide' : 'frame');
      f.style.setProperty('--span', String(s.frame.length));
      f.append(...s.frame.map((inner) => button(resolve(inner))));
      return f;
    };
    pad.replaceChildren(...(view === 'view' ? viewRow() : view === 'tasks' ? taskList() : active ? m.pad(kinds[active]).map(item) : checkPad()));
    more.style.setProperty('--more-cols', String(Math.ceil(m.more.flatMap((s) => s.frame ?? s).length / 6)));
    more.replaceChildren(...m.more.map(item));
    refreshPages();
    settle(rest, false);
  };

  /** The three resting sizes, along the axis the drawer slides on. */
  const measure = () => {
    const css = getComputedStyle(panel);
    const px = (name) => parseFloat(css[name]) || 0;
    const dim = (e) => (portrait.matches ? e.offsetHeight : e.offsetWidth);
    const chrome = portrait.matches ? px('paddingTop') + px('paddingBottom') + px('borderTopWidth') : px('paddingLeft') + px('paddingRight') + px('borderRightWidth');
    const closed = chrome + dim(strip);
    sizes = { closed, pad: closed + dim(pad), full: closed + dim(pad) + dim(more) };
  };

  /** Tells the facsimile sheet how far the drawer reaches into the score's area (portrait only: in landscape it comes from the side). */
  const report = (animate) => actions.covers(portrait.matches ? Math.max(0, shown - flowSize) : 0, animate);
  const show = (size, animate = false) => {
    shown = size;
    panel.style.setProperty('--bar-size-now', `${size}px`);
    report(animate);
  };

  /** Snaps to a resting size. The stage takes the room left once the animation is over; full only covers. */
  function settle(to, animate = true) {
    rest = to;
    measure();
    panel.dataset.rest = rest;
    panel.classList.toggle('animate', animate);
    // The view row shows over the score while the drawer is closed, without resizing the stage.
    show(view && rest === 'closed' ? sizes.pad : sizes[rest], animate);
    const flow = () => {
      flowSize = rest === 'closed' ? sizes.closed : sizes.pad;
      app.style.setProperty('--bar-flow', `${flowSize}px`);
      report(false);
    };
    clearTimeout(timer);
    if (animate) timer = setTimeout(flow, 200);
    else flow();
    if (actions.prefs.barRest !== rest) {
      actions.prefs.barRest = rest;
      actions.savePrefs();
    }
  }

  // The handle: a drag follows the finger and snaps on lift; a fast drag goes on to the next size
  // that way; a tap steps closed → pad → full → closed (the route without dragging, WCAG 2.5.7).
  let drag = null;
  const along = (e) => (portrait.matches ? -e.clientY : e.clientX);
  handle.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    try {
      handle.setPointerCapture(e.pointerId);
    } catch {
      // Synthetic events (tests) carry pointer ids the browser does not know.
    }
    measure();
    const from = view && rest === 'closed' ? sizes.pad : sizes[rest];
    drag = { id: e.pointerId, start: along(e), from, size: from, moved: false, t: e.timeStamp, lastAt: along(e), v: 0 };
  });
  handle.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const at = along(e);
    if (Math.abs(at - drag.start) > TAP_PX) drag.moved = true;
    if (!drag.moved) return;
    const dt = e.timeStamp - drag.t;
    if (dt > 0) drag.v = (at - drag.lastAt) / dt;
    drag.t = e.timeStamp;
    drag.lastAt = at;
    drag.size = Math.min(Math.max(drag.from + at - drag.start, sizes.closed), sizes.full);
    panel.classList.remove('animate');
    show(drag.size);
  });
  const lift = (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const d = drag;
    drag = null;
    if (!d.moved) return settle(RESTS[(RESTS.indexOf(rest) + 1) % RESTS.length]);
    let to;
    if (Math.abs(d.v) >= FLICK_SPEED) {
      const ahead = RESTS.filter((r) => (d.v > 0 ? sizes[r] > d.size : sizes[r] < d.size));
      to = ahead.length ? (d.v > 0 ? ahead[0] : ahead.at(-1)) : d.v > 0 ? 'full' : 'closed';
    } else to = RESTS.reduce((a, b) => (Math.abs(sizes[b] - d.size) < Math.abs(sizes[a] - d.size) ? b : a));
    settle(to);
  };
  handle.addEventListener('pointerup', lift);
  handle.addEventListener('pointercancel', lift);

  // Turning the phone swaps rows for columns, so the sizes have to be read again.
  const turned = () => setTimeout(() => settle(rest, false), 0);
  portrait.addEventListener('change', turned);

  showLayer();
  draw();
  return {
    /** The mode on show; null in a task that edits nothing. */
    get mode() {
      return active;
    },
    /** The task's title under task profiles, else undefined. */
    get task() {
      return profile?.title;
    },
    refreshStatus() {
      refreshPages();
    },
    destroy() {
      clearTimeout(timer);
      portrait.removeEventListener('change', turned);
      app.classList.remove('drawer');
      delete app.dataset.layer;
      app.style.removeProperty('--bar-flow');
      actions.covers(0, false);
      bar.replaceChildren();
    },
  };
}
