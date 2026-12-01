# ADR 0003: Remotes talk through typed window events, not a shared store or module

- Status: accepted
- Date: 2026-12-01

## Context

Parts of the hub need to react to each other: when the developer portal creates an API key,
the shell should tell the user. The parts are separate apps: different teams, different bundlers
(the shell and the portal on Webpack, the catalog on Vite), separate deploys and rollbacks
(ADR 0001). Whatever connects them must not take that independence back.

What is already decided: each remote keeps its own state (the portal's Redux store is not
shared), and the only modules shared through Module Federation are the framework singletons
(`packages/mf-shared`: React, react-dom, i18next, react-i18next).

## Decision

1. **The channel is the page**: `window` `CustomEvent`s named `integrations-hub:<type>`, with
   the payload in `detail` (`packages/event-bus`).
2. **The contract is the event types, not the code.** `HubEvents` (`events.ts`) maps each event
   to its payload. Every app bundles its own small copy of `emit`/`on`; nothing about the bus is
   shared through Module Federation. Two copies of different versions, built by different
   bundlers, still talk.
3. **Every payload carries a `version`.** A subscriber only accepts the version it was built
   with; an event from an app deployed with another contract version is ignored, not misread.
   Incompatible changes bump the version; compatible additions (a new optional field) do not.
4. **Events report facts that already happened** (`apiKey:created` after the server confirmed
   it), past tense, owned by the emitter. They are not commands to another remote.
5. **Subscribers are isolated**: they get a frozen copy of the payload, and a subscriber that
   throws is reported without affecting the emitter or the others.

## Consequences

- No coupling of releases: the bus can change in one app without redeploying the others, as
  long as the event contract holds. Same-version events work across bundlers by construction.
- An event is fire-and-forget: there is no reply, no delivery guarantee, and no replay for a
  subscriber that mounts later. State that a remote needs on mount comes from the API, not from
  past events.
- Same tab only. Other tabs would need `BroadcastChannel` (not needed so far).
- Type safety is at build time per app. At runtime the version check is the safety net; the
  payload is not validated field by field.
- Events are public within the page: any script on it can listen or emit. They must not carry
  secrets (the key's secret never goes on the bus, only its id and name).

## Alternatives considered

- **The bus as a shared Module Federation singleton** (one instance for all apps): one place for
  state such as replay, but every app would depend on one version of the bus at runtime, and a
  change to it would mean coordinated releases: the coupling the registry removes.
- **A shared store** (one Redux store for the shell and the remotes): couples every remote to
  every other remote's state shape and to one Redux version; rejected when the portal got its
  own store.
- **Callbacks passed from the shell as props of the exposed component**: works for the shell and
  one remote, but couples the shell to every remote's API and does not let remotes talk to each
  other.
