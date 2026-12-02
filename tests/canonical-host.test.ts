/** Audit F018: the app runs only on its canonical origin; deploys enforce it. */
import { spawnSync } from "node:child_process";
import { cpSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vite-plus/test";
import { aliasRedirect } from "@/lib/canonical-host";

const APP = "https://mahadi.net";

describe("alias host redirect", () => {
  it("sends an alias host to the same path and query on the canonical origin", () => {
    expect(aliasRedirect(new URL("https://pylabs.mahadi.net/lesson/intro?tab=quiz"), APP, "pylabs.mahadi.net")?.href)
      .toBe("https://mahadi.net/lesson/intro?tab=quiz");
    expect(aliasRedirect(new URL("https://PYLABS.mahadi.net/"), APP, " other.example , pylabs.mahadi.net ")?.href).toBe("https://mahadi.net/");
  });

  it("keeps a double-slash pathname on the configured canonical origin", () => {
    const destination = aliasRedirect(new URL("https://alias.example.invalid//?tab=quiz"), APP, "alias.example.invalid");
    expect(destination?.origin).toBe(APP);
    expect(destination?.pathname).toBe("//");
    expect(destination?.search).toBe("?tab=quiz");
  });

  it("leaves the canonical host, unlisted hosts and unconfigured deployments alone", () => {
    expect(aliasRedirect(new URL("https://mahadi.net/x"), APP, "pylabs.mahadi.net")).toBeNull();
    expect(aliasRedirect(new URL("https://127.0.0.1:3210/x"), APP, "pylabs.mahadi.net")).toBeNull();
    expect(aliasRedirect(new URL("https://pylabs.mahadi.net/x"), APP, "")).toBeNull();
    expect(aliasRedirect(new URL("https://pylabs.mahadi.net/x"), undefined, "pylabs.mahadi.net")).toBeNull();
    expect(aliasRedirect(new URL("https://mahadi.net/x"), APP, "mahadi.net")).toBeNull();
  });
});

describe("deploy preflight", () => {
  type Target = "production" | "staging" | "staging-prod";
  const env = (target: Target) => {
    const vars = JSON.parse(readFileSync("wrangler.jsonc", "utf8"));
    const config = target === "production" ? vars : { ...vars, ...vars.env[target] };
    return { ...process.env, NEXT_PUBLIC_APP_URL: config.vars.NEXT_PUBLIC_APP_URL, NEXT_PUBLIC_PYTHON_RUNNER_URL: config.vars.NEXT_PUBLIC_PYTHON_RUNNER_URL };
  };
  const preflight = (cwd: string, target: Target, extra: Record<string, string> = {}) =>
    spawnSync("node", [join(process.cwd(), "script/deploy-preflight.mjs"), target], { cwd, encoding: "utf8", env: { ...env(target), ...extra } });
  const copy = (edit?: (app: Record<string, any>, runner: Record<string, any>) => void) => {
    const dir = mkdtempSync(join(tmpdir(), "preflight-"));
    cpSync("wrangler.jsonc", join(dir, "wrangler.jsonc"));
    cpSync("runner", join(dir, "runner"), { recursive: true, filter: (source) => !source.includes("node_modules") && !source.includes("/public") });
    if (edit) {
      const app = JSON.parse(readFileSync(join(dir, "wrangler.jsonc"), "utf8"));
      const runner = JSON.parse(readFileSync(join(dir, "runner/wrangler.jsonc"), "utf8"));
      edit(app, runner);
      writeFileSync(join(dir, "wrangler.jsonc"), JSON.stringify(app));
      writeFileSync(join(dir, "runner/wrangler.jsonc"), JSON.stringify(runner));
    }
    return dir;
  };

  it("passes the committed configuration for every target", () => {
    const dir = copy();
    for (const target of ["production", "staging", "staging-prod"] as const) expect(preflight(dir, target).status, preflight(dir, target).stderr).toBe(0);
  });

  it("refuses a build URL that differs from the target's Wrangler vars", () => {
    const result = preflight(copy(), "production", { NEXT_PUBLIC_APP_URL: "https://pylabs-staging.mhasancy.workers.dev" });
    expect(result.status).toBe(1);
    expect(result.stderr).toContain("must exactly match Wrangler vars for production");
  });

  it("refuses an extra app route that is not redirected", () => {
    const result = preflight(copy((app) => { app.vars.ALIAS_HOSTS = ""; }), "production");
    expect(result.stderr).toContain("Route mahadi.net must redirect");
  });

  it("refuses a staging that shares another target's database or bucket", () => {
    const result = preflight(copy((app) => { app.env["staging-prod"].d1_databases = app.env.staging.d1_databases; }), "staging-prod");
    expect(result.stderr).toContain("Staging must use separate D1 and R2 resources");
  });

  it("refuses a production runner on workers.dev or one that rejects the app origin", () => {
    const result = preflight(copy((_app, runner) => { runner.workers_dev = true; runner.vars.RUNNER_ALLOWED_ORIGINS = "https://other.example"; }), "production");
    expect(result.stderr).toContain("Production runner must set workers_dev to false");
    expect(result.stderr).toContain("RUNNER_ALLOWED_ORIGINS must include the production app origin");
  });
});
