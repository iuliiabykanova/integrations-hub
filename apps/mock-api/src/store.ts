import { randomBytes, randomUUID } from 'node:crypto';
import type { ApiKey, CreateApiKeyResponse, Service, Usage } from '@integrations-hub/contracts';
import { seedApiKeys, seedServices, seedUsage } from './seed.ts';

const SECRET_PREFIX = 'ih_live_';
const SECRET_BYTES = 16;
const HINT_LENGTH = 4;

export interface Store {
  listServices(): Service[];
  /** Newest first. */
  listApiKeys(): ApiKey[];
  createApiKey(name: string, now?: Date): CreateApiKeyResponse;
  /** The revoked key, or undefined if there is no such key. Revoking twice is a no-op. */
  revokeApiKey(id: string): ApiKey | undefined;
  getUsage(): Usage;
}

/**
 * In-memory data for one server instance. Each call starts from a fresh copy of the seed,
 * so tests do not share state and the seed itself is never modified.
 */
export function createStore(): Store {
  const keys = new Map(structuredClone(seedApiKeys).map((key) => [key.id, key]));
  const services = structuredClone(seedServices);
  const usage = structuredClone(seedUsage);

  return {
    listServices: () => structuredClone(services),

    listApiKeys: () =>
      structuredClone([...keys.values()]).sort((a, b) => b.createdAt.localeCompare(a.createdAt)),

    createApiKey(name, now = new Date()) {
      const secret = SECRET_PREFIX + randomBytes(SECRET_BYTES).toString('hex');
      const key: ApiKey = {
        id: randomUUID(),
        name,
        hint: secret.slice(-HINT_LENGTH),
        createdAt: now.toISOString(),
        lastUsedAt: null,
        status: 'active',
      };
      // Only the hint is kept: the secret leaves the server once, in this response.
      keys.set(key.id, key);
      return { key: structuredClone(key), secret };
    },

    revokeApiKey(id) {
      const key = keys.get(id);
      if (!key) return undefined;
      key.status = 'revoked';
      return structuredClone(key);
    },

    getUsage: () => structuredClone(usage),
  };
}
