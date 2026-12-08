# Measurements

What sharing React and i18next through Module Federation costs and saves, and how fast a remote
route renders. Reproduce with `pnpm measure` (`DEMO_URL=… pnpm measure` adds the public demo);
the script is `e2e/measure/measure.ts`.

Run of 2026-12-02: macOS, Node 24.19.0, Google Chrome 158.0.8127.89, through Playwright 1.65.1.

## Method

- **Two builds of the same code.** _Shared_: as in production, `packages/mf-shared` shares
  `react`, `react/jsx-runtime`, `react-dom`, `react-dom/client`, `i18next` and `react-i18next` as
  singletons. _Not shared_: `MF_SHARED=none`, every app bundles its own copies.
- **Laid out like production**: the shell at `/`, the remotes in `/remotes/<name>/<version>/`, a
  `registry.json`, served by a small Node server with gzip (level 6) and an SPA fallback; `/api`
  is the real mock API (`buildApp().inject()`).
- **Bytes**: one user journey with a cold cache (home → catalog → developer portal through the
  menu), JavaScript transferred per step as reported by Chrome (gzip on the wire, and decoded). A
  step ends when its page or the shell's fallback is on screen and no request was in flight for
  2 s (longer than the shell's retry pauses).
- **Timings**: deep links with a cold cache on a throttled connection (Chrome's "Slow 4G": 150 ms,
  1.6 Mbit/s) and a 4× slower CPU; median of 5 runs. LCP from `PerformanceObserver`; the remote's
  files and the API call from Resource Timing (`responseEnd`, ms from navigation start).

## Bundle size: shared vs not shared

JavaScript per step (gzip on the wire / decoded):

| Step              | Shared              | Not shared                                     | Difference       |
| ----------------- | ------------------- | ---------------------------------------------- | ---------------- |
| Home (the shell)  | 164.5 KB / 508.3 KB | 151.5 KB / 482.7 KB                            | shared: +13.0 KB |
| → /catalog        | +38.4 KB / 116.3 KB | +51.0 KB / 154.1 KB                            | shared: −12.6 KB |
| → /developer      | +63.7 KB / 200.5 KB | +83.2 KB / 260.3 KB                            | shared: −19.5 KB |
| **Whole journey** | **266.6 KB**        | **285.7 KB**                                   | shared: −19.1 KB |
| Remotes work      | yes                 | **no**: the shell showed its fallback for both |

What this says:

- **The host is a little heavier with sharing** (+13 KB, +9 %): shared modules become separate
  chunks, plus the Module Federation share scope runtime. Not sharing would make the shell's own
  first load smaller.
- **Every remote route is lighter** (−25 % on the catalog, −23 % on the portal), so sharing pays
  off from the first remote on, and the saving grows with each remote.
- **The saving is smaller than "a React per remote".** An exposed page is rendered by the shell,
  so `react-dom` (the big part) stays in the shell either way. What a remote would duplicate is
  `react`, `jsx-runtime`, `i18next` and `react-i18next`.
- **The main reason for the singletons is correctness, not bytes**: without them both remotes
  were broken (the shell's fallback "temporarily unavailable"; the exact error was not
  investigated). One React is needed for hooks across the shell and the remotes, and one i18next
  for the shared language switch.

## Rendering a remote route (shared build)

Deep links, cold cache, Slow 4G + 4× CPU, median of 5 runs, ms:

| Route        | FCP  | registry.json | mf-manifest | remoteEntry | /api | **LCP** |
| ------------ | ---- | ------------- | ----------- | ----------- | ---- | ------- |
| `/` (shell)  | 1408 | —             | —           | —           | —    | 1408    |
| `/catalog`   | 1404 | 1515          | 1680        | 2074        | 2445 | 2464    |
| `/developer` | 1408 | 1515          | 1680        | 2159        | 2411 | 2252    |

The same on the public demo (Cloudflare Workers; measured from one location with the same
throttling on top, so real network latency adds to it):

| Route        | FCP  | registry.json | mf-manifest | remoteEntry | /api | **LCP** |
| ------------ | ---- | ------------- | ----------- | ----------- | ---- | ------- |
| `/catalog`   | 1968 | 2195          | 2473        | 2889        | 3618 | 3636    |
| `/developer` | 1868 | 2038          | 2210        | 2711        | 3139 | 2812    |

What this says:

- The shell paints its layout at the same time on every route (FCP ≈ 1.4 s locally): a remote
  does not delay the first paint, the header and navigation.
- **About 1 s of a remote route's LCP is a sequential chain**: `registry.json` → the remote's
  `mf-manifest.json` → `remoteEntry.js` → the page's modules → the page's API request. Each step
  starts only when the previous one is done. Locally, `/catalog` stays under the 2.5 s "good"
  LCP threshold even with this throttling, by a small margin; the demo does not (3.6 s).
- On the portal, LCP comes before its API response: the largest element is the page's own
  heading or text, not data from the API.

## After: early registry and manifest requests

Run of 2026-12-03, same method and machine. On a deep link to a remote's route the shell's entry
(`apps/shell/src/remotes/registryRequest.ts`) now requests `registry.json` and the remote's
`mf-manifest.json` while the shell's chunks are still loading; before, both waited for them. The
measurement server now sends the same `Cache-Control` as nginx (`immutable` for `/remotes/`): the
manifest is warmed through the HTTP cache. A cold-cache run before the change, with the new
headers, gave the same numbers as the table above (`/catalog` LCP 2448, `/developer` 2248).

| Route        | FCP  | registry.json | **LCP** | LCP before | Difference |
| ------------ | ---- | ------------- | ------- | ---------- | ---------- |
| `/` (shell)  | 1440 | —             | 1440    | 1408       | +32        |
| `/catalog`   | 1424 | 629           | 2224    | 2464       | **−240**   |
| `/developer` | 1432 | 629           | 2008    | 2252       | **−244**   |

- The two round trips (about 150 ms each here) no longer add to the chain. The manifest is fetched
  once: the MF runtime's own request is served from the cache (0 bytes transferred).
- FCP is 20–32 ms higher than in the run of 2026-12-02 on every route, `/` included, which makes
  no early requests: most likely variation between runs, not a cost of the change. A repeat run
  on 2026-12-04 gave FCP 1416–1420 ms on all three routes and LCP 2212 (`/catalog`) and 1992
  (`/developer`).
- The remote's code is deliberately not preloaded: unlike these two files (about 1 KB each) it
  would compete with the shell's chunks for bandwidth and could delay FCP.

The public demo after the change (2026-12-04, commit of #37, same throttling, one location):

| Route        | FCP  | registry.json | **LCP** | LCP before | LCP − FCP | LCP − FCP before |
| ------------ | ---- | ------------- | ------- | ---------- | --------- | ---------------- |
| `/catalog`   | 2060 | 1244          | 3064    | 3636       | **1004**  | 1668             |
| `/developer` | 2216 | 1400          | 2884    | 2812       | **668**   | 944              |

- On the demo the network varies more than locally: FCP of `/developer` is 348 ms higher than on
  2026-12-02, although what the shell does before its first paint barely changed (+0.3 KB in
  `main.js`; locally FCP stayed the same). So the raw LCP of `/developer` is a little worse,
  while the part after the first paint, where the remote's chain is, is 276 ms shorter. On
  `/catalog` both are better.
- `registry.json` arrives about 1 s earlier than before (1244 vs 2195 ms on `/catalog`).
- Still above the 2.5 s "good" LCP threshold on the demo: the next step is the API request, the
  last one in the chain (see below).

## After: the catalog's API request in parallel with its code

Run of 2026-12-04, same method, `/catalog` only, median of 5, both builds in one session. The
catalog exposes a second, tiny module, `catalog/prefetch`, without React or i18next; the shell
loads it in parallel with the page (`prefetchRemoteData`), and it starts `GET /api/services`.
The page then takes that response instead of requesting after it renders. The "before" column
is the same shell with a catalog built without `./prefetch`, which is also what the shell meets
until the new catalog is released.

| `/catalog`                | Before | After    |
| ------------------------- | ------ | -------- |
| remoteEntry.js            | 1831   | 1902     |
| `/api/services` start     | 2044   | 1922     |
| `/api/services` end       | 2202   | 2081     |
| shared modules ready[^ls] | 2015   | 2103     |
| **LCP**                   | 2220   | **2148** |

[^ls]: the catalog's `loadShare` chunk, where the remote takes React and i18next from the shell.

- The request starts right after `remoteEntry.js` instead of after the first render, about
  120 ms earlier, but **LCP improved by only 72 ms**: now the request is no longer last. The
  page waits for the catalog's `loadShare` chunk, which is requested only after
  `remoteEntry.js`, and two more small chunks (`prefetch`, `servicesRequest`) share the
  connection, so `remoteEntry.js` itself arrived about 70 ms later.
- The gain grows with the API's latency, up to the gap between `remoteEntry.js` and the
  first render (about 200 ms here): the local mock API answers in about 160 ms on this
  throttled connection, the demo's is slower (see below).
- With a catalog version that has no `./prefetch`, the page loads as before, without errors in
  the console.
- What is left of the chain is the remote's own code: `remoteEntry.js` → `loadShare` → the page.

The public demo (2026-12-08, shell of #43, same throttling, one location). Day-to-day noise on
the demo is larger than this change (FCP varied by about 350 ms between days), so this is an A/B
in one session instead of a comparison with an earlier run: the same shell, with `registry.json`
rewritten in the browser (Playwright `page.route`, for both variants) to catalog 1.0.0, without
`./prefetch`, or to 1.1.0, with it. Runs alternate between the two, 7 each, median:

| `/catalog`            | 1.0.0 | 1.1.0    | Difference |
| --------------------- | ----- | -------- | ---------- |
| FCP                   | 1920  | 1924     | +4         |
| remoteEntry.js        | 2331  | 2373     | +42        |
| shared modules ready  | 2616  | 2631     | +15        |
| `/api/services` start | 2640  | 2451     | −189       |
| `/api/services` end   | 2931  | 2752     | −179       |
| **LCP**               | 2952  | **2768** | **−184**   |
| LCP − FCP             | 1108  | 844      | −264       |

- **On the demo the gain is 2.5 times the local one** (−184 vs −72 ms), as expected: the API
  answers in about 300 ms there (a Durable Object in one location) against about 160 ms locally,
  so more of it is hidden behind the remote's code. 1.1.0 was faster in every pair of runs
  without a network outlier (by 96–356 ms).
- One request per page in both variants: the page takes the prefetched response instead of
  sending its own.
- `/catalog` on the demo is still above the 2.5 s "good" threshold (2.77 s). Unlike locally, the
  API is still the last step here: its response arrives about 120 ms after the shared modules
  (315 ms with 1.0.0). Starting it earlier would need the request before `remoteEntry.js`, that
  is, in the shell, which by design knows nothing about the catalog's API.
- Not comparable with the demo table of 2026-12-04 (3064 ms): FCP of that day was 140 ms higher,
  which is the day-to-day noise the A/B avoids.

## Next steps suggested by the numbers

Not done yet; each would need its own measurement:

- **Shorten the chain further**: the registry, the manifest and the catalog's API request are
  done (above); what remains is `remoteEntry.js` → `loadShare` → the page, sequential inside the
  Module Federation runtime.
- **Prefetch remotes on intent**: load a remote's manifest and entry when the user hovers or
  focuses its menu link.
- **The demo's API**: the Durable Object is in one location, so its latency depends on where the
  user is. On `/catalog` the prefetch now hides about 180 ms of its 300 ms (above).
