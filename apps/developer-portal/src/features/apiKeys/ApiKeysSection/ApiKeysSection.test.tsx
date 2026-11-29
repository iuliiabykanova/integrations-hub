// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import i18next from 'i18next';
import { Provider } from 'react-redux';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
// The standalone setup: initialize i18next, then register the portal texts in it.
import '../../../i18n';
import '../../../i18n/resources';
import { DEVELOPER_PORTAL_NS } from '../../../i18n/namespace';
import { makeStore } from '../../../store';
import { FAKE_SECRET, installFakeApi } from '../../../test/fakeApi';
import { ApiKeysSection } from './index';

// The real data layer (RTK Query, createApiKey) on top of a fake API behind fetch.

// Texts are looked up the way the component does, so the test survives wording changes.
const t = i18next.getFixedT(null, DEVELOPER_PORTAL_NS);

function renderSection() {
  render(
    <Provider store={makeStore()}>
      <ApiKeysSection />
    </Provider>,
  );
}

const nameInput = () => screen.getByLabelText(t('apiKeys.form.label'));
const createButton = () => screen.getByRole('button', { name: t('apiKeys.form.submit') });
const rowOf = (name: string) => screen.getByText(name).closest('tr')!;
const revokeButton = (name: string) =>
  screen.getByRole('button', { name: t('apiKeys.revokeLabel', { name }) });

beforeAll(async () => {
  await i18next.changeLanguage('en');
});

afterEach(() => {
  cleanup();
});

describe('ApiKeysSection', () => {
  it('shows a loading state, then the keys from the API', async () => {
    installFakeApi();
    renderSection();

    expect(screen.getByRole('status').textContent).toBe(t('status.loading'));
    expect(await screen.findByText('CRM export')).toBeTruthy();
  });

  it('shows an error with a retry when the list fails, and recovers', async () => {
    const api = installFakeApi();
    api.failures.set('GET /api/keys', 503);
    renderSection();

    expect(await screen.findByText(t('status.error'))).toBeTruthy();
    api.failures.clear();
    fireEvent.click(screen.getByRole('button', { name: t('status.retry') }));

    expect(await screen.findByText('CRM export')).toBeTruthy();
  });

  it('does not create a key without a name', async () => {
    installFakeApi();
    renderSection();
    await screen.findByText('CRM export');

    fireEvent.change(nameInput(), { target: { value: '   ' } });

    expect(createButton()).toHaveProperty('disabled', true);
  });

  it('shows the new secret once, then only its hint', async () => {
    installFakeApi();
    renderSection();
    await screen.findByText('CRM export');

    fireEvent.change(nameInput(), { target: { value: 'Pricing bot' } });
    fireEvent.click(createButton());

    expect(await screen.findByText(FAKE_SECRET)).toBeTruthy();
    expect(
      within(rowOf('Pricing bot')).getByText(`ih_live_…${FAKE_SECRET.slice(-4)}`),
    ).toBeTruthy();
    expect(nameInput()).toHaveProperty('value', '');

    fireEvent.click(screen.getByRole('button', { name: t('apiKeys.secret.dismiss') }));

    expect(screen.queryByText(FAKE_SECRET)).toBeNull();
  });

  it('keeps the typed name and explains when creating fails', async () => {
    const api = installFakeApi();
    api.failures.set('POST /api/keys', 503);
    renderSection();
    await screen.findByText('CRM export');

    fireEvent.change(nameInput(), { target: { value: 'Pricing bot' } });
    fireEvent.click(createButton());

    expect(await screen.findByText(t('apiKeys.createFailed'))).toBeTruthy();
    expect(nameInput()).toHaveProperty('value', 'Pricing bot');
    expect(screen.queryByText(FAKE_SECRET)).toBeNull();
  });

  it('revokes a key', async () => {
    installFakeApi();
    renderSection();
    await screen.findByText('CRM export');

    fireEvent.click(revokeButton('CRM export'));

    const row = within(rowOf('CRM export'));
    expect(await row.findByText(t('apiKeys.status.revoked'))).toBeTruthy();
    expect(row.queryByRole('button')).toBeNull();
  });

  it('brings the key back and explains when revoking fails', async () => {
    const api = installFakeApi();
    api.failures.set('POST /api/keys/key-crm/revoke', 500);
    renderSection();
    await screen.findByText('CRM export');

    fireEvent.click(revokeButton('CRM export'));

    expect(await screen.findByText(t('apiKeys.revokeFailed'))).toBeTruthy();
    expect(within(rowOf('CRM export')).getByText(t('apiKeys.status.active'))).toBeTruthy();
  });
});
