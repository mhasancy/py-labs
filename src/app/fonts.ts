import localFont from "next/font/local";

/**
 * Run it type: Outfit for text and display, DM Mono for code. Self-hosted latin
 * subsets from Fontsource 5.3.0 (SIL OFL 1.1, licences beside the files), so the
 * build needs no network and the CSP keeps `font-src 'self'`.
 */
export const outfit = localFont({
  src: "./fonts/outfit-latin-wght.woff2",
  weight: "100 900",
  display: "swap",
  variable: "--font-outfit",
});

export const dmMono = localFont({
  src: [
    { path: "./fonts/dm-mono-latin-400.woff2", weight: "400", style: "normal" },
    { path: "./fonts/dm-mono-latin-500.woff2", weight: "500", style: "normal" },
  ],
  display: "swap",
  variable: "--font-dm-mono",
  // Code is never the largest paint; load it after the text font.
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
