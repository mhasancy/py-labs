/**
 * Speed and layout audit of every page (docs/DESIGN_SYSTEM.md, Speed; results
 * of the first run in docs/TASTE_AUDIT.md).
 *
 *   pnpm audit:ui:serve            build and serve on a throwaway database (port 3310)
 *   pnpm audit:ui                  audit every page: signed out, a learner, the operator
 *   pnpm audit:ui /labs /courses    audit these signed-out pages only
 *
 * `serve` leaves `.next/dev` and the development database alone, so `pnpm dev`
 * may stay open. The audit drives headless Chrome with the CPU slowed four
 * times and prints one line a page; a line that breaks a budget is marked and
 * the command exits 1. It proves nothing about hosted latency or real phones.
 */
import { randomBytes } from "node:crypto";
import { spawn, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const repo = join(dirname(fileURLToPath(import.meta.url)), "..");
const PORT = 3310;
const BASE = process.env.UI_AUDIT_BASE ?? `http://127.0.0.1:${PORT}`;
/** Synthetic operator of the throwaway database, the same one tests/e2e uses. */
const OPERATOR = { username: "operator", password: "Admin-8!Qx-Secure" };
const LEARNER = { username: "uiaudit", password: "Pq1!abcdefSecure" };

/** Budgets at a quarter of this machine's speed. `editor` pages load CodeMirror, `live` ones keep a scene moving. */
const BUDGET = { longestTask: 500, blocking: 800, shift: 0.05, fps: 45, idle: 6, requests: 70, script: 290 };
const EDITOR = { script: 420 };
const LIVE = { idle: 35 };

const PUBLIC = ["/", "/courses", "/courses/python-foundations", "/courses/python-foundations/basics", "/courses/python-foundations/basics/first-program", "/courses/python-foundations/flow/for-loop", "/quizzes/python-foundations/basics/first-program",
  "/playground", "/labs", "/labs/python-foundations/flow/for-loop", "/labs/python-foundations/basics", "/cheatsheets", "/cheatsheets/python-foundations/basics", "/reference", "/reference/builtin",
  "/reference/builtin/builtin-abs", "/guide", "/quizzes", "/quizzes/python-foundations/final-exam", "/quizzes/python-foundations/basics/exam", "/leaderboard", "/search?q=list",
  "/signin", "/signup", "/forgot", "/privacy", "/terms", "/certificate/verify", "/no-such-page"];
const SIGNED_IN = ["/", "/dashboard", "/account", "/achievements", "/xp", "/certificates", "/notes", "/files", "/review", "/flashcards",
  "/courses/python-foundations/basics/first-program", "/labs/python-foundations/flow/for-loop", "/quizzes/python-foundations/basics/first-program", "/playground"];
const ADMIN = ["/admin", "/admin/learners", "/admin/feedback", "/admin/files", "/admin/recovery", "/admin/reports", "/admin/activity"];

function serve() {
  const data = mkdtempSync(join(tmpdir(), "pylabs-ui-audit-"));
  process.on("exit", () => rmSync(data, { recursive: true, force: true }));
  mkdirSync(join(data, "storage"));
  const env = {
    ...process.env,
    PYLABS_DB: join(data, "test.db"), STORAGE_DIR: join(data, "storage"), ALLOW_LOCAL_DATABASE: "true", ALLOW_LOCAL_STORAGE: "true", STORAGE_PAUSED: "false",
    ADMIN_USERNAME: OPERATOR.username, ADMIN_EMAIL: "operator@example.invalid", ADMIN_PASSWORD: OPERATOR.password, ADMIN_NAME: "Test Admin", SEED_UPDATE_EXISTING_ADMIN: "true",
    NEXT_PUBLIC_APP_URL: `http://127.0.0.1:${PORT}`, NEXT_PUBLIC_PYTHON_RUNNER_URL: "http://127.0.0.1:8788/python-runner.html",
    PBKDF2_ITERATIONS: "600000", PBKDF2_VALIDATED_ITERATIONS: "600000",
    RECOVERY_PEPPER: randomBytes(32).toString("hex"), RATE_LIMIT_SECRET: randomBytes(32).toString("hex"),
    SMS_GATEWAY_URL: "http://127.0.0.1:3311/sms", SMS_API_KEY: randomBytes(32).toString("hex"), SMS_ALLOW_LOCAL_TEST_GATEWAY: "true",
  };
  for (const task of ["pnpm db:migrate:local", "pnpm seed", "pnpm exec next build"]) {
    const { status } = spawnSync(task, { cwd: repo, env, shell: true, stdio: "inherit" });
    if (status !== 0) process.exit(status ?? 1);
  }
  const server = spawn("node", ["node_modules/next/dist/bin/next", "start", "-H", "127.0.0.1", "-p", String(PORT)], { cwd: repo, env, stdio: "inherit" });
  for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => server.kill(signal));
  server.on("exit", (code) => process.exit(code ?? 0));
}

