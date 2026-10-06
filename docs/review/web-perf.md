# Web performance review

Scope: caching headers, static assets, Core Web Vitals, runner iframe and Pyodide loading. Report only; no source edited.
Agent: Claude Code (Sonnet 5.5), branch `codebase-architecture`.
Target: the deployed site `https://pylabs.mahadi.net` and runner `https://runner.mahadi.net`, read-only GET/HEAD requests as a signed-out visitor. Source read for config.

## Task list (AGENTS.md rule)

- [x] 1. Headers/caching config (next.config.ts, middleware, public/_headers, runner worker)
- [x] 2. Static assets (Next chunks, CodeMirror, favicon)
- [x] 3. Runner iframe and Pyodide asset chain
- [x] 4. Live measurement of headers, compression, TTFB; browser-pane timing
- [x] 5. Write report and AGENT_LOG entry
- [ ] 6. Owner: real-device Lighthouse/CrUX run (not possible here, see limits)

## Limits (read first)

- **No LCP, FCP, INP or TBT were obtained.** The browser pane tab was hidden (`visibilityState: hidden`, 0x0 viewport), so the browser emitted no paint or LCP entries. Chrome DevTools MCP trace tools are not available in this session. I make no Core Web Vitals rating. CLS read 0 but with no paints that is not meaningful.
- Single machine, single network path, signed-out only. Signed-in HTML (extra D1 reads) was not measured; I did not sign in.
- Timings below are individual samples, not distributions. Treat as order of magnitude.
- Nothing here proves hosted capacity or assistive-technology behavior.

## Measured: documents

| URL | Status | TTFB (curl) | Wire (br) | Decoded |
|---|---|---|---|---|
| `/` | 200 | 89 ms | 23.8 KB | n/a |
| `/course` | 200 | 135 ms | 32.5 KB | n/a |
| `/lesson/what-is-python` | 200 | 137 ms | 47.4 KB | **498 KB** |

- Brotli is on for HTML and chunks.
- Browser-pane navigation to the lesson: request-to-first-byte **1,081 ms**, DOMContentLoaded 1,309 ms, load 1,523 ms, 30 resources, 635 KB transferred. Five immediate `fetch` repeats of the same URL took 55-106 ms. So one request was ~10x slower than the rest. A cold Worker isolate is a plausible cause (the Worker carries a 28.9 MB bundle that includes the 3.7 MB curriculum JSON twice, see [performance.md](performance.md)), but one sample cannot confirm that. Next step: repeat after an idle period and compare with Workers observability CPU/startup metrics.
- The lesson HTML is ~498 KB decoded for a guest. That is mostly the embedded RSC payload for the bespoke view's content. It compresses 10:1, so wire cost is small, but parse and hydration cost scales with the decoded size. Tie-in to the `enriched-lesson-view` payload note in performance.md.
- 20 scripts in the lesson HTML, 19 `async`. CSS: one stylesheet, `/_next/static/chunks/1-map9240dcah.css` (211 KB raw, 30 KB gzip per build output) is render-blocking by nature of `<link rel=stylesheet>`; at 30 KB compressed with a CDN hit its impact is small. I did not find a render-blocking script.

## Caching headers

