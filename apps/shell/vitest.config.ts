import { defineConfig } from 'vitest/config';

// The shell is built by Webpack, but its tests run on Vite (vitest), like the Vite remotes'
// will: one test runner for the whole monorepo. Only transpilation matters here.
export default defineConfig({
  // The same JSX transform as swc-loader in webpack.config.mjs (no `import React` needed).
  oxc: { jsx: { runtime: 'automatic' } },
  test: {
    include: ['src/**/*.test.{ts,tsx}'],
    // Pure logic needs no DOM. Component tests opt in with `// @vitest-environment jsdom`.
    environment: 'node',
    restoreMocks: true,
  },
});
