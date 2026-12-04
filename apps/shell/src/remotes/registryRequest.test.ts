import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { remoteNameForPath } from './remotePages';

const ENTRY = '/remotes/catalog/1.0.0/mf-manifest.json';
const REGISTRY = { remotes: [{ name: 'catalog', entry: ENTRY }] };

const fetchMock = vi.fn<typeof fetch>();
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
const requested = () => fetchMock.mock.calls.map(([url]) => url);

// The early response is module state: load a fresh copy for every test.
async function loadModule() {
  vi.resetModules();
  return import('./registryRequest');
}

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('remoteNameForPath', () => {
  it.each([
    ['/catalog', 'catalog'],
    ['/catalog/', 'catalog'],
    ['/developer', 'developerPortal'],
    ['/', undefined],
    ['/catalogue', undefined],
    ['/constructor', undefined],
  ])('%s → %s', (pathname, name) => {
    expect(remoteNameForPath(pathname)).toBe(name);
  });
});

describe('startEarlyRequests', () => {
  it('requests the registry and the manifest, and hands the response over once', async () => {
    const { requestRegistry, startEarlyRequests } = await loadModule();
    fetchMock.mockImplementation(() => Promise.resolve(json(REGISTRY)));

    startEarlyRequests('/catalog');
    await vi.waitFor(() => expect(requested()).toEqual(['/registry.json', ENTRY]));

    // The body is still readable after the manifest warm-up read its own copy.
    expect(await (await requestRegistry()).json()).toEqual(REGISTRY);
    expect(fetchMock).toHaveBeenCalledTimes(2);

    await requestRegistry();
    expect(requested()).toEqual(['/registry.json', ENTRY, '/registry.json']);
  });

  it('does nothing on a route of the shell itself', async () => {
    const { startEarlyRequests } = await loadModule();
    startEarlyRequests('/');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('passes a failure to the first caller only, so a retry requests again', async () => {
    const { requestRegistry, startEarlyRequests } = await loadModule();
    fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    fetchMock.mockResolvedValue(json(REGISTRY));

    startEarlyRequests('/catalog');

    await expect(requestRegistry()).rejects.toThrow('Failed to fetch');
    expect((await requestRegistry()).ok).toBe(true);
  });

  it.each([
    ['an HTTP error', () => json({}, 500)],
    ['a malformed registry', () => json({ remotes: 1 })],
  ])('leaves %s to the regular path', async (_name, response) => {
    const { requestRegistry, startEarlyRequests } = await loadModule();
    fetchMock.mockResolvedValueOnce(response());

    startEarlyRequests('/catalog');
    const received = await requestRegistry();

    expect(received.bodyUsed).toBe(false);
    expect(requested()).toEqual(['/registry.json']);
  });
});
