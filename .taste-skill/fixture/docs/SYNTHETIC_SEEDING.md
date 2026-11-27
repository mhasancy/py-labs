# Safe local sample data

`pnpm seed:learners` creates four clearly labeled synthetic learners with viewed lessons, study notes and bookmarks. It never creates verified grades, certificates, achievements, files, administrator accounts or administrator password changes. Use normal app assessment and storage flows to exercise those features.

The command requires all of the following:

- `SEED_ALLOW_SYNTHETIC=true` and a non-production Node environment.
- A newly created directory named `pylabs-seed-*` directly inside the operating system temporary directory.
- `PYLABS_DB` set to its absolute `synthetic.db` path; that file must not already exist.
- An explicitly supplied `SEED_LEARNER_PASSWORD` meeting the current 8–64-character password policy. All four disposable learners use it. Never reuse production credentials.

For a Bash session:

```bash
seed_demo_dir="$(mktemp -d -t pylabs-seed-XXXXXX)"
read -r -s -p 'Disposable learner password: ' SEED_LEARNER_PASSWORD
export SEED_LEARNER_PASSWORD
SEED_ALLOW_SYNTHETIC=true PYLABS_DB="$seed_demo_dir/synthetic.db" pnpm seed:learners
unset SEED_LEARNER_PASSWORD
```

The sample handles are `sample_alpha`, `sample_beta`, `sample_gamma` and `sample_delta`; they have zero verified assessment credit. Run local development with `PYLABS_DB` pointing to this database to inspect the samples. Use a fresh temporary directory for every repeat. The script refuses an existing file atomically, including symlinks, and never resets existing data. Delete the disposable directory when finished.

`pnpm seed` and `pnpm seed:d1` are separate administrator provisioning commands. They require explicit `ADMIN_EMAIL` and a strong `ADMIN_PASSWORD`; neither has a fallback credential or logs passwords/hashes. Refreshing an existing operator additionally requires `SEED_UPDATE_EXISTING_ADMIN=true`. Local provisioning rejects an unrequested refresh; remote provisioning leaves existing accounts unchanged by default. Use refresh only as an intentional credential rotation, with the documented runtime-compatible PBKDF2 settings. The D1 helper executes Wrangler without a shell and suppresses output that could contain generated credential SQL.

Never put a synthetic database or temporary seed SQL into a release archive. The new guard tests run with `pnpm exec vitest run tests/seed-safety.test.ts`.
