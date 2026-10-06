# v1.7.2 update — Python starts when you choose Run

Date: 2026-09-08. This patch addresses the download-manager popup reported when visiting the site. In v1.7.1, mounting a runnable editor immediately prepared Python, which fetched `python_stdlib.zip`. A download manager could intercept that request before the learner clicked Run and leave Python unavailable.

## Changed behavior

- Opening an editor creates no runner iframe and requests no Python assets. Returning through the browser's back/forward cache also waits for a new Run. Releasing the last editor resets activation.
- The first valid Run starts Python. After execution, a visible mounted editor may prepare one unused interpreter for the next Run. Every execution consumes a fresh interpreter; completed learner Workers are terminated. Stop, cancellation, timeouts and lifecycle cleanup remain enforced.
- The runtime requests `/pyodide/v314.0.5/stdlib`. The runner maps this path internally to the unchanged, hash-pinned `python_stdlib.zip` bytes, without an HTTP redirect. The response uses `Content-Disposition: inline` and a runtime-specific content type, without a download filename. The exact legacy ZIP path remains available for older open clients.
- `pnpm runner:dev` verifies or installs the pinned runtime assets before building and starting the local runner. Startup errors now mention the runner connection and possible download-manager interception.

The engine remains Pyodide 314.0.5 / Python 3.14 WebAssembly, running on the independent runner origin. Origin/source/capability checks, bounded output, outside-thread watchdogs, and the restriction on arbitrary package/network access remain in place. All **56 requested upload extensions** and the v1.7.1 D1 read-budget improvements remain unchanged.

The extensionless resource avoids presenting the runtime request as a ZIP download. It cannot guarantee compatibility with every IDM version, extension or interception setting. This patch has not been tested with the user's Windows/IDM installation. If a download manager still intercepts the request after Run, exclude the app and runner hosts in that manager or temporarily disable its browser integration for diagnosis. Downloading the archive separately does not deliver it to the browser runtime.

## Upgrade locally on Windows

1. Stop both app and runner terminals with `Ctrl+C`.
2. Replace the application source with this release. Preserve your `.env.local`, existing `pylabs.db` and upload storage; do not replace or delete them with a sample database. Back up valuable data consistently before applying outstanding migrations.
3. From the project folder, run:

```powershell
pnpm install --frozen-lockfile
pnpm db:migrate:local
```

There is **no new database migration in v1.7.2**. The migration command applies only missing migrations. Migration `0016_read_budget.sql`, introduced in v1.7.1, must already be applied to the database the app opens. If the app reports `no such column: playground_runs`, confirm that the migration command and app use the same `PYLABS_DB` configuration. Keep the existing database and migration ledger; do not manually rerun an already recorded migration.

For the following local address, preserve or set these public values in `.env.local`:

```dotenv
NEXT_PUBLIC_APP_URL=http://127.0.0.1:3000
NEXT_PUBLIC_PYTHON_RUNNER_URL=http://127.0.0.1:8788/python-runner.html
```

Start the runner in the first terminal:

```powershell
pnpm runner:dev
```

Start the app in a second terminal:

```powershell
pnpm dev
```

Open `http://127.0.0.1:3000/playground` and press **Ctrl+Shift+R** to replace the old client code. The runner URL must include `/python-runner.html`; visiting the runner root `/` is not an execution test. Use one app hostname consistently.

On a fresh visit, Python stays idle until Run. The first Run pays the interpreter startup cost. Try `print("Python is working")`, wait for completion, then run again after preparation finishes. Repeated runs can benefit from the clean prepared interpreter. Interactive `input()` still replays the source with previous answers; it is not a resumable interpreter.

## Deployment and rollback

No new secret, dependency version or runtime asset version is required. Update both the app and runner in the same release window and reload open clients. Protocol `pylabs-python-v2` is unchanged, but the updated app requires the runner's new `/stdlib` handler. Deploy the new runner before the new app. Older open clients remain supported by the legacy asset path.

Use the existing environment-specific deployment scripts and [DEPLOYMENT_CHECKLIST.md](../DEPLOYMENT_CHECKLIST.md). Apply any missing migrations before deploying the app; deployment alone does not migrate D1. For rollback, restore a matching hardened app/runner pair and retain the compatible additive schema. Rolling back to v1.7.1 also restores its eager initialization and potential download-manager popup.

## Verification and measurement limits

The regression suites cover activation gating, page lifecycle reset, post-Run replenishment and the extensionless asset response. Exact commands executed for this patch and any blocked checks are recorded in [TESTING_EVIDENCE.md](../TESTING_EVIDENCE.md). Browser installation was blocked in this repair environment, so browser execution and Windows/IDM compatibility remain operator checks; a test definition is not a passing result.

The startup timings and D1 measurements in [V1_7_1_UPDATE.md](../V1_7_1_UPDATE.md) remain historical v1.7.1 evidence. They are not a new v1.7.2 benchmark. First-visit prewarming has deliberately been removed; previous prepared-start timings must not be presented as the first Run's latency. Actual hosted D1 quota usage and 10,000-learner capacity remain unverified.
