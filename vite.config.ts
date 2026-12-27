import { execSync } from 'node:child_process';
import { playwright } from '@vitest/browser-playwright';
import { defineConfig } from 'vitest/config';

// What is running: when the build was made and from which commit. Shown on the page.
function build(): string {
  const time = new Date().toISOString().slice(0, 16).replace('T', ' ');
  let commit = 'unknown';
  try {
    commit = (process.env['GITHUB_SHA'] ?? execSync('git rev-parse HEAD').toString()).trim().slice(0, 7);
    if (!process.env['GITHUB_SHA'] && execSync('git status --porcelain').toString().trim() !== '') commit += '+';
  } catch {
    // No git here: the time alone has to do.
  }
  return `${time} UTC · ${commit}`;
}

export default defineConfig(({ command }) => ({
  // A relative base lets the same build run from any path (GitHub Pages serves a repository under /<name>/).
  base: './',
  define: { __BUILD__: JSON.stringify(command === 'build' ? build() : 'dev server') },
  server: { host: true, port: 5180 },
  preview: { host: true, port: 4180 },
  // Verovio's worker loads it as a module.
  worker: { format: 'es' },
  test: {
    projects: [
      {
        extends: true,
        test: {
          name: 'node',
          include: ['src/**/*.test.ts', 'tools/**/*.test.ts'],
          exclude: ['**/*.browser.test.ts'],
          environment: 'node',
        },
      },
      {
        // The document is a browser's DOM, and browsers differ in how they read and write XML.
        extends: true,
        test: {
          name: 'browser',
          include: ['src/**/*.browser.test.ts'],
          browser: {
            enabled: true,
            headless: true,
            screenshotFailures: false,
            provider: playwright(),
            instances: [{ browser: 'chromium' }, { browser: 'firefox' }, { browser: 'webkit' }],
          },
        },
      },
    ],
  },
}));
