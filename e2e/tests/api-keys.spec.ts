import { expect, test } from '@playwright/test';
import { en, fill } from '../texts';

const t = en.portal.apiKeys;

test('create a key, copy its secret once, then revoke it', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  // Unique per run: the API keeps keys in memory for as long as it runs.
  const name = `E2E ${Date.now()}`;

  await page.goto('/developer');
  await page.getByLabel(t.form.label).fill(name);
  await page.getByRole('button', { name: t.form.submit }).click();

  // The secret is shown once, with a copy button.
  const secret = page.getByRole('status').getByText(/^ih_live_[0-9a-f]{32}$/);
  await expect(secret).toBeVisible();
  const value = await secret.textContent();
  // The portal announced it (packages/event-bus), and the shell showed its own notification.
  await expect(page.getByText(fill(en.shell.notifications.keyCreated, { name }))).toBeVisible();
  await page.getByRole('button', { name: t.secret.copy }).click();
  await expect(page.getByRole('button', { name: t.secret.copied })).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(value);

  // The list shows only the hint, and the secret is gone once dismissed.
  const row = page.getByRole('row').filter({ hasText: name });
  await expect(row.getByText(fill(t.masked, { hint: value!.slice(-4) }))).toBeVisible();
  await page.getByRole('button', { name: t.secret.dismiss }).click();
  await expect(page.getByText(value!)).toHaveCount(0);

  await row.getByRole('button', { name: fill(t.revokeLabel, { name }) }).click();
  await expect(row.getByText(t.status.revoked)).toBeVisible();
  await expect(page.getByText(fill(en.shell.notifications.keyRevoked, { name }))).toBeVisible();

  // The revoke reached the API: still revoked after a reload.
  await page.reload();
  await expect(
    page.getByRole('row').filter({ hasText: name }).getByText(t.status.revoked),
  ).toBeVisible();
});
