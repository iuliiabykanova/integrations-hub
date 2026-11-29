import { setTimeout as sleep } from 'node:timers/promises';
import Fastify, { type FastifyError, type FastifyServerOptions } from 'fastify';
import type {
  ApiError,
  ApiErrorCode,
  ApiKey,
  CreateApiKeyRequest,
  CreateApiKeyResponse,
  Service,
  Usage,
} from '@integrations-hub/contracts';
import { KEY_NAME_MAX_LENGTH } from './keys.ts';
import { createStore } from './store.ts';

export interface AppOptions {
  /** Fastify logger; off in tests. */
  logger?: FastifyServerOptions['logger'];
  /** Artificial latency for every request, to see loading states in the UI. */
  delayMs?: number;
  /** The git commit this server was built from, reported by /api/health (null if unknown). */
  commit?: string;
}

const createKeySchema = {
  body: {
    type: 'object',
    required: ['name'],
    additionalProperties: false,
    properties: {
      name: { type: 'string', minLength: 1, maxLength: KEY_NAME_MAX_LENGTH },
    },
  },
} as const;

const apiError = (code: ApiErrorCode, message: string): ApiError => ({ error: { code, message } });

/**
 * The mock API as a Fastify instance, not yet listening: server.ts starts it, tests call
 * `app.inject()` without opening a port. Every instance has its own in-memory store.
 */
export function buildApp({ logger = false, delayMs = 0, commit }: AppOptions = {}) {
  const app = Fastify({
    logger,
    ajv: {
      customOptions: {
        // Fastify's defaults coerce types and silently drop unknown fields, so
        // `{ "name": 123, "extra": 1 }` would pass as `{ "name": "123" }`. A contract mock
        // should reject what the real API would reject.
        coerceTypes: false,
        removeAdditional: false,
      },
    },
  });
  const store = createStore();

  if (delayMs > 0) {
    app.addHook('onRequest', async () => {
      await sleep(delayMs);
    });
  }

  // One error shape for every failure (contracts: ApiError).
  app.setErrorHandler<FastifyError>((error, request, reply) => {
    if (error.validation) {
      return reply.code(400).send(apiError('validation', error.message));
    }
    request.log.error(error);
    return reply.code(500).send(apiError('internal', 'Internal server error'));
  });
  app.setNotFoundHandler((request, reply) =>
    reply.code(404).send(apiError('not_found', `Route ${request.method} ${request.url} not found`)),
  );

  // The commit lets a deploy pipeline wait until the new build is the one answering.
  app.get('/api/health', async () => ({ status: 'ok', commit: commit ?? null }));

  app.get<{ Reply: Service[] }>('/api/services', async () => store.listServices());

  app.get<{ Reply: ApiKey[] }>('/api/keys', async () => store.listApiKeys());

  app.post<{ Body: CreateApiKeyRequest; Reply: CreateApiKeyResponse | ApiError }>(
    '/api/keys',
    { schema: createKeySchema },
    async (request, reply) => {
      const name = request.body.name.trim();
      if (!name) {
        return reply.code(400).send(apiError('validation', 'body/name must not be blank'));
      }
      return reply.code(201).send(store.createApiKey(name));
    },
  );

  // POST, not DELETE: a revoked key stays in the list with its status, like in real consoles.
  app.post<{ Params: { id: string }; Reply: ApiKey | ApiError }>(
    '/api/keys/:id/revoke',
    async (request, reply) => {
      const key = store.revokeApiKey(request.params.id);
      if (!key) {
        return reply
          .code(404)
          .send(apiError('not_found', `API key ${request.params.id} not found`));
      }
      return key;
    },
  );

  app.get<{ Reply: Usage }>('/api/usage', async () => store.getUsage());

  return app;
}
