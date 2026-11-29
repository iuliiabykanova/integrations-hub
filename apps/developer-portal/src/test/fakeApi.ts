import type { ApiKey, CreateApiKeyResponse, Usage } from '@integrations-hub/contracts';
import { vi } from 'vitest';

// An in-memory stand-in for apps/mock-api behind `fetch`, for tests. It speaks the same
// contract (@integrations-hub/contracts), so the portal's real data layer (RTK Query and the
// createApiKey thunk) runs unchanged on top of it.

export const fixtureKeys: ApiKey[] = [
  {
    id: 'key-crm',
    name: 'CRM export',
    hint: 'c71e',
    createdAt: '2026-10-02T12:10:00.000Z',
    lastUsedAt: '2026-11-26T09:45:00.000Z',
    status: 'active',
  },
  {
    id: 'key-legacy',
    name: 'Old price feed',
    hint: '04bd',
    createdAt: '2026-03-20T16:00:00.000Z',
    lastUsedAt: null,
    status: 'revoked',
  },
];

export const fixtureUsage: Usage = {
  monthlyLimit: 1000,
  monthToDate: 850,
  daily: [
    { date: '2026-11-26', requests: 50 },
    { date: '2026-11-27', requests: 200 },
  ],
};

export const FAKE_SECRET = 'ih_live_0123456789abcdef0123456789abcdef';

type Route = `${'GET' | 'POST'} /api/${string}`;

/** Replace fetch with the fake API; vitest restores the real one after each test. */
export function installFakeApi() {
  const keys = structuredClone(fixtureKeys);
  const usage = structuredClone(fixtureUsage);
  /** Routes that answer with an error status, e.g. `failures.set('GET /api/keys', 503)`. */
  const failures = new Map<Route, number>();
  const calls: Route[] = [];

  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), {
      status,
      headers: { 'Content-Type': 'application/json' },
    });

  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    // RTK Query passes a Request, the createApiKey thunk a URL string plus init.
    const request = input instanceof Request ? input : new Request(input, init);
    const route = `${request.method} ${new URL(request.url).pathname}` as Route;
    calls.push(route);

    const failure = failures.get(route);
    if (failure) return json({ error: { code: 'internal', message: 'fake failure' } }, failure);

    if (route === 'GET /api/keys') return json(keys);
    if (route === 'GET /api/usage') return json(usage);
    if (route === 'POST /api/keys') {
      const { name } = (await request.json()) as { name: string };
      const key: ApiKey = {
        id: `key-${keys.length + 1}`,
        name,
        hint: FAKE_SECRET.slice(-4),
        createdAt: '2026-11-29T10:00:00.000Z',
        lastUsedAt: null,
        status: 'active',
      };
      keys.unshift(key);
      return json({ key, secret: FAKE_SECRET } satisfies CreateApiKeyResponse, 201);
    }
    const revoke = /^POST \/api\/keys\/([^/]+)\/revoke$/.exec(route);
    if (revoke) {
      const key = keys.find((k) => k.id === decodeURIComponent(revoke[1]!));
      if (!key) return json({ error: { code: 'not_found', message: 'no such key' } }, 404);
      key.status = 'revoked';
      return json(key);
    }
    return json({ error: { code: 'not_found', message: route } }, 404);
  });

  vi.stubGlobal('fetch', fetchMock);
  return { failures, calls };
}
