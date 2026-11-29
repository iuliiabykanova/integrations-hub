import { expect, test } from '@playwright/test';
import { en } from '../texts';

const nav = (page: import('@playwright/test').Page) =>
  page.getByRole('navigation', { name: en.shell.nav.label });

test('the menu opens both remotes inside the shell', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1, name: en.shell.home.title })).toBeVisible();

  await nav(page).getByRole('link', { name: en.shell.nav.catalog }).click();
  await expect(page).toHaveURL(/\/catalog$/);
  await expect(page.getByRole('heading', { level: 1, name: en.catalog.title })).toBeVisible();
  await expect(page.getByRole('article').first()).toBeVisible();

  await nav(page).getByRole('link', { name: en.shell.nav.developer }).click();
  await expect(page).toHaveURL(/\/developer$/);
  await expect(page.getByRole('heading', { level: 1, name: en.portal.title })).toBeVisible();
  // The shell's layout stays around the remote pages.
  await expect(nav(page)).toBeVisible();
});

test('a deep link opens a remote route on the first load', async ({ page }) => {
  await page.goto('/developer');

  await expect(page.getByRole('heading', { level: 1, name: en.portal.title })).toBeVisible();
  await expect(
    page.getByRole('heading', { level: 2, name: en.portal.apiKeys.title }),
  ).toBeVisible();
});

test('an unknown route shows the shell 404 page', async ({ page }) => {
  await page.goto('/no-such-page');

  await expect(page.getByRole('heading', { name: en.shell.notFound.title })).toBeVisible();
});
