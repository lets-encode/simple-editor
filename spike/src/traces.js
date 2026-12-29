// Records touches as pointer traces: the tests for the production editor's recogniser.
//
// A trace is one touch session, from the first finger down to the last one up. It holds what the
// recogniser (gestures.js) received and what it answered, in order, one array per step:
//
//   [at, 'down' | 'move' | 'up' | 'cancel', finger, x, y, time]
//   [at, 'elsewhere']                      the finger just down is not a one-finger gesture's (entry pane)
//   [at, 'call', handler, ...arguments]    e.g. [312.4, 'call', 'onScrub', 2]
//   [at, 'timer', handler, ...arguments]   the same, but one of its timers answered, not an event
//
// A replay lets the recogniser's timers run at the 'timer' steps, not when they are due: a busy
// phone runs them late, often after an event that was already waiting.
//
// `at` is when the step happened, `time` the event's own time stamp: the recogniser's timers run
// on the first, its flick window is measured on the second, and on a slow phone they drift apart.
// Both are in ms from the session's first event. Fingers are numbered from 0 as they touch down.

/** The settings the recogniser reads; the last two tell a flick from a long flick (main.js). */
const THRESHOLDS = [
  'swipeWindowMs', 'holdMs', 'axisPx', 'scrubStepPx', 'scrubBackPx', 'turnPx', 'swipeMinPx', 'slopPx',
  'twoStepPx', 'sideMovePx', 'sideStillPx', 'dotHoldMs', 'dotTapMs', 'dotStillPx', 'twoRestMs', 'twoModeLock',
  'octaveMinPx', 'octaveSpeed',
];

const KINDS = { pointerdown: 'down', pointermove: 'move', pointerup: 'up', pointercancel: 'cancel' };

export class TraceRecorder {
  /**
   * Listens on the recogniser's own element. Create it before the recogniser is attached, so that
   * an event is written down before the answers to it.
   * @param {HTMLElement} el
   * @param {object} settings
   */
  constructor(el, settings) {
    this.el = el;
    this.settings = settings;
    this.recording = false;
    /** What the person was asked to do, kept with each trace. */
    this.asked = '';
    this.traces = [];
    /** Called when the last finger of a session lifts. */
    this.onSession = () => {};
    this.start = 0;
    /** @type {Map<number, number>} pointer id to finger number, for the fingers down */
    this.fingers = new Map();
    for (const type of Object.keys(KINDS)) el.addEventListener(type, (e) => this.#event(e));
  }

  /** The recogniser's handlers, each writing down its call before it runs. */
  watch(handlers) {
    const watched = {};
    for (const [name, run] of Object.entries(handlers)) {
      watched[name] = (...args) => {
        // The browser sets `window.event` while an event is being handled.
        this.#step(window.event ? 'call' : 'timer', name, ...args.map(plain));
        return run(...args);
      };
    }
    // `claims` is a question to the page, not an answer from the recogniser.
    if (handlers.claims) {
      watched.claims = (e) => {
        const claimed = handlers.claims(e);
        if (!claimed) this.#step('elsewhere');
        return claimed;
      };
    }
    return watched;
  }

  begin() {
    this.traces = [];
    this.fingers.clear();
    this.recording = true;
  }

  end() {
    this.recording = false;
  }

  count(asked) {
    return this.traces.filter((t) => t.asked === asked).length;
  }

  /** Takes back the latest trace, if it was made for `asked`. */
  dropLast(asked) {
    if (this.traces.at(-1)?.asked === asked) this.traces.pop();
  }

  /**
   * Everything recorded so far, as the text of a file. The file may become public, so it does not say
   * when it was recorded, and names the browser only by its name and main version.
   */
  toFile() {
    return JSON.stringify({
      format: 'simple-editor pointer traces',
      version: 2,
      build: __BUILD__,
      browser: browserName(navigator.userAgent),
      screen: { width: innerWidth, height: innerHeight, pixelRatio: devicePixelRatio },
      thresholds: Object.fromEntries(THRESHOLDS.map((name) => [name, this.settings[name]])),
      traces: this.traces,
    });
  }

  #event(e) {
    if (!this.recording) return;
    const kind = KINDS[e.type];
    if (kind === 'down') {
      if (this.fingers.size === 0) this.#newTrace(e);
      this.fingers.set(e.pointerId, this.nextFinger++);
    }
    const finger = this.fingers.get(e.pointerId);
    // A mouse moving with no button down, or a finger that was down before recording began.
    if (finger === undefined) return;
    this.#step(kind, finger, e.clientX, e.clientY, e.timeStamp - this.start);
    if (kind === 'up' || kind === 'cancel') {
      this.fingers.delete(e.pointerId);
      if (this.fingers.size === 0) this.onSession();
    }
  }

  #newTrace(e) {
    const { x, y, width, height } = this.el.getBoundingClientRect();
    this.start = e.timeStamp;
    this.nextFinger = 0;
    this.traces.push({ asked: this.asked, pointer: e.pointerType, area: { x, y, width, height }, steps: [] });
  }

  #step(...step) {
    if (this.recording) this.traces.at(-1)?.steps.push([performance.now() - this.start, ...step]);
  }
}

/** 'Firefox 162' for a whole user agent. Chrome's also names Safari, and Edge's names both. */
export function browserName(userAgent) {
  const names = [['Edg', 'Edge'], ['Firefox', 'Firefox'], ['Chrome', 'Chrome'], ['Version', 'Safari']];
  for (const [token, name] of names) {
    const version = userAgent.match(new RegExp(`\\b${token}\\w*/(\\d+)`))?.[1];
    if (version) return `${name} ${version}`;
  }
  return 'unknown';
}

/** A handler's argument as plain data: a drag box arrives as a DOMRect. */
function plain(value) {
  if (!(value instanceof DOMRect)) return value;
  const { x, y, width, height } = value;
  return { x, y, width, height };
}
