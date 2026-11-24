/** Bounded, open-loop-ish virtual learner read workload. Writes use load-journeys.mjs. */
import { parseArgs } from "node:util";
import { readFileSync, mkdirSync, writeFileSync } from "node:fs";
const { values } = parseArgs({ args: process.argv.slice(2).filter(x => x !== "--"), options: { users: { type: "string", default: "100" }, seconds: { type: "string", default: "60" }, url: { type: "string" } } });
const base = new URL(values.url ?? process.env.LOAD_BASE_URL ?? "http://127.0.0.1:3210");
if (!["127.0.0.1", "localhost"].includes(base.hostname) && process.env.LOAD_ALLOWED_ORIGIN !== base.origin) throw new Error("Set LOAD_ALLOWED_ORIGIN to the exact authorized staging origin");
const users = Number(values.users), seconds = Number(values.seconds);
if (!Number.isInteger(users) || users < 1 || users > 10000 || !Number.isInteger(seconds) || seconds < 1 || seconds > 3600) throw new Error("users 1–10000; seconds 1–3600");
const credentials = process.env.LOAD_SESSION_FILE ? JSON.parse(readFileSync(process.env.LOAD_SESSION_FILE, "utf8")) : [];
if (credentials.length && credentials.length < users) throw new Error("Supply a distinct synthetic session cookie per virtual learner");
const paths = credentials.length ? ["/dashboard", "/courses", "/leaderboard", "/files", "/review"] : ["/", "/courses", "/playground", "/reference"];
const samples = [], counts = {};
let failures = 0, completed = 0;
const end = performance.now() + seconds * 1000;
await Promise.all(Array.from({ length: users }, async (_, user) => {
  await new Promise(resolve => setTimeout(resolve, Math.min(10000, seconds * 100) * user / users));
  let iteration = 0;
  while (performance.now() < end) {
    const start = performance.now();
    try {
      const response = await fetch(new URL(paths[iteration++ % paths.length], base), { headers: credentials.length ? { cookie: credentials[user] } : {}, redirect: "manual", signal: AbortSignal.timeout(15000) });
      await response.arrayBuffer();
      counts[response.status] = (counts[response.status] ?? 0) + 1;
      if (!response.ok) failures++;
    } catch { failures++; }
    const duration = performance.now() - start;
    // Fixed-size reservoir keeps client memory bounded during long runs.
    completed++;
    if (samples.length < 100000) samples.push(duration);
    else { const index = Math.floor(Math.random() * completed); if (index < samples.length) samples[index] = duration; }
    await new Promise(resolve => setTimeout(resolve, 1000));
  }
}));
samples.sort((a, b) => a - b);
const percentile = p => Math.round(samples[Math.min(samples.length - 1, Math.floor(samples.length * p))] ?? 0);
const result = { mode: credentials.length ? "authenticated-read" : "public-read", users, seconds, completed, failures, statusCounts: counts, p50Ms: percentile(.5), p95Ms: percentile(.95), p99Ms: percentile(.99), sampledLatencies: samples.length };
mkdirSync("test-results", { recursive: true });
writeFileSync("test-results/load-result.json", JSON.stringify(result, null, 2));
console.log(JSON.stringify(result, null, 2));
if (!completed || failures / completed > .01 || result.p95Ms > 2000) process.exitCode = 1;
