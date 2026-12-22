// The editor's modules and what each may import, as lint rules. Dependencies point one way.
//
// A module is a folder directly under src/. It may import from itself, from the modules listed
// for it here, and from nothing else of ours. Files directly in src/ are the wiring (the page's
// entry, mount) and may import every module; no module imports them.
//
// To add a module, add it here first: a folder under src/ that this table does not name is an
// error, so the table cannot fall behind the code.

import { dirname, relative, resolve, sep } from 'node:path';

/** Module → the modules it may import. */
export const MAY_IMPORT = {
  // The worker that holds Verovio, and with it the document.
  engine: [],
  // The closed set of operations on the music, each written as Verovio edit actions.
  commands: ['engine', 'mirror'],
  // A read-only copy of the engine's export, and the indexes read from it. Never saved.
  mirror: ['engine'],
  // What is on show: the page on screen, its index, hit testing.
  render: ['engine'],
  // The gesture recogniser, keys, and the table that binds them to actions.
  input: [],
  // The ids a task profile is written in, its checker, the shipped profiles.
  profile: [],
  // Selection, navigation, the action registry, the task in force.
  interaction: ['commands', 'mirror', 'render', 'input', 'profile'],
  // What the user sees around the score: stage, control bar, HUD, settings, panes.
  shell: ['interaction', 'mirror', 'profile'],
  // Where a document comes from and goes to: standalone, or hosted in a frame.
  host: ['profile'],
};

/** The one file that may load Verovio, so that no call into it can run on the main thread. */
const VEROVIO_FILE = 'src/engine/worker.ts';
/** Modules that may name Verovio's types (never its code): the engine, and the edit actions' one user. */
const VEROVIO_TYPES = ['engine', 'commands'];

const posix = (p) => p.split(sep).join('/');

/** 'engine' for src/engine/x.ts; '' for a file directly in src/; null for a file outside src/. */
function moduleOf(file, cwd) {
  const parts = posix(relative(cwd, file)).split('/');
  if (parts[0] !== 'src') return null;
  return parts.length > 2 ? parts[1] : '';
}

/** Calls `visit(node, source)` for every static import or re-export, and for import('literal'). */
function eachImport(visit) {
  const withSource = (node) => {
    if (node.source && typeof node.source.value === 'string') visit(node, node.source.value);
  };
  return {
    ImportDeclaration: withSource,
    ExportNamedDeclaration: withSource,
    ExportAllDeclaration: withSource,
    ImportExpression: withSource,
  };
}

const moduleBoundaries = {
  meta: {
    type: 'problem',
    docs: { description: 'A module imports only from the modules listed for it in tools/eslint/boundaries.js' },
    schema: [],
    messages: {
      unknown: "src/{{name}}/ is not in the table of modules (tools/eslint/boundaries.js). Add it there, with what it may import.",
      forbidden: "'{{from}}' may not import from '{{to}}'. It may import from: {{allowed}}.",
      wiring: "'{{from}}' may not import {{file}}: files directly in src/ wire the modules together and are imported by none of them.",
    },
  },
  create(context) {
    const cwd = context.cwd;
    const from = moduleOf(context.filename, cwd);
    if (from === null) return {};
    if (from !== '' && !(from in MAY_IMPORT)) {
      return { Program: (node) => context.report({ node, messageId: 'unknown', data: { name: from } }) };
    }
    return eachImport((node, source) => {
      if (!source.startsWith('.')) return;
      const target = resolve(dirname(context.filename), source);
      const to = moduleOf(target, cwd);
      if (to === null || from === '' || to === from) return;
      if (to === '') {
        context.report({ node, messageId: 'wiring', data: { from, file: posix(relative(cwd, target)) } });
      } else if (!MAY_IMPORT[from].includes(to)) {
        const allowed = MAY_IMPORT[from].join(', ') || 'no other module';
        context.report({ node, messageId: 'forbidden', data: { from, to, allowed } });
      }
    });
  },
};

const verovioInWorker = {
  meta: {
    type: 'problem',
    docs: { description: `Only ${VEROVIO_FILE} loads Verovio; its types may be named in ${VEROVIO_TYPES.join(' and ')}` },
    schema: [],
    messages: {
      code: `Only ${VEROVIO_FILE} may load Verovio, so that it never runs on the main thread. Go through the engine.`,
      types: `Verovio's types may be named only in: ${VEROVIO_TYPES.join(', ')}. Elsewhere, use the engine's and the commands' own types.`,
    },
  },
  create(context) {
    const file = posix(relative(context.cwd, context.filename));
    const from = moduleOf(context.filename, context.cwd);
    if (from === null || file === VEROVIO_FILE) return {};
    // Tests of the engine run Verovio under Node, where there is no main thread to block.
    const engineTest = from === 'engine' && /\.test\.ts$/.test(file);
    return eachImport((node, source) => {
      if (source !== 'verovio' && !source.startsWith('verovio/')) return;
      const typeOnly =
        node.importKind === 'type' ||
        node.exportKind === 'type' ||
        (node.type === 'ImportDeclaration' &&
          node.specifiers.length > 0 &&
          node.specifiers.every((s) => s.importKind === 'type'));
      if (typeOnly) {
        if (!VEROVIO_TYPES.includes(from)) context.report({ node, messageId: 'types' });
      } else if (!engineTest) {
        context.report({ node, messageId: 'code' });
      }
    });
  },
};

export default {
  rules: {
    'module-boundaries': moduleBoundaries,
    'verovio-in-worker': verovioInWorker,
  },
};
