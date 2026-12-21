/**
 * CPU time per request of the built Worker, measured locally in workerd
 * (Miniflare) with V8 CPU profiles taken over the inspector. Workers Free stops
 * a request at 10 ms of CPU, so this is the number that matters there; the
 * production view of the same number is the `cpuTimeMs` field in Workers Logs.
 *
 * Each scenario starts a fresh isolate: the first request is what a visitor
 * gets from a Worker that has just started ("first"), the rest are warm. The
 * isolate's own startup is not counted, because Cloudflare does not charge it
 * to a request (it has its own 1 second limit, checked at deploy).
 *
 * Local CPU differs from Cloudflare's; compare runs on one computer, before
 * and after a change, not with the production figures.
 *
 * Usage, after `pnpm build:cf` and `pnpm test:worker` (or a wrangler dry run):
 *   node script/measure-worker-cpu.mjs [--bundle .wrangler/security-smoke/custom-worker.js]
 *     [--assets .open-next/assets] [--scenarios file.json] [--seed rows.json] [--rounds 4] [--out cpu.json] [--profiles dir]
 * Run `pnpm prerender:guest production` first to measure the built guest pages.
 * A scenario is [label, path, { method?, headers? }]; the header value SESSION
 * stands for a signed-in learner's cookie. `--seed` names a JSON list of
 * statements ({ sql, params }) run after the migrations, for pages that show data.
 * The bundle must sit inside the
 * working directory (Miniflare refuses module paths that leave it).
 */
import { createHash, randomBytes } from "node:crypto";
import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { parseArgs } from "node:util";

const { values: args } = parseArgs({
  options: {
    bundle: { type: "string", default: ".wrangler/security-smoke/custom-worker.js" },
    assets: { type: "string", default: ".open-next/assets" },
    scenarios: { type: "string" },
    seed: { type: "string" },
    rounds: { type: "string", default: "4" },
    out: { type: "string" },
    profiles: { type: "string" },
    port: { type: "string", default: "9333" },
  },
});
const require = createRequire(import.meta.url);
const fromWrangler = createRequire(require.resolve("wrangler/package.json"));
const { Miniflare, convertV4MiniflareOptions } = fromWrangler("miniflare");
const { unstable_splitSqlQuery: splitSql } = fromWrangler("wrangler");

const ORIGIN = "https://pylabs.mahadi.net";
const PORT = Number(args.port);
const ROUNDS = Math.max(1, Number(args.rounds));
const root = JSON.parse(await readFile("wrangler.jsonc", "utf8"));
const bundle = resolve(args.bundle);
await readFile(bundle); // A missing build fails here.

/** Production-shaped traffic from the 2026-12-21 Workers Logs review (docs/PUBLIC_PAGE_CACHING.md). */
const DEFAULT_SCENARIOS = [
  ["crawler, Accept */*, lesson", "/courses/practical-python/data-databases/text-bar-chart", { headers: { accept: "*/*" } }],
  ["browser, lesson", "/courses/practical-python/data-databases/text-bar-chart", { headers: { accept: "text/html" } }],
  ["crawler, Playground snippet link", "/playground?snippet=cs%3Aerrors%3A9", { headers: { accept: "*/*" } }],
  ["browser, sign in with next", "/signin?next=%2Fcourses%2Fpython-foundations%2Ffunctions%2Frecursion", { headers: { accept: "text/html" } }],
  ["browser, module exam (guest)", "/quizzes/python-foundations/functions/exam", { headers: { accept: "text/html" } }],
  ["crawler, quiz ?kind view", "/quizzes/python-foundations/flow?kind=spot-the-bug", { headers: { accept: "*/*" } }],
  ["crawler, old address /lesson/<id>", "/lesson/functions", { headers: { accept: "*/*" } }],
  ["scanner, unknown path", "/config.py", { headers: { accept: "*/*" } }],
  ["signed in, lesson", "/courses/practical-python/data-databases/text-bar-chart", { headers: { accept: "text/html", cookie: "SESSION" } }],
  ["signed in, dashboard", "/dashboard", { headers: { accept: "text/html", cookie: "SESSION" } }],
];

const token = randomBytes(32).toString("base64url").slice(0, 43);
const sessionCookie = `__Host-MahadiLabs_session=${token}`;
const scenarios = (args.scenarios ? JSON.parse(await readFile(args.scenarios, "utf8")) : DEFAULT_SCENARIOS)
  .map(([label, path, init = {}]) => [label, path, { ...init, headers: Object.fromEntries(Object.entries(init.headers ?? {}).map(([name, value]) => [name, value === "SESSION" ? sessionCookie : value])) }]);

const persist = await mkdtemp(join(tmpdir(), "pylabs-cpu-"));
const secret = randomBytes(32).toString("hex");
const options = () => convertV4MiniflareOptions({
  cf: false, resourcePersistencePath: persist, logRequests: false, inspectorPort: PORT,
  workers: [{
    name: "pylabs-cpu", modules: true, scriptPath: bundle,
    compatibilityDate: root.compatibility_date, compatibilityFlags: root.compatibility_flags,
    unsafeRegisterWorker: false, d1Databases: { DB: "pylabs-cpu-db" }, r2Buckets: { BUCKET: "pylabs-cpu-bucket" },
    assets: { directory: resolve(args.assets), binding: "ASSETS", routerConfig: { has_user_worker: true } },
    // Production's own settings with throwaway secrets, as script/prerender-guest-pages.mjs does.
    bindings: {
      ...root.vars, NODE_ENV: "production", DB_LOG_SAMPLE_RATE: "0",
      ADMIN_EMAIL: "operator@example.invalid", CRON_SECRET: secret, HEALTH_CHECK_TOKEN: secret, RATE_LIMIT_SECRET: secret, RECOVERY_PEPPER: secret,
    },
  }, {
    // In-memory only, never bundled or deployed: applies migrations and seeds one learner.
    name: "pylabs-cpu-fixture", modules: true, compatibilityDate: "2026-09-02", unsafeRegisterWorker: false,
    d1Databases: { DB: "pylabs-cpu-db" },
    script: "export default {async fetch(request,env){const statements=await request.json();return Response.json(await env.DB.batch(statements.map(statement=>typeof statement==='string'?env.DB.prepare(statement):env.DB.prepare(statement.sql).bind(...(statement.params??[])))));}}",
  }],
});

