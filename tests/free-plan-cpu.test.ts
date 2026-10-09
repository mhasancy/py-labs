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
    // Top probe paths that exceeded 10ms CPU limit in tail-logger/pylabs-logs-export.sql
    const productionCpuExceededProbes = [
      "/portal",
      "/panel",
      "/backoffice",
      "/user/login",
      "/users/login",
      "/secure",
      "/v1/graphql",
      "/console",
      "/.env",
      "/api/proc/self/environ",
      "/api/config",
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
  });
});
