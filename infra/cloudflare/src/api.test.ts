import type { ApiError, ApiKey, CreateApiKeyResponse } from '@integrations-hub/contracts';
import { describe, expect, it } from 'vitest';
import { seedApiKeys, seedServices } from '../../../apps/mock-api/src/seed.ts';
import { MAX_KEYS, handleApi } from './api.ts';
import { durableKeysStore } from './demoApi.ts';
import { FakeDurableStorage } from './test/fakeStorage.ts';

// The same contract as the Fastify mock API (apps/mock-api/src/app.test.ts), on Workers.

const call = (storage: FakeDurableStorage, method: string, path: string, body?: unknown) =>
  handleApi(
    new Request(`https://demo.example${path}`, {
      method,
      body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body),
      headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
    }),
    durableKeysStore(storage.asStorage()),
  );

const keysOf = async (storage: FakeDurableStorage) =>
  (await call(storage, 'GET', '/api/keys')).json<ApiKey[]>();

describe('demo API', () => {
  it('serves services, usage and health from the shared seed', async () => {
    const storage = new FakeDurableStorage();

    expect(await (await call(storage, 'GET', '/api/services')).json()).toEqual(seedServices);
    expect((await call(storage, 'GET', '/api/usage')).status).toBe(200);
    expect(await (await call(storage, 'GET', '/api/health')).json()).toEqual({
      status: 'ok',
      commit: null,
    });
    expect(storage.writes).toBe(0);
  });

  it('starts from the seed keys, newest first, without writing', async () => {
    const storage = new FakeDurableStorage();

    const keys = await keysOf(storage);

    expect(keys).toHaveLength(seedApiKeys.length);
    expect(keys.map((k) => k.createdAt)).toEqual(
      keys
        .map((k) => k.createdAt)
        .sort()
        .reverse(),
    );
    expect(storage.writes).toBe(0);
  });

  it('creates a key, returns the secret once and stores only the hint', async () => {
    const storage = new FakeDurableStorage();

    const response = await call(storage, 'POST', '/api/keys', { name: '  Pricing bot  ' });

    expect(response.status).toBe(201);
    const { key, secret } = await response.json<CreateApiKeyResponse>();
    expect(secret).toMatch(/^ih_live_[0-9a-f]{32}$/);
    expect(key).toMatchObject({ name: 'Pricing bot', hint: secret.slice(-4), status: 'active' });
    expect((await keysOf(storage))[0]).toEqual(key);
    expect(JSON.stringify([...storage.data.values()])).not.toContain(secret);
  });

  it.each([
    ['a missing name', {}],
    ['a blank name', { name: '   ' }],
    ['a too long name', { name: 'x'.repeat(41) }],
    ['a number', { name: 123 }],
    ['an unknown field', { name: 'CRM', admin: true }],
    ['invalid JSON', '{"name":'],
  ])('rejects %s like the Fastify API does', async (_case, body) => {
    const storage = new FakeDurableStorage();

    const response = await call(storage, 'POST', '/api/keys', body);

    expect(response.status).toBe(400);
    expect((await response.json<ApiError>()).error.code).toBe('validation');
    expect(storage.writes).toBe(0);
  });

  it('revokes a key and keeps it in the list', async () => {
    const storage = new FakeDurableStorage();

    const response = await call(storage, 'POST', '/api/keys/key-crm/revoke');

    expect(response.status).toBe(200);
    expect((await keysOf(storage)).find((k) => k.id === 'key-crm')?.status).toBe('revoked');
  });

  it('answers unknown keys and routes with the common error shape', async () => {
    const storage = new FakeDurableStorage();

    const missingKey = await call(storage, 'POST', '/api/keys/nope/revoke');
    const missingRoute = await call(storage, 'GET', '/api/nope');
    const wrongMethod = await call(storage, 'DELETE', '/api/keys');

    for (const response of [missingKey, missingRoute, wrongMethod]) {
      expect(response.status).toBe(404);
      expect((await response.json<ApiError>()).error.code).toBe('not_found');
    }
  });

  it(`keeps at most ${MAX_KEYS} keys, dropping the oldest`, async () => {
    const storage = new FakeDurableStorage();

    for (let i = 0; i < MAX_KEYS + 2; i += 1) {
      await call(storage, 'POST', '/api/keys', { name: `Key ${i}` });
    }

    const keys = await keysOf(storage);
    expect(keys).toHaveLength(MAX_KEYS);
    expect(keys.some((k) => k.id === 'key-legacy')).toBe(false);
  });

  it('turns a storage failure into a 500 with the common error shape', async () => {
    const storage = new FakeDurableStorage();
    storage.put = async () => {
      throw new Error('storage write limit');
    };

    const response = await call(storage, 'POST', '/api/keys', { name: 'CRM' });

    expect(response.status).toBe(500);
    expect((await response.json<ApiError>()).error.code).toBe('internal');
  });
});
