import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it, vi } from "vite-plus/test";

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

  it("sends HSTS covering every subdomain, in both header sources", async () => {
    // The operator confirmed every mahadi.net subdomain serves HTTPS. Covering
    // them stops a cookie-tossing attacker from using a plain-HTTP sibling.
    const rules = await config.headers!();
    const values = rules.flatMap((rule) => rule.headers)
      .filter((header) => header.key.toLowerCase() === "strict-transport-security")
      .map((header) => header.value);
    expect(values.length).toBeGreaterThan(0);
    for (const value of values) expect(value).toBe("max-age=31536000; includeSubDomains");
    const staticHeaders = readFileSync(join(__dirname, "../public/_headers"), "utf8");
    expect(staticHeaders).toContain("Strict-Transport-Security: max-age=31536000; includeSubDomains");
  });

  it("bounds Server Action parsing independently of streaming file uploads", () => {
    // Files use /api/files/upload, whose authenticated reservation precedes
    // body reads. Ordinary actions must not inherit the 25 MiB file allowance.
    const limit = config.experimental?.serverActions?.bodySizeLimit;
    expect(limit).toBeDefined();
    const megabytes = Number(String(limit).replace(/mb$/i, ""));
    const bytes = megabytes * 1024 * 1024;
    expect(bytes).toBeGreaterThan(0);
    expect(bytes).toBeLessThanOrEqual(1024 * 1024);
    expect(bytes).toBeLessThan(MAX_FILE_BYTES);
  });

  it("keeps the renamed Practice and Course addresses alive", async () => {
    // P4: Practice became the Lab, and the one-course outline became a course
    // page. Practice moves are permanent; /course is temporary because it may
    // follow the learner's current course later.
    const rules = await config.redirects!();
    const bySource = new Map(rules.map((rule) => [rule.source, rule]));
    expect(bySource.get("/practice")).toMatchObject({ destination: "/labs", permanent: true });
    // /practice/[moduleId] is a 308 route handler now (tests/routes.test.ts), one hop to the module Lab.
    expect(bySource.get("/practice/:moduleId")).toBeUndefined();
    const { DEFAULT_COURSE_PATH } = await import("../src/lib/course-catalog");
    expect(bySource.get("/course")).toMatchObject({ destination: DEFAULT_COURSE_PATH, permanent: false });
    // Docs became the Guide (2026-12-07).
    expect(bySource.get("/docs")).toMatchObject({ destination: "/guide", permanent: true });
    // Old singular lesson, quiz and exam paths are route handlers, not a growing list here.
    expect(rules.some((rule) => /^\/(lesson|quiz|exam\/module)\//.test(rule.source))).toBe(false);
  });

  it("does not ask OpenNext to package better-sqlite3 as an external", () => {
    // The local fallback uses an opaque runtime import. Marking the package as
    // an external would make Next's output tracer copy the native addon into
    // the Worker payload even though production always resolves env.DB first.
    expect(config.serverExternalPackages).not.toContain("better-sqlite3");
  });
});
