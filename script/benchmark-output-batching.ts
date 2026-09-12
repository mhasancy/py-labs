/**
 * Executes the production output batcher in Node with a deterministic frame
 * clock. Callback counts prove coalescing and transcript integrity; the timings
 * are Node helper timings, never browser rendering or Python startup latency.
 */
import assert from "node:assert/strict";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { performance } from "node:perf_hooks";
import { createOutputBatcher, type OutputScheduler } from "../src/lib/output-batcher";

type Scenario = { name: string; chunks: string[]; chunksPerFrame: number; flushAt?: number };
type Measurement = { durationMs: number; publishes: number; finalBytes: number; scheduledFrames: number; cancelledFrames: number };

const scenarios: Scenario[] = [
  { name: "6000 short writes delivered in one synthetic frame", chunks: Array.from({ length: 6000 }, (_, index) => `${index}\n`), chunksPerFrame: 6000 },
  { name: "6000 writes delivered over 120 synthetic frames", chunks: Array.from({ length: 6000 }, (_, index) => `line ${index}\n`), chunksPerFrame: 50 },
  { name: "Unicode writes with an explicit input-boundary flush", chunks: Array.from({ length: 4000 }, (_, index) => `বাংলা 🐍 ${index}\n`), chunksPerFrame: 4000, flushAt: 2000 },
];

function measure(scenario: Scenario, batched: boolean): Measurement {
  let callback: (() => void) | undefined;
  let publishes = 0;
  let scheduledFrames = 0;
  let cancelledFrames = 0;
  let final = "";
  const publish = (snapshot: string) => { publishes++; final = snapshot; };
  const schedule: OutputScheduler = (next) => {
    assert.equal(callback, undefined, "Only one paint callback may be pending");
    callback = next;
    scheduledFrames++;
    return () => { if (callback === next) { callback = undefined; cancelledFrames++; } };
  };
  const frame = () => { const pending = callback; callback = undefined; pending?.(); };
  const started = performance.now();
  if (batched) {
    const stream = createOutputBatcher(publish, schedule);
    for (let index = 0; index < scenario.chunks.length; index++) {
      stream.append(scenario.chunks[index]);
      if (scenario.flushAt === index + 1) stream.flush();
      if ((index + 1) % scenario.chunksPerFrame === 0) frame();
    }
    stream.flush();
    assert.equal(stream.snapshot(), final);
    stream.dispose();
    const settledPublishes = publishes;
    frame();
    assert.equal(publishes, settledPublishes, "Disposed callbacks cannot republish");
  } else {
    let cumulative = "";
    for (const chunk of scenario.chunks) { cumulative += chunk; publish(cumulative); }
  }
  const durationMs = performance.now() - started;
  assert.equal(final, scenario.chunks.join(""), "Output is exact, ordered, and complete");
  return { durationMs, publishes, finalBytes: Buffer.byteLength(final), scheduledFrames, cancelledFrames };
}

function summarize(samples: Measurement[]) {
  const elapsed = samples.map((sample) => sample.durationMs).sort((a, b) => a - b);
  return {
    ...samples[0], durationMs: undefined,
    medianDurationMs: Number(elapsed[Math.floor(elapsed.length / 2)].toFixed(3)),
    p95DurationMs: Number(elapsed[Math.ceil(elapsed.length * 0.95) - 1].toFixed(3)),
    trials: samples.length,
  };
}

const results = scenarios.map((scenario) => {
  // Warm module/function paths before the reported trials.
  measure(scenario, false); measure(scenario, true);
  const immediate = summarize(Array.from({ length: 21 }, () => measure(scenario, false)));
  const coalesced = summarize(Array.from({ length: 21 }, () => measure(scenario, true)));
  assert.ok(coalesced.publishes < immediate.publishes);
  assert.equal(coalesced.publishes, Math.ceil(scenario.chunks.length / scenario.chunksPerFrame) + (scenario.flushAt ? 1 : 0));
  return { name: scenario.name, writes: scenario.chunks.length, syntheticChunksPerFrame: scenario.chunksPerFrame, immediate, coalesced };
});

const version = (JSON.parse(readFileSync("package.json", "utf8")) as { version: string }).version;
const outputIndex = process.argv.indexOf("--output");
if (outputIndex >= 0 && !process.argv[outputIndex + 1]) throw new Error("--output requires a path");
const output = resolve(outputIndex >= 0 ? process.argv[outputIndex + 1] : `docs/evidence/v${version.replaceAll(".", "")}-output-batching.json`);
const report = {
  release: version,
  runtime: process.version,
  platform: process.platform,
  scope: "Production output-batcher helper executed in Node with an injected deterministic frame clock",
  browserTest: false,
  pythonTest: false,
  limitations: [
    "The callback reduction follows the declared synthetic chunk schedule; it is not a measured browser frame rate.",
    "No React rendering, browser layout, worker transport, device CPU contention, network or Python startup is timed.",
    "The immediate reference models the former callback-per-chunk behavior, not a historical whole-application benchmark.",
    "CPU timings are observations only; functional gates cover exact output, coalescing, flush and disposal.",
  ],
  results,
};
mkdirSync(dirname(output), { recursive: true });
writeFileSync(output, JSON.stringify(report, null, 2) + "\n");
for (const result of results) console.log(`PASS ${result.name}: ${result.immediate.publishes} → ${result.coalesced.publishes} publishes, ${result.coalesced.finalBytes} exact UTF-8 bytes`);
console.log(`Saved ${output}`);