/** Counts what the page does from the first byte. */
function watch() {
  const seen = { long: [], shift: 0 };
  Object.assign(window, { uiAudit: seen });
  new PerformanceObserver((list) => list.getEntries().forEach((entry) => seen.long.push(entry.duration))).observe({ type: "longtask", buffered: true });
  new PerformanceObserver((list) => list.getEntries().forEach((entry) => { if (!entry.hadRecentInput) seen.shift += entry.value; })).observe({ type: "layout-shift", buffered: true });
}

/** What can be seen to be wrong with the layout at the current width. */
function faults() {
  const out = [];
  const shown = (node) => {
    const style = getComputedStyle(node);
    const box = node.getBoundingClientRect();
    return style.visibility !== "hidden" && style.display !== "none" && Number(style.opacity) > 0.01 && box.width > 0 && box.height > 0 && !node.closest("details:not([open]) > :not(summary)");
  };
  const name = (node) => `${node.tagName.toLowerCase()} "${(node.textContent ?? "").trim().replace(/\s+/g, " ").slice(0, 32)}"`;
  const held = (node) => {
    for (let at = node.parentElement; at && at !== document.body; at = at.parentElement)
      if (/auto|scroll|hidden|clip/.test(getComputedStyle(at).overflowX) && at.getBoundingClientRect().right <= innerWidth + 1) return true;
    return false;
  };
  const width = document.documentElement.clientWidth;
  const past = [...document.querySelectorAll("main *, footer *")].find((node) => {
    const box = node.getBoundingClientRect();
    return box.right > width + 1 && box.left < width && shown(node) && !held(node) && !node.closest(".sr-only, [aria-hidden=true]");
  });
  if (past) out.push(`past the screen's edge: ${name(past)}`);
  const sizes = (level) => [...document.querySelectorAll(`main h${level}`)].filter((node) => shown(node) && !node.closest(".sr-only, .field, [aria-hidden=true]")).map((node) => parseFloat(getComputedStyle(node).fontSize));
  for (const [upper, lower] of [[1, 2], [2, 3]]) if (sizes(upper).length && sizes(lower).length && Math.max(...sizes(lower)) > Math.max(...sizes(upper))) out.push(`an h${lower} is larger than the h${upper}`);
  if (innerWidth <= 390) {
    const small = [...document.querySelectorAll("header a[href], header button, main a[href], main button, main summary, footer a[href]")].filter((node) => {
      if (!shown(node) || node.closest(".CodeMirror, [aria-hidden=true], .sr-only, p, li p") || getComputedStyle(node).display === "inline") return false;
      return node.getBoundingClientRect().height < 40;
    });
    if (small.length) out.push(`${small.length} targets under 40px, first ${name(small[0])}`);
  }
  return out;
}

