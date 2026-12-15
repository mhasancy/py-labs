# Isolated Python execution, v1.7.3

Audit references: original audit §5 (CSP), §6 (execution), §8 (runtime failures), and §10 (practice/accessibility). The Markdown audit has no fixed page numbers. This is the current runbook; earlier replay behavior and browser passes are historical evidence in [TESTING_EVIDENCE.md](TESTING_EVIDENCE.md).

## Activation and isolation

The application never loads Pyodide or executes learner Python in its authenticated origin. The bridge accepts only the configured different HTTPS runner origin, with a loopback HTTP exception for development. Same-origin, credential-bearing, query-bearing and unexpected-path destinations fail closed. The runner has no D1/R2/auth/application credentials or arbitrary package-network access.

Mounting an editor registers a lease without creating an iframe or fetching Python assets. The first valid Run activates execution. The trusted coordinator iframe can persist between runs and quietly prepare one unused interpreter afterward. Every independent Run consumes a fresh disposable Worker; completion terminates that Worker. Preparation does not change a completed program's Finished status.

Automatic preparation is blocked while hidden. An existing running/waiting program can survive a brief tab switch within its deadlines. Final unmount and pagehide stop it and reset activation, including back/forward-cache returns. Expired coordinators are not recreated merely on a focus change. Component Stop controls cancel their owned execution; stale controls cannot cancel another editor's newer run.

Protocol **pylabs-python-v3** validates exact source window/origin, session ID, random capability, run ID, message kind and payload limits. Input additionally identifies the current prompt and index. These IDs are not app credentials. Only bounded code, stdin, answers, assertions and execution parameters cross the boundary. No user IDs, cookies or account records are supplied.

## Continuous input and explicit fallback

The runtime performs a real suspend/resume capability probe with Pyodide `run_sync` and an asynchronous promise. Browser names or JavaScript property presence do not prove JSPI support. On a successful probe, `input()` suspends the current Python stack. The answer resumes that same execution, preserving variables, random choices, earlier output and side effects. Source is captured once at Run; editor changes apply to the next independent Run.

v1.7.3 removes source replay between answers. If live input is unsupported, Playground offers **Supply input before running**: enter one answer per line and explicitly start a new Run. There is no automatic restart of partially executed code. Code cards retain supplied-stdin mode. Exhausted batch input has normal EOF behavior; exact supplied bytes also support `sys.stdin.read()`.

Answers are accepted once for the current run/prompt. Stale, duplicate, malformed and oversized answers cannot advance another prompt. Waiting has its own labeled form and status. Stop disposes a waiting Worker. Browser practice output remains untrusted and cannot issue verified XP or certificates.

## Budgets and watchdogs

| Budget | Limit |
| --- | --- |
| Startup | 90 seconds; separate slightly later parent deadline |
| Active elapsed execution | Up to 5 seconds total, excluding valid input waits; includes follow-up checks |
| Each input wait | 120 seconds |
| Absolute execution lifetime | 300 seconds after start |
| Code and separate assertion source | 64 KiB UTF-8 each |
| Supplied stdin plus live answers | 16 KiB UTF-8 per run |
| Live prompts | 100 per run; prompt text at most 2 KiB |
| Streamed output | Combined 120 KiB; at most 512 messages, each at most 4 KiB |
| Final stdout/stderr | 120 KiB each, revalidated independently |

Parent/frame watchdogs run outside learner WebAssembly. Active time resumes when an answer is delivered, not when the Worker claims it resumed. Answers reset neither consumed active time nor the absolute deadline. Fresh waiting heartbeat challenges detect unresponsive Workers. Cooperative yielding is not CPU metering, so the absolute lifetime remains necessary.

Browser suspension can delay timer callbacks; these are not hard real-time guarantees or process-memory quotas. Large allocations can crash a browser/tab. Supported-device memory, suspension and recovery tests remain required.

## Assets, UI and accounting

`runner/src/worker.ts` allows framing only by exact configured app origins, blocks document network access, limits Worker fetches to its pinned runtime directory, and blocks nested Workers. Unknown paths, query channels and non-GET/HEAD methods are rejected. No runtime CDN is used.

The runtime requests `/pyodide/v314.0.5/stdlib`. The handler internally returns unchanged hash-pinned ZIP bytes with inline runtime content and no redirect/download filename. The legacy ZIP path remains available, but v3 uses the extensionless path. This removes the obvious filename trigger; it does not guarantee all IDM/extension settings.

Twelve package wheels are served, all pinned with their bytes and SHA-256 in `runner/pyodide-manifest.json` and allowed by exact name in `runner/src/worker.ts`: NumPy 2.4.6 (plan V16) and Matplotlib 3.10.8 with the ten wheels it needs (plan V16b, 2026-12-15). The runtime calls `loadPackage` with `checkIntegrity: true` only when the program or its check imports `numpy` or `matplotlib` (`needsNumpy`, `needsCharts` in `runner/src/protocol.ts`), with `packageBaseUrl` set to the runner's own pinned directory, so wheels come from the runner origin under the existing `connect-src` and are checked against the lock file's hashes. No package name or URL comes from learner code, and every other wheel path is 404.

Loading happens before any learner code, in one bounded window a Run: the runtime sends `libraries-loading` and `libraries-loaded`, and the frame pauses the 5-second active budget for at most `MAX_PREPARE_MS` (60 s). The frame grants the window once, only before any output or prompt, and only when the request's code imports one of the libraries; the absolute lifetime still applies. The frame relays the accepted window to the app as `libraries-loading` and `libraries-loaded`, and the app's bridge (`src/lib/python-worker-bridge.ts`) pauses its own active watchdog under the same rules, so neither side ends the Run while wheels load.

