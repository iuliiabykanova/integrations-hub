import { describe, expect, it } from 'vitest';
import { IMMUTABLE } from './http.ts';
import { serveRegistry, serveRemoteFile } from './releases.ts';
import { FakeKv } from './test/fakeKv.ts';

const MANIFEST = '{"metaData":{"publicPath":"auto"}}';

function releases() {
  const kv = new FakeKv();
  kv.set('remotes/catalog/1.1.0/mf-manifest.json', MANIFEST, {
    contentType: 'application/json; charset=utf-8',
  });
  kv.set('remotes/catalog/1.1.0/assets/page.js', 'export default 1', {
    contentType: 'text/javascript; charset=utf-8',
  });
  return kv;
}

describe('serveRemoteFile', () => {
  it('serves a published file with its content type, cached for a year', async () => {
    const response = await serveRemoteFile('catalog/1.1.0/assets/page.js', releases().asKv());

    expect(response.status).toBe(200);
    expect(await response.text()).toBe('export default 1');
    expect(response.headers.get('content-type')).toBe('text/javascript; charset=utf-8');
    expect(response.headers.get('cache-control')).toBe(IMMUTABLE);
    expect(response.headers.get('x-content-type-options')).toBe('nosniff');
  });

  it.each([
    'catalog/9.9.9/mf-manifest.json',
    'catalog/1.1.0',
    'catalog/1.1.0/../../registry.json',
    'catalog//1.1.0/mf-manifest.json',
  ])('answers %s with a plain 404, not the shell', async (path) => {
    const response = await serveRemoteFile(path, releases().asKv());

    expect(response.status).toBe(404);
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(await response.text()).not.toContain('id="root"');
  });
});

describe('serveRegistry', () => {
  it('serves the registry, never cached', async () => {
    const kv = new FakeKv();
    kv.set('registry.json', JSON.stringify({ remotes: [{ name: 'catalog', entry: '/x' }] }));

    const response = await serveRegistry(kv.asKv());

    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(await response.json()).toEqual({ remotes: [{ name: 'catalog', entry: '/x' }] });
  });

  it('is a 404 before the first release', async () => {
    expect((await serveRegistry(new FakeKv().asKv())).status).toBe(404);
  });
});