/** Busy time of a CPU profile in ms: every sample but the idle ones. */
function busyMs(profile) {
  const idle = new Set(profile.nodes.filter(node => node.callFrame.functionName === "(idle)").map(node => node.id));
  let busy = 0;
  for (let index = 0; index < profile.samples.length; index += 1) if (!idle.has(profile.samples[index])) busy += profile.timeDeltas[index];
  return busy / 1000;
}

class Inspector {
  constructor(socket) {
    this.socket = socket;
    this.id = 0;
    this.pending = new Map();
    socket.onmessage = event => {
      const message = JSON.parse(event.data);
      const waiter = this.pending.get(message.id);
      if (!waiter) return;
      this.pending.delete(message.id);
      if (message.error) waiter.reject(new Error(JSON.stringify(message.error)));
      else waiter.resolve(message.result);
    };
  }
  static async connect() {
    const socket = new WebSocket(`ws://127.0.0.1:${PORT}/core:user:pylabs-cpu`);
    await new Promise((done, fail) => { socket.onopen = done; socket.onerror = fail; });
    return new Inspector(socket);
  }
  send(method, params = {}) {
    const id = ++this.id;
    this.socket.send(JSON.stringify({ id, method, params }));
    return new Promise((resolveCall, rejectCall) => this.pending.set(id, { resolve: resolveCall, reject: rejectCall }));
  }
  close() { this.socket.close(); }
}

let runtime;
let inspector;
async function start() {
  runtime = new Miniflare(options());
  await runtime.ready;
  inspector = await Inspector.connect();
  await inspector.send("Profiler.enable");
  await inspector.send("Profiler.setSamplingInterval", { interval: 50 });
}
async function stop() {
  inspector?.close();
  inspector = undefined;
  await runtime?.dispose();
  runtime = undefined;
}

async function seed() {
  const fixture = await runtime.getWorker("pylabs-cpu-fixture");
  const run = async statements => {
    const response = await fixture.fetch("http://fixture.invalid/", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(statements) });
    if (response.status !== 200) throw new Error(`Seeding failed: ${await response.text()}`);
    await response.json();
  };
  for (const name of (await readdir("migrations")).filter(file => /^\d+_.+\.sql$/.test(file)).sort()) {
    await run(splitSql(await readFile(join("migrations", name), "utf8")));
  }
  const now = Date.now();
  const digest = createHash("sha256").update(`pylabs-session-v2:${token}`).digest("hex");
  await run([
    { sql: "INSERT INTO users(id,email,username,name,password_hash,created_at) VALUES(?,?,?,?,?,?)", params: [7, "learner@example.invalid", "learner7", "Cpu Learner", "", now - 86_400_000] },
    { sql: "INSERT INTO sessions(token,user_id,created_at,expires_at,last_seen_at) VALUES(?,?,?,?,?)", params: [digest, 7, now, now + 30 * 86_400_000, now] },
  ]);
  if (args.seed) await run(JSON.parse(await readFile(args.seed, "utf8")));
}

async function measure(path, init) {
  await inspector.send("Profiler.start");
  const response = await runtime.dispatchFetch(`${ORIGIN}${path}`, { redirect: "manual", ...init });
  await response.arrayBuffer();
  // waitUntil work (the guest store's writes) counts toward a request's CPU too.
  await new Promise(done => setTimeout(done, 150));
  const { profile } = await inspector.send("Profiler.stop");
  return { status: response.status, tier: response.headers.get("x-guest-cache") ?? "-", cpu: busyMs(profile), profile };
}

const results = [];
try {
  await start();
  await seed();
  await stop();
  for (const [label, path, init] of scenarios) {
    await start();
    const runs = [];
    for (let round = 0; round < ROUNDS; round += 1) runs.push(await measure(path, init));
    await stop();
    const [first, ...warm] = runs;
    const sorted = warm.map(run => run.cpu).sort((a, b) => a - b);
    const row = {
      label, path, status: first.status, tiers: runs.map(run => run.tier).join(","),
      firstMs: Number(first.cpu.toFixed(1)),
      warmMedianMs: sorted.length ? Number(sorted[Math.floor(sorted.length / 2)].toFixed(1)) : null,
    };
    results.push(row);
    console.log(`${String(row.firstMs).padStart(7)} ms first ${String(row.warmMedianMs ?? "-").padStart(7)} ms warm  ${row.status} [${row.tiers}]  ${label}`);
    if (args.profiles) {
      await mkdir(args.profiles, { recursive: true });
      const slug = label.replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "").toLowerCase();
      await writeFile(join(args.profiles, `${slug}.first.cpuprofile`), JSON.stringify(first.profile));
      if (warm.length) await writeFile(join(args.profiles, `${slug}.warm.cpuprofile`), JSON.stringify(warm.at(-1).profile));
    }
  }
} finally {
  await stop().catch(() => undefined);
  await rm(persist, { recursive: true, force: true });
}
if (args.out) await writeFile(args.out, `${JSON.stringify(results, null, 2)}\n`);
