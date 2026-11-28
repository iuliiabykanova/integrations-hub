// The HTTP contract of apps/mock-api: request and response bodies of /api/*.
//
// Types only. The package exports no JavaScript (package.json has a "types" condition and no
// "default"), so `import type` is the only way to use it, and nothing from here can end up in
// a bundle. Dates are ISO 8601 strings, as they travel in JSON.

export type ServiceCategory = 'logistics' | 'payments' | 'analytics';

/** An integration in the catalog. Names and descriptions are UI texts, translated by id. */
export interface Service {
  id: string;
  category: ServiceCategory;
}

export type ApiKeyStatus = 'active' | 'revoked';

export interface ApiKey {
  id: string;
  name: string;
  /** The last characters of the secret, to tell keys apart. The full secret is never stored. */
  hint: string;
  createdAt: string;
  /** null if the key has not been used yet. */
  lastUsedAt: string | null;
  status: ApiKeyStatus;
}

/** Body of `POST /api/keys`. */
export interface CreateApiKeyRequest {
  name: string;
}

/** Response of `POST /api/keys`: the only response that contains the secret. */
export interface CreateApiKeyResponse {
  key: ApiKey;
  secret: string;
}

export interface DailyUsage {
  /** Calendar day, e.g. 2026-11-27. */
  date: string;
  requests: number;
}

/** Response of `GET /api/usage`. */
export interface Usage {
  /** Requests allowed per calendar month on the store's plan. */
  monthlyLimit: number;
  /** Requests made since the start of the month. */
  monthToDate: number;
  /** The last 7 days, oldest first. */
  daily: DailyUsage[];
}

export type ApiErrorCode = 'validation' | 'not_found' | 'internal';

/** Body of every 4xx/5xx response. `message` is for developers, not for the UI. */
export interface ApiError {
  error: {
    code: ApiErrorCode;
    message: string;
  };
}
