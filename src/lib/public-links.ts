/**
 * Public read-only code links (improvement guide WI-19 step 2). Pure: safe in
 * client components. The server checks live in src/app/actions/files.ts and
 * src/db/queries/files.ts; these are the shared limits and the id format.
 */

/** Only Python files this size or smaller can be shown at a public link. */
export const PUBLIC_LINK_MAX_BYTES = 20 * 1024;
/** Active (not turned off) public links one learner may hold at once. */
export const PUBLIC_LINK_MAX_ACTIVE = 20;
/** Characters in a link id: 22 from a 64-letter alphabet is 132 random bits. */
export const PUBLIC_LINK_ID_LENGTH = 22;

const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
const ID_PATTERN = new RegExp(`^[A-Za-z0-9_-]{${PUBLIC_LINK_ID_LENGTH}}$`);

/** A new unguessable link id, from crypto.getRandomValues (64 letters, so no modulo bias). */
export function newPublicLinkId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(PUBLIC_LINK_ID_LENGTH));
  let id = "";
  for (const byte of bytes) id += ALPHABET[byte & 63];
  return id;
}

/** True only for the exact id shape this app issues; anything else is never looked up. */
export function isPublicLinkId(value: unknown): value is string {
  return typeof value === "string" && ID_PATTERN.test(value);
}

/** The page address of a public link. */
export function publicLinkPath(id: string): string {
  return `/p/${id}`;
}

/** True for a file name that may be published (Python only, shown with the Python highlighter). */
export function isPublishableName(name: string): boolean {
  return name.toLowerCase().endsWith(".py");
}
