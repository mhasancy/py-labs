# SQLite to D1 data import

## Guarantees

`script/import-sqlite.ts` never modifies the supplied database. It copies the file into `.data-import`, normalizes only that copy, runs `PRAGMA integrity_check`, intersects source columns with the migrated target schema, and emits ordered `INSERT` statements.

Sessions and one-time recovery/verification records are intentionally excluded. Everyone signs in again after cutover. Anonymous online heartbeats are discarded. Password hashes are preserved: bcrypt users are upgraded to PBKDF2 after their next successful login.

## Rehearsal

1. Stop writes or take a consistent SQLite snapshot (database plus WAL checkpoint).
2. Keep that snapshot outside the repository.
3. Generate SQL:

   ```bash
   pnpm import:sqlite -- /absolute/path/to/pyquest.db --output .data-import/rehearsal.sql
   ```

4. Create a disposable D1 database, point a temporary Wrangler configuration at it, apply migrations, and execute the generated file.
5. Compare row counts for every exported table and run application smoke tests.
6. If file metadata was imported, verify representative `storage_key` objects exist in the intended R2 bucket. The SQLite file contains metadata, not file bytes; move the corresponding objects separately when the legacy backend differs.

## Production import

Apply only to an empty, freshly migrated target:

```bash
pnpm exec wrangler d1 execute pyquest-db --remote --file .data-import/pyquest-d1-import.sql
```

Then validate users, progress, quizzes, notes, file metadata, security questions, and activity counts. Seed/update the operator only after importing so an existing email/username conflict is visible rather than overwritten silently.

## Failure and rollback

Do not edit or rerun a partial import blindly. Delete the disposable/failed D1 target, create a fresh target, reapply migrations, and rerun the generated SQL. The source snapshot remains the rollback authority until the cutover is accepted.

Generated SQL may contain password hashes and personal data. It is mode `0600`, ignored by the repository, and must be handled as production data and securely deleted after the migration retention period.
