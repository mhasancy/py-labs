import { describe, expect, it } from "vite-plus/test";
import { isScannerPath } from "@/lib/scanner-paths";

describe("isScannerPath", () => {
  it.each([
    "/.env", "/.git/config", "/graphql", "/v1/graphql", "/console", "/portal", "/panel", "/backoffice", "/secure",
    "/auth", "/app", "/api", "/api/auth", "/api/auth/session",
    "/account/login", "/admin/login", "/auth/login", "/user/login", "/users/login", "/userfiles/x",
    "/tmp/pylabs_file_q4.txt", "/api/config", "/api/proc/self/environ", "/api/fs/read",
    "/archive.zip", "/wp-login.php", "/x/backup.sql",
    "/@fs/app/.env.local", "/__vite_rsc_findSourceMapURL", "/__/hosting/verification",
    "/dist/manifest.json", "/build/manifest.json",
    "/docker-compose.yml", "/docker-compose.yaml", "/serverless.yml", "/terraform.tfstate",
    "/keys/service-account.json", "/service-account.json", "/firebase.json", "/firebase-admin.json",
    "/inngest", "/elmah.axd", "/trace.axd", "/proc/self/cmdline",
    "/var/run/secrets/kubernetes.io/serviceaccount/token",
    "/swagger.json", "/openapi.json", "/debug/vars", "/debug/pprof",
    "/telescope/requests", "/actuator/loggers", "/server-status", "/server-info",
    "/_debugbar/open", "/_profiler/latest", "/_ignition/health-check", "/app_dev.php/_profiler",
    "/service-worker.js", "/ngsw.json",
    "/Dockerfile", "/health", "/config.json", "/settings.json", "/secrets.yml", "/values.yaml",
  ])("blocks %s", p => {
    expect(isScannerPath(p)).toBe(true);
  });
  it.each([
    "/", "/signin", "/signup", "/forgot", "/account", "/dashboard", "/admin",
    "/course", "/lesson/input-output", "/courses/python-foundations/basics/input-output", "/guide", "/files",
    "/.well-known/security.txt", "/robots.txt", "/sitemap.xml",
    "/apple-icon.svg", "/favicon.ico", "/manifest.webmanifest", "/sw.js", "/icon.svg",
    "/api/auth/google", "/api/auth/google/callback",
    "/api/certificate/verify/abc",
    "/api/curriculum/abc", "/api/health", "/api/internal/maintenance",
    "/api/files/1", "/api/telemetry", "/_next/static/a.js",
  ])("allows %s", p => {
    expect(isScannerPath(p)).toBe(false);
  });
  it("lets the web app manifest and the offline-reading worker through, and nothing else like them (WI-13)", () => {
    expect(isScannerPath("/manifest.webmanifest")).toBe(false);
    expect(isScannerPath("/sw.js")).toBe(false);
    expect(isScannerPath("/service-worker.js")).toBe(true);
    expect(isScannerPath("/ngsw.json")).toBe(true);
    expect(isScannerPath("/sw.js.bak")).toBe(true);
  });
});
