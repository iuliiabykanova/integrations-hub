# ADR 0004: A failing remote degrades only its own route

- Status: accepted
- Date: 2026-12-04

## Context

The shell loads every remote at runtime, from wherever `/registry.json` points (ADR 0001). Each
of those requests can fail on its own: the registry, the remote's `mf-manifest.json`, its
`remoteEntry.js`, the exposed module, and then the remote's own rendering. Remotes are deployed
by other teams on their own schedule, so "the catalog is broken" has to be a normal situation
for the shell, not an outage of the whole hub.

What the user must keep in any case: the header, the navigation, the language switch and every
other section. What they should get for the broken section: a clear message, a way to try
again without losing the page, and no endless spinner.

## Decision

1. **One remote = one route with its own boundary.** `remoteRoute(id)`
   (`apps/shell/src/remotes/remoteRoute.ts`) gives a route a `loader` that loads the remote, a
   `RemotePage` that renders it, and a `RemoteErrorBoundary`. A failed load and a crash while the
   remote renders end up in that boundary and replace only the route's outlet; the layout stays.
   Errors of the shell itself go to the root `AppErrorPage`, which offers a full reload.
2. **The remote is loaded in a `loader`, not in `lazy`.** In react-router 8.5.1 a route whose
   `lazy` rejected is cut from rendering together with its error boundary: the user would see an
   empty page (pitfall #1). A loader's error is rendered by the route's boundary.
3. **Each attempt has a timeout: 8 s** for registry, manifest, entry and module together
   (`withTimeout` in `resilience.ts`). Without it a hanging server means a spinner forever. The
   download is not cancelled (`loadRemote()` takes no `AbortSignal`): if it finishes later, the
   MF runtime keeps it, and the next attempt joins it instead of starting over (pitfall #4).
4. **Temporary failures are retried twice**, after 0.5 s and 1.5 s (`withRetry`). The MF
   runtime forgets a failed manifest or entry, so a plain second `loadRemote()` fetches again,
   with no cache busting (pitfall #3).
5. **Failures are classified** (`RemoteLoadError.reason`), and the class decides both the retry
   and the message:
   - `timeout`, `unavailable` (network, 5xx, 404, a runtime error): retried, "try again";
   - `invalid` (a malformed registry, a module without a default component): a deploy mistake
     that retrying cannot fix, so no retries and no "Try again" button;
   - `crashed` (any other error: the remote loaded but threw while rendering): "try again".
6. **"Try again" is a navigation to the same URL**, not a page reload. react-router runs the
   loader of a route without data again; the rest of the page, its state and the other remotes
   stay as they are.
7. **Errors are never cached by the browser.** Remote files are `immutable` for a year (ADR
   0001), but a 404 sent with that header stays in the browser after the file appears, and
   retries, "Try again" and even a reload get the cached 404 (pitfall #26). nginx sends
   `immutable` only with 200/206/304, the Worker of the demo sends `no-store` with a 404, and the
   smoke test checks both.
8. **Faster happy path, same failure path.** On a deep link to a remote's route, the shell's
   entry requests the registry and the manifest early, while its own chunks still load
   (`registryRequest.ts`). The early response is used once; if it failed, the regular path
   above gets the same error and handles it as usual, and a retry goes to the network again.

## Consequences

- A broken or slow remote costs only its own section. The other remotes, which share nothing
  with it but the framework singletons, keep working.
- **Worst case before the fallback: about 26 s** (3 attempts × 8 s plus 2 s of pauses), when the
  server accepts connections but never answers. Most failures (server down, 404, refused) fail
  fast and cost only the pauses, about 2 s. The 8 s timeout is a trade-off between slow mobile
  connections and how long a user waits; it is not measured on real users.
- Retries multiply load on a server that is already failing: up to 3 requests per user per
  visit, with fixed pauses and no jitter. Acceptable for this hub; a large audience would need
  jitter or a circuit breaker.
- The boundary catches errors in rendering and in the loader. Errors in the remote's event
  handlers and async code (a failed API call) are the remote's own business: the catalog shows
  its own error with its own "Try again" for the API (`e2e/tests/resilience.spec.ts` covers both).
- If an async chunk of a remote (not its entry) fails, the browser may keep the failed
  `import()`, and only a reload helps (pitfall #8, unverified).
- Everything here lives in the shell. A remote does not need to know about the timeouts,
  retries or the fallback, and remotes on Webpack and on Vite get the same handling.
- Covered by tests: `resilience.test.ts`, `RemoteLoadError.test.ts`,
  `loadRemoteComponent.test.ts`, `remoteRoute.test.tsx`, `registryRequest.test.ts` (unit), and
  `e2e/tests/resilience.spec.ts` (an unavailable remote in a real browser, then recovery without a
  reload), on dev and on the production layout.

## Alternatives considered

- **`React.lazy` + `Suspense` + an error boundary around the outlet.** Works, but loading starts
  only when React renders the route, after the router has already switched to it, and a failed
  `React.lazy` is cached by React: retrying needs a new lazy component. A router loader starts
  earlier, keeps the previous page on screen during a client-side navigation, and retries by
  navigating.
- **react-router's `lazy`**: rejected because of pitfall #1 (empty page instead of the boundary).
- **Module Federation's retry plugin** (`@module-federation/retry-plugin`): retries inside the MF
  runtime, with cache busting and alternative domains. Not taken: it covers only MF requests, not
  the registry or the overall timeout, and the shell needs one policy and one error type for the
  whole load anyway. Our retries need no cache busting (pitfall #3); a second domain is not part
  of this setup.
- **One error boundary for the whole app.** Simpler, but any broken remote would take down the
  layout and every other section, which is the opposite of the point of microfrontends.
- **No retries, only the fallback with "Try again".** Leaves every short network blip to the
  user. Two automatic retries hide most of them at a cost of about 2 s in the worst fast-failure
  case.
