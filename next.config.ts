import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { NextConfig } from "next";

/** The running release, inlined as a constant: the changelog itself must never reach a client bundle. */
const APP_RELEASE = (JSON.parse(readFileSync(join(process.cwd(), "src", "content", "changelog.json"), "utf8")) as { version: string }[])[0]?.version ?? "";

const nextConfig: NextConfig = {
  env: { APP_RELEASE },
  // Match the loopback hosts used by the documented local app/runner setup.
  // This permits development assets only; production CSP and origin checks remain separate.
  allowedDevOrigins: ["localhost", "127.0.0.1"],
  // Stable Next 16 option. Compiler diagnostics are enforced by React Hooks ESLint.
  reactCompiler: { compilationMode: "infer" },
  // No postgres dependency exists, and better-sqlite3 must stay out of the
  // Worker bundle (opaque runtime import). The key stays explicit so the
  // next-config guard test pins the approved list instead of undefined.
  serverExternalPackages: [],
  images: {
    unoptimized: true,
  },
  experimental: {
    // Release/browser harnesses deliberately use cold builds; do not persist a
    // Turbopack cache that is never reused across those isolated runs.
    turbopackFileSystemCacheForBuild: false,
    // Large files use the authenticated raw streaming route. Keep the shared
    // Server Action parser bounded; stale clients must reload for large uploads.
    serverActions: { bodySizeLimit: "1mb" },
    // Direct transform for barrel imports (Vercel React Best Practices: bundle-barrel-imports)
    optimizePackageImports: ["lucide-react"],
  },

  headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" },
          { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=()",
          },
        ],
      },
      {
        // Versioned public curriculum owns its cache contract. Authenticated
        // HTML has per-response nonces and must never enter a shared cache.
        source: "/:path((?!api/curriculum/|_next/static/).*)",
        headers: [{ key: "Cache-Control", value: "private, no-store, max-age=0" }],
      },
      {
        // Next tags its React and app-router chunks with crossorigin="", and
        // web fonts are always fetched in CORS mode. Normally that costs
        // nothing, because the request is same-origin. But when the app is
        // embedded in a sandboxed iframe the document origin becomes "null",
        // those requests stop counting as same-origin, and the browser refuses
        // them with "blocked by CORS policy: No 'Access-Control-Allow-Origin'
        // header is present". The client bundle then never boots, so nothing
        // on the page reacts to a click, including the playground's Run and
        // Fullscreen buttons. Everything under /_next/static is public,
        // immutable and fetched without credentials, so "*" is the right scope.
        // No Cache-Control here: Next sets "public, max-age=31536000, immutable"
        // on these files itself and warns when a config tries to, and on
        // Cloudflare the asset server applies public/_headers, which keeps the
        // same one-year cache.
        source: "/_next/static/:path*",
        headers: [
          { key: "Access-Control-Allow-Origin", value: "*" },
          { key: "Timing-Allow-Origin", value: "*" },
        ],
      },
    ];
  },

  // Keep old links and bookmarks alive after renames. The pre-2026-12 singular
  // paths (/lesson, /module, /quiz, /exam, /lab, /course, /cheatsheet, including
  // merged lessons) answer 308 from small route handlers in their old folders
  // (src/lib/legacy-routes.ts), not from a list here.
  redirects() {
    return [
      {
        // Bookmarks were removed (2026-11-27); old links land on the dashboard.
        source: "/bookmarks",
        destination: "/dashboard",
        permanent: false,
      },
      {
        // Notifications were replaced by one-time messages (2026-12-07); there is no inbox page.
        source: "/notifications",
        destination: "/dashboard",
        permanent: false,
      },
      {
        source: "/saved",
        destination: "/dashboard",
        permanent: false,
      },
      {
        // Practice became the Lab (P4).
        source: "/practice",
        destination: "/labs",
        permanent: true,
      },
      {
        // The one-course outline became a course page. Temporary on purpose:
        // it lands on the first course (DEFAULT_COURSE_PATH in
        // src/lib/course-catalog.ts) and may follow the learner's course later.
        source: "/course",
        destination: "/courses/python-foundations",
        permanent: false,
      },
      {
        // One final exam per course since 2.0; the hub lists them.
        source: "/exam/final",
        destination: "/quizzes",
        permanent: false,
      },
      {
        // Docs became the Guide (2026-12-07).
        source: "/docs",
        destination: "/guide",
        permanent: true,
      },
    ];
  },
};

export default nextConfig;
