import { expect, test } from '@playwright/test';
import { en } from '../texts';

// Failures are simulated in the browser (page.route), so these tests run the same against the
// dev servers and the production setup.

test('an unavailable remote gets a fallback inside the shell, and "Try again" recovers', async ({
  page,
  request,
  baseURL,
}) => {
  // Where the catalog's manifest lives right now (dev: its own origin; production: a versioned
  // folder), from the same registry the shell reads.
  const { remotes } = (await (await request.get('/registry.json')).json()) as {
    remotes: { name: string; entry: string }[];
  };
  const manifest = new URL(remotes.find((r) => r.name === 'catalog')!.entry, baseURL).href;
  await page.route(manifest, (route) => route.abort('connectionrefused'));

  await page.goto('/catalog');

  // After its retries the shell shows the fallback in place of the page; the layout stays.
  const alert = page.getByRole('alert');
  await expect(alert).toContainText(en.shell.remoteError.unavailable, { timeout: 15_000 });
  await expect(page.getByRole('navigation', { name: en.shell.nav.label })).toBeVisible();

  // The remote is back: retrying loads it without a page reload.
  await page.unroute(manifest);
  await page.evaluate(() => ((window as { marker?: number }).marker = 1));
  await alert.getByRole('button', { name: en.shell.remoteError.retry }).click();

  await expect(page.getByRole('heading', { level: 1, name: en.catalog.title })).toBeVisible();
  expect(await page.evaluate(() => (window as { marker?: number }).marker)).toBe(1);
});

test('a failing API request breaks only the list, and "Try again" recovers', async ({ page }) => {
  await page.route('**/api/services', (route) => route.fulfill({ status: 503, body: '{}' }));

  await page.goto('/catalog');

  await expect(page.getByRole('alert')).toContainText(en.catalog.status.error);
  // The page around the list keeps working.
  await expect(page.getByRole('group', { name: en.catalog.filter.label })).toBeVisible();

  await page.unroute('**/api/services');
  await page.getByRole('button', { name: en.catalog.status.retry }).click();

  await expect(page.getByRole('article').first()).toBeVisible();
  await expect(page.getByRole('alert')).toHaveCount(0);
});
