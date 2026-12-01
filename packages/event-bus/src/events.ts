// The contract between the shell and the remotes: every event a part of the hub may emit, and
// its payload. Like @integrations-hub/contracts for the HTTP API, this is what independently
// deployed apps agree on; the code that carries the events is a small copy in each bundle.
//
// Every payload has a `version`. Change a payload in a way old subscribers cannot read, and
// its version goes up: subscribers built against the old version then ignore it instead of
// misreading it (see `on` in index.ts).

export interface HubEvents {
  /** The developer portal created an API key (after the server confirmed it). */
  'apiKey:created': { version: 1; keyId: string; name: string };
  /** The developer portal revoked an API key (after the server confirmed it). */
  'apiKey:revoked': { version: 1; keyId: string; name: string };
}

export type HubEventType = keyof HubEvents;

/** The payload version of each event in this build of the contract. */
export const EVENT_VERSIONS: { readonly [T in HubEventType]: HubEvents[T]['version'] } = {
  'apiKey:created': 1,
  'apiKey:revoked': 1,
};
