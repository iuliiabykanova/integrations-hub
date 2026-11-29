import { defineConfig } from 'vitest/config';

// The Functions' logic runs in Node for tests: Request, Response and crypto are globals there
// as in Workers. KV is replaced by src/test/fakeKv.ts.
export default defineConfig({
  test: {
    include: ['src/**/*.test.ts', 'scripts/**/*.test.mjs'],
    environment: 'node',
  },
});
