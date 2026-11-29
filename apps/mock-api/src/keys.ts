import type { ApiKey, CreateApiKeyResponse } from '@integrations-hub/contracts';

// Creating an API key, shared by the Fastify mock API (store.ts) and the demo API on
// Cloudflare Pages Functions (infra/cloudflare): Web Crypto only, which both Node 24 and
// Workers provide as the global `crypto`.

const SECRET_PREFIX = 'ih_live_';
const SECRET_BYTES = 16;
const HINT_LENGTH = 4;
export const KEY_NAME_MAX_LENGTH = 40;

/** A new active key and its secret. Only `key` (with a short hint) is ever stored. */
export function generateApiKey(name: string, now: Date = new Date()): CreateApiKeyResponse {
  const bytes = crypto.getRandomValues(new Uint8Array(SECRET_BYTES));
  const secret = SECRET_PREFIX + Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  const key: ApiKey = {
    id: crypto.randomUUID(),
    name,
    hint: secret.slice(-HINT_LENGTH),
    createdAt: now.toISOString(),
    lastUsedAt: null,
    status: 'active',
  };
  return { key, secret };
}

/** Newest first. */
export const byNewest = (a: ApiKey, b: ApiKey) => b.createdAt.localeCompare(a.createdAt);
