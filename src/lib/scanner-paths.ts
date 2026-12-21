/**
 * Paths no PyLabs route serves, probed constantly by vulnerability scanners.
 * Answering them before the Next handler loads keeps cold-start CPU off the
 * free-plan 10 ms budget. Real surfaces (/api/{auth/google,certificate/verify,classes,
 * curriculum,files,gallery,health,internal/maintenance,telemetry}, /.well-known/security.txt,
 * /files, etc.) are never matched. /manifest.webmanifest is the web app
 * manifest (WI-13 step 1, a static file in public/) and passes. /sw.js is the offline-reading service worker
 * (WI-13 step 2), served from static assets before the Worker runs, and passes;
 * /service-worker.js and /ngsw.json stay blocked because PyLabs serves neither.
 */
const API_ROOTS =
  /^\/api\/(?:auth\/google|certificate\/verify|classes|curriculum|files|gallery|health|internal\/maintenance|telemetry)(?:\/|$)/;

const PROBE_EXTENSIONS =
  /\.(?:php[0-9]?|asp|aspx|axd|jsp|env|git|bak|sql|zip|tar|gz|yml|yaml|tfstate|bin|log)$/i;

const PROBE_KEYWORDS =
  /(?:service-account|service_account|serviceaccountkey|firebase|docker-compose|serverless|terraform|google-credentials|google-services|gcp-credentials|gcp-service|gc-service|gcp-key|credentials\.|secrets\.|settings\.|settings\/|settings|runtime-config|environment\.|env\.|constants\.|configuration\.|app-config|push_config|public\/admin|public\/env|inngest|jwks|\/proc\/|\/var\/run\/|\/debug\/|\/manage\/|telescope|flowise|swagger|openapi|_profiler|_ignition|debugbar|actuator|server-status|server-info|phpmyadmin|wp-)/i;

const SCANNER_PREFIXES =
  /^\/(?:\.(?!well-known(?:\/|$))|(?:v1\/)?graphql|@fs(?:\/|$)|__|_(?:security|payload|image)(?:[.\/]|$)|(?:dist|build)(?:\/|$)|(?:console|portal|panel|backoffice|secure|auth|app)(?:\/|$)|(?:account|admin|auth|user|users)\/login(?:\/|$)|userfiles|tmp\/|archive\.|vendor\/|v1\/|app_dev\.php|service-worker\.js|ngsw\.json|(?:Dockerfile|health)$|(?:key|sa|file|notes|tasks)\.(?:json|js|txt|bin)$|config(?:\.json|\.js|\/|$))/i;

export function isScannerPath(pathname: string): boolean {
  if (!pathname || typeof pathname !== "string") return false;
  if (pathname === "/api" || pathname.startsWith("/api/")) {
    return !API_ROOTS.test(pathname);
  }
  if (PROBE_EXTENSIONS.test(pathname)) return true;
  if (PROBE_KEYWORDS.test(pathname)) return true;
  return SCANNER_PREFIXES.test(pathname);
}

