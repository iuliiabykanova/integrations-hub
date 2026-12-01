import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['src/**/*.test.ts'],
    // The bus runs on window events: a DOM is needed.
    environment: 'jsdom',
    restoreMocks: true,
  },
});
