import type { ApiError, ApiErrorCode } from '@integrations-hub/contracts';

// Headers that nginx adds in the Docker setup (infra/nginx/headers.conf). The static assets'
// _headers file does not apply to Worker responses, so the Worker sets them itself.
export const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'X-Frame-Options': 'DENY',
} as const;

export const IMMUTABLE = 'public, max-age=31536000, immutable';

export function json(body: unknown, status = 200, cacheControl = 'no-store'): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': cacheControl,
      ...SECURITY_HEADERS,
    },
  });
}

export function apiError(status: number, code: ApiErrorCode, message: string): Response {
  const body: ApiError = { error: { code, message } };
  return json(body, status);
}

/** A 404 that the browser never keeps: the file may appear later (docs/pitfalls.md #26). */
export function notFound(): Response {
  return new Response('Not found', {
    status: 404,
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'no-store',
      ...SECURITY_HEADERS,
    },
  });
}