Charts: for a program that imports `matplotlib`, the runtime forces the `Agg` backend, hides only `MatplotlibDeprecationWarning`, and replaces `plt.show()` so each open figure is saved as a PNG (at most 1600 x 1200 pixels, 256 KiB and 4 charts a Run; extra or oversized charts are dropped with a plain stderr line). The PNGs travel as base64 strings in the final `result` (`images`), which `validResponse` accepts only when every item passes `validImage` (PNG signature, IHDR size, length). The app shows them under the output as `data:` images (`src/components/run-charts.tsx`, allowed by the existing `img-src data:`). Charts never affect grading and are never saved or sent to the app server.

Chart colours (2026-12-15): for a Run whose code imports `matplotlib`, the bridge reads the page's design tokens (`--code-ground`, `--foreground`, `--muted-foreground`, `--border`, and `--primary`, `--info`, `--highlight`, `--warning`, `--danger` as the series) from the current theme, expands short hex, and sends them as the optional `chartColors` field of the execute request. `validRequest` accepts the field only as exactly those five keys holding `#rrggbb` or `#rrggbbaa` values (at most 8 series), so nothing else reaches Python. After its chart setup and before learner code, the runtime runs `chartStyleSource` (in `runner/src/protocol.ts`), which sets Matplotlib's `rcParams` from those values; a learner's own style calls still win. The field is optional on both sides, so the app and the runner can be deployed in either order: an older runner ignores it and draws Matplotlib's default colours, and a request without it does the same.

Output is rendered as text with a bounded status announcement. Live/batch input is labeled and Stop is keyboard reachable. Current browser/assistive-technology acceptance is separate from implementation. Playground activity is submitted once when execution actually starts; input answers add no activity write or D1 request. Other authentication/save/learning database work remains separate.

Initialization failures report only the fixed `runner_initialization` event, never code, answers, Python exceptions or ordinary timeouts. Runner logs remain disabled to avoid recording learner-controlled URLs.

## Files, upgrade and deployment

Core files are `runner/src/{worker,frame,runtime,protocol}.ts`, `src/lib/python-worker-bridge.ts`, `src/lib/python.ts`, and the Playground/code-card components. Hashes and sizes live in `runner/pyodide-manifest.json`; assets/modules are under `runner/public/`. The separate Worker generates `/python-runner.html`; no executable runner document is hosted in the app's public directory.

Configure `NEXT_PUBLIC_PYTHON_RUNNER_URL` to the separate runner document and `RUNNER_ALLOWED_ORIGINS` to exact app origins. Production defaults use `https://runner.mahadi.net/python-runner.html` and `https://mahadi.net`; confirm ownership. Staging must use independently provisioned origins. Locally use `http://127.0.0.1:8788/python-runner.html` with the configured loopback app origin. Public build-value changes require rebuilding the app. Keep production app cookies host-only, Secure and HttpOnly.

v1.7.3 adds no migration, dependency version, environment variable or admin seed. Existing migration **0016** remains required. Preserve environment/database/uploads, stop both servers, run `pnpm install --frozen-lockfile` and `pnpm db:migrate:local`, then start `pnpm runner:dev` and `pnpm dev` in separate terminals. The runner command verifies/installs pinned assets before building. Hard-refresh clients; existing administrators do not need reseeding.

Deploy matching protocol-v3 app/runner versions in one change window, runner first. v2/v3 pairings are incompatible. Apply missing D1 migrations explicitly; deployment alone does not migrate. Keep a matching hardened rollback pair and never restore app-origin execution. See [V1_7_3_UPDATE.md](V1_7_3_UPDATE.md) and [DEPLOYMENT_CHECKLIST.md](DEPLOYMENT_CHECKLIST.md).

## Current verification

| Executed check | Result and scope |
| --- | --- |
| Bridge/client regressions | **50 passed**; lifecycle, prompt identity, cancellation and quiet state |
| Frame state-machine tests | **11 passed**; active/wait/absolute deadlines, heartbeat and message transitions in the harness |
| Real pinned-runtime input tests | **9 passed**; emitted runtime and Pyodide in isolated Node execution with native standard-library asset delivery |
| Browser/application/accessibility suites | **Not executed for this patch**; Chromium installation was blocked. Native checks do not establish browser CSP, DOM, Windows/IDM or assistive-technology behavior. |

Reproduce the focused checks with:

```bash
pnpm exec vitest run tests/python-isolation.test.ts tests/python-client.test.ts
pnpm exec vitest run tests/runner-frame.test.ts
pnpm test:runner:assets
pnpm test:runner:input
pnpm exec playwright install chromium
pnpm test:runner
pnpm test:a11y
```

`test:runner:input` enables Node's experimental WebAssembly JSPI flag for its native test only. Its adapter translates transport/asset locations while executing the emitted runtime and pinned interpreter. The asset smoke checks native local workerd ASSETS separately. Browser fixtures use the actual Worker response handler through a Node adapter; they are not hosted deployment tests.

Focused suites overlap the full suite and must not be added to its total. [TESTING_EVIDENCE.md](TESTING_EVIDENCE.md) is the authoritative complete record. Older Chromium passes remain historical. No current browser timing, universal JSPI support or 10,000-learner result is claimed. Verify staging headers, continuous prompts, output-once behavior, fallback, Stop, lifecycle cleanup, keyboard/screen-reader use and memory recovery before promotion.
