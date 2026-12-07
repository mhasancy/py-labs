# Credential containment and rotation

Audit references: §4 “Credentials and sessions in release archive”, §9 packaging; P0-1. The audit is Markdown, without page numbers.

The original ZIP contained credentials, password hashes and active-looking sessions. This source release excludes that state. **Removing a file does not rotate a deployed credential.** No production secret, session or provider credential was changed while preparing this repository.

## Contain and preserve evidence

1. Stop distributing the original archive; restrict access to existing copies and backups. Preserve one encrypted incident copy under the operator's retention policy. Do not attach it to tickets or commits.
2. Put the deployed application behind a maintenance/access rule and drain in-flight writes. Set `STORAGE_PAUSED=true` on the application, separately in each affected environment. A configuration rollout cannot cancel already running requests.
3. Determine whether the exposed administrator password, Google client secret, local hashes and raw sessions correspond to deployed records. Compare securely in the provider consoles; never print credentials into CI logs. Treat matching values as compromised.
4. Export D1 and record R2 inventory and the currently deployed Worker version in restricted storage. Review authentication, administrator, OAuth and file-access history for the exposure interval. Native provider logs may include request URLs; restrict log access and review callback-query redaction.

## Revoke bearers before reopening

Migration `0009_auth_security.sql` deletes all sessions and OTPs and expires administrator recovery grants atomically with its other changes. Apply it through the documented migration sequence. Do not restore archived sessions later. For immediate containment on the old schema before migration, execute the following reviewed SQL against the affected D1 database:

```sql
DELETE FROM sessions;
DELETE FROM phone_verification_codes;
DELETE FROM recovery_codes;
UPDATE admin_recovery_requests
SET status='expired', closed_at=CAST(strftime('%s','now') AS INTEGER)*1000
WHERE status IN ('pending','approved');
```

Check table names against the deployed schema before using this emergency script. Applying migration 0009 is the canonical full revocation path. Revoke exposed Google/SMS provider tokens in their own consoles as well.

## Replace secrets

1. Change the exposed administrator password to a unique password through a trusted administrative recovery route after deploying the hardened reset code. This revokes its sessions again. If learner password hashes escaped, decide and communicate a password-reset campaign; increasing future hashing cost does not protect copies of old hashes.
2. Rotate the Google OAuth client secret in Google Cloud. Set the replacement independently on staging and production, verify the exact registered callback, test login and explicit account linking, then revoke the old secret. Do not reuse production Google or SMS credentials in previews.
3. Rotate an exposed SMS API credential through the gateway provider. Provision the new secret and HTTPS gateway URL; verify an actual operator-owned test delivery. Missing configuration now fails closed and never logs the OTP.
4. Generate independent random values, at least 32 bytes each, for `RECOVERY_PEPPER`, `RATE_LIMIT_SECRET`, `CRON_SECRET`, and `HEALTH_CHECK_TOKEN`. Use a password manager or `openssl rand -base64 32`. Enter each into Wrangler interactively; do not put values in shell history, command arguments, files included in a release, or documentation.

```bash
pnpm exec wrangler secret put ADMIN_EMAIL
pnpm exec wrangler secret put RECOVERY_PEPPER
pnpm exec wrangler secret put RATE_LIMIT_SECRET
pnpm exec wrangler secret put CRON_SECRET
pnpm exec wrangler secret put HEALTH_CHECK_TOKEN
pnpm exec wrangler secret put GOOGLE_CLIENT_ID
pnpm exec wrangler secret put GOOGLE_CLIENT_SECRET
pnpm exec wrangler secret put GOOGLE_REDIRECT_URI
pnpm exec wrangler secret put SMS_GATEWAY_URL
pnpm exec wrangler secret put SMS_API_KEY
```

Append `--env staging` for the staging application. Optional Google/SMS settings may be omitted to leave those methods disabled. `ADMIN_PASSWORD` is a temporary seed input, not a Worker configuration variable. Clear it from the seed environment immediately afterward.

There is no `SESSION_SECRET`: opaque session bearers are random and are verified by hashed database lookup. Session revocation is a database operation. Rotating `RECOVERY_PEPPER` invalidates outstanding OTP hashes; revoke them explicitly during rotation. Rotating `RATE_LIMIT_SECRET` changes bucket identities, so plan that change while containment is active.

## Scheduled lifecycle review

These are this project's operator review intervals, not a claim that every provider requires the same period. Record the next due date, owner and completed validation in the restricted operations register. Provider overlap/grace periods vary; verify them before switching credentials.

| Credential or capability | Maximum review/rotation interval | Required operation |
| --- | --- | --- |
| SMS gateway API key | 90 days | Provision replacement, update staging then production, test an operator-owned number, revoke old key and record only its provider identifier. |
| Google OAuth client secret | 180 days | Replace using Google Cloud, verify exact callbacks and explicit linking, revoke previous secret after the approved overlap. |
| Opaque application sessions | 90-day revocation drill; a learner session lasts 30 days from its last use and an operator session 8 hours, 30 minutes idle | Prove expired/stolen-device cookies fail and exercise `signOutAllDevices`; perform global `DELETE FROM sessions` during an incident. There is no signing secret to rotate. |
| Recovery pepper and operational tokens | 90-day review, immediately on exposure or access change | Rotate each environment independently; expire existing OTP/grant proofs when changing the pepper and coordinate monitor/cron token replacement. |
| Administrator password | Review access every 90 days; replace immediately on exposure or ownership change | Use a unique managed password and the hardened credential-change route; prove old sessions are revoked. |

Treat a secret-scanner finding as an exposure investigation even when the value has been removed from the latest source. A successful source scan does not establish that provider revocation occurred. Weekly dependency and source/history scan jobs supplement these lifecycle reviews; they do not send messages or rotate secrets automatically.

## Verify and record completion

- Old browser cookies and old recovery proofs fail; new logins and newly issued proofs work.
- The old operator password and old provider credentials fail. Only the configured operator retains administrator access.
- Provider logs contain no application-printed OTPs; gateway errors are generic. New sessions store digests, not cookie values.
- Record the operator, affected environments, UTC completion time, provider credential identifiers, revocation counts and verification results without secret values.
- Run `pnpm release` and `pnpm release:check release/PyLabs-Security-Hardened.zip` on the final archive. Detection is defense in depth; only the source allowlist prevents packaging arbitrary runtime state.
