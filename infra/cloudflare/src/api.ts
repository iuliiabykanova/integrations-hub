import type { ApiKey, CreateApiKeyResponse } from '@integrations-hub/contracts';
import { KEY_NAME_MAX_LENGTH, byNewest, generateApiKey } from '../../../apps/mock-api/src/keys.ts';
import { seedApiKeys, seedServices, seedUsage } from '../../../apps/mock-api/src/seed.ts';
import { apiError, json } from './http.ts';

// The demo's mock API: the same routes and contract as apps/mock-api (Fastify), for Cloudflare
// Workers, where Fastify does not run. Services and usage are the same seed data; API keys
// live in KV so that they survive between requests (a Worker keeps no memory between them).
//
// KV is eventually consistent: a write is visible at once where it was made and within about
// a minute elsewhere. Good enough for a demo; a real API would use a database.

type Store = Pick<KVNamespace, 'get' | 'put'>;

const KEYS = 'api:keys';
/** The demo is public: keep the stored list small (the oldest keys drop out). */
export const MAX_KEYS = 50;

async function loadKeys(store: Store): Promise<ApiKey[]> {
  return (await store.get<ApiKey[]>(KEYS, 'json')) ?? structuredClone(seedApiKeys);
}

const saveKeys = (store: Store, keys: ApiKey[]) =>
  store.put(KEYS, JSON.stringify(keys.sort(byNewest).slice(0, MAX_KEYS)));

/** The body of POST /api/keys, as strict as the Fastify schema (no coercion, no extra fields). */
function parseName(body: unknown): string | undefined {
  if (typeof body !== 'object' || body === null || Array.isArray(body)) return undefined;
  const fields = Object.keys(body);
  const { name } = body as Record<string, unknown>;
  if (fields.length !== 1 || typeof name !== 'string') return undefined;
  if (name.length > KEY_NAME_MAX_LENGTH || name.trim() === '') return undefined;
  return name.trim();
}

const REVOKE = /^\/api\/keys\/([^/]+)\/revoke$/;

export async function handleApi(request: Request, store: Store, now = new Date()) {
  const { pathname } = new URL(request.url);
  const route = `${request.method} ${pathname}`;

  try {
    if (route === 'GET /api/health') return json({ status: 'ok', commit: null });
    if (route === 'GET /api/services') return json(seedServices);
    if (route === 'GET /api/usage') return json(seedUsage);
    if (route === 'GET /api/keys') return json((await loadKeys(store)).sort(byNewest));

    if (route === 'POST /api/keys') {
      const name = parseName(await request.json().catch(() => undefined));
      if (!name) {
        return apiError(
          400,
          'validation',
          `body must be { "name": string of 1-${KEY_NAME_MAX_LENGTH} characters }`,
        );
      }
      const created: CreateApiKeyResponse = generateApiKey(name, now);
      // Only the key (with its hint) is stored; the secret leaves once, in this response.
      await saveKeys(store, [created.key, ...(await loadKeys(store))]);
      return json(created, 201);
    }

    const revoke = request.method === 'POST' ? REVOKE.exec(pathname) : null;
    if (revoke) {
      const id = decodeURIComponent(revoke[1]!);
      const keys = await loadKeys(store);
      const key = keys.find((k) => k.id === id);
      if (!key) return apiError(404, 'not_found', `API key ${id} not found`);
      key.status = 'revoked';
      await saveKeys(store, keys);
      return json(key);
    }

    return apiError(404, 'not_found', `Route ${request.method} ${pathname} not found`);
  } catch {
    return apiError(500, 'internal', 'Internal server error');
  }
}