| Resource | Cache-Control seen | Verdict |
|---|---|---|
| HTML (`/`, `/course`, `/lesson/*`) | `private, no-store, private, no-store, max-age=0` | Correct policy per AGENTS.md. The value is **duplicated**: middleware sets `private, no-store` and `next.config.ts` adds `private, no-store, max-age=0`, and the two are concatenated. Harmless to browsers, but one source should win. Low priority. |
| `/_next/static/chunks/*.js` | `public, max-age=31536000, immutable`, `CF-Cache-Status: HIT` | Good. |
| Runner `/pyodide/v314.0.5/*` | `public, max-age=31536000, immutable` | Good, versioned path. |
| `/codemirror/5.65.16/*` (e.g. `codemirror.js`, 402 KB raw, 110 KB br) | `public, max-age=0, must-revalidate`, ETag, `CF-Cache-Status: HIT` | **Gap.** The path is versioned but not given a long cache, so every page view with an editor revalidates 6 files (~4 round trips in two waves). `public/_headers` has a rule for `/_next/static/*` only. |
| `/favicon.svg` | `public, max-age=0, must-revalidate` | Minor; add a modest max-age. |
| Runner `python-runner.html`, `frame.mjs`, `runtime.mjs` (also `protocol.mjs`, `output-buffer.mjs` by the worker's rule) | `no-store` | **Questionable.** Applied to the whole entry chain, not just the HTML. |

Details:

- The runner Worker sets `Cache-Control: no-store` on everything first and overrides only `/pyodide/*`. The three entry modules are about 3 KB br each and revalidation is cheap, but they sit in a serial chain (html, then `frame.mjs`, then its imports, then `new Worker("/runtime.mjs")`), each ~40-90 ms here, so `no-store` adds a network round trip per link on every iframe load. Making the hashed or versioned module files cacheable (or `no-cache` with ETag so a 304 is possible) would remove that, but these files also carry the origin-isolation CSP, and the app deploys them in lockstep with protocol validation. Treat as a decision for the owner, not an automatic fix. Do not cache the HTML.
- `runner/wrangler.jsonc` has `run_worker_first: true`, so every asset request, including 9 MB of immutable Wasm, goes through the Worker. It is correct for setting CSP/CORP headers; the cost is one Worker invocation per asset request. Unmeasured.

## Runner iframe and Pyodide loading (measured against the live runner)

First-visit asset sizes (br where encoded):

| Asset | Raw | Wire | Single-fetch time here |
|---|---|---|---|
| `pyodide.asm.wasm` | 9.2 MB | **3.5 MB** (br) | 1.0 s total (TTFB 0.28 s) |
| `stdlib` (python_stdlib.zip) | 2.4 MB | 2.5 MB (no encoding, already a zip) | 0.74 s |
| `pyodide.asm.mjs` | 1.2 MB | 259 KB | 0.07 s |
| `pyodide.mjs`, `pyodide-lock.json` | 17.5 KB, 112 KB | not measured | not measured |
| `runtime.mjs`, `frame.mjs`, runner HTML | ~4 KB, ~3 KB, 0.5 KB | same | 40-90 ms each |

- Total first-run transfer for the interpreter is about 6.4 MB over the wire (3.5 + 2.5 + 0.26 + small). Subsequent visits hit the immutable browser cache (1 year); this is the right design for the cost.
- Wasm is compressed (br) by the edge even though the app's Worker re-wraps the response body, good. The 3.5 MB is the dominant first-Run cost; there is no cheaper alternative without changing the runtime.
- Warm-up: `prewarmPython()` leases on editor mount and the bridge creates the iframe (`python-worker-bridge.ts:58,80`), so downloads start when an editor mounts, not when Run is clicked. That matches the design and means a lesson with an editor starts a ~6 MB download for every visitor who has an empty cache, even if they never press Run. Worth a decision on mobile/metered users: consider deferring until the editor is in view or the user interacts. Unmeasured: the actual start time on a real page (the pane was hidden, and the iframe list in `performance` entries was empty because the iframe's requests belong to its own document).
- Chain depth on a cold load: runner HTML, `frame.mjs`, `runtime.mjs`, `pyodide.mjs`, `pyodide.asm.mjs`, then Wasm and stdlib. There is no `<link rel="preload">` or `modulepreload` for these anywhere; discovery is serial. The app could add `<link rel="preconnect" href="https://runner.mahadi.net">` so TLS is paid early, because the runner is a separate origin; none exists in the layout (I grepped `layout.tsx` for preconnect/preload and found none). Saving is roughly one TLS/connect round trip, ~10 ms here per `connect=8 ms`; low value from this network, higher on mobile.
- stdlib has no `Content-Encoding`, correct for a zip. No `Content-Length` is shown on the Wasm response because it is chunked-encoded after compression; that is normal and only affects progress indicators.

## CodeMirror loading

- `src/lib/editor.ts` loads CodeMirror lazily in two dependent waves: (css + js) then (python mode + 3 addons). Observed: css/js started at 1,648 ms, addons at 1,678 ms, all done by about 1,710 ms. Small total (6 files, 125 KB transferred) but the lack of a long cache means all 6 are revalidated on each visit. See the `/codemirror/*` header gap above; that is the concrete fix.
- A single concatenated bundle would cut the 2 waves to 1 request. Not recommended unless the revalidation gap is closed and measurement shows it matters.

## Client JavaScript

- Per route first-load JS is 1.2-1.6 MB uncompressed (see performance.md section 2). On this lesson page: 27 JS resources, largest transfer sizes 94 KB, 75 KB, 50 KB, 47 KB (br). Total page transfer 635 KB for a guest. The long-task observer reported 0 tasks, but `longtask` is not buffered in all builds and the tab was hidden, so this is not a TBT result.

## Ranked recommendations

1. **Add a long cache for `/codemirror/5.65.16/*`** (versioned path) in `public/_headers`: `Cache-Control: public, max-age=31536000, immutable`. Removes six revalidation round trips on every editor page. Verified gap; trivial; low risk because the version is in the URL.
2. **Repeat the slow-first-request check.** One request took 1,081 ms against ~60-140 ms for the rest. If it reproduces after idle, the Worker cold start (28.9 MB bundle, curriculum JSON bundled twice) is the lead suspect; check Worker startup/CPU metrics. Unconfirmed.
3. **Decide on the runner entry `no-store`**: the module chain (`frame.mjs`, `protocol.mjs`, `runtime.mjs`, `output-buffer.mjs`) is refetched in full on each iframe load. Revalidation with ETag would be cheaper; owner call because of lockstep deploys.
4. **Consider deferring the ~6 MB interpreter prewarm** until the editor is visible or on first interaction, at least on `Save-Data` or mobile connections. The design deliberately prewarms (AGENTS.md), so this is a trade-off, not a defect.
5. **Reduce the 498 KB decoded lesson HTML** (RSC payload) via server-rendered static blocks, per performance.md.
6. Clean up the duplicated `Cache-Control` value (middleware plus `next.config.ts`) and add `preconnect` to the runner origin. Low impact.

## Not done

Lighthouse and a real LCP/INP/CLS run on a visible page; signed-in page timings; actual iframe start time; mobile and throttled-network behavior; hosted capacity. Run Lighthouse or CrUX against a visible tab to get the Core Web Vitals this report could not.
