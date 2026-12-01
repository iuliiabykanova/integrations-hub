import { EVENT_VERSIONS, type HubEvents, type HubEventType } from './events';

export { EVENT_VERSIONS, type HubEvents, type HubEventType } from './events';

// Typed events between the shell and remotes (docs/adr/0003-events-between-remotes.md).
//
// The channel is the page itself: `window` events named `integrations-hub:<type>`. Every app
// bundles its own copy of this file, and nothing is shared through Module Federation, so the
// shell and the remotes can be built by different bundlers, deployed separately, and still
// talk, as long as they agree on the events in events.ts.

const PREFIX = 'integrations-hub:';

export type Unsubscribe = () => void;

/** Announce that something happened. Subscribers get a frozen copy of the payload. */
export function emit<T extends HubEventType>(
  type: T,
  payload: HubEvents[T],
  target: EventTarget = window,
): void {
  // A copy, so that no subscriber can change what the emitter or another subscriber sees.
  const detail = Object.freeze(structuredClone(payload));
  target.dispatchEvent(new CustomEvent(PREFIX + type, { detail }));
}

function hasVersion(detail: unknown, version: number): boolean {
  return (
    typeof detail === 'object' &&
    detail !== null &&
    (detail as { version?: unknown }).version === version
  );
}

/**
 * Listen for an event; returns the function that stops listening (call it on unmount).
 *
 * Only payloads with the version this build knows reach the handler: an event from an app
 * deployed with a newer (or older) contract is ignored rather than misread. A handler that
 * throws is reported and does not affect the emitter or the other subscribers.
 */
export function on<T extends HubEventType>(
  type: T,
  handler: (payload: HubEvents[T]) => void,
  target: EventTarget = window,
): Unsubscribe {
  const listener = (event: Event) => {
    const { detail } = event as CustomEvent<unknown>;
    if (!hasVersion(detail, EVENT_VERSIONS[type])) return;
    try {
      handler(detail as HubEvents[T]);
    } catch (error) {
      console.error(`[event-bus] a "${type}" handler failed`, error);
    }
  };
  target.addEventListener(PREFIX + type, listener);
  return () => target.removeEventListener(PREFIX + type, listener);
}
