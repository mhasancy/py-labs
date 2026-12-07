# Upload formats restored, v1.7.0 update, 2026-09-08

The operator requested restoration of every original file type. All **56** extensions below are now accepted for new Drive uploads, including macro-enabled documents, binary images, archives and HTML/SVG files.

```text
.css .csv .doc .docm .docx .dot .dotm .dotx .gif .htm .html
.ipynb .jpeg .jpg .json .less .log .md .odp .ods .odt .pages
.pdf .png .pot .potm .potx .pps .ppsm .ppsx .ppt .pptm .pptx
.py .rar .rtf .sass .scss .shtml .sql .svg .toml .tsv .txt
.webp .xhtml .xls .xlsb .xlsm .xlsx .xlt .xltm .xltx .yaml .yml .zip
```

## Install on your existing Windows project

1. Stop the Next development server with Ctrl+C. Extract `PyLabs-Upload-Formats-Patch.zip` to a temporary folder. Copy the contents of its `pylabs` folder into `F:\pylabs-production-ready`, agreeing to replace the supplied files. This is an overlay for the previously delivered v1.7.0 source. Keep any separate custom code changes when merging.
2. Preserve your `.env.local`, database and uploaded files. No database migration, new secret, dependency installation or account reseeding is required for this update.
3. Start `pnpm dev`, then refresh Drive at the same app origin configured in `NEXT_PUBLIC_APP_URL`. Upload from the normal Drive file picker. The complete list and picker both update from the shared server policy.
4. The full updated repository is also available in `PyLabs-P2-Complete-v1.7.0.zip`; use it instead of the overlay for a new checkout. For production, rebuild and redeploy the app using the existing documented environment/deployment flow. The Python runner has no changes in this update.

The patch includes the previously delivered `next.config.ts` correction, `allowedDevOrigins: ["localhost", "127.0.0.1"]`, for local Next development. Keep any other custom configuration when merging. This permits development assets for those hosts; it is not an independent confirmation that Python startup succeeds on your machine.

## Behavior and implementation

| Complete source path | Change |
| --- | --- |
| `src/lib/storage.ts` | One authoritative 56-extension policy, shared by the picker, accepted-types text and upload handlers; extension matching remains case-insensitive. |
| `src/lib/upload-stream.ts` | Preserve binary/NUL bytes instead of rejecting legitimate Office, image and archive content. Retain exact Content-Length enforcement, backpressure and Workers' known-length wrapper. Buffer only four prefix bytes, rejecting MZ and complete ELF signatures even across split chunks. |
| `src/app/actions/files.ts` | Compatibility multipart action now uses the same deferred bounded upload stream as the HTTP route, after storage admission. |
| `tests/upload-formats.test.ts` | All 56 types exercised through both actual handlers with byte equality, server MIME mapping, origin/auth, size, final-extension and executable rejection checks. |
| `tests/upload-stream.security.test.ts` | Covers binary preservation, split signatures, short/chunked bodies, invalid lengths and the known-length wrapper branch. |
| `package.json` | Adds the format regression suite to `test:security`; dependencies and lockfile are unchanged. |
| `next.config.ts` | Includes the existing loopback development-origin correction. |

Audit finding references: original storage/shared-file safety sections §3 and §10, cumulative summary rows 3.8 and 10.11. This is an explicitly requested change to the earlier conservative policy, not a newly implemented antivirus service. Extension and executable-prefix checks do not validate whole file formats or detect macros, embedded payloads or all malware. Files remain authenticated attachments with `nosniff` and private/no-store caching; the app does not extract archives or render uploaded HTML/SVG. Quotas, reservations, immutable object keys, sharing permissions and moderation remain enforced.

Drive allows **25 MiB per file** (10 files and 25 MiB per batch, owner 2026-12-07), keeps the **100 MiB per-account** limit and upload budgets. The compatibility Server Action retains its framework-level **1 MiB request cap**; use the normal Drive uploader for larger files. Emergency storage pauses and reconciliation requirements still apply.

## Previously quarantined files

This update accepts new uploads without a schema change. It does **not** clear existing quarantine bits. The old migration, legacy import and administrator moderation all share that bit without reliable reason/provenance, so a bulk release could accidentally restore reported or otherwise blocked content. Files already quarantined need individual operator review; the normal report moderation screen can release reported files. An owner can upload a fresh copy of a previously rejected file when permitted by the current quotas and moderation policy.

No already-applied migration is edited, including `0010_storage_accounting.sql`. Rolling back the source restores the old new-upload restriction but does not automatically quarantine files accepted while this broader policy was active; review those records separately if reverting the policy.

## Verification performed for this update

| Command | Observed result |
| --- | --- |
| `pnpm install --offline --frozen-lockfile` | Existing pinned dependency set restored; no dependency changes. |
| `pnpm typecheck` | Application and Worker TypeScript checks passed. |
| `pnpm lint --max-warnings=0` | Passed with no warnings. |
| `pnpm test` | **525 tests passed across 68 files**. |
| Focused upload, storage and sharing selection | **174 tests passed across 9 files**; included quota races, binary transport and existing sharing behavior. |
| `pnpm docs:validate` | OpenAPI validation passed. |
| `pnpm verify` | Readiness structure, pinned editor assets and assessment client-boundary checks passed. |

The format tests use representative family-header byte fixtures, including NULs, rather than a malware scanner or complete document parser. Handler tests adapt authentication and reserved storage locally; separate storage integration tests exercise local SQLite and an R2 binding fixture. No new hosted Cloudflare upload, Windows browser, production load or accessibility result is claimed for this patch. Historical P2 reports remain historical evidence.

Reproduce the narrow format tests with:

```powershell
pnpm exec vitest run tests/upload-formats.test.ts tests/upload-stream.security.test.ts tests/storage-types.test.ts
```
