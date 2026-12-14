# Spike: NumPy and Matplotlib in the runner (plan T16)

Date: 2026-12-14. Read-only spike; no code changed. Sources read: `runner/pyodide-manifest.json`, `runner/script/install-assets.mjs`, `runner/public/runtime.mjs`, `runner/public/protocol.mjs`, `runner/src/worker.ts`, `runner/public/pyodide/v314.0.5/pyodide-lock.json`, `src/lib/turtle.ts` and its use in `src/components/playground-client.tsx`.

## Answers

**Are the NumPy and Matplotlib wheels self-hosted with verified hashes?** No. The manifest pins and hashes five files only: `pyodide.mjs`, `pyodide.asm.mjs`, `pyodide.asm.wasm`, `python_stdlib.zip` and `pyodide-lock.json`. `install-assets.mjs` downloads exactly those. No package wheel is in `runner/public/pyodide/v314.0.5/`.

**What would have to be added?** The lock file lists the wheels and their SHA-256. NumPy needs only itself (`numpy-2.4.6-cp314-cp314-pyemscripten_2026_0_wasm32.whl`). Matplotlib 3.10.8 pulls in 11 more: numpy, contourpy, cycler, six, fonttools, kiwisolver, packaging, pillow, pyparsing, python-dateutil and pytz. Each would become a manifest entry with its hash and byte size, fetched by `install-assets.mjs` from the same pinned jsDelivr base, with a license added to `runner/licenses` and `THIRD_PARTY_NOTICES.md`.

**Can the runner load them from its own origin with no new egress?** Yes. The runtime Worker's CSP is already `connect-src <runner origin>/pyodide/v314.0.5/`, and `loadPyodide` uses `indexURL: PYODIDE_PATH`. `pyodide.loadPackage("numpy")` resolves wheels against that same path, so files served there need no CSP change and no outside network. `micropip`, or any URL a learner chooses, must stay unavailable. Load only by name from the pinned lock.

**What is the download size?** Not measured in this spike: the lock file has no sizes, and nothing was downloaded. Measure it by adding the wheels to the manifest on a branch and running `node runner/script/install-assets.mjs`, then record bytes in the manifest. Expect NumPy alone to be a few MB and the Matplotlib set to be well over 10 MB, against about 13.5 MB for today's runtime. That is why loading must be on demand: only when the program imports `numpy` or `matplotlib`, never at warm-up.

**How would a figure reach the page?** The same way turtle does today. A program that uses turtle runs with a stand-in (`src/lib/turtle.ts`) whose drawing comes back through the normal bounded output channel and is split off by `splitTurtleOutput`. For Matplotlib, a small wrapper would set the `Agg` backend and, at the end of the run, write the current figure as one marked line of base64 PNG to stdout; the Playground would split it off and show it as an image. Limits: `MAX_OUTPUT_BYTES` is 120 KB for a whole run, so a figure needs a cap (for example 640 by 480 pixels at 72 dpi, often 20 to 60 KB) and a plain message when it is too large. The image must render in the app from a `data:` URL built by the app, never as HTML from the runner.

## Recommendation

**Yes for NumPy, later for Matplotlib.** NumPy is one wheel, needs no output change and fits the boundary as it is. Matplotlib means 12 wheels, a much bigger first load, an output format change and image handling in the app. Do it only after NumPy has shipped and its load time is measured on a school Chromebook.

## Security review items before any change

1. Each new wheel is in `pyodide-manifest.json` with SHA-256 and bytes, and `install-assets.mjs` fails on a mismatch.
2. Licenses are added (NumPy BSD-3-Clause; Matplotlib's PSF-based license and those of its dependencies).
3. The runtime CSP `connect-src` stays limited to `/pyodide/v314.0.5/`; no `micropip`, no package URL from learner code.
4. Packages load only by name and only from the lock. An unknown import gives the normal `ModuleNotFoundError`.
5. Watchdogs still bound the run, including the time to load a package. Decide whether loading counts against the five second active budget or gets its own bounded allowance.
6. A figure is a capped, marked stdout line decoded only by app code into a `data:image/png` URL; the app never renders runner-supplied HTML or SVG.
7. Memory: a NumPy array can exhaust the tab. There is no hard memory quota (AGENTS.md), so test memory pressure on target browsers and say so in the guide.
8. `pnpm test:runner`, `pnpm test:runner:assets` and the bundle checks pass with the new assets.
