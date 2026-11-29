// An in-memory stand-in for the parts of KVNamespace the Functions use, for tests.

interface Entry {
  value: string;
  metadata: unknown;
}

export class FakeKv {
  readonly entries = new Map<string, Entry>();
  writes = 0;

  /** Store a value the way `wrangler kv bulk put` would (text, or bytes from base64). */
  set(key: string, value: string | Uint8Array, metadata: unknown = null) {
    const text = typeof value === 'string' ? value : new TextDecoder().decode(value);
    this.entries.set(key, { value: text, metadata });
  }

  async get(key: string, type?: 'text' | 'json' | { type: string }): Promise<unknown> {
    const entry = this.entries.get(key);
    if (!entry) return null;
    const kind = typeof type === 'object' ? type.type : (type ?? 'text');
    if (kind === 'json') return JSON.parse(entry.value);
    if (kind === 'arrayBuffer') return new TextEncoder().encode(entry.value).buffer;
    return entry.value;
  }

  async getWithMetadata(key: string, type?: 'text' | 'json' | { type: string }) {
    const entry = this.entries.get(key);
    return { value: await this.get(key, type), metadata: entry?.metadata ?? null };
  }

  async put(key: string, value: string) {
    this.writes += 1;
    this.entries.set(key, { value, metadata: null });
  }

  /** Typed as the real binding, for the code under test. */
  asKv(): KVNamespace {
    return this as unknown as KVNamespace;
  }
}
