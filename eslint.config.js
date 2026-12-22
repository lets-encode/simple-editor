import js from '@eslint/js';
import globals from 'globals';
import tseslint from 'typescript-eslint';
import boundaries from './tools/eslint/boundaries.js';

export default tseslint.config(
  // The spike and the probes are not the editor's code and keep their own ways.
  { ignores: ['dist/', 'dist-site/', 'node_modules/', 'spike/', 'probes/', 'fixtures/', 'test-results/', 'playwright-report/'] },

  js.configs.recommended,
  ...tseslint.configs.strict,

  // The editor: which module may import which, and where Verovio may be loaded.
  {
    files: ['src/**/*.ts'],
    plugins: { boundaries },
    rules: {
      'boundaries/module-boundaries': 'error',
      'boundaries/verovio-in-worker': 'error',
      '@typescript-eslint/consistent-type-imports': 'error',
    },
  },

  // What runs under Node.
  {
    files: ['tools/**', 'e2e/**', '*.config.{js,ts}', 'src/**/*.test.ts'],
    languageOptions: { globals: globals.node },
  },

  // Service workers, which are served as they are written.
  {
    files: ['public/sw.js', 'e2e/fixtures/**/sw.js'],
    languageOptions: { globals: globals.serviceworker },
  },
);
