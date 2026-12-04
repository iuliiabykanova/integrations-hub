import { loadRemote } from '@module-federation/enhanced/runtime';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { prefetchRemoteData } from './prefetchRemoteData';
import { ensureRemotesRegistered } from './registry';

vi.mock('@module-federation/enhanced/runtime', () => ({ loadRemote: vi.fn() }));
vi.mock('./registry', () => ({ ensureRemotesRegistered: vi.fn() }));

const loadMock = vi.mocked(loadRemote);
const registerMock = vi.mocked(ensureRemotesRegistered);
const ID = 'catalog/prefetch';

/** Let the promise chain of prefetchRemoteData run to its end. */
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

beforeEach(() => {
  loadMock.mockReset();
  registerMock.mockReset();
  registerMock.mockResolvedValue(undefined);
});

describe('prefetchRemoteData', () => {
  it('registers the remotes, loads the module and calls its default export', async () => {
    const start = vi.fn();
    loadMock.mockResolvedValue({ default: start });

    prefetchRemoteData(ID);
    await settle();

    expect(loadMock).toHaveBeenCalledWith(ID);
    expect(start).toHaveBeenCalledOnce();
  });

  it.each([
    ['the registry fails', () => registerMock.mockRejectedValue(new Error('registry'))],
    ['the remote has no such module', () => loadMock.mockRejectedValue(new Error('no expose'))],
    ['the module has no function to call', () => loadMock.mockResolvedValue({ default: 1 })],
    [
      'the function throws',
      () =>
        loadMock.mockResolvedValue({
          default: () => {
            throw new Error('inside');
          },
        }),
    ],
  ])('ignores it when %s', async (_name, arrange) => {
    arrange();

    // vitest fails the run on an unhandled rejection, so settling quietly is the assertion.
    expect(() => prefetchRemoteData(ID)).not.toThrow();
    await settle();
  });
});
