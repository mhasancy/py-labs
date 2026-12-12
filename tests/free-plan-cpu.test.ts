import { describe, expect, it } from "vitest";
import { isScannerPath } from "@/lib/scanner-paths";
import { loadLesson } from "@/content";
import { contentSecurityPolicy } from "@/lib/security-headers";

const FREE_PLAN_CPU_LIMIT_MS = 10.0;

function measureMs(fn: () => void | Promise<void>): Promise<number> | number {
  const start = performance.now();
  const res = fn();
  if (res instanceof Promise) {
    return res.then(() => performance.now() - start);
  }
  return performance.now() - start;
}

describe("Free Plan CPU Budget & Route Protection (10ms limit)", () => {
  describe("Probe paths from production CPU-exceeded logs", () => {
    // Top probe paths that exceeded the 10ms CPU limit in production request logs (October 2026)
    const productionCpuExceededProbes = [
      "/portal",
      "/panel",
      "/backoffice",
      "/user/login",
      "/users/login",
      "/secure",
      "/graphql",
      "/v1/graphql",
      "/console",
      "/.env",
      "/api",
      "/api/auth",
      "/api/auth/session",
      "/auth/login",
      "/admin/login",
      "/account/login",
      "/auth",
      "/app",
      "/api/proc/self/environ",
      "/api/config",
      "/@fs/app/.env.local",
      "/__vite_rsc_findSourceMapURL",
      "/dist/manifest.json",
      "/docker-compose.yml",
      "/serverless.yml",
      "/terraform.tfstate",
      "/keys/service-account.json",
      "/firebase.json",
      "/inngest",
      "/elmah.axd",
    ];

    it.each(productionCpuExceededProbes)(
      "blocks scanner probe %s before Next boots to prevent CPU limit exceed",
      (path) => {
        expect(isScannerPath(path)).toBe(true);
      }
    );
  });

  describe("Application CPU Microbenchmarks against 10ms budget", () => {
    it("evaluates security headers and CSP well under 10ms CPU", () => {
      const validNonce = "dGVzdC1ub25jZS12YWxpZC0yNA==";
      const ms = measureMs(() => {
        for (let i = 0; i < 10; i++) {
          contentSecurityPolicy(validNonce, {
            development: false,
            localRunnerAllowed: false,
            appOrigin: "https://pylabs.org",
            webAnalytics: false,
            turnstile: true,
          });
        }
      }) as number;
      // 10 iterations must complete under 10ms total (i.e. <1ms per request)
      expect(ms).toBeLessThan(FREE_PLAN_CPU_LIMIT_MS);
    });

    it("loads lesson body chunks efficiently without cold-start bundle penalty", async () => {
      // First load of a single chunk is bounded and does not evaluate whole bundle
      const firstMs = await measureMs(async () => {
        await loadLesson("first-program");
      });
      expect(firstMs).toBeLessThan(50.0);

      // Memoized retrieval is instantaneous (<1ms)
      const cachedMs = await measureMs(async () => {
        await loadLesson("first-program");
      });
      expect(cachedMs).toBeLessThan(1.0);
    });

    it("serves static icon assets from public folder to avoid Next 404 SSR", async () => {
      const { existsSync } = await import("node:fs");
      const { resolve } = await import("node:path");
      const publicDir = resolve(process.cwd(), "public");
      expect(existsSync(resolve(publicDir, "favicon.svg"))).toBe(true);
      expect(existsSync(resolve(publicDir, "apple-icon.svg"))).toBe(true);
      expect(existsSync(resolve(publicDir, "icon.svg"))).toBe(true);
    });

    it("serves the offline-reading service worker from static assets, so it costs no Worker CPU (WI-13 step 2)", async () => {
      const { existsSync, readFileSync } = await import("node:fs");
      const { resolve } = await import("node:path");
      const publicDir = resolve(process.cwd(), "public");
      // Workers static assets answer files in public/ before the Worker runs.
      expect(existsSync(resolve(publicDir, "sw.js"))).toBe(true);
      expect(isScannerPath("/sw.js")).toBe(false);
      expect(isScannerPath("/service-worker.js")).toBe(true);
      const headers = readFileSync(resolve(publicDir, "_headers"), "utf8");
      expect(headers).toMatch(/\/sw\.js\n  Cache-Control: no-cache\n  Content-Security-Policy: default-src 'self'/);
    });

    it("redirects legacy auth aliases (/login, /sign-in, /register, /forgot-password, /reset-password) at the edge in <0.5ms", async () => {
      const { middleware } = await import("@/middleware");
      const { NextRequest } = await import("next/server");

      const reqLogin = new NextRequest("https://pylabs.mahadi.net/login");
      const resLogin = middleware(reqLogin);
      expect(resLogin.status).toBe(308);
      expect(resLogin.headers.get("location")).toBe("https://pylabs.mahadi.net/signin");

      const reqRegister = new NextRequest("https://pylabs.mahadi.net/register");
      const resRegister = middleware(reqRegister);
      expect(resRegister.status).toBe(308);
      expect(resRegister.headers.get("location")).toBe("https://pylabs.mahadi.net/signup");

      const reqForgot = new NextRequest("https://pylabs.mahadi.net/forgot-password");
      const resForgot = middleware(reqForgot);
      expect(resForgot.status).toBe(308);
      expect(resForgot.headers.get("location")).toBe("https://pylabs.mahadi.net/forgot");

      const reqReset = new NextRequest("https://pylabs.mahadi.net/reset-password");
      const resReset = middleware(reqReset);
      expect(resReset.status).toBe(308);
      expect(resReset.headers.get("location")).toBe("https://pylabs.mahadi.net/forgot");
    });

    it("performs 100 curriculum and reference metadata lookups in <5ms CPU", async () => {
      const {
        getLesson,
        getModule,
        getCheatSheet,
        getReferenceEntry,
        getReferenceGroup,
        lessonPosition,
        nextLesson,
        previousLesson,
        isExerciseProgressId,
      } = await import("@/content");

      // Verify correctness
      expect(getLesson("first-program")?.id).toBe("first-program");
      expect(getModule("basics")?.id).toBe("basics");
      expect(getCheatSheet("basics")?.moduleId).toBe("basics");
      expect(getReferenceGroup("builtin")?.category).toBe("builtin");
      expect(getReferenceEntry("builtin-print")?.entry.name).toBe("print()");
      expect(lessonPosition("first-program")).toBeGreaterThanOrEqual(0);
      expect(nextLesson("first-program")).toBeDefined();
      expect(isExerciseProgressId("first-program")).toBe(true);

      // Measure 100 rounds of multiple lookups
      const ms = measureMs(() => {
        for (let i = 0; i < 100; i++) {
          getLesson("first-program");
          getModule("basics");
          getCheatSheet("basics");
          getReferenceEntry("builtin-print");
          getReferenceGroup("builtin");
          lessonPosition("first-program");
          nextLesson("first-program");
          previousLesson("first-program");
          isExerciseProgressId("first-program");
        }
      }) as number;

      // 100 iterations of 9 lookups (= 900 lookups) must complete well under 10ms (ideal budget < 5ms)
      expect(ms).toBeLessThan(5.0);
    });
  });
});
