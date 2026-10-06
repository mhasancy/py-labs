# v1.7.3 update — continuous Python input

Date: 2026-09-08. This release replaces the earlier input replay behavior with a continuing Python execution on browsers that support the required suspension mechanism. It also keeps preparation of the next unused interpreter from changing the learner's completed-run status.

## What learners see

1. Visiting a page does not start Python or download its assets. The first valid Run activates the separate runner; automatic preparation does not begin while the page is hidden.
2. Run captures the program source once. When that program calls `input()`, output stays visible and the status becomes **Waiting for input**. Submitting an answer resumes the same execution at that input call. Earlier statements, random choices, output and side effects are not replayed.
3. A completed execution shows **Finished** or **Finished with errors**. Preparing a clean interpreter for the next Run happens quietly. It does not turn a finished program back into a starting/running program.
4. Each independent Run still starts with a fresh interpreter. Keeping one program alive while it waits for input does not reuse its interpreter for another Run. Stop works while running or waiting; a later Run starts over deliberately.

The source captured for a run does not change when the editor changes. Answers belong to that run and its current prompt. A new Run uses the editor's current source. Navigating away, leaving through pagehide or releasing the final editor stops the old run and resets activation, including back/forward-cache returns.

A brief hidden-tab interval preserves an already running or waiting program within its existing deadlines. It does not trigger new automatic initialization. Browser suspension can delay delivery of JavaScript callbacks; outside-thread deadlines and waiting checks still bound the logical run when the page is able to process events. This is not a hard browser-process memory quota.

## Browser support and explicit input fallback

The runtime performs an actual suspend/resume capability probe using Pyodide and JavaScript Promise Integration (JSPI). It does not infer support from a browser name or the presence of one JavaScript property. If the probe succeeds, `input()` can wait asynchronously while retaining the same Python stack.

If live input is unavailable, choose **Supply input before running**, enter one answer per line, then press Run. That explicit Run executes with the supplied standard input. There is no automatic replay or silent switch that restarts a partially executed program. Standard input remains bounded to 16 KiB per run.

The live terminal supports `input()`. Programs using `sys.stdin.read()` should use supplied input mode; it preserves the exact UTF-8 buffer, final newline and end-of-file behavior.

Example input test:

```python
print("This line appears once")
name = input("Name: ")
age = input("Age: ")
print(name, age)
```

In live mode, answer both prompts and confirm the first line appears once. In input-before-Run mode, supply two lines such as `Ada` and `20` before starting. Test support on the actual browsers used by learners; universal JSPI, Windows/IDM or mobile compatibility is not claimed.

## Execution budgets and isolation

The execution budget is up to **5 seconds of active elapsed time**, excluding valid input-wait intervals. This is not a CPU-instruction meter. Each input wait has a **120-second** deadline, and an execution has an absolute **300-second** lifetime. Independent parent/frame watchdogs enforce the limits; a waiting heartbeat checks that a supposed waiting Worker is responsive. Answering a prompt does not reset the already consumed execution budget or absolute lifetime.

Input messages carry the current run and prompt identities in addition to the existing exact origin/source, coordinator session and random capability checks. Duplicate, stale or oversized answers cannot resume a different prompt. Code, input, output and prompt counts remain bounded. Learner Python stays in its disposable Worker on the separate runner origin, without application credentials or arbitrary package-network access.

Authenticated playground run accounting is triggered once when an execution actually starts. Input answers do not create additional run records or D1 requests. This does not remove unrelated authentication, saving, learning or notification database work. All 56 requested upload extensions and the existing D1 summary/index improvements are preserved.

The v1.7.2 extensionless `/pyodide/v314.0.5/stdlib` mapping remains in place: it serves unchanged hash-pinned bytes inline with no ZIP redirect. Python remains Pyodide 314.0.5 / Python 3.14 WebAssembly. The patch does not add a Python engine, package dependency version, environment variable or database migration.

## Upgrade locally on Windows

Stop both servers with `Ctrl+C` before replacing source. Preserve `.env.local`, your existing database and upload storage. Keep a consistent backup of valuable data. An existing administrator does **not** need seeding again; do not rerun the admin seed merely to install this update.

From the updated project folder:

```powershell
pnpm install --frozen-lockfile
pnpm db:migrate:local
```

Migration **0016_read_budget.sql** from v1.7.1 remains required. The migration command applies only missing migrations; v1.7.3 adds none. If `playground_runs` is missing, confirm that the migrator and running app select the same `PYLABS_DB`. Do not delete the database or manually rerun recorded migrations.

Keep these local URLs consistent with the address used in the browser:

```dotenv
NEXT_PUBLIC_APP_URL=http://127.0.0.1:3000
NEXT_PUBLIC_PYTHON_RUNNER_URL=http://127.0.0.1:8788/python-runner.html
```

Start the runner in one terminal:

```powershell
pnpm runner:dev
```

Start the app in another terminal:

```powershell
pnpm dev
```

`runner:dev` verifies or installs the pinned runtime assets before building. Open `http://127.0.0.1:3000/playground` and press **Ctrl+Shift+R**. Both updated servers and refreshed client code are required. The runner root `/` is not the execution page.

## Deployment and rollback

This release uses **`pylabs-python-v3`**. Protocol v2 clients/runners are incompatible with the continuing-input messages. Promote the matching app and runner in the same deployment window, deploy the runner then the app, and require open tabs to reload. Do not promote one component as a complete update. Keep matching hardened app/runner artifacts for a coordinated rollback; restoring v1.7.2 restores its historical replay behavior.

Apply any outstanding database migrations explicitly before app deployment. Use the environment-specific commands in [DEPLOYMENT_CHECKLIST.md](../DEPLOYMENT_CHECKLIST.md); a deploy command alone does not migrate D1. No admin reseeding, credential change or new environment variable is required for this patch. Retain compatible additive database schema on a code rollback.

## Verification and performance limits

Current executed checks and any unavailable browser checks belong in [TESTING_EVIDENCE.md](../TESTING_EVIDENCE.md). Test multiple prompts, random/side-effect preservation, duplicate/stale answers, Stop while waiting, exhausted stdin, unsupported live input, active/wait/absolute deadlines, hidden-tab behavior and no download before Run. Verify that answers do not create additional activity records.

This release removes repeated interpreter/source execution between live answers by design. It does not establish a numerical speedup for arbitrary programs or a new 10,000-learner capacity result. The v1.7.1 timings and v1.7.2 build/asset checks are historical evidence only; they must not be copied as v1.7.3 results. See [PERFORMANCE_IMPROVEMENTS.md](../PERFORMANCE_IMPROVEMENTS.md).
