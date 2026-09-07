import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["postgres"],
  images: {
    unoptimized: true,
  },
  experimental: {
    // File uploads ride a Server Action (see /files): a 10 MB file plus
    // multipart overhead must fit, so the limit sits above MAX_FILE_BYTES.
    // Quiz payloads (up to 30 answers) are tiny by comparison.
    serverActions: { bodySizeLimit: "12mb" },
  },

  headers() {
    const cspHeader = [
      "default-src 'self'",
      "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://cdn.jsdelivr.net",
      "style-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net",
      "img-src 'self' data: blob:",
      "font-src 'self' data:",
      "connect-src 'self' https://cdn.jsdelivr.net https://pypi.org https://files.pythonhosted.org",
      "worker-src 'self' blob:",
      "object-src 'none'",
      "base-uri 'self'",
      "form-action 'self'",
      "frame-ancestors 'self'",
    ].join("; ");

    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          {
            key: "Strict-Transport-Security",
            value: "max-age=31536000; includeSubDomains; preload",
          },
          { key: "Content-Security-Policy", value: cspHeader },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=()",
          },
          {
            key: "Cache-Control",
            value: "private, no-cache, no-store, max-age=0, must-revalidate, no-transform",
          },
        ],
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
          { key: "Access-Control-Allow-Origin", value: "*" },
          { key: "Timing-Allow-Origin", value: "*" },
        ],
      },
    ];
  },
};

export default nextConfig;
