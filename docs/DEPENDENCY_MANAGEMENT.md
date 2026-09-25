# Dependency management and secret detection

Audit mapping: original audit §9 deployment/packaging and P2-10 dependency inventory, scheduled advisory review and source/history secret detection. These controls preserve P0 containment and do not rotate existing credentials.

## Reproducible inventory

This repository uses the pnpm version pinned in `package.json#packageManager` and `pnpm-lock.yaml`. Use Node 24 and `pnpm install --frozen-lockfile`. The native pnpm SBOM generator understands this lockfile and workspace dependency graph. npm-only inventory/audit wrappers would describe a different installation, so they are not added.

```sh
pnpm sbom:generate
node script/validate-sbom.mjs
pnpm audit --audit-level=high
```

`script/generate-sbom.sh` creates both `docs/evidence/sbom.cdx.json` (production and optional dependencies) and `docs/evidence/sbom.all.cdx.json` (including development/build tooling). Each document uses CycloneDX 1.7 and is checked by the pinned CycloneDX library against the real bundled JSON schema. Validation also rejects an empty inventory, a mismatched application version, duplicate references and dangling dependency edges. Missing schema-validator dependencies fail the command; there is no format-only fallback.

Generation publishes the two files only after both validate. For a reviewed dependency update, `bash script/generate-sbom.sh --stage` additionally stages these exact inventory files. Review the lockfile, licenses, advisory changes, bundle changes and tests together before committing. CI has no separate dependency workflow. The `verify` job in `.github/workflows/ci.yml` runs `pnpm audit:deps` (`pnpm audit --audit-level=high`), which rejects high or critical advisories across both runtime and build dependencies, on pull requests, pushes to `production-hardening`/`main`, manual runs and the weekly scheduled run (Mondays 03:17 UTC). Registry failure fails the audit; an old clean scan is not a substitute. CI neither generates nor uploads the SBOMs; regenerate them with `pnpm sbom:generate` in the reviewed dependency change. Dependabot (`.github/dependabot.yml`) covers only GitHub Actions versions.

An SBOM is a dependency inventory, not proof that a package is safe or that every vulnerability has a published advisory. Vendored Pyodide and CodeMirror artifacts have their own committed integrity/license manifests; they are not npm packages and must remain in the release's separate third-party inventory. Repeat those checks whenever their versions change.

## Updating dependencies

npm updates are manual, reviewed changes; Dependabot (`.github/dependabot.yml`) only proposes GitHub Actions SHA bumps. The reasons:

- `next`, `react`, `react-dom`, `eslint-config-next`, `@opennextjs/cloudflare`, `babel-plugin-react-compiler` and `typescript-eslint` are exact pins. A runtime change is accepted only after `pnpm build:cf`, `pnpm verify:bundle` and `pnpm test:worker` pass on the generated Worker, plus the regular gates.
- `@opennextjs/cloudflare@1.20.6` carries `patches/@opennextjs__cloudflare@1.20.6.patch` (`patchedDependencies` in `pnpm-workspace.yaml`). Bumping it means re-deriving or dropping the patch in the same change.
- `minimumReleaseAgeExclude` in `pnpm-workspace.yaml` names exact versions exempted from pnpm's release-age check; drop an entry once that version no longer needs it.
- A `wrangler` bump changes the generated runtime types: regenerate `cloudflare-env.d.ts` with `pnpm cf:types` in the same commit (CI runs `pnpm cf:types:check`).

Held major upgrades, checked 2026-09-25:

| Package | Pinned | Latest | Why it is held |
|---|---|---|---|
| `typescript` | `~6.0.3` | 7.0.2 | `typescript-eslint` 8.70.1 declares `typescript >=4.8.4 <6.1.0`, and its type-aware rules (`no-floating-promises`, `no-misused-promises`, `await-thenable`) enforce the rule that every query call is awaited. `script/verify-assessment-boundary.mjs`, `runner/script/build.mjs`, other runner scripts and two tests also call the TypeScript compiler API, which TypeScript 7 no longer ships. Revisit when `typescript-eslint` supports 7. |
| `eslint` | `^9` | 10.x | `eslint-plugin-react`, pulled in by `eslint-config-next`, declares `eslint` up to `^9.7`. Revisit when `eslint-config-next` supports 10. |

