import { defineConfig } from 'vitest/config';

// A config of its own, so tests do not load vite.config.ts with the Module Federation plugin:
// unit tests import modules directly, the federation runtime has nothing to do there.
export default defineConfig({
  oxc: { jsx: { runtime: 'automatic' } },
  test: {
    include: ['src/**/*.test.{ts,tsx}'],
    // Pure logic needs no DOM. Component tests opt in with `// @vitest-environment jsdom`.
    environment: 'node',
    restoreMocks: true,
    unstubGlobals: true,
  },
});
