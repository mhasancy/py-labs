import localFont from "next/font/local";

/**
 * Trace type: Recursive (SIL OFL 1.1, OFL-Recursive.txt), a family drawn for
 * code, in its proportional and casual cuts. Self-hosted latin subsets instanced from @fontsource-variable/recursive 5.3.0 (MONO, CASL,
 * CRSV and slnt pinned, weight kept variable), so the build needs no network
 * and the CSP keeps `font-src 'self'`.
 */
export const recursiveSans = localFont({
  src: "./fonts/recursive-sans-latin.woff2",
  weight: "400 800",
  display: "swap",
  variable: "--font-recursive-sans",
});

/**
 * All code (`font-mono`): JetBrains Mono (SIL OFL 1.1, OFL-JetBrains-Mono.txt),
 * drawn for reading code: a tall x-height, open shapes, and I, l, 1, O and 0
 * that cannot be confused. @fontsource-variable/jetbrains-mono 5.2.8, latin,
 * weights 400 to 800. The ligatures are left out of the file on purpose: a
 * learner must see the characters they have to type (`!=`, not one glyph).
 * It is small (15 KB) and on the first screen of most pages, so it is preloaded.
 */
export const jetbrainsMono = localFont({
  src: "./fonts/jetbrains-mono-latin.woff2",
  weight: "400 800",
  display: "swap",
  variable: "--font-jetbrains-mono",
  adjustFontFallback: false,
});

/** The casual cut, for margin notes only (`font-note`): hints and short remarks. */
export const recursiveCasual = localFont({
  src: "./fonts/recursive-casual-latin.woff2",
  weight: "600",
  display: "swap",
  variable: "--font-recursive-casual",
  preload: false,
  adjustFontFallback: false,
});

/**
 * Fira Code for the code-anatomy activity only (owner request, 2026-11-27).
 * Fontsource 5.2.6 variable latin subset, weights 400 to 700, no ligatures,
 * SIL OFL 1.1 (OFL-Fira-Code.txt).
 */
export const firaCode = localFont({
  src: "./fonts/fira-code-latin.woff2",
  weight: "400 700",
  display: "swap",
  variable: "--font-fira-code",
  preload: false,
  adjustFontFallback: false,
});
