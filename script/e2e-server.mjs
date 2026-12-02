/** Disposable local test transport. No OTP is printed to application stdout. */
import { createServer } from "node:http";
import { randomBytes } from "node:crypto";
import { appendFileSync, mkdirSync, mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawn, spawnSync } from "node:child_process";
import { runnerOrigin } from "../runner/script/test-origins.mjs";

const port = Number(process.env.E2E_PORT ?? 3210);
const smsPort = port + 1;
const gatewayToken = randomBytes(32).toString("hex");
const fixture = "test-results/e2e-sms.jsonl";
// Each test server owns its database; interrupted prior runs cannot corrupt this run.
const fixtureRoot = mkdtempSync(join(tmpdir(), "pylabs-e2e-"));
process.on("exit", () => rmSync(fixtureRoot, { recursive: true, force: true }));
mkdirSync("test-results", { recursive: true });
writeFileSync(fixture, "", { mode: 0o600 });
const env = {
  ...process.env,
  PYLABS_DB: join(fixtureRoot, "test.db"), STORAGE_DIR: join(fixtureRoot, "storage"), ALLOW_LOCAL_DATABASE: "true", ALLOW_LOCAL_STORAGE: "true",
  ADMIN_USERNAME: "operator", ADMIN_EMAIL: "operator@example.invalid", ADMIN_PASSWORD: process.env.E2E_ADMIN_PASSWORD ?? "Admin-8!Qx-Secure", ADMIN_NAME: "Test Admin",
  // Refresh only this harness's explicitly named local synthetic operator.
  SEED_UPDATE_EXISTING_ADMIN: "true",
  NEXT_PUBLIC_APP_URL: `http://127.0.0.1:${port}`,
  NEXT_PUBLIC_PYTHON_RUNNER_URL: `${runnerOrigin}/python-runner.html`,
  PBKDF2_ITERATIONS: "600000", PBKDF2_VALIDATED_ITERATIONS: "600000",
  RECOVERY_PEPPER: randomBytes(32).toString("hex"), RATE_LIMIT_SECRET: randomBytes(32).toString("hex"),
  SMS_GATEWAY_URL: `http://127.0.0.1:${smsPort}/sms`, SMS_API_KEY: gatewayToken,
  SMS_ALLOW_LOCAL_TEST_GATEWAY: "true", STORAGE_PAUSED: "false",
};
const gateway = createServer((request, response) => {
  if (request.method !== "POST" || request.url !== "/sms" || request.headers.authorization !== `Bearer ${gatewayToken}`) { response.writeHead(403).end(); return; }
  let body = "";
  request.on("data", chunk => {
    body += chunk.toString();
    if (body.length > 4096) request.destroy();
  });
  request.on("end", () => {
    try {
      const payload = JSON.parse(body);
      if (typeof payload.to !== "string" || typeof payload.body !== "string") throw new Error("Invalid test message");
      appendFileSync(fixture, JSON.stringify(payload) + "\n", { mode: 0o600 });
      response.writeHead(202).end();
    } catch { response.writeHead(400).end(); }
  });
});
await new Promise(resolve => gateway.listen(smsPort, "127.0.0.1", resolve));
// Never reuse a build with different NEXT_PUBLIC origin inputs.
rmSync(".next", { recursive: true, force: true });
// On Windows pnpm is a pnpm.cmd shim, which Node starts only through a shell.
// Every argument here is a fixed string, so joining them into one command is safe.
const pnpm = (run, args, options) => process.platform === "win32"
  ? run(`pnpm ${args.join(" ")}`, { ...options, shell: true })
  : run("pnpm", args, options);
for (const task of ["db:migrate:local", "seed", "runner:build", "build"]) {
  const result = pnpm(spawnSync, [task], { env, stdio: "inherit" });
  if (result.status !== 0) {
    // Playwright shows this process's stderr, so name the step that failed.
    console.error(`e2e server: pnpm ${task} failed${result.error ? `: ${result.error.message}` : ""}`);
    gateway.close();
    process.exit(result.status ?? 1);
  }
}
const runner = spawn("node", ["runner/script/test-runner.mjs"], { env: { ...env, RUNNER_ALLOWED_ORIGINS: `http://127.0.0.1:${port}` }, stdio: "inherit" });
const server = pnpm(spawn, ["exec", "next", "start", "-H", "127.0.0.1", "-p", String(port)], { env, stdio: "inherit" });
for (const signal of ["SIGTERM", "SIGINT"]) process.on(signal, () => { server.kill(signal); runner.kill(signal); gateway.close(); });
server.on("exit", code => { runner.kill(); gateway.close(); process.exit(code ?? 0); });
