import { describe, expect, it, vi } from "vitest";

// `src/lib/storage.ts` carries the server-only guard, and its upload limit is
// what the body-size assertion below compares against.
vi.mock("server-only", () => ({}));
import config from "../next.config";
import { MAX_FILE_BYTES } from "../src/lib/storage";

/**
 * Two settings in `next.config.ts` are load-bearing and easy to delete by
 * accident, because neither one looks like it does anything.
 */
describe("next.config", () => {
  it("sends a permissive CORS header on static assets", async () => {
    // Without this, the app renders but never hydrates inside an iframe with an
    // opaque origin: Next marks its app-router chunks `crossorigin`, so the
    // browser demands the header and drops the script when it is absent. See
    // tests/e2e/embedding.spec.ts.
    const rules = await config.headers!();
    const rule = rules.find((entry) => entry.source.startsWith("/_next/static"));
    expect(rule, "no header rule for /_next/static").toBeDefined();
    const allowOrigin = rule!.headers.find(
      (header) => header.key.toLowerCase() === "access-control-allow-origin",
    );
    expect(allowOrigin?.value).toBe("*");
  });

  it("does not widen CORS onto document or API routes", async () => {
    // A permissive header on a credentialed route would either leak a
    // signed-out payload into a signed-in session or require reflecting `null`
    // back with credentials allowed.
    const rules = await config.headers!();
    for (const rule of rules) {
      const widened = rule.headers.some(
        (header) => header.key.toLowerCase() === "access-control-allow-origin",
      );
      if (widened) expect(rule.source).toMatch(/^\/_next\/static/);
    }
  });

  it("bounds Server Action parsing independently of streaming file uploads", () => {
    // Files use /api/files/upload, whose authenticated reservation precedes
    // body reads. Ordinary actions must not inherit the 10 MiB file allowance.
    const limit = config.experimental?.serverActions?.bodySizeLimit;
    expect(limit).toBeDefined();
    const megabytes = Number(String(limit).replace(/mb$/i, ""));
    const bytes = megabytes * 1024 * 1024;
    expect(bytes).toBeGreaterThan(0);
    expect(bytes).toBeLessThanOrEqual(1024 * 1024);
    expect(bytes).toBeLessThan(MAX_FILE_BYTES);
  });

  it("does not ask OpenNext to package better-sqlite3 as an external", () => {
    // The local fallback uses an opaque runtime import. Marking the package as
    // an external would make Next's output tracer copy the native addon into
    // the Worker payload even though production always resolves env.DB first.
    expect(config.serverExternalPackages).not.toContain("better-sqlite3");
  });
});
