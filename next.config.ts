import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { NextConfig } from "next";

/** Merged-away lesson id to the lesson that absorbed it, from content/course-plan.json. */
const MERGED_LESSONS: Record<string, string> = Object.fromEntries(
  Object.values(
    (JSON.parse(readFileSync(join(process.cwd(), "content", "course-plan.json"), "utf8")) as {
      courses: Record<string, { merges?: Record<string, string[]> }>;
    }).courses,
  ).flatMap((course) => Object.entries(course.merges ?? {}).flatMap(([survivor, merged]) => merged.map((id) => [id, survivor]))),
);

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
        source: "/_next/static/:path*",
        headers: [
          ...(process.env.NODE_ENV === "production" ? [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }] : []),
          { key: "Access-Control-Allow-Origin", value: "*" },
          { key: "Timing-Allow-Origin", value: "*" },
        ],
      },
    ];
  },

  // Keep old links and bookmarks alive after renames.
  redirects() {
    return [
      {
        // The lesson's reader-facing slug changed.
        source: "/lesson/what-is-python",
        destination: "/lesson/introduction-to-python",
        permanent: true,
      },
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
        destination: "/lab",
        permanent: true,
      },
      {
        source: "/practice/:moduleId",
        destination: "/lab/module/:moduleId",
        permanent: true,
      },
      {
        // The one-course outline became a course page. Temporary on purpose:
        // it lands on the first course (DEFAULT_COURSE_PATH in
        // src/lib/course-catalog.ts) and may follow the learner's course later.
        source: "/course",
        destination: "/course/python-foundations-v1",
        permanent: false,
      },
      {
        // One final exam per course since 2.0; the hub lists them.
        source: "/exam/final",
        destination: "/quizzes",
        permanent: false,
      },
      // Lessons merged into another in 2.0 (content/course-plan.json merges).
      ...Object.entries(MERGED_LESSONS).flatMap(([merged, survivor]) => [
        { source: `/lesson/${merged}`, destination: `/lesson/${survivor}`, permanent: true },
        { source: `/quiz/${merged}`, destination: `/quiz/${survivor}`, permanent: true },
      ]),
    ];
  },
};

export default nextConfig;
