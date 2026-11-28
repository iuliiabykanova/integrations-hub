import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@module-federation/enhanced/runtime', () => ({ registerRemotes: vi.fn() }));
vi.mock('../i18n', () => ({ default: { t: (key: string) => key } }));

const REGISTRY = {
  remotes: [{ name: 'catalog', entry: 'http://localhost:3001/mf-manifest.json' }],
};

const fetchMock = vi.fn<typeof fetch>();
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

// registry.ts remembers its registration in module state: load a fresh copy for every test.
async function loadModules() {
  vi.resetModules();
  const registry = await import('./registry');
  const { registerRemotes } = await import('@module-federation/enhanced/runtime');
  const { RemoteLoadError } = await import('./RemoteLoadError');
  // resetModules does not reset the mock registry: the mock may be the same between tests.
  vi.mocked(registerRemotes).mockReset();
  return { ...registry, registerRemotes: vi.mocked(registerRemotes), RemoteLoadError };
}

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('ensureRemotesRegistered', () => {
  it('fetches the registry once and registers its remotes', async () => {
    const { ensureRemotesRegistered, registerRemotes } = await loadModules();
    fetchMock.mockResolvedValue(json(REGISTRY));

    await ensureRemotesRegistered();
    await ensureRemotesRegistered();

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledWith('/registry.json', { cache: 'no-store' });
    expect(registerRemotes).toHaveBeenCalledWith(REGISTRY.remotes);
  });

  it('rejects a malformed registry as a contract error', async () => {
    const { ensureRemotesRegistered, registerRemotes, RemoteLoadError } = await loadModules();
    fetchMock.mockResolvedValue(json({ remotes: 1 }));

    const error = await ensureRemotesRegistered().catch((e: unknown) => e);

    expect(error).toBeInstanceOf(RemoteLoadError);
    expect(error).toMatchObject({ reason: 'invalid' });
    expect(registerRemotes).not.toHaveBeenCalled();
  });

  it('treats an HTTP error as temporary', async () => {
    const { ensureRemotesRegistered, RemoteLoadError } = await loadModules();
    fetchMock.mockResolvedValue(json({}, 500));

    const error = await ensureRemotesRegistered().catch((e: unknown) => e);

    expect(error).toBeInstanceOf(Error);
    expect(error).not.toBeInstanceOf(RemoteLoadError);
  });

  it('forgets a failed attempt, so the next call fetches again', async () => {
    const { ensureRemotesRegistered, registerRemotes } = await loadModules();
    fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    fetchMock.mockResolvedValue(json(REGISTRY));

    await expect(ensureRemotesRegistered()).rejects.toThrow('Failed to fetch');
    await ensureRemotesRegistered();

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(registerRemotes).toHaveBeenCalledTimes(1);
  });
});
