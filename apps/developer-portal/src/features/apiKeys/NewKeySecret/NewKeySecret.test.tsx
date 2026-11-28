// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import i18next from 'i18next';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
// The standalone setup: initialize i18next, then register the portal texts in it.
import '../../../i18n';
import '../../../i18n/resources';
import { DEVELOPER_PORTAL_NS } from '../../../i18n/namespace';
import { NewKeySecret } from './index';

const t = i18next.getFixedT(null, DEVELOPER_PORTAL_NS);
const SECRET = 'ih_live_0123456789abcdef0123456789abcdef';

/** jsdom has no Clipboard API; each test installs the one it needs (or none). */
function mockClipboard(clipboard: Pick<Clipboard, 'writeText'> | undefined) {
  Object.defineProperty(navigator, 'clipboard', { value: clipboard, configurable: true });
}

const copyButton = () => screen.getByRole('button', { name: t('apiKeys.secret.copy') });

beforeAll(async () => {
  await i18next.changeLanguage('en');
});

afterEach(() => {
  cleanup();
  mockClipboard(undefined);
});

describe('NewKeySecret', () => {
  it('copies the secret and confirms it', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    mockClipboard({ writeText });
    render(<NewKeySecret secret={SECRET} onDismiss={() => {}} />);

    fireEvent.click(copyButton());

    expect(await screen.findByRole('button', { name: t('apiKeys.secret.copied') })).toBeTruthy();
    expect(writeText).toHaveBeenCalledWith(SECRET);
    expect(screen.queryByText(t('apiKeys.secret.copyFailed'))).toBeNull();
  });

  it('asks to copy by hand when the browser refuses', async () => {
    mockClipboard({ writeText: vi.fn().mockRejectedValue(new Error('NotAllowedError')) });
    render(<NewKeySecret secret={SECRET} onDismiss={() => {}} />);

    fireEvent.click(copyButton());

    expect(await screen.findByText(t('apiKeys.secret.copyFailed'))).toBeTruthy();
    expect(copyButton()).toBeTruthy();
  });

  it('asks to copy by hand when there is no Clipboard API (insecure context)', async () => {
    render(<NewKeySecret secret={SECRET} onDismiss={() => {}} />);

    fireEvent.click(copyButton());

    expect(await screen.findByText(t('apiKeys.secret.copyFailed'))).toBeTruthy();
  });

  it('starts over for the next key', async () => {
    mockClipboard({ writeText: vi.fn().mockResolvedValue(undefined) });
    const { rerender } = render(<NewKeySecret key="a" secret={SECRET} onDismiss={() => {}} />);
    fireEvent.click(copyButton());
    await screen.findByRole('button', { name: t('apiKeys.secret.copied') });

    rerender(<NewKeySecret key="b" secret={`${SECRET}x`} onDismiss={() => {}} />);

    expect(copyButton()).toBeTruthy();
  });

  it('hands dismissal to the parent', () => {
    const onDismiss = vi.fn();
    render(<NewKeySecret secret={SECRET} onDismiss={onDismiss} />);

    fireEvent.click(screen.getByRole('button', { name: t('apiKeys.secret.dismiss') }));

    expect(onDismiss).toHaveBeenCalledOnce();
  });
});