async function audit(only) {
  const { chromium } = await import("@playwright/test");
  const browser = await chromium.launch({ channel: process.env.UI_AUDIT_CHANNEL ?? "chrome", args: ["--ignore-gpu-blocklist", "--enable-gpu-rasterization"] });
  const store = join(repo, "test-results", "ui-audit");
  mkdirSync(store, { recursive: true });
  const axe = join(repo, "node_modules", ".pnpm", readdirSync(join(repo, "node_modules", ".pnpm")).filter((entry) => entry.startsWith("axe-core@")).sort().at(-1), "node_modules", "axe-core", "axe.min.js");
  const axeSource = readFileSync(axe, "utf8");

  const signIn = async ({ username, password }) => {
    const context = await browser.newContext({ baseURL: BASE });
    const page = await context.newPage();
    await page.goto("/signin");
    await page.getByTestId("input-identity").fill(username);
    await page.getByTestId("input-password").fill(password);
    await page.getByTestId("button-submit-auth").click();
    await page.getByRole("button", { name: /^Account menu for / }).waitFor();
    const cookies = await context.cookies();
    await context.close();
    return cookies;
  };
  const signUp = async () => {
    const context = await browser.newContext({ baseURL: BASE });
    const page = await context.newPage();
    await page.goto("/signup");
    await page.getByTestId("input-username").fill(LEARNER.username);
    await page.getByTestId("input-name").fill("Maria");
    await page.getByTestId("input-name-last").fill("Garcia");
    await page.getByTestId("input-password").fill(LEARNER.password);
    await page.getByTestId("input-confirm").fill(LEARNER.password);
    await page.getByTestId("button-submit-auth").click();
    await page.waitForURL(/dashboard/, { timeout: 30_000 });
    await context.close();
  };
  const made = join(store, "learner.txt");
  const jobs = only.length ? only.map((path) => ["public", path, []]) : PUBLIC.map((path) => ["public", path, []]);
  if (!only.length) {
    // A new server has a new database; an old one still knows the learner.
    let learner = await signIn(LEARNER).catch(() => null);
    if (!learner) { await signUp(); learner = await signIn(LEARNER); }
    writeFileSync(made, new Date().toISOString());
    jobs.push(...SIGNED_IN.map((path) => ["learner", path, learner]));
    const admin = await signIn(OPERATOR);
    jobs.push(...ADMIN.map((path) => ["admin", path, admin]));
  }

  const results = [];
  for (const [kind, path, cookies] of jobs) {
    const found = [];
    const context = await browser.newContext({ baseURL: BASE, viewport: { width: 1366, height: 610 } });
    await context.addCookies(cookies);
    const page = await context.newPage();
    page.on("pageerror", (error) => found.push(`page error: ${error.message.slice(0, 120)}`));
    await page.addInitScript(watch);
    const cdp = await context.newCDPSession(page);
    await cdp.send("Performance.enable");
    await cdp.send("Network.enable");
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
    let requests = 0, script = 0;
    const urls = new Map();
    cdp.on("Network.responseReceived", (event) => urls.set(event.requestId, event.response.url));
    cdp.on("Network.loadingFinished", (event) => { requests += 1; if (/\.js(\?|$)/.test(urls.get(event.requestId) ?? "")) script += event.encodedDataLength; });
    await page.goto(path, { waitUntil: "load" });
    await page.waitForTimeout(3000);
    const loadRequests = requests;
    const load = await page.evaluate(() => window.uiAudit);
    const task = async () => (await cdp.send("Performance.getMetrics")).metrics.find((metric) => metric.name === "TaskDuration").value;
    const before = await task();
    await page.waitForTimeout(2000);
    const idle = ((await task()) - before) / 2 * 100;
    await page.evaluate(() => {
      const frames = []; let last = performance.now();
      const tick = (now) => { frames.push(now - last); last = now; window.uiFrame = requestAnimationFrame(tick); };
      window.uiFrames = frames; window.uiFrame = requestAnimationFrame(tick);
    });
    await page.mouse.move(680, 300);
    for (let step = 0; step < 24; step += 1) { await page.mouse.wheel(0, 200); await page.waitForTimeout(50); }
    const fps = await page.evaluate(() => { cancelAnimationFrame(window.uiFrame); const frames = window.uiFrames.slice(2); return frames.length / frames.reduce((sum, value) => sum + value, 0) * 1000; });
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: 1 });
    await page.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
    await page.waitForTimeout(400);
    for (const width of [1366, 768]) {
      await page.setViewportSize({ width, height: 768 });
      await page.waitForTimeout(250);
      for (const fault of await page.evaluate(faults)) found.push(`${width}px ${fault}`);
    }
    await page.evaluate(axeSource);
    const violations = await page.evaluate(async () => (await window.axe.run(document, { runOnly: ["wcag2a", "wcag2aa", "wcag21aa"], resultTypes: ["violations"] })).violations.map((entry) => `${entry.id} x${entry.nodes.length} (${entry.nodes.slice(0, 2).map((node) => node.target.join(" ")).join("; ")})`));
    if (violations.length) found.push(`axe: ${violations.join(", ")}`);
    await context.close();
    const phone = await browser.newContext({ baseURL: BASE, viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    await phone.addCookies(cookies);
    const small = await phone.newPage();
    await small.goto(path, { waitUntil: "load" });
    await small.waitForTimeout(700);
    for (const width of [390, 320]) {
      await small.setViewportSize({ width, height: 800 });
      await small.waitForTimeout(250);
      for (const fault of await small.evaluate(faults)) found.push(`${width}px ${fault}`);
    }
    await phone.close();

    // Pages that load the code editor (section-first addresses, 2026-12-07): a
    // lesson, a lesson Lab, a module Lab, the playground, a reference entry, admin.
    const editor = /^\/(?:courses\/[^/]+\/[^/]+\/[^/]+$|labs\/[^/]+\/[^/]+(?:\/[^/]+)?$|playground|reference\/[^/]+\/|admin$)/.test(path);
    const limits = { ...BUDGET, ...(editor ? EDITOR : null), ...(path === "/" ? LIVE : null) };
    const row = {
      kind, path,
      longestTask: Math.round(Math.max(0, ...load.long)),
      blocking: Math.round(load.long.reduce((sum, duration) => sum + Math.max(0, duration - 50), 0)),
      shift: Number(load.shift.toFixed(3)), fps: Math.round(fps), idle: Number(idle.toFixed(1)), requests: loadRequests, script: Math.round(script / 1024),
    };
    for (const key of Object.keys(limits)) if (key === "fps" ? row.fps < limits.fps : row[key] > limits[key]) found.push(`${key} ${row[key]} (budget ${limits[key]})`);
    results.push({ ...row, found });
    console.log(`${found.length ? "FAIL" : "ok  "} ${kind.padEnd(7)} ${path.padEnd(36)} task ${row.longestTask} block ${row.blocking} cls ${row.shift} fps ${row.fps} idle ${row.idle}% req ${row.requests} js ${row.script}k${found.length ? `\n       ${found.join("\n       ")}` : ""}`);
  }
  await browser.close();
  writeFileSync(join(store, "results.json"), JSON.stringify(results, null, 2));
  const failed = results.filter((row) => row.found.length).length;
  console.log(`${results.length} pages, ${failed} with findings. Saved in test-results/ui-audit/results.json`);
  process.exitCode = failed ? 1 : 0;
}

const args = process.argv.slice(2);
if (args[0] === "serve") serve();
else if (!existsSync(join(repo, ".next", "BUILD_ID")) && BASE.includes("127.0.0.1")) {
  console.error("No build. Run `pnpm audit:ui:serve` in another terminal first.");
  process.exit(1);
} else await audit(args);
