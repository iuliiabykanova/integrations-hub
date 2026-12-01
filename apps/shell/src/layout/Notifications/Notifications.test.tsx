// @vitest-environment jsdom
import { emit } from '@integrations-hub/event-bus';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import i18n from '../../i18n';
import { NOTIFICATION_TIMEOUT_MS, Notifications } from './index';

// The shell side of a hub event: something a remote emits (here, as the developer portal does)
// becomes a notification in the shell's language. No portal code is involved.

const created = (name: string) =>
  act(() => emit('apiKey:created', { version: 1, keyId: `id-${name}`, name }));

beforeAll(async () => {
  await i18n.changeLanguage('en');
});

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('Notifications', () => {
  it('shows a notification when a remote reports a created key', () => {
    render(<Notifications />);

    created('CRM');

    expect(screen.getByRole('status').textContent).toContain(
      i18n.t('notifications.keyCreated', { name: 'CRM' }),
    );
  });

  it('shows a revoked key in the shell language', async () => {
    render(<Notifications />);
    await act(() => i18n.changeLanguage('ru'));

    act(() => emit('apiKey:revoked', { version: 1, keyId: 'k', name: 'CRM' }));

    expect(screen.getByText(i18n.t('notifications.keyRevoked', { name: 'CRM' }))).toBeTruthy();
    await act(() => i18n.changeLanguage('en'));
  });

  it('goes away on its own', () => {
    render(<Notifications />);
    created('CRM');

    act(() => vi.advanceTimersByTime(NOTIFICATION_TIMEOUT_MS));

    expect(screen.getByRole('status').textContent).toBe('');
  });

  it('can be dismissed, leaving the others', () => {
    render(<Notifications />);
    created('First');
    created('Second');

    fireEvent.click(screen.getAllByRole('button', { name: i18n.t('notifications.dismiss') })[0]!);

    expect(screen.queryByText(/First/)).toBeNull();
    expect(screen.getByText(/Second/)).toBeTruthy();
  });

  it('stops listening once unmounted', () => {
    const { unmount } = render(<Notifications />);
    unmount();

    expect(() => created('Late')).not.toThrow();
    expect(screen.queryByText(/Late/)).toBeNull();
  });
});
