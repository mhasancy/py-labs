# v1.7.5 update — smoother execution everywhere

Date: 2026-09-08. This patch addresses avoidable pauses and redraws in the Playground, lesson examples, reference examples and practice exercises that use the shared editors. Audit references: §6 execution isolation, §7 execution overhead and §10 learner feedback/accessibility. The original audit is Markdown without stable page numbers.

## What changed

| Area | Complete implementation files | Effect |
| --- | --- | --- |
| Python output transport | `runner/src/output-buffer.ts` [NEW], `runner/src/runtime.ts`, `runner/src/worker.ts`, `runner/script/build.mjs` | Send the first output promptly, then collect tiny writes into bounded messages. Flush before input prompts and final results. The runner build emits the new `output-buffer.mjs`. |
| Browser output updates | `src/lib/output-batcher.ts` [NEW], `src/components/playground-client.tsx`, `src/components/code.tsx` | Publish accumulated output on an animation frame, with a bounded timer fallback. Flush on input, Stop and completion; dispose stale callbacks on replacement/unmount. |
| Shared example/practice editors | `src/components/code.tsx`, `src/lib/editor.ts`, `src/app/globals.css` | Keep previous output visible, label it accurately, reserve terminal/control space, render long snippets within a capped CodeMirror viewport, and clear only the previous error line. Long lines scroll horizontally. |
| Exercise execution versus saving | `src/lib/python.ts`, `src/components/code.tsx`, `src/components/lesson-client.tsx`, `src/components/module-labs.tsx` | Stream exercise output and release Run after execution, while server persistence finishes separately. A stopped/replaced check never becomes a practice submission. Delayed responses cannot replace a newer displayed result. |
| Fresh progress without active-editor refresh | `src/app/actions/learn.ts`, `src/lib/learning-refresh.ts` [NEW], `src/components/learning-refresh.tsx` [NEW], `src/app/layout.tsx` | Practice submission returns its validated save result without requesting active-route revalidation. Bounded same-tab revisions refresh progress only upon relevant navigation or Back/Forward restoration. Explicit lesson completion retains its existing behavior. |

The transport sends at most 4,096 UTF-8 bytes per message and retains the existing aggregate output and message limits. The UI batches independent from transport so a burst of incoming messages does not require a render for each message. Input boundaries flush preceding output before showing the prompt. Stop flushes already received text and cancels pending work so old output cannot overwrite a new run.

The shared editor no longer renders the entire document or scans every line just to clear one error marker. Small snippets keep a natural short height; longer snippets scroll within a viewport capped at 28rem. The Playground retains its existing split-pane editor and terminal-follow behavior.

## Measured result and limits

The same 6,000-line program was executed with the actual emitted v1.7.5 runtime and the v1.7.4 runtime extracted from the previous release, using the same pinned Pyodide in Node worker threads:

| Measurement | v1.7.4 runtime | v1.7.5 runtime |
| --- | ---: | ---: |
| Output messages | 512, hitting the streaming limit | 30 |
| Bytes streamed before final result | 4,498 / 58,890 | 58,890 / 58,890 |
| Complete final output correct | Yes | Yes |

That sample used about **94% fewer messages** and streamed the full transcript before completion. Message counts can vary with scheduling. The raw report includes one execution timing sample per runtime; it is not a browser, device or hosted speed guarantee. See `docs/archive/evidence/v175-runner-input-native.json`. The historical source ZIP SHA-256 is `f7bfd3d18fabe49da34b69ae610a07ad59a237666b22333f4bce1662bfc80504`.

The real browser-side batching helper was also exercised in Node with a deterministic frame clock: 6,000 writes delivered over 120 synthetic frames produced 120 publications, with the exact full transcript. This measures callback reduction under the declared schedule, not React rendering time or frames per second. Reproduce with `pnpm benchmark:execution`; see `docs/archive/evidence/v175-output-batching.json`.

Python remains the same pinned Pyodide/WebAssembly engine on a separate origin. The first explicit Run still pays asset loading and interpreter initialization; a page visit does not trigger Python downloads. Later runs can consume the prepared, unused interpreter. Live Playground input resumes the same execution, while every independent Run gets a fresh interpreter. Shared example cards retain their pre-entered stdin mode. None of these changes guarantees that arbitrary Python computation, a cold start or an overloaded device has zero latency.

The existing source/stdin/output bounds, five-second active budget, 120-second prompt timeout and 300-second absolute lifetime remain unchanged. No output messages or input answers introduce D1 requests. A started authenticated Playground run still records one activity event. Practice persistence still performs the required authenticated write; navigation refreshes read current progress. No new hosted daily-read or classroom capacity measurement was made.

## Upgrade locally on Windows

Stop both servers with Ctrl+C. Back up and preserve your configuration, database and uploads, then replace the source with this release. In the project folder:

```powershell
pnpm install --frozen-lockfile
pnpm db:migrate:local
```

There is **no new migration after 0017**. The migrator applies only outstanding migrations; an already migrated v1.7.4 database needs no schema change. Do not delete the database, replay recorded SQL manually or reseed an existing administrator.

Start the runner in one terminal:

```powershell
pnpm runner:dev
```

Start the app in another:

```powershell
pnpm dev
```

Hard-refresh the app with Ctrl+Shift+R. Restarting only Next.js leaves the old runner running: both components must be updated, including the new `output-buffer.mjs` module. Existing environment variables and dependency versions are unchanged. Keep your configured app/runner origins consistent.

## Hosted rollout and rollback

Apply any outstanding D1 migrations through 0017 using the environment-specific migration command. Deploy the updated runner first, then the app in the same rollout window; refresh existing clients. Use `pnpm runner:deploy:staging` and `pnpm deploy:cf:staging` for the staging pair, followed by the production equivalents after acceptance. Protocol remains `pylabs-python-v3`. No credential rotation or resource creation is performed by this code update.

Code rollback can use the matched hardened v1.7.4 runner/app pair without changing the database. Preserve migration 0017 and its XP receipts. Do not mix emitted runtime modules from different releases or roll back to the audited vulnerable code.

## Verification

Current executed results and coverage are in [TESTING_EVIDENCE.md](../TESTING_EVIDENCE.md). New regression tests cover output batching, Unicode, explicit flushes, cancellation, stale callbacks, navigation-only progress refresh and actual Pyodide output. The browser suite adds exact transcript, mounted-output, delayed-save and long-editor checks.

Browser/Windows execution was unavailable in this workspace; collected browser cases are not a visual pass. Follow [DEPLOYMENT_CHECKLIST.md](../DEPLOYMENT_CHECKLIST.md) on supported browsers, including keyboard/mobile behavior, a print-heavy program followed by input, Stop during input, repeated runs and navigation after a delayed practice save. The included source files are complete; [CHANGED_FILES.md](../CHANGED_FILES.md) and [COMPLETE_UPDATED_FILES.md](../COMPLETE_UPDATED_FILES.md) provide the cumulative file inventory and copyable contents.
