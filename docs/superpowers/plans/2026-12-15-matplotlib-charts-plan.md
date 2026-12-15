# Matplotlib charts: runner image channel and two lessons (plan V16b)

Status: **approved by the owner on 2026-12-15 (G1 to G6 as proposed), and built on branch `claude/matplotlib-plan` (PR 144).** Two rulings changed the build from the steps below; see "Rulings while building".

Read with: `2026-12-15-data-databases-module-content-plan.md` (V16, which deferred Matplotlib here), `docs/IMPLEMENTATION_RUNNER.md`, `content/CONTENT_SPEC.md`, and the "Python and browser boundaries" section of `AGENTS.md`.

## Spike result (run 2026-12-15, Node, pinned Pyodide v314.0.5)

The wheels were fetched from the pinned jsDelivr path into a scratch folder (not the repository) and each was checked against the sha256 in `pyodide-lock.json`. All matched.

| Wheel | Bytes |
|---|---|
| matplotlib 3.10.8 | 6,982,033 |
| fonttools 4.62.1 | 1,152,647 |
| pillow 12.2.0 | 1,037,807 |
| pytz 2026.1.post1 | 510,489 |
| python-dateutil 2.9.0.post0 | 229,892 |
| pyparsing 3.3.2 | 122,781 |
| contourpy 1.3.3 | 118,875 |
| packaging 26.1 | 95,852 |
| kiwisolver 1.5.0 | 36,616 |
| six 1.17.0 | 11,050 |
| cycler 0.12.1 | 8,321 |
| **New total** | **10,306,363** (numpy, 2,918,760, is already served since V16) |

| Measure (local files, Node) | Result |
|---|---|
| `loadPackage("matplotlib")` with integrity checks | about 0.5 s |
| First `import matplotlib.pyplot` with the `Agg` backend | about 1.9 s (builds the font list once per interpreter) |
| A 6 x 4 inch bar chart at 100 dpi, saved as PNG | 0.18 s, 7,776 bytes |
| A second chart (line) | 0.08 s, 17,018 bytes |
| Problem found | Every `savefig` printed two `MatplotlibDeprecationWarning` lines on stderr ("The x parameter as float was deprecated"). They come from inside the library, not the learner's code. |

Not measured: browser download time on a slow connection, memory on a low-end Chromebook, and the cost of a fresh interpreter (each Run uses a new one, so the 1.9 s import is paid on every Run that imports Matplotlib, not once per page).

## Why this is more than a wheel list

The runner returns **text only**. Its messages to the app are `ready`, `started`, `output`, `prompt`, `resumed` and `result`, all strings. A chart needs a new `image` message carrying PNG bytes from the sandboxed runner origin into the app page. That is a change to the security boundary in `AGENTS.md` ("Send only bounded code, stdin and execution results"), so it gets its own review and tests before any lesson uses it. The app's CSP already allows `img-src blob: data:`, so no header changes.

## Owner decisions this plan needs

| # | Question | Proposal |
|---|---|---|
| G1 | Where do the lessons go? | **Two lessons at the end of Data and databases (m23)**, after the NumPy lessons: `matplotlib-first-chart` and `matplotlib-chart-from-data`. The module stays `inCertificate: false`. The text bar chart lesson stays as the no-library version. |
| G2 | How does a chart reach the page? | **`plt.show()` and `fig.savefig` with no file both send a PNG, nothing else.** The runner forces the `Agg` backend and replaces `plt.show` so it saves each open figure as PNG and closes it. No SVG (it can carry script), no HTML, no other image type. Limits, checked in the runner Worker, the frame and the app: at most 4 images a Run, at most 256 KiB each, at most 1,600 x 1,200 pixels, PNG signature checked in the app before display. Over a limit, the image is dropped and the output says "Chart too big to show" in plain words. |
| G3 | Where do charts show? | **Everywhere code runs: Playground, lesson snippets and Labs**, under the text output, as `<img>` from a `blob:` URL with alt text "Chart N from your program". Revoked when output is cleared, on the next Run and on unmount. Charts are never saved, shared or sent to the app server. |
| G4 | How are chart tasks graded? | **By printed text only.** Lab tasks check the numbers the learner prints or the data they pass to the chart (for example `print(heights)`), never the picture. Quiz questions are about code, not images. No XP change. |
| G5 | The library's deprecation warnings? | **Hide only `MatplotlibDeprecationWarning`**, set in the runner's setup before the learner's code. The learner's own warnings and errors still show. |
| G6 | The 10.3 MB download? | **Accept, loaded only on `import matplotlib`**, like NumPy: a page that never imports it downloads nothing. Files are immutable and cached after the first time. The Run shows "Loading charts" (not a new state, the existing Running state with one status line) while wheels load. |

