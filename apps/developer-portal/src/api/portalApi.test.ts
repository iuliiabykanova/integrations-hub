// @vitest-environment jsdom
// jsdom for `location`: API_BASE_URL is resolved against the page (see portalApi.ts).
import { on, type HubEvents } from '@integrations-hub/event-bus';
import type { Middleware, UnknownAction } from '@reduxjs/toolkit';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
// The standalone setup: initialize i18next, then register the portal texts (error messages).
import '../i18n';
import '../i18n/resources';
import { createApiKey } from '../features/apiKeys/createApiKey';
import { makeStore } from '../store';
import { FAKE_SECRET, fixtureKeys, installFakeApi } from '../test/fakeApi';
import { portalApi } from './portalApi';

const loadKeys = (store: ReturnType<typeof makeStore>) =>
  store.dispatch(portalApi.endpoints.getApiKeys.initiate()).unwrap();
const cachedKeys = (store: ReturnType<typeof makeStore>) =>
  portalApi.endpoints.getApiKeys.select()(store.getState()).data;

describe('portalApi', () => {
  it('loads the keys from /api/keys on the page origin', async () => {
    const api = installFakeApi();
    const store = makeStore();

    expect(await loadKeys(store)).toEqual(fixtureKeys);
    expect(api.calls).toEqual(['GET /api/keys']);
  });

  it('revokes optimistically and keeps the result', async () => {
    installFakeApi();
    const store = makeStore();
    await loadKeys(store);

    const request = store.dispatch(portalApi.endpoints.revokeApiKey.initiate('key-crm'));
    // Before the server answers, the cached list already shows the key as revoked.
    expect(cachedKeys(store)?.find((k) => k.id === 'key-crm')?.status).toBe('revoked');
    await request.unwrap();

    expect(cachedKeys(store)?.find((k) => k.id === 'key-crm')?.status).toBe('revoked');
  });

  it('rolls a failed revoke back', async () => {
    const api = installFakeApi();
    api.failures.set('POST /api/keys/key-crm/revoke', 500);
    const store = makeStore();
    await loadKeys(store);

    await expect(
      store.dispatch(portalApi.endpoints.revokeApiKey.initiate('key-crm')).unwrap(),
    ).rejects.toMatchObject({ status: 500 });

    expect(cachedKeys(store)?.find((k) => k.id === 'key-crm')?.status).toBe('active');
  });
});

describe('createApiKey', () => {
  it('adds the new key to the cached list without refetching it', async () => {
    const api = installFakeApi();
    const store = makeStore();
    await loadKeys(store);

    const secret = await store.dispatch(createApiKey('Pricing bot'));

    expect(secret).toBe(FAKE_SECRET);
    expect(cachedKeys(store)?.[0]).toMatchObject({ name: 'Pricing bot', hint: secret.slice(-4) });
    expect(api.calls).toEqual(['GET /api/keys', 'POST /api/keys']);
  });

  it('keeps the secret out of the store and out of every dispatched action', async () => {
    installFakeApi();
    const actions: UnknownAction[] = [];
    const record: Middleware = () => (next) => (action) => {
      actions.push(action as UnknownAction);
      return next(action);
    };
    const store = makeStore({ middleware: [record] });
    await loadKeys(store);

    const secret = await store.dispatch(createApiKey('CRM'));

    expect(actions.length).toBeGreaterThan(0);
    expect(JSON.stringify(actions)).not.toContain(secret);
    expect(JSON.stringify(store.getState())).not.toContain(secret);
  });

  it('fails with an error and leaves the list as it was', async () => {
    const api = installFakeApi();
    api.failures.set('POST /api/keys', 503);
    const store = makeStore();
    await loadKeys(store);

    await expect(store.dispatch(createApiKey('CRM'))).rejects.toThrow('HTTP 503');

    expect(cachedKeys(store)).toEqual(fixtureKeys);
  });
});

describe('makeStore', () => {
  it('creates stores that share no cache', async () => {
    installFakeApi();
    const first = makeStore();
    const second = makeStore();

    await loadKeys(first);

    expect(cachedKeys(first)).toBeDefined();
    expect(cachedKeys(second)).toBeUndefined();
  });
});

// What the portal tells the rest of the hub (packages/event-bus): facts, after the server
// confirmed them, without the secret.
describe('hub events', () => {
  const heard: Array<{ type: keyof HubEvents; payload: HubEvents[keyof HubEvents] }> = [];
  let listening: Array<() => void> = [];
  // Per test: only what this test's actions announced.
  beforeEach(() => {
    listening = [
      on('apiKey:created', (payload) => heard.push({ type: 'apiKey:created', payload })),
      on('apiKey:revoked', (payload) => heard.push({ type: 'apiKey:revoked', payload })),
    ];
  });
  afterEach(() => {
    listening.forEach((off) => off());
    heard.length = 0;
  });

  it('announces a created key, without its secret', async () => {
    installFakeApi();
    const store = makeStore();
    await loadKeys(store);

    const secret = await store.dispatch(createApiKey('Pricing bot'));

    expect(heard).toEqual([
      {
        type: 'apiKey:created',
        payload: { version: 1, keyId: cachedKeys(store)![0]!.id, name: 'Pricing bot' },
      },
    ]);
    expect(JSON.stringify(heard)).not.toContain(secret);
  });

  it('announces nothing when creating fails', async () => {
    const api = installFakeApi();
    api.failures.set('POST /api/keys', 503);
    const store = makeStore();

    await expect(store.dispatch(createApiKey('CRM'))).rejects.toThrow();

    expect(heard).toEqual([]);
  });

  it('announces a revoke once the server confirmed it, not optimistically', async () => {
    installFakeApi();
    const store = makeStore();
    await loadKeys(store);

    const request = store.dispatch(portalApi.endpoints.revokeApiKey.initiate('key-crm'));
    // The list is already patched (optimistic), but nothing is announced yet.
    expect(heard).toEqual([]);
    await request.unwrap();

    expect(heard).toEqual([
      { type: 'apiKey:revoked', payload: { version: 1, keyId: 'key-crm', name: 'CRM export' } },
    ]);
  });

  it('announces nothing when the revoke fails', async () => {
    const api = installFakeApi();
    api.failures.set('POST /api/keys/key-crm/revoke', 500);
    const store = makeStore();
    await loadKeys(store);

    await store
      .dispatch(portalApi.endpoints.revokeApiKey.initiate('key-crm'))
      .unwrap()
      .catch(() => {});

    expect(heard).toEqual([]);
  });
});
