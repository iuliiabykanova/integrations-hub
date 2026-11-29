import { describe, expect, it } from 'vitest';
import { FakeKv } from './test/fakeKv.ts';
import worker from './worker.ts';

// Routing only: what each handler returns is covered by api.test.ts and releases.test.ts.

function setup() {
  const kv = new FakeKv();
  kv.set('registry.json', JSON.stringify({ remotes: [] }));
  kv.set('remotes/catalog/1.0.0/mf-manifest.json', '{}', { contentType: 'application/json' });
  const env = { RELEASES: kv.asKv() };
  const fetch = (path: string, method = 'GET') =>
    worker.fetch(
      new Request(`https://demo.example${path}`, { method }) as Parameters<typeof worker.fetch>[0],
      env,
    );
  return { fetch };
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
});
