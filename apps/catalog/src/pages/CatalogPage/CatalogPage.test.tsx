// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import i18next from 'i18next';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
// The standalone setup: initialize i18next before the page registers its texts.
import '../../i18n';
import { CATALOG_NS } from '../../i18n/namespace';
import CatalogPage from './index';

const t = i18next.getFixedT(null, CATALOG_NS);

const SERVICES = [
  { id: 'expressDelivery', category: 'logistics' },
  { id: 'cardPayments', category: 'payments' },
  { id: 'salesAnalytics', category: 'analytics' },
];

const ok = (body: unknown) => new Response(JSON.stringify(body), { status: 200 });

/** Replace fetch; vitest restores the real one after each test (unstubGlobals). */
function mockFetch(...responses: Array<Response | Error>) {
  const fetchMock = vi.fn<typeof fetch>();
  for (const response of responses) {
    if (response instanceof Error) fetchMock.mockRejectedValueOnce(response);
    else fetchMock.mockResolvedValueOnce(response);
  }
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

const serviceName = (id: string) => t(`services.${id}.name` as 'services.expressDelivery.name');

beforeAll(async () => {
  await i18next.changeLanguage('en');
});

afterEach(() => {
  cleanup();
});

describe('CatalogPage', () => {
  it('shows a loading state, then the services from the API', async () => {
    const fetchMock = mockFetch(ok(SERVICES));

    render(<CatalogPage />);

    expect(screen.getByRole('status').textContent).toBe(t('status.loading'));
    expect(await screen.findByText(serviceName('expressDelivery'))).toBeTruthy();
    expect(screen.getAllByRole('article')).toHaveLength(SERVICES.length);
    expect(fetchMock).toHaveBeenCalledWith('/api/services', expect.anything());
  });

  it('filters by category', async () => {
    mockFetch(ok(SERVICES));
    render(<CatalogPage />);
    await screen.findByText(serviceName('expressDelivery'));

    fireEvent.click(screen.getByRole('button', { name: t('categories.payments') }));

    expect(screen.getAllByRole('article')).toHaveLength(1);
    expect(screen.getByText(serviceName('cardPayments'))).toBeTruthy();
  });

  it('says so when a category has no services', async () => {
    mockFetch(ok([{ id: 'expressDelivery', category: 'logistics' }]));
    render(<CatalogPage />);
    await screen.findByText(serviceName('expressDelivery'));

    fireEvent.click(screen.getByRole('button', { name: t('categories.analytics') }));

    expect(screen.getByText(t('status.empty'))).toBeTruthy();
  });

  it.each([
    ['the API answers with an error', new Response('{}', { status: 503 })],
    ['the network fails', new TypeError('Failed to fetch')],
    ['the body is not a list', ok({ services: [] })],
  ])('shows an error with a retry when %s, and recovers', async (_case, failure) => {
    const fetchMock = mockFetch(failure, ok(SERVICES));
    render(<CatalogPage />);

    expect((await screen.findByRole('alert')).textContent).toContain(t('status.error'));
    // The filters stay usable: only the list failed.
    expect(screen.getByRole('group', { name: t('filter.label') })).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: t('status.retry') }));

    expect(await screen.findByText(serviceName('salesAnalytics'))).toBeTruthy();
    expect(screen.queryByRole('alert')).toBeNull();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
