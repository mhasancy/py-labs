import localFont from "next/font/local";

/**
 * Trace type: Recursive (SIL OFL 1.1, OFL-Recursive.txt), a family drawn for
 * code with a proportional and a monospaced cut of one design. Self-hosted
 * latin subsets instanced from @fontsource-variable/recursive 5.3.0 (MONO, CASL,
 * CRSV and slnt pinned, weight kept variable), so the build needs no network
 * and the CSP keeps `font-src 'self'`.
 */
export const recursiveSans = localFont({
  src: "./fonts/recursive-sans-latin.woff2",
  weight: "400 800",
  display: "swap",
  variable: "--font-recursive-sans",
});

export const recursiveMono = localFont({
  src: "./fonts/recursive-mono-latin.woff2",
  weight: "400 700",
  display: "swap",
  variable: "--font-recursive-mono",
  // Code is never the largest paint; load it after the text font.
  preload: false,
});

/** The casual cut, for margin notes only (`font-note`): hints and short remarks. */
export const recursiveCasual = localFont({
  src: "./fonts/recursive-casual-latin.woff2",
  weight: "600",
  display: "swap",
  variable: "--font-recursive-casual",
  preload: false,
});

/**
 * Fira Code for the code-anatomy activity only (owner request, 2026-11-27).
 * Fontsource 5.2.6 variable latin subset, SIL OFL 1.1 (OFL-Fira-Code.txt).
 */
export const firaCode = localFont({
  src: "./fonts/fira-code-latin-wght.woff2",
  weight: "300 700",
  display: "swap",
  variable: "--font-fira-code",
  preload: false,
});
