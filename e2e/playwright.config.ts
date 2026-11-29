import { defineConfig } from '@playwright/test';

// Two ways to run:
//   pnpm e2e                                         starts `pnpm dev` and tests it
//   E2E_BASE_URL=http://localhost:8080 pnpm e2e      tests a running setup (CI: infra/compose.yaml)
const externalBaseURL = process.env.E2E_BASE_URL;
const isCI = !!process.env.CI;

export default defineConfig({
  testDir: './tests',
  // No retries: a flaky browser test is a bug to fix, not to hide.
  retries: 0,
  forbidOnly: isCI,
  // The "github" reporter turns failures into annotations on the pull request.
  reporter: isCI ? [['list'], ['github']] : 'list',
  globalSetup: './global-setup.ts',
  use: {
    baseURL: externalBaseURL ?? 'http://localhost:3000',
    // The installed Google Chrome (local machines and GitHub's ubuntu runners have it), so
    // Playwright does not download browsers.
    channel: 'chrome',
    // English UI by default; tests that need Russian switch it in the shell.
    locale: 'en-US',
    trace: 'retain-on-failure',
  },
  // Without E2E_BASE_URL, Playwright starts the dev servers and stops the whole process tree
  // afterwards (watchers included). global-setup.ts waits for the remotes and the API too.
  webServer: externalBaseURL
    ? undefined
    : {
        command: 'pnpm dev',
        cwd: '..',
        url: 'http://localhost:3000',
        reuseExistingServer: false,
        timeout: 120_000,
        stdout: 'ignore',
      },
});
