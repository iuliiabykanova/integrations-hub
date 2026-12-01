import { emit } from '@integrations-hub/event-bus';
import { createApi, fetchBaseQuery } from '@reduxjs/toolkit/query/react';
import type { ApiKey, Usage } from '@integrations-hub/contracts';

/**
 * The API on the page's own origin: the shell's on the shell's page, the portal's standalone.
 * Every dev server (nginx in production) proxies /api to apps/mock-api.
 *
 * In the browser this equals a relative '/api'. It is absolute because fetchBaseQuery builds a
 * `new Request(url)`, and Node (tests) rejects relative URLs: it has no page to resolve them
 * against (docs/pitfalls.md #21). Without a `location` (plain Node) it stays relative.
 */
export const API_BASE_URL = `${globalThis.location?.origin ?? ''}/api`;

/**
 * Server state of the portal: API keys and usage, cached in the portal's own store.
 *
 * Creating a key is deliberately not an endpoint here: RTK Query keeps a mutation's response
 * in the store and in the fulfilled action, and that response holds the one-time secret.
 * See createApiKey (features/apiKeys).
 */
export const portalApi = createApi({
  reducerPath: 'portalApi',
  baseQuery: fetchBaseQuery({ baseUrl: API_BASE_URL }),
  endpoints: (build) => ({
    getApiKeys: build.query<ApiKey[], void>({
      query: () => 'keys',
    }),

    revokeApiKey: build.mutation<ApiKey, string>({
      query: (id) => ({ url: `keys/${encodeURIComponent(id)}/revoke`, method: 'POST' }),
      // Optimistic: the key shows as revoked at once. If the request fails, the patch is
      // undone and the key is active again. No refetch of the whole list either way. The rest
      // of the hub hears about it only once the server confirmed it.
      async onQueryStarted(id, { dispatch, queryFulfilled }) {
        const patch = dispatch(
          portalApi.util.updateQueryData('getApiKeys', undefined, (keys) => {
            const key = keys.find((k) => k.id === id);
            if (key) key.status = 'revoked';
          }),
        );
        try {
          const { data: key } = await queryFulfilled;
          emit('apiKey:revoked', { version: 1, keyId: key.id, name: key.name });
        } catch {
          patch.undo();
        }
      },
    }),

    // Read by both the quota and the chart: two components, one request (RTK Query dedupes
    // subscribers of the same cache entry).
    getUsage: build.query<Usage, void>({
      query: () => 'usage',
    }),
  }),
});

export const { useGetApiKeysQuery, useRevokeApiKeyMutation, useGetUsageQuery } = portalApi;
