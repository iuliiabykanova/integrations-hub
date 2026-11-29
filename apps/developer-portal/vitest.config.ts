import { defineConfig } from 'vitest/config';

// Built by Webpack, tested by vitest: one test runner for the whole monorepo (as in the shell).
export default defineConfig({
  // The same JSX transform as swc-loader in webpack.config.mjs (no `import React` needed).
  oxc: { jsx: { runtime: 'automatic' } },
  test: {
    include: ['src/**/*.test.{ts,tsx}'],
    // Pure logic needs no DOM. Component tests opt in with `// @vitest-environment jsdom`.
    environment: 'node',
    restoreMocks: true,
    unstubGlobals: true,
  },
});
