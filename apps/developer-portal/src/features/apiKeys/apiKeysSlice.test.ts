import type { UnknownAction } from '@reduxjs/toolkit';
import { describe, expect, it } from 'vitest';
import { makeStore, type AppDispatch } from '../../store';
import { createApiKey, keyRevoked, selectAllApiKeys, selectApiKeyById } from './apiKeysSlice';

const NOW = new Date('2026-11-28T10:00:00.000Z');

describe('apiKeys', () => {
  it('starts with the seed keys, newest first', () => {
    const store = makeStore();

    const createdAt = selectAllApiKeys(store.getState()).map((key) => key.createdAt);

    expect(createdAt.length).toBeGreaterThan(0);
    expect(createdAt).toEqual([...createdAt].sort().reverse());
  });

  it('creates an active key and returns its secret', () => {
    const store = makeStore();

    const secret = store.dispatch(createApiKey('  Warehouse v2  ', NOW));

    const [newest] = selectAllApiKeys(store.getState());
    expect(secret).toMatch(/^ih_live_[0-9a-f]{32}$/);
    expect(newest).toMatchObject({
      name: 'Warehouse v2',
      hint: secret.slice(-4),
      createdAt: NOW.toISOString(),
      lastUsedAt: null,
      status: 'active',
    });
  });

  it('keeps the secret out of the store and out of dispatched actions', () => {
    const store = makeStore();
    const actions: UnknownAction[] = [];
    // Records every action the thunk dispatches. createApiKey dispatches plain actions only,
    // so a recording function is enough in place of the full thunk-aware dispatch.
    const dispatch = ((action: UnknownAction) => {
      actions.push(action);
      return store.dispatch(action);
    }) as AppDispatch;

    const secret = createApiKey('CRM', NOW)(dispatch, store.getState, undefined);

    expect(actions).toHaveLength(1);
    expect(JSON.stringify(actions)).not.toContain(secret);
    expect(JSON.stringify(store.getState())).not.toContain(secret);
  });

  it('generates a different secret every time', () => {
    const store = makeStore();

    const first = store.dispatch(createApiKey('A', NOW));
    const second = store.dispatch(createApiKey('B', NOW));

    expect(first).not.toBe(second);
  });

  it('revokes a key and leaves the others alone', () => {
    const store = makeStore();
    const [target, other] = selectAllApiKeys(store.getState()).filter(
      (key) => key.status === 'active',
    );

    store.dispatch(keyRevoked(target!.id));

    expect(selectApiKeyById(store.getState(), target!.id)?.status).toBe('revoked');
    expect(selectApiKeyById(store.getState(), other!.id)?.status).toBe('active');
  });

  it('ignores revoking a key that does not exist', () => {
    const store = makeStore();
    const before = store.getState().apiKeys;

    store.dispatch(keyRevoked('missing'));

    expect(store.getState().apiKeys).toBe(before);
  });
});
