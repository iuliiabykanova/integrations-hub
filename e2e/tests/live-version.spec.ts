import { expect, test } from '@playwright/test';
import { en } from '../texts';

// Which catalog version the browser actually runs, for the deploy and rollback steps of
// infra/scripts/deploy-scenario.sh (production setup only):
//   EXPECT_CATALOG_VERSION=1.1.0 E2E_BASE_URL=http://localhost:8080 pnpm e2e live-version
const expected = process.env.EXPECT_CATALOG_VERSION;

test.skip(!expected, 'set EXPECT_CATALOG_VERSION (run by the deploy scenario)');

test(`the browser runs catalog ${expected ?? ''} from its versioned folder`, async ({ page }) => {
  const catalogFiles: string[] = [];
  page.on('request', (request) => {
    const { pathname } = new URL(request.url());
    if (pathname.startsWith('/remotes/catalog/')) catalogFiles.push(pathname);
  });

  await page.goto('/catalog');
  await expect(page.getByRole('heading', { level: 1, name: en.catalog.title })).toBeVisible();
  await expect(page.getByRole('article').first()).toBeVisible();

  // Every catalog file came from the expected version, none from another one.
  expect(catalogFiles.length).toBeGreaterThan(0);
  const versions = new Set(catalogFiles.map((path) => path.split('/')[3]));
  expect([...versions]).toEqual([expected]);
});
