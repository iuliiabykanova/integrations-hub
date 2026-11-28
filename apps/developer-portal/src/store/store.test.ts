import { describe, expect, it } from 'vitest';
import { createApiKey, selectAllApiKeys } from '../features/apiKeys/apiKeysSlice';
import { makeStore } from './index';

describe('makeStore', () => {
  it('creates stores that share no state', () => {
    const first = makeStore();
    const second = makeStore();

    first.dispatch(createApiKey('Only in the first store'));

    const names = (store: typeof first) => selectAllApiKeys(store.getState()).map((k) => k.name);
    expect(names(first)).toContain('Only in the first store');
    expect(names(second)).not.toContain('Only in the first store');
  });
});
