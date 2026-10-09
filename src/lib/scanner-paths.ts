/**
 * Paths no PyLabs route serves, probed constantly by vulnerability scanners.
 * Answering them before the Next handler loads keeps cold-start CPU off the
 * free-plan 10 ms budget. Real surfaces (/api/{auth,certificate,curriculum,
 * files,health,internal,telemetry}, /.well-known, /files) are never matched.
 */
const API_ROOTS = /^\/api\/(?:auth|certificate|curriculum|files|health|internal|telemetry)(?:\/|$)/;
const SCANNER = /^\/(?:\.(?!well-known(?:\/|$))|(?:v1\/)?graphql|@fs(?:\/|$)|__(?:[a-z0-9_-]|\/)|(?:dist|build)(?:\/|$)|(?:console|portal|panel|backoffice|secure)(?:\/|$)|(?:account|admin|user|users)\/login|userfiles|tmp\/|archive\.|wp-|wordpress|phpmyadmin|cgi-bin|vendor\/|actuator|server-status)|\.(?:php|asp|aspx|jsp|env|git|bak|sql|zip|tar|gz)$/i;

export function isScannerPath(pathname: string): boolean {
  if (pathname.startsWith("/api/")) return !API_ROOTS.test(pathname);
  return SCANNER.test(pathname);
}
