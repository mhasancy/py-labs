import type { MetadataRoute } from "next";

/**
 * Web app manifest (WI-13 step 1): lets a phone install PyLabs from the browser.
 * Served at /manifest.webmanifest, which src/lib/scanner-paths.ts lets through.
 * No service worker yet: installing adds a home screen icon that opens the site
 * full screen; offline reading is a separate change (WI-13 step 2).
 *
 * The colours are the --background token, light theme, as in the viewport's
 * theme-color (src/app/layout.tsx); a manifest cannot read CSS variables.
 * Icons are the existing SVG marks; PNG sizes wait on the owner's artwork.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "PyLabs",
    short_name: "PyLabs",
    description: "Learn Python by writing it, with real Python running in your browser.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#f6f7f2",
    theme_color: "#f6f7f2",
    icons: [
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" },
    ],
  };
}