## Rulings while building

- **Charts ride on the final result, not a separate `image` message.** `ExecuteResponse.images` holds up to 4 base64 PNG strings, checked by `validImage` in the frame and again in the app. One validation point and no ordering logic; `data:` URLs need no blob revocation. Cost: a chart appears when the program ends, not the moment `plt.show()` runs.
- **Library loading gets its own bounded window instead of a "Loading charts" status line.** The 0.5 s load and 1.9 s first import would otherwise eat the 5-second active budget on slow devices. The runtime sends `libraries-loading` and `libraries-loaded`; the frame pauses the active timer for at most 60 s, once a Run, before any output, and only when the request's code imports numpy or matplotlib. The Run shows Running meanwhile; no new UI state.

## Steps after approval

Each step lands with its tests in the same commit.

- [x] **Runner assets.** Add the 11 wheels to `runner/pyodide-manifest.json` with their sha256 and sizes, extend the allowlist regex in `runner/src/worker.ts` to exactly those file names, add their licenses to `runner/licenses/` and `runner/THIRD_PARTY_NOTICES.md`. Test: `tests/runner-assets.test.ts` serves each, still 404s any other wheel.
- [x] **Loading.** In `runner/src/runtime.ts`, a program that imports `matplotlib` loads it with `checkIntegrity: true`, sets `MPLBACKEND=Agg` before the import, filters `MatplotlibDeprecationWarning`, and replaces `plt.show`. A load failure says "Charts could not load. Check your connection, then run again." Query Context7 for Pyodide `loadPackage` and Matplotlib backends at the pinned versions first.
- [x] **Image message** (as a field of the result, see Rulings). New `image` kind from the runtime Worker to the frame to the app, carrying `runId`, `sequence`, an index and the PNG bytes (transferred `ArrayBuffer`). The frame and `src/lib/python-worker-bridge.ts` check source, origin, session, run, capability, sequence, count, size and PNG signature, the same way as `output`. Tests: oversized, fifth image, wrong run, non-PNG bytes and a stale run are all dropped; output text still arrives in order.
- [x] **Display.** The shared output panel shows images under the text, with stable size (no layout jump), alt text, and revocation on clear, next Run and unmount. Design tokens only. Guide entries for the Playground and lessons say charts show under the output.
- [x] **Node harness.** `script/test-runner-input.mjs` gets a check that a chart program produces one PNG message and no deprecation text.
- [x] **CI validators.** Install `matplotlib==3.10.8` system-wide next to NumPy in `.github/workflows/ci.yml`; validators run headless with `MPLBACKEND=Agg`.
- [x] **Lessons.** `matplotlib-first-chart` (`plt.bar`, `plt.plot`, title, axis labels, `plt.show()`) and `matplotlib-chart-from-data` (chart the results of a `sqlite3` query and a NumPy array). Practical Python budgets, quiz bank of 18 drawing 12, an 8-task Lab each graded by printed text, cheat sheet rows, search titles, What's new, counts in `llms.txt` and the tests that pin them.
- [x] **Evidence and log.** Record load and import times in `docs/TESTING_EVIDENCE.md`; `docs/AGENT_LOG.md` entry; PR with the not-run list.

## Safety notes

- The image path is one-way: PNG bytes from the runner to the page. Nothing new goes from the app to the runner.
- No SVG, no HTML output, no file writes kept between Runs, no network from learner code. The wheels are self-hosted and hash-checked like NumPy.
- Nothing here adds XP, a progression lock, a migration, a request to the app from a Run, or polling.
- The new wheels are a deploy of the runner Worker, which the owner runs before the app deploy, as with NumPy.

## Task list

- [x] Spike: fetch and hash-check the wheels, load, chart, measure (above)
- [x] Owner answers G1 to G6 (approved as proposed)
- [x] Steps after approval, in order
- [x] PR review, merge, then the owner deploys the runner Worker before the app (PRs 144, 145 and 146 merged; runner and app deployed; live chart check in `docs/TESTING_EVIDENCE.md`)
