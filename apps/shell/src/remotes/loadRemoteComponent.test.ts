import { loadRemote } from '@module-federation/enhanced/runtime';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { loadRemoteComponent } from './loadRemoteComponent';
import { ensureRemotesRegistered } from './registry';
import { RemoteLoadError } from './RemoteLoadError';

vi.mock('@module-federation/enhanced/runtime', () => ({ loadRemote: vi.fn() }));
vi.mock('./registry', () => ({ ensureRemotesRegistered: vi.fn() }));
// Error texts are not under test: return the key, so no i18next init is needed.
vi.mock('../i18n', () => ({ default: { t: (key: string) => key } }));

const ID = 'catalog/CatalogPage';
const Page = () => null;
const loadRemoteMock = vi.mocked(loadRemote);

beforeEach(() => {
  vi.useFakeTimers();
  loadRemoteMock.mockReset();
  vi.mocked(ensureRemotesRegistered).mockReset().mockResolvedValue();
});

afterEach(() => {
  vi.useRealTimers();
});

/** Start loading and run every timer (timeouts, pauses) until the result settles. */
async function settle(id = ID): Promise<{ value: unknown } | { error: unknown }> {
  const result = loadRemoteComponent(id).then(
    (value) => ({ value }),
    (error: unknown) => ({ error }),
  );
  await vi.runAllTimersAsync();
  return result;
}

/** Like `settle`, for a load that must fail: returns the rejection reason. */
async function settleError(id = ID): Promise<unknown> {
  const result = await settle(id);
  if (!('error' in result)) throw new Error('Expected the load to fail');
  return result.error;
}

describe('loadRemoteComponent', () => {
  it('registers the remotes and returns the default export', async () => {
    loadRemoteMock.mockResolvedValue({ default: Page });

    expect(await settle()).toEqual({ value: Page });
    expect(ensureRemotesRegistered).toHaveBeenCalled();
    expect(loadRemoteMock).toHaveBeenCalledWith(ID);
  });

  it('survives temporary failures', async () => {
    loadRemoteMock
      .mockRejectedValueOnce(new Error('network'))
      .mockRejectedValueOnce(new Error('network'))
      .mockResolvedValue({ default: Page });

    expect(await settle()).toEqual({ value: Page });
    expect(loadRemoteMock).toHaveBeenCalledTimes(3);
  });

  it('gives up after 3 attempts with an "unavailable" error keeping the cause', async () => {
    const cause = new Error('Failed to get manifest');
    loadRemoteMock.mockRejectedValue(cause);

    const error = await settleError();

    expect(error).toBeInstanceOf(RemoteLoadError);
    expect(error).toMatchObject({ reason: 'unavailable', remoteId: ID, cause });
    expect(loadRemoteMock).toHaveBeenCalledTimes(3);
  });

  it('does not retry a module without a default component', async () => {
    loadRemoteMock.mockResolvedValue({ default: 'not a component' });

    const error = await settleError();

    expect(error).toMatchObject({ reason: 'invalid', remoteId: ID });
    expect(loadRemoteMock).toHaveBeenCalledTimes(1);
  });

  it('passes a broken registry through without retries', async () => {
    vi.mocked(ensureRemotesRegistered).mockRejectedValue(
      new RemoteLoadError('errors.registryInvalid', 'invalid'),
    );

    const error = await settleError();

    expect(error).toMatchObject({ reason: 'invalid', remoteId: undefined });
    expect(ensureRemotesRegistered).toHaveBeenCalledTimes(1);
    expect(loadRemoteMock).not.toHaveBeenCalled();
  });

  it('times out a hanging remote after every attempt: 3 × 8 s plus pauses', async () => {
    loadRemoteMock.mockReturnValue(new Promise(() => {}));
    const startedAt = Date.now();

    const error = await settleError();

    expect(error).toMatchObject({ reason: 'timeout', remoteId: ID });
    expect(loadRemoteMock).toHaveBeenCalledTimes(3);
    expect(Date.now() - startedAt).toBe(3 * 8000 + 500 + 1500);
  });
});
