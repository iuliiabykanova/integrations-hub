import type { ApiError, ApiKey, CreateApiKeyResponse, Usage } from '@integrations-hub/contracts';
import { afterEach, describe, expect, it } from 'vitest';
import { buildApp } from './app.ts';
import { seedApiKeys, seedServices } from './seed.ts';

// Requests go through app.inject(): the full Fastify pipeline (routing, validation, error
// handler), without opening a port.

let app = buildApp();

afterEach(async () => {
  await app.close();
  app = buildApp();
});

const createKey = (payload: Record<string, unknown>) =>
  app.inject({ method: 'POST', url: '/api/keys', payload });

describe('GET /api/health', () => {
  it('reports the commit it was built from', async () => {
    const built = buildApp({ commit: 'abc123' });

    const response = await built.inject({ method: 'GET', url: '/api/health' });

    expect(response.json()).toEqual({ status: 'ok', commit: 'abc123' });
    await built.close();
  });

  it('reports a null commit when it is unknown', async () => {
    const response = await app.inject({ method: 'GET', url: '/api/health' });

    expect(response.json()).toEqual({ status: 'ok', commit: null });
  });
});

describe('GET /api/services', () => {
  it('lists the catalog', async () => {
    const response = await app.inject({ method: 'GET', url: '/api/services' });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual(seedServices);
  });
});

describe('GET /api/keys', () => {
  it('lists keys newest first', async () => {
    const keys = (await app.inject({ method: 'GET', url: '/api/keys' })).json<ApiKey[]>();

    const createdAt = keys.map((k) => k.createdAt);
    expect(keys).toHaveLength(seedApiKeys.length);
    expect(createdAt).toEqual([...createdAt].sort().reverse());
  });
});

describe('POST /api/keys', () => {
  it('creates a key and returns its secret once', async () => {
    const response = await createKey({ name: '  Pricing bot  ' });

    expect(response.statusCode).toBe(201);
    const { key, secret } = response.json<CreateApiKeyResponse>();
    expect(secret).toMatch(/^ih_live_[0-9a-f]{32}$/);
    expect(key).toMatchObject({
      name: 'Pricing bot',
      hint: secret.slice(-4),
      lastUsedAt: null,
      status: 'active',
    });

    const list = await app.inject({ method: 'GET', url: '/api/keys' });
    expect(list.json<ApiKey[]>()[0]).toEqual(key);
    // The secret is not stored: no later response contains it.
    expect(list.body).not.toContain(secret);
  });

  it.each([
    ['a missing name', {}],
    ['an empty name', { name: '' }],
    ['a blank name', { name: '   ' }],
    ['a too long name', { name: 'x'.repeat(41) }],
    // Fastify would coerce these by default (see the ajv options in app.ts).
    ['a number instead of a string', { name: 123 }],
    ['an unknown field', { name: 'CRM', admin: true }],
  ])('rejects %s with a validation error', async (_case, payload) => {
    const response = await createKey(payload);

    expect(response.statusCode).toBe(400);
    expect(response.json<ApiError>().error.code).toBe('validation');
  });

  it('does not add a key when the request is rejected', async () => {
    await createKey({ name: 123 });

    const keys = (await app.inject({ method: 'GET', url: '/api/keys' })).json<ApiKey[]>();
    expect(keys).toHaveLength(seedApiKeys.length);
  });
});

describe('POST /api/keys/:id/revoke', () => {
  it('revokes the key and keeps it in the list', async () => {
    const response = await app.inject({ method: 'POST', url: '/api/keys/key-crm/revoke' });

    expect(response.statusCode).toBe(200);
    expect(response.json<ApiKey>().status).toBe('revoked');
    const keys = (await app.inject({ method: 'GET', url: '/api/keys' })).json<ApiKey[]>();
    expect(keys.find((k) => k.id === 'key-crm')?.status).toBe('revoked');
  });

  it('answers 404 for an unknown key', async () => {
    const response = await app.inject({ method: 'POST', url: '/api/keys/missing/revoke' });

    expect(response.statusCode).toBe(404);
    expect(response.json<ApiError>().error.code).toBe('not_found');
  });
});

describe('GET /api/usage', () => {
  it('returns the quota and the last 7 days', async () => {
    const usage = (await app.inject({ method: 'GET', url: '/api/usage' })).json<Usage>();

    expect(usage.monthlyLimit).toBeGreaterThan(0);
    expect(usage.daily).toHaveLength(7);
  });
});

describe('errors and isolation', () => {
  it('answers unknown routes with the common error shape', async () => {
    const response = await app.inject({ method: 'GET', url: '/api/nope' });

    expect(response.statusCode).toBe(404);
    expect(response.json<ApiError>().error.code).toBe('not_found');
  });

  it('gives every app instance its own data', async () => {
    await createKey({ name: 'Only here' });
    const other = buildApp();

    const keys = (await other.inject({ method: 'GET', url: '/api/keys' })).json<ApiKey[]>();

    expect(keys.map((k) => k.name)).not.toContain('Only here');
    await other.close();
  });

  // Revoking changes a key in place. If the store held the seed objects themselves (no copy in
  // createStore), the change would leak into the shared seed and into every later instance.
  it('does not let a revoke leak into the seed or into later instances', async () => {
    await app.inject({ method: 'POST', url: '/api/keys/key-crm/revoke' });
    const later = buildApp();

    const keys = (await later.inject({ method: 'GET', url: '/api/keys' })).json<ApiKey[]>();

    expect(keys.find((k) => k.id === 'key-crm')?.status).toBe('active');
    expect(seedApiKeys.find((k) => k.id === 'key-crm')?.status).toBe('active');
    await later.close();
  });
});
