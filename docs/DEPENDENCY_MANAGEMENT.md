# Dependency management and secret detection

Audit mapping: original audit §9 deployment/packaging and P2-10 dependency inventory, scheduled advisory review and source/history secret detection. These controls preserve P0 containment and do not rotate existing credentials.

## Reproducible inventory

This repository uses pnpm 11.19.0 and `pnpm-lock.yaml`. Use Node 24 and `pnpm install --frozen-lockfile`. The native pnpm SBOM generator understands this lockfile and workspace dependency graph. npm-only inventory/audit wrappers would describe a different installation, so they are not added.

```sh
pnpm sbom:generate
node script/validate-sbom.mjs
pnpm audit --audit-level=high
```

`script/generate-sbom.sh` creates both `docs/evidence/sbom.cdx.json` (production and optional dependencies) and `docs/evidence/sbom.all.cdx.json` (including development/build tooling). Each document uses CycloneDX 1.7 and is checked by the pinned CycloneDX library against the real bundled JSON schema. Validation also rejects an empty inventory, a mismatched application version, duplicate references and dangling dependency edges. Missing schema-validator dependencies fail the command; there is no format-only fallback.

Generation publishes the two files only after both validate. For a reviewed dependency update, `bash script/generate-sbom.sh --stage` additionally stages these exact inventory files. Review the lockfile, licenses, advisory changes, bundle changes and tests together before committing. The weekly `dependency-audit.yml` workflow also runs on pull requests and main pushes, uploads only the validated inventories for 30 days, and rejects high or critical advisories across both runtime and build dependencies. Registry failure fails the audit; an old clean scan is not a substitute.

An SBOM is a dependency inventory, not proof that a package is safe or that every vulnerability has a published advisory. Vendored Pyodide and CodeMirror artifacts have their own committed integrity/license manifests; they are not npm packages and must remain in the release's separate third-party inventory. Repeat those checks whenever their versions change.

## Two independent secret detectors

```sh
python3 script/install-security-tools.py
python3 script/scan-secrets.py
python3 script/scan-secrets.py --history
```

The Linux x86-64 installer downloads only the reviewed Gitleaks 8.30.1 and TruffleHog 3.97.4 release archives named in `script/security-tools.lock.json`. It verifies archive and extracted-executable SHA-256 digests. The wrapper rechecks executable digests before every run. Updates require reviewing the upstream release and updating both hashes; no floating latest release or remote installer script runs.

Default scanning constructs a private temporary copy using the source-release allowlist, leaving local databases, uploads, local environment files and build state outside that snapshot. Both tools scan that copy. This checks distributable source; it does **not** claim that a developer's entire machine, untracked private files or uploaded archive is secret-free. `pnpm release` independently refuses runtime data and detected credentials in the actual ZIP.

The GitHub workflow uses a full checkout and `--history`, which additionally scans all available Git history. Shallow checkouts fail. Historic findings must be investigated, revoked and removed from retained distribution/history through the incident procedure; do not simply baseline them to make CI green. A ZIP with no `.git` cannot attest to prior repository history. The inspected implementation workspace history contains three historical credential-fallback findings. They remain findings rather than being suppressed by a broad baseline. See `P2_IMPLEMENTATION.md` for their scope and the final testing evidence for actual scanner outcomes; no current live validity is inferred from a historical match.

Gitleaks uses its default detectors plus a project rule for credential fallbacks, with complete redaction. TruffleHog runs with `--no-verification --no-update --results=verified,unknown,unverified --fail --fail-on-scan-errors`. No candidate credentials are sent to a provider for verification. Findings therefore include unverified candidates that require review. Both processes write private temporary output that is deleted on completion; the wrapper prints only detector names, file paths, scope and counts. Raw matches, source lines, credentials and scanner error bodies are never uploaded as CI artifacts. Scanner failures and malformed reports fail closed. See the upstream [Gitleaks documentation](https://github.com/gitleaks/gitleaks) and [TruffleHog flags](https://github.com/trufflesecurity/trufflehog).

## Reviewed exclusions

Generated duplicate complete-file books and SBOM JSON are excluded because original source and dependency manifests are checked separately. Integrity-pinned third-party Pyodide/CodeMirror directories and generated build/coverage outputs are excluded from first-party secret detection. `script/scan-secrets.py` and `.gitleaks.toml` list the exact paths. All application, action, API, query, migration, runbook, workflow and test source remains eligible.

The small synthetic-value allowlist applies only when **both** an exact test/fixture path pattern and an explicitly listed fake value match. It does not ignore every test file, every password-like name, every token or a whole detector. Review each new candidate before creating a similarly narrow exception. Credential rotation and incident escalation are documented in `CREDENTIAL_ROTATION.md`.

TruffleHog separately recognizes exactly three intentionally invalid credential-bearing URL fixtures in `tests/cache-strategy.test.ts`, `tests/python-isolation.test.ts` and `tests/security/privacy.test.ts`. The exception requires the exact path, the `URI` detector, an unverified result, and the SHA-256 of that exact fixture. These tests prove the URLs are refused. A changed credential or another detector in the same file still fails. The summary reports how many reviewed fixtures were recognized instead of silently hiding them.
