import { execSync } from 'node:child_process';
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
  test: {
    include: ['src/**/*.test.ts', 'tools/**/*.test.ts'],
    environment: 'node',
  },
}));
