/**
 * Display-name normalization: first letter uppercase, the rest lowercase, per
 * word segment. Segments split on spaces, hyphens and apostrophes so
 * "anne-marie o'connor" becomes "Anne-Marie O'Connor". Digits and other
 * characters pass through untouched; inner whitespace collapses.
 */
export function normalizeDisplayName(raw: string): string {
  return raw
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((word) =>
      word
        .split(/([-'])/)
        .map((segment) =>
          segment === "-" || segment === "'"
            ? segment
            : segment.charAt(0).toUpperCase() + segment.slice(1).toLowerCase(),
        )
        .join(""),
    )
    .join(" ");
}
