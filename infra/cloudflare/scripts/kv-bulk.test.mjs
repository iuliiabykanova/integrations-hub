import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { contentTypeOf, toBulk } from './kv-bulk.mjs';

describe('toBulk', () => {
  it('makes one base64 entry per file, under the prefix, with its content type', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kv-bulk-'));
    fs.mkdirSync(path.join(dir, 'assets'));
    fs.writeFileSync(path.join(dir, 'mf-manifest.json'), '{"a":1}');
    fs.writeFileSync(path.join(dir, 'assets', 'page.js'), 'export default 1');

    const bulk = toBulk(dir, 'remotes/catalog/1.1.0/');

    expect(bulk.map((e) => e.key)).toEqual([
      'remotes/catalog/1.1.0/assets/page.js',
      'remotes/catalog/1.1.0/mf-manifest.json',
    ]);
    expect(Buffer.from(bulk[0].value, 'base64').toString()).toBe('export default 1');
    expect(bulk[0]).toMatchObject({
      base64: true,
      metadata: { contentType: 'text/javascript; charset=utf-8' },
    });
    fs.rmSync(dir, { recursive: true });
  });

  it('falls back to a binary content type for unknown files', () => {
    expect(contentTypeOf('data.bin')).toBe('application/octet-stream');
  });
});
