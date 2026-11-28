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
import { ApiKeysSection } from './index';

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

beforeAll(async () => {
  await i18next.changeLanguage('en');
});

afterEach(() => {
  cleanup();
});

describe('ApiKeysSection', () => {
  it('does not create a key without a name', () => {
    renderSection();

    fireEvent.change(nameInput(), { target: { value: '   ' } });

    expect(createButton()).toHaveProperty('disabled', true);
  });

  it('shows the new secret once, then only its hint', () => {
    renderSection();

    fireEvent.change(nameInput(), { target: { value: 'Pricing bot' } });
    fireEvent.click(createButton());

    const banner = screen.getByRole('status');
    const secret = within(banner).getByText(/^ih_live_[0-9a-f]{32}$/).textContent!;
    expect(within(rowOf('Pricing bot')).getByText(`ih_live_…${secret.slice(-4)}`)).toBeTruthy();
    expect(nameInput()).toHaveProperty('value', '');

    fireEvent.click(screen.getByRole('button', { name: t('apiKeys.secret.dismiss') }));

    expect(screen.queryByRole('status')).toBeNull();
    expect(screen.queryByText(secret)).toBeNull();
  });

  it('revokes a key', () => {
    renderSection();
    fireEvent.change(nameInput(), { target: { value: 'Temporary' } });
    fireEvent.click(createButton());

    fireEvent.click(
      screen.getByRole('button', { name: t('apiKeys.revokeLabel', { name: 'Temporary' }) }),
    );

    const row = within(rowOf('Temporary'));
    expect(row.getByText(t('apiKeys.status.revoked'))).toBeTruthy();
    expect(row.queryByRole('button')).toBeNull();
  });
});
