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
  // The MEI DOM: ids, indexes, the primitives that change it, undo, what is saved.
  document: [],
  // The worker that holds Verovio. It draws, and knows nothing of the document.
  engine: [],
  // Page extracts, where pages begin, the page on show, hit testing.
  render: ['document', 'engine'],
  // The closed set of operations on the music.
  commands: ['document'],
  // The gesture recogniser, keys, and the table that binds them to actions.
  input: [],
  // The ids a task profile is written in, its checker, the shipped profiles.
  profile: [],
  // Selection, navigation, the action registry, the task in force.
  interaction: ['commands', 'document', 'render', 'input', 'profile'],
  // What the user sees around the score: stage, control bar, HUD, settings, panes.
  shell: ['interaction', 'document', 'profile'],
  // Where a document comes from and goes to: standalone, or hosted in a frame.
  host: ['profile'],
};

/**
 * Modules that other modules may enter only through certain files. File → the modules that may
 * import it; 'any' is every module that MAY_IMPORT lets in. The wiring may use every entrance.
 */
const ENTRANCES = {
  document: {
    'read.ts': 'any',
    'change.ts': ['commands'],
  },
};

/** The one file that may load Verovio, so that no call into it can run on the main thread. */
const VEROVIO_FILE = 'src/engine/worker.ts';
/** The one module that may name Verovio's types. */
const VEROVIO_TYPES = 'engine';

const posix = (p) => p.split(sep).join('/');

/** 'engine' for src/engine/x.ts; '' for a file directly in src/; null for a file outside src/. */
function moduleOf(file, cwd) {
  const parts = posix(relative(cwd, file)).split('/');
  if (parts[0] !== 'src') return null;
  return parts.length > 2 ? parts[1] : '';
}

/** 'read.ts' for an import of '../document/read', with or without its extension. */
function fileIn(module, target, cwd) {
  const file = posix(relative(resolve(cwd, 'src', module), target));
  return file.endsWith('.ts') ? file : `${file}.ts`;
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

/** What is wrong with importing `target` from module `from`: a message and its data, or null. */
function problemWith(from, target, cwd) {
  const to = moduleOf(target, cwd);
  if (to === null || to === from) return null;
  if (to === '') return { messageId: 'wiring', data: { from, file: posix(relative(cwd, target)) } };

  const file = fileIn(to, target, cwd);
  const entrances = ENTRANCES[to];
  if (entrances && !(file in entrances)) {
    return { messageId: 'entrance', data: { to, entrances: Object.keys(entrances).join(' and ') } };
  }
  if (from === '') return null;
  if (!MAY_IMPORT[from].includes(to)) {
    return { messageId: 'forbidden', data: { from, to, allowed: MAY_IMPORT[from].join(', ') || 'no other module' } };
  }
  if (entrances && entrances[file] !== 'any' && !entrances[file].includes(from)) {
    return { messageId: 'reserved', data: { allowed: entrances[file].join(', '), file: `src/${to}/${file}` } };
  }
  return null;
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
      entrance: "'{{to}}' is entered only through {{entrances}}.",
      reserved: "Only {{allowed}} may import {{file}}.",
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
      const problem = problemWith(from, resolve(dirname(context.filename), source), cwd);
      if (problem) context.report({ node, ...problem });
    });
  },
};

const verovioInWorker = {
  meta: {
    type: 'problem',
    docs: { description: `Only ${VEROVIO_FILE} loads Verovio; only ${VEROVIO_TYPES} names its types` },
    schema: [],
    messages: {
      code: `Only ${VEROVIO_FILE} may load Verovio, so that it never runs on the main thread. Go through the engine.`,
      types: `Only '${VEROVIO_TYPES}' may name Verovio's types. Elsewhere, use the engine's own.`,
    },
  },
  create(context) {
    const file = posix(relative(context.cwd, context.filename));
    const from = moduleOf(context.filename, context.cwd);
    if (from === null || file === VEROVIO_FILE) return {};
    // A test may block its main thread, and compares our pages with Verovio's own layout.
    const isTest = /\.test\.ts$/.test(file);
    return eachImport((node, source) => {
      if (source !== 'verovio' && !source.startsWith('verovio/')) return;
      const typeOnly =
        node.importKind === 'type' ||
        node.exportKind === 'type' ||
        (node.type === 'ImportDeclaration' &&
          node.specifiers.length > 0 &&
          node.specifiers.every((s) => s.importKind === 'type'));
      if (typeOnly) {
        if (from !== VEROVIO_TYPES && !isTest) context.report({ node, messageId: 'types' });
      } else if (!isTest) {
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
