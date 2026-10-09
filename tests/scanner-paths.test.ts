import { describe, expect, it } from "vitest";
import { isScannerPath } from "@/lib/scanner-paths";

describe("isScannerPath", () => {
  it.each([
    "/.env", "/.git/config", "/graphql", "/v1/graphql", "/console", "/portal", "/panel", "/backoffice", "/secure",
    "/account/login", "/admin/login", "/user/login", "/users/login", "/userfiles/x",
    "/tmp/pylabs_file_q4.txt", "/api/config", "/api/proc/self/environ", "/api/fs/read",
    "/archive.zip", "/wp-login.php", "/x/backup.sql",
    "/@fs/app/.env.local", "/__vite_rsc_findSourceMapURL", "/__/hosting/verification",
    "/dist/manifest.json", "/build/manifest.json",
  ])("blocks %s", p => {
    expect(isScannerPath(p)).toBe(true);
  });
  it.each(["/", "/signin", "/lesson/input-output", "/files", "/.well-known/security.txt", "/robots.txt", "/api/auth/google",
    "/api/curriculum/abc", "/api/health", "/api/files/1", "/api/telemetry", "/_next/static/a.js"])("allows %s", p => {
    expect(isScannerPath(p)).toBe(false);
  });
});
