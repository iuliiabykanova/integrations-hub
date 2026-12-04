import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const fetchMock = vi.fn<typeof fetch>();
const ok = () => new Response('[]', { status: 200 });

// The prefetched response is module state: load a fresh copy for every test.
async function loadModule() {
  vi.resetModules();
  return import('./servicesRequest');
}

beforeEach(() => {
  fetchMock.mockReset();
  fetchMock.mockImplementation(() => Promise.resolve(ok()));
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  vi.useRealTimers();
});

describe('requestServices', () => {
  it('requests the services when nothing was prefetched', async () => {
    const { requestServices } = await loadModule();
    const signal = new AbortController().signal;

    await requestServices(signal);

    expect(fetchMock).toHaveBeenCalledWith('/api/services', { signal });
  });

  it('hands over a prefetched response once, then requests again', async () => {
    const { prefetchServices, requestServices } = await loadModule();
    const prefetched = ok();
    fetchMock.mockResolvedValueOnce(prefetched);

    prefetchServices();
    expect(await requestServices()).toBe(prefetched);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    expect(await requestServices()).not.toBe(prefetched);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('passes a prefetch failure to the page, and a retry goes to the network', async () => {
    const { prefetchServices, requestServices } = await loadModule();
    fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'));

    prefetchServices();

    await expect(requestServices()).rejects.toThrow('Failed to fetch');
    expect((await requestServices()).ok).toBe(true);
  });

  it('drops a prefetched response that is too old', async () => {
    vi.useFakeTimers();
    const { PREFETCH_MAX_AGE_MS, prefetchServices, requestServices } = await loadModule();
    const prefetched = ok();
    fetchMock.mockResolvedValueOnce(prefetched);

    prefetchServices();
    vi.advanceTimersByTime(PREFETCH_MAX_AGE_MS + 1);

    expect(await requestServices()).not.toBe(prefetched);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
