import { describe, expect, it } from 'vitest';
import { DemoApi } from './demoApi.ts';
import { FakeKv } from './test/fakeKv.ts';
import { FakeDurableStorage } from './test/fakeStorage.ts';
import worker, { API_INSTANCE } from './worker.ts';

// Routing only: what each handler returns is covered by api.test.ts and releases.test.ts.

/** A Durable Object namespace that creates one DemoApi per name, like the runtime does. */
function fakeApiNamespace() {
  const instances = new Map<string, DemoApi>();
  const names: string[] = [];
  const namespace = {
    idFromName: (name: string) => {
      names.push(name);
      return name;
    },
    get: (id: string) => {
      if (!instances.has(id)) {
        const state = { storage: new FakeDurableStorage().asStorage() } as DurableObjectState;
        instances.set(id, new DemoApi(state));
      }
      return { fetch: (request: Request) => instances.get(id)!.fetch(request) };
    },
  };
  return { namespace: namespace as unknown as DurableObjectNamespace, instances, names };
}

function setup() {
  const kv = new FakeKv();
  kv.set('registry.json', JSON.stringify({ remotes: [] }));
  kv.set('remotes/catalog/1.0.0/mf-manifest.json', '{}', { contentType: 'application/json' });
  const api = fakeApiNamespace();
  const env = { RELEASES: kv.asKv(), API: api.namespace };
  const fetch = (path: string, method = 'GET') =>
    worker.fetch(
      new Request(`https://demo.example${path}`, { method }) as Parameters<typeof worker.fetch>[0],
      env,
    );
  return { fetch, api };
}

describe('worker routing', () => {
  it.each([
    ['/api/health', 200, 'application/json; charset=utf-8'],
    ['/registry.json', 200, 'application/json; charset=utf-8'],
    ['/remotes/catalog/1.0.0/mf-manifest.json', 200, 'application/json'],
  ])('routes %s to its handler', async (path, status, contentType) => {
    const response = await setup().fetch(path);

    expect(response.status).toBe(status);
    expect(response.headers.get('content-type')).toBe(contentType);
  });

  it.each([
    ['/remotes/catalog/2.0.0/mf-manifest.json', 'GET'],
    ['/registry.json', 'POST'],
    ['/remotes/catalog/1.0.0/mf-manifest.json', 'DELETE'],
    ['/somewhere-else', 'GET'],
  ])('answers %s (%s) with a 404', async (path, method) => {
    expect((await setup().fetch(path, method)).status).toBe(404);
  });

  it('sends every API request to the same Durable Object, so a write is seen by the next read', async () => {
    const { fetch, api } = setup();

    const created = await worker.fetch(
      new Request('https://demo.example/api/keys', {
        method: 'POST',
        body: JSON.stringify({ name: 'Consistent' }),
        headers: { 'Content-Type': 'application/json' },
      }) as Parameters<typeof worker.fetch>[0],
      { RELEASES: new FakeKv().asKv(), API: api.namespace },
    );
    const keys = await (await fetch('/api/keys')).json<{ name: string }[]>();

    expect(created.status).toBe(201);
    expect(keys[0]?.name).toBe('Consistent');
    expect(api.instances.size).toBe(1);
    expect(new Set(api.names)).toEqual(new Set([API_INSTANCE]));
  });
});
