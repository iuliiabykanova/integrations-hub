// Turn a folder into a Workers KV bulk upload: one entry per file, base64 value, content type in
// the metadata (served by the Worker, src/releases.ts). Used by CI to publish a remote version:
//   node infra/cloudflare/scripts/kv-bulk.mjs <dir> <key prefix> > bulk.json
//   wrangler kv bulk put bulk.json --binding RELEASES
// e.g. prefix remotes/catalog/1.1.0 -> keys remotes/catalog/1.1.0/remoteEntry.js, ...

import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const CONTENT_TYPES = {
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.map': 'application/json; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
};

/** @param {string} file */
export const contentTypeOf = (file) =>
  CONTENT_TYPES[/** @type {keyof typeof CONTENT_TYPES} */ (path.extname(file).toLowerCase())] ??
  'application/octet-stream';

/**
 * @param {string} dir
 * @param {string} prefix
 * @returns {{ key: string, value: string, base64: true, metadata: { contentType: string } }[]}
 */
export function toBulk(dir, prefix) {
  const files = fs
    .readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((e) => e.isFile());
  return files
    .map((entry) => {
      const absolute = path.join(entry.parentPath, entry.name);
      const relative = path.relative(dir, absolute).split(path.sep).join('/');
      return {
        key: `${prefix.replace(/\/$/, '')}/${relative}`,
        value: fs.readFileSync(absolute).toString('base64'),
        base64: /** @type {const} */ (true),
        metadata: { contentType: contentTypeOf(entry.name) },
      };
    })
    .sort((a, b) => a.key.localeCompare(b.key));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [dir, prefix] = process.argv.slice(2);
  if (!dir || !prefix || !fs.existsSync(dir)) {
    console.error('usage: kv-bulk.mjs <dir> <key prefix>');
    process.exit(1);
  }
  process.stdout.write(JSON.stringify(toBulk(dir, prefix)));
}
