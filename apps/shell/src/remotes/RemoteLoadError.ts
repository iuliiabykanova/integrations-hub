/**
 * Why a remote could not be shown:
 * - `timeout`: the remote did not answer in time (temporary, worth retrying)
 * - `unavailable`: network or server error, remote not deployed (temporary, worth retrying)
 * - `invalid`: the remote or the registry breaks the contract; retrying cannot fix it
 */
export type RemoteLoadErrorReason = 'timeout' | 'unavailable' | 'invalid';

/** A failure to load a remote. The fallback UI picks its text from `reason`. */
export class RemoteLoadError extends Error {
  override readonly name = 'RemoteLoadError';

  constructor(
    message: string,
    readonly reason: RemoteLoadErrorReason,
    /** Remote module id, e.g. `catalog/CatalogPage`; undefined for registry errors. */
    readonly remoteId?: string,
    options?: ErrorOptions,
  ) {
    super(message, options);
  }
}

export function isRetryableRemoteError(error: unknown): boolean {
  return !(error instanceof RemoteLoadError && error.reason === 'invalid');
}