The weekly scheduled CI run only continues while the repository is active: GitHub disables scheduled workflows in public repositories after 60 days without activity, and they must then be re-enabled from the Actions tab.

## Two independent secret detectors

```sh
python3 script/install-security-tools.py
python3 script/scan-secrets.py
python3 script/scan-secrets.py --history
```

The Linux x86-64 installer downloads only the reviewed Gitleaks 8.30.1 and TruffleHog 3.97.4 release archives named in `script/security-tools.lock.json`. It verifies archive and extracted-executable SHA-256 digests. The wrapper rechecks executable digests before every run. Updates require reviewing the upstream release and updating both hashes; no floating latest release or remote installer script runs.

Default scanning constructs a private temporary copy using the source-release allowlist, leaving local databases, uploads, local environment files and build state outside that snapshot. Both tools scan that copy. This checks distributable source; it does **not** claim that a developer's entire machine, untracked private files or uploaded archive is secret-free. `pnpm release` independently refuses runtime data and detected credentials in the actual ZIP.

The `secrets` job in `.github/workflows/ci.yml` checks out with `fetch-depth: 0`, runs `python3 script/install-security-tools.py`, then runs the current-tree scan and the `--history` scan of all available Git history. It runs on every CI trigger, including the weekly schedule. Shallow checkouts fail. A current-tree finding or a missing scanner fails the job; the history step is `continue-on-error`, so its findings are reported in the run log without blocking merges until the operator has triaged the 49 findings recorded in `TESTING_EVIDENCE.md`. Make it blocking again once they are resolved. Historic findings must be investigated, revoked and removed from retained distribution/history through the incident procedure; do not simply baseline them to make CI green. A ZIP with no `.git` cannot attest to prior repository history. The inspected implementation workspace history contains three historical credential-fallback findings. They remain findings rather than being suppressed by a broad baseline. See `P2_IMPLEMENTATION.md` for their scope and the final testing evidence for actual scanner outcomes; no current live validity is inferred from a historical match.

Gitleaks uses its default detectors plus a project rule for credential fallbacks, with complete redaction. TruffleHog runs with `--no-verification --no-update --results=verified,unknown,unverified --fail --fail-on-scan-errors`. No candidate credentials are sent to a provider for verification. Findings therefore include unverified candidates that require review. Both processes write private temporary output that is deleted on completion; the wrapper prints only detector names, file paths, scope and counts. Raw matches, source lines, credentials and scanner error bodies are never uploaded as CI artifacts. Scanner failures and malformed reports fail closed. See the upstream [Gitleaks documentation](https://github.com/gitleaks/gitleaks) and [TruffleHog flags](https://github.com/trufflesecurity/trufflehog).

## Reviewed exclusions

Generated duplicate complete-file books and SBOM JSON are excluded because original source and dependency manifests are checked separately. Integrity-pinned third-party Pyodide/CodeMirror directories and generated build/coverage outputs are excluded from first-party secret detection. `script/scan-secrets.py` and `.gitleaks.toml` list the exact paths. All application, action, API, query, migration, runbook, workflow and test source remains eligible.

The small synthetic-value allowlist applies only when **both** an exact test/fixture path pattern and an explicitly listed fake value match. It does not ignore every test file, every password-like name, every token or a whole detector. Review each new candidate before creating a similarly narrow exception. Credential rotation and incident escalation are documented in `CREDENTIAL_ROTATION.md`.

TruffleHog separately recognizes exactly three intentionally invalid credential-bearing URL fixtures in `tests/cache-strategy.test.ts`, `tests/python-isolation.test.ts` and `tests/security/privacy.test.ts`. The exception requires the exact path, the `URI` detector, an unverified result, and the SHA-256 of that exact fixture. These tests prove the URLs are refused. A changed credential or another detector in the same file still fails. The summary reports how many reviewed fixtures were recognized instead of silently hiding them.
