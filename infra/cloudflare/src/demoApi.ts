import type { ApiKey } from '@integrations-hub/contracts';
import { handleApi, type KeysStore } from './api.ts';

// The Durable Object behind /api/*: one instance for the whole demo (worker.ts addresses it by
// a fixed name). A Durable Object handles its requests one at a time, and its storage is
// strongly consistent, so each read-modify-write of the key list (create, revoke) is atomic
// and every later request sees it.
//
// A plain class rather than `extends DurableObject` from "cloudflare:workers": that module only
// exists in the Workers runtime, and this file also runs in the Node tests.

const KEYS = 'keys';

/** KeysStore on a Durable Object's storage (the SQLite backend's key-value API). */
export function durableKeysStore(storage: Pick<DurableObjectStorage, 'get' | 'put'>): KeysStore {
  return {
    load: () => storage.get<ApiKey[]>(KEYS),
    save: (keys) => storage.put(KEYS, keys),
  };
}

/** The Worker's variables a DemoApi reads (wrangler deploy --var GIT_COMMIT:<sha>). */
export interface DemoApiEnv {
  GIT_COMMIT?: string;
}

export class DemoApi {
  private readonly store: KeysStore;
  private readonly commit: string | null;

  constructor(state: DurableObjectState, env: DemoApiEnv = {}) {
    this.store = durableKeysStore(state.storage);
    this.commit = env.GIT_COMMIT ?? null;
  }

  fetch(request: Request): Promise<Response> {
    return handleApi(request, this.store, { commit: this.commit });
  }
}
