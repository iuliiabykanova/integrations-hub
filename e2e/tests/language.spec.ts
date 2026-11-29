import { expect, test } from '@playwright/test';
import { en, ru } from '../texts';

// i18next is a shared singleton: one switch in the shell header translates the shell and every
// remote, which add their own namespaces to the same instance.
test('the language switch in the shell translates both remotes', async ({ page }) => {
  await page.goto('/catalog');
  await expect(page.getByRole('heading', { level: 1, name: en.catalog.title })).toBeVisible();

  await page.getByRole('button', { name: 'RU' }).click();

  await expect(page.getByRole('heading', { level: 1, name: ru.catalog.title })).toBeVisible();
  await expect(page.getByRole('link', { name: ru.shell.nav.developer })).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('lang', 'ru');

  await page.getByRole('link', { name: ru.shell.nav.developer }).click();
  await expect(page.getByRole('heading', { level: 1, name: ru.portal.title })).toBeVisible();

  // The choice is remembered (localStorage) across a reload.
  await page.reload();
  await expect(page.getByRole('heading', { level: 1, name: ru.portal.title })).toBeVisible();
});
