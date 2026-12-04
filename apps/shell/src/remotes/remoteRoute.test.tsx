// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { createMemoryRouter, Outlet, RouterProvider } from 'react-router';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import i18n from '../i18n';
import { loadRemoteComponent } from './loadRemoteComponent';
import { prefetchRemoteData } from './prefetchRemoteData';
import { RemoteLoadError, type RemoteLoadErrorReason } from './RemoteLoadError';
import { remoteRoute } from './remoteRoute';

// Only the network part is replaced; the route, its boundary and RemotePage are real.
vi.mock('./loadRemoteComponent', () => ({ loadRemoteComponent: vi.fn() }));
vi.mock('./prefetchRemoteData', () => ({ prefetchRemoteData: vi.fn() }));

const ID = 'catalog/CatalogPage';
const loadMock = vi.mocked(loadRemoteComponent);
const prefetchMock = vi.mocked(prefetchRemoteData);
const RemoteCatalog = () => <p>Remote catalog</p>;
const failure = (reason: RemoteLoadErrorReason) =>
  new RemoteLoadError(`load ${reason}`, reason, ID);

function renderShell(options?: Parameters<typeof remoteRoute>[1]) {
  const router = createMemoryRouter(
    [
      {
        path: '/',
        element: (
          <>
            <header>Shell header</header>
            <Outlet />
          </>
        ),
        HydrateFallback: () => null,
        children: [{ path: 'catalog', ...remoteRoute(ID, options) }],
      },
    ],
    { initialEntries: ['/catalog'] },
  );
  render(<RouterProvider router={router} />);
}

const retryButton = () => screen.queryByRole('button', { name: i18n.t('remoteError.retry') });

beforeAll(async () => {
  await i18n.changeLanguage('en');
});

beforeEach(() => {
  loadMock.mockReset();
  prefetchMock.mockReset();
});

afterEach(() => {
  cleanup();
});

describe('remoteRoute', () => {
  it('renders the remote page once it is loaded', async () => {
    loadMock.mockResolvedValue(RemoteCatalog);

    renderShell();

    expect(await screen.findByText('Remote catalog')).toBeTruthy();
    expect(loadMock).toHaveBeenCalledWith(ID);
    expect(prefetchMock).not.toHaveBeenCalled();
  });

  it('starts the remote prefetch module before waiting for the page', async () => {
    loadMock.mockImplementation(async () => {
      // The page is still loading, the prefetch is already on its way.
      expect(prefetchMock).toHaveBeenCalledWith('catalog/prefetch');
      return RemoteCatalog;
    });

    renderShell({ prefetch: 'catalog/prefetch' });

    expect(await screen.findByText('Remote catalog')).toBeTruthy();
    expect(prefetchMock).toHaveBeenCalledOnce();
  });

  it.each(['unavailable', 'timeout'] as const)(
    'shows the %s fallback inside the shell layout, with a retry button',
    async (reason) => {
      loadMock.mockRejectedValue(failure(reason));

      renderShell();

      expect(await screen.findByText(i18n.t(`remoteError.${reason}`))).toBeTruthy();
      expect(screen.getByRole('alert')).toBeTruthy();
      expect(screen.getByText('Shell header')).toBeTruthy();
      expect(retryButton()).toBeTruthy();
    },
  );

  it('offers no retry for a broken contract', async () => {
    loadMock.mockRejectedValue(failure('invalid'));

    renderShell();

    expect(await screen.findByText(i18n.t('remoteError.invalid'))).toBeTruthy();
    expect(retryButton()).toBeNull();
  });

  it('contains a remote that crashes while rendering', async () => {
    // React reports the caught render error to the console; the test expects it.
    vi.spyOn(console, 'error').mockImplementation(() => {});
    loadMock.mockResolvedValue(() => {
      throw new Error('remote crashed');
    });

    renderShell();

    expect(await screen.findByText(i18n.t('remoteError.crashed'))).toBeTruthy();
    expect(screen.getByText('Shell header')).toBeTruthy();
    expect(screen.getByText('remote crashed')).toBeTruthy();
  });

  // Regression test for docs/pitfalls.md #1: with `lazy` instead of a loader, the failed route
  // rendered nothing at all, and there was no button to press.
  it('loads the remote again on retry, without a page reload', async () => {
    loadMock.mockRejectedValueOnce(failure('unavailable')).mockResolvedValue(RemoteCatalog);

    renderShell();
    await screen.findByText(i18n.t('remoteError.unavailable'));
    fireEvent.click(retryButton()!);

    expect(await screen.findByText('Remote catalog')).toBeTruthy();
    expect(screen.queryByRole('alert')).toBeNull();
    expect(loadMock).toHaveBeenCalledTimes(2);
  });
});
