/**
 * Which recovery channels are on. Client-safe: no server imports.
 *
 * Owner 2026-12-07: SMS recovery is paused. Set to `true` to restore it;
 * stored phone numbers are kept, so every learner's number comes back.
 */
export const PHONE_RECOVERY_ENABLED: boolean = false;
