/**
 * Execute the emitted runner/runtime.mjs with real pinned Pyodide in isolated
 * Node worker_threads. This is NOT a browser or application-origin test.
 * The adapter translates only Web Worker transport and pinned asset locations:
 * module/WASM reads use manifest-verified files, stdlib uses native ASSETS HTTP.
 */
import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
import { fork } from "node:child_process";
import { createRequire, registerHooks } from "node:module";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { isMainThread, parentPort, Worker, workerData } from "node:worker_threads";
import { setTimeout as delay } from "node:timers/promises";

const sha256 = (bytes) => createHash("sha256").update(bytes).digest("hex");

async function workerAdapter(configuration) {
  const { assets, stdLibURL, runtimeURL } = configuration;
  if (configuration.unsupported) {
    // Recent Node 24 releases enable JSPI by default, even without the flag.
    // Model absent feature APIs only in this isolated adapter process; the
    // emitted runtime still runs its real Pyodide suspension probe.
    for (const feature of ["Suspending", "promising", "Suspender", "Function"]) {
      assert.equal(Reflect.deleteProperty(WebAssembly, feature), true);
    }
  }
  const transport = parentPort ?? process;
  const originalModule = pathToFileURL(resolve(assets, "pyodide.mjs")).href;
  const adapterURL = "pylabs-native-test:asset-locations";
  registerHooks({
    resolve(specifier, context, nextResolve) {
      if (specifier === "/pyodide/v314.0.5/pyodide.mjs") return { url: adapterURL, shortCircuit: true };
      return nextResolve(specifier, context);
    },
    load(url, context, nextLoad) {
      if (url === adapterURL) return {
        format: "module", shortCircuit: true,
        source: `import {loadPyodide as pinnedLoader} from ${JSON.stringify(originalModule)};\n` +
          `export const loadPyodide = (options) => pinnedLoader({...options,indexURL:${JSON.stringify(assets)},stdLibURL:${JSON.stringify(stdLibURL)},packageBaseUrl:${JSON.stringify(assets)}});`,
      };
      return nextLoad(url, context);
    },
  });
  const listeners = new Map();
  globalThis.postMessage = (message) => parentPort ? parentPort.postMessage(message) : process.send(message);
  globalThis.addEventListener = (kind, listener, options) => {
    if (kind !== "message") throw new Error("Unsupported adapter event");
    const dispatch = (data) => listener({ data });
    listeners.set(listener, dispatch);
    if (options?.once) transport.once("message", dispatch);
    else transport.on("message", dispatch);
  };
  globalThis.removeEventListener = (kind, listener) => {
    if (kind === "message" && listeners.has(listener)) transport.off("message", listeners.get(listener));
  };
  // A Web Worker has a location; the runtime derives its package base from it.
  globalThis.location ??= { href: "https://runner.invalid/runtime.mjs" };
  await import(runtimeURL);
}

class RuntimeClient {
  messages = [];
  waiters = new Set();
  error;
  constructor(configuration) {
    // Feature-absence simulation is confined to a separate process; supported
    // checks use the real engine APIs and interpreter in worker threads.
    this.child = configuration.unsupported ? fork(fileURLToPath(import.meta.url), ["--native-worker-adapter"], { execArgv: [], serialization: "advanced", stdio: ["ignore", "inherit", "inherit", "ipc"] }) : undefined;
    this.worker = this.child ?? new Worker(new URL(import.meta.url), { workerData: configuration });
    this.worker.on("message", (message) => {
      this.messages.push(message);
      for (const waiter of this.waiters) waiter.check();
    });
    if (this.child) this.child.send(configuration);
    this.worker.on("error", (error) => {
      this.error = error;
      for (const waiter of this.waiters) waiter.check();
    });
  }
  waitFor(predicate, description, timeoutMs = 30000) {
    return new Promise((resolvePromise, reject) => {
      const waiter = {
        check: () => {
          const message = this.messages.find(predicate);
          if (!message && !this.error) return;
          clearTimeout(timer); this.waiters.delete(waiter);
          if (this.error) reject(this.error); else resolvePromise(message);
        },
      };
      const timer = setTimeout(() => {
        this.waiters.delete(waiter);
        reject(new Error(`Runtime test timed out: ${description}`));
      }, timeoutMs);
      this.waiters.add(waiter); waiter.check();
    });
  }
  send(message) { if (this.child) this.child.send(message); else this.worker.postMessage(message); }
  input(index) { return this.waitFor((message) => message.kind === "input" && message.input.index === index, `input ${index}`); }
  result() { return this.waitFor((message) => message.kind === "result", "final result"); }
  answer(input, value, fields = {}) {
    this.send({ kind: "input-answer", answer: { runId: input.runId, promptId: input.promptId, value, ...fields } });
  }
  async stop() {
    if (!this.child) return this.worker.terminate();
    if (this.child.exitCode !== null || this.child.signalCode !== null) return;
    await new Promise((resolveStop) => { this.child.once("exit", resolveStop); this.child.kill(); });
  }
}

async function main() {
  assert.equal(typeof WebAssembly.Suspending, "function", "Run with node --experimental-wasm-jspi script/test-runner-input.mjs");
  assert.equal(typeof WebAssembly.promising, "function", "Node JSPI is required for this native integration gate");
  const manifest = JSON.parse(await readFile("runner/pyodide-manifest.json", "utf8"));
  const assets = resolve("runner/public", `pyodide/v${manifest.version}`);
  for (const [name, expected] of Object.entries(manifest.files)) {
    const bytes = await readFile(resolve(assets, name));
    assert.equal(bytes.length, expected.bytes, `Asset size: ${name}`);
    assert.equal(sha256(bytes), expected.sha256, `Asset hash: ${name}`);
  }
  const runtimeURL = pathToFileURL(resolve("runner/public/runtime.mjs")).href;
  const baselineIndex = process.argv.indexOf("--baseline-runtime");
  const baselinePath = baselineIndex >= 0 ? process.argv[baselineIndex + 1] : undefined;
  if (baselineIndex >= 0 && (!baselinePath || baselinePath.startsWith("--"))) throw new Error("--baseline-runtime requires an extracted historical runtime.mjs with its matching protocol.mjs alongside it");
  const protocol = await import(pathToFileURL(resolve("runner/public/protocol.mjs")).href);
  assert.equal(protocol.PROTOCOL, "pylabs-python-v3", "Compile current v3 runner with pnpm runner:build first");
  const ts = (await import("@typescript/typescript6")).default;
  const require = createRequire(import.meta.url);
  const { Miniflare, convertV4MiniflareOptions } = createRequire(require.resolve("wrangler/package.json"))("miniflare");
  const script = ts.transpileModule(await readFile("runner/src/worker.ts", "utf8"), {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ES2022 },
  }).outputText;
  const assetsRuntime = new Miniflare(convertV4MiniflareOptions({
    cf: false, logRequests: false,
    workers: [{
      name: "input-runtime-native-assets", modules: true, script, compatibilityDate: "2026-09-02", unsafeRegisterWorker: false,
      assets: { directory: resolve("runner/public"), binding: "ASSETS", routerConfig: { has_user_worker: true, invoke_user_worker_ahead_of_assets: true } },
      bindings: { RUNNER_ALLOWED_ORIGINS: "http://127.0.0.1:3000" },
    }],
  }));
  const checks = [];
  const outputBenchmarks = [];
  const clients = new Set();
  try {
    const stdLibURL = new URL(`/pyodide/v${manifest.version}/stdlib`, await assetsRuntime.ready).href;
    const createClient = async (unsupported = false, selectedRuntimeURL = runtimeURL) => {
      const client = new RuntimeClient({ assets, stdLibURL, runtimeURL: selectedRuntimeURL, unsupported });
      clients.add(client);
      const ready = await client.waitFor((message) => message.kind === "ready", "real interpreter startup");
      assert.equal(ready.interactiveInput, !unsupported);
      return client;
    };
    const check = async (name, callback) => {
      const started = performance.now();
      await callback();
      checks.push({ name, status: "pass", durationMs: Math.round(performance.now() - started) });
      console.log(`PASS ${name}`);
    };
    await check("two live prompts preserve one interpreter, random state and pre-input effects; stale/duplicate answers are ignored", async () => {
      const client = await createClient(); const runId = randomUUID();
      client.send({ runId, code: "import random, builtins\nbuiltins.native_count = getattr(builtins, 'native_count', 0) + 1\ntoken = random.getrandbits(80)\nprint(f'BEFORE:{builtins.native_count}:{token}', flush=True)\nfirst = input('First? ')\nsecond = input('Second? ')\nprint(f'AFTER:{builtins.native_count}:{token}:{first}:{second}', flush=True)", interactive: true, timeoutMs: 5000 });
      const first = (await client.input(0)).input;
      assert.equal(first.runId, runId); assert.equal(first.prompt, "First? ");
      const before = client.messages.filter((message) => message.kind === "output").map((message) => message.chunk.text).join("");
      assert.match(before, /BEFORE:1:\d+/);
      const nonce = randomUUID();
      client.send({ kind: "input-ping", runId, promptId: first.promptId, nonce });
      await client.waitFor((message) => message.kind === "input-pong" && message.nonce === nonce, "event-loop responsiveness while input is suspended");
      client.answer(first, "wrong-run", { runId: randomUUID() });
      client.answer(first, "wrong-prompt", { promptId: randomUUID() });
      client.answer(first, "x".repeat(protocol.MAX_STDIN_BYTES + 1));
      await delay(50);
      assert.equal(client.messages.some((message) => message.kind === "resumed" || message.kind === "result"), false);
      client.answer(first, "Ada");
      const second = (await client.input(1)).input;
      assert.equal(second.runId, runId); assert.equal(second.prompt, "Second? ");
      assert.notEqual(second.promptId, first.promptId);
      client.answer(first, "duplicate");
      await delay(50);
      assert.equal(client.messages.filter((message) => message.kind === "resumed").length, 1);
      client.answer(second, "42");
      const { result } = await client.result();
      assert.equal(result.exitCode, 0); assert.equal(result.stderr, "");
      const start = result.stdout.match(/BEFORE:1:(\d+)/);
      assert.ok(start); assert.equal(result.stdout.match(/BEFORE:/g)?.length, 1);
      assert.ok(result.stdout.includes(`AFTER:1:${start[1]}:Ada:42`));
      assert.equal(client.messages.filter((message) => message.kind === "resumed").length, 2);
      client.send({ runId: randomUUID(), code: "print('SECOND-EXECUTION')", timeoutMs: 5000 });
      await delay(50);
      assert.equal(client.messages.filter((message) => message.kind === "result").length, 1);
      await client.stop();
    });
    await check("batch stdin and follow-up checks work without live prompts", async () => {
      const client = await createClient();
      client.send({ runId: randomUUID(), code: "a = input('A: ')\nb = input('B: ')\ntry:\n    input('C: ')\n    print('unexpected-extra-line')\nexcept EOFError:\n    print('EOF')\nprint(a + '/' + b)", stdin: "first\nsecond\n", interactive: false, followUp: "assert a == 'first' and b == 'second'\nprint('hidden-check-output')", timeoutMs: 5000 });
      const { result } = await client.result();
      assert.equal(result.exitCode, 0); assert.equal(result.stderr, "");
      assert.ok(result.stdout.includes("first/second")); assert.equal(result.stdout.includes("hidden-check-output"), false);
      assert.ok(result.stdout.includes("EOF")); assert.equal(result.stdout.includes("unexpected-extra-line"), false);
      assert.equal(client.messages.some((message) => message.kind === "input"), false);
      await client.stop();
    });
    await check("sys.stdin.read receives exact UTF-8 bytes including the final newline", async () => {
      const client = await createClient();
      client.send({ runId: randomUUID(), code: "import sys\nprint(repr(sys.stdin.read()))", stdin: "héllo\nworld\n", timeoutMs: 5000 });
      const { result } = await client.result();
      assert.equal(result.exitCode, 0); assert.equal(result.stdout, "'héllo\\nworld\\n'\n");
      await client.stop();
    });
    await check("a workspace Run opens, writes and deletes its own files and hands back only the changes", async () => {
      const client = await createClient();
      const text = (value) => new TextEncoder().encode(value);
      client.send({ runId: randomUUID(), timeoutMs: 5000,
        code: "import os\nwith open('passwords.txt') as f:\n    rows = [line.strip() for line in f]\nprint(rows)\nprint(sorted(os.listdir('data')))\nwith open('data/out.txt', 'w') as f:\n    f.write('saved')\nwith open('passwords.txt', 'a') as f:\n    f.write('new1\\n')\nos.remove('old.txt')\nimport helper\nprint(helper.VALUE, os.getcwd())",
        files: [{ path: "passwords.txt", data: text("Abc1\nxyz\n") }, { path: "data/scores.csv", data: text("1,2") }, { path: "old.txt", data: text("bye") }, { path: "helper.py", data: text("VALUE = 42\n") }] });
      const { result } = await client.result();
      assert.equal(result.stderr, ""); assert.equal(result.exitCode, 0);
      assert.ok(result.stdout.includes("['Abc1', 'xyz']"));
      assert.ok(result.stdout.includes("['scores.csv']"));
      assert.ok(result.stdout.includes("42 /home/pyodide"));
      assert.deepEqual(result.files.map((file) => file.path), ["data/out.txt", "passwords.txt"]);
      assert.equal(new TextDecoder().decode(result.files[0].data), "saved");
      assert.equal(new TextDecoder().decode(result.files[1].data), "Abc1\nxyz\nnew1\n");
      assert.deepEqual(result.removed, ["old.txt"]);
      assert.ok(protocol.validResponse(result));
      await client.stop();
    });
    await check("a missing workspace file raises FileNotFoundError and a Run without files returns none", async () => {
      const client = await createClient();
      client.send({ runId: randomUUID(), code: "open('missing.txt')", files: [], timeoutMs: 5000 });
      const { result } = await client.result();
      assert.equal(result.exitCode, 1); assert.match(result.stderr, /FileNotFoundError/);
      assert.equal(result.files, undefined);
      await client.stop();
      const plain = await createClient();
      plain.send({ runId: randomUUID(), code: "open('made.txt', 'w').write('x')", timeoutMs: 5000 });
      const second = await plain.result();
      assert.equal(second.result.exitCode, 0); assert.equal(second.result.files, undefined);
      await plain.stop();
    });
    await check("unsupported JSPI reports input unavailability without replay", async () => {
      const client = await createClient(true);
      client.send({ runId: randomUUID(), code: "print('ONCE', flush=True)\ninput('Name: ')", interactive: true, timeoutMs: 5000 });
      const { result } = await client.result();
      assert.equal(result.exitCode, 1); assert.equal(result.inputUnavailable, true);
      assert.equal(result.stdout.match(/ONCE/g)?.length, 1);
      assert.equal(client.messages.some((message) => message.kind === "input"), false);
      await client.stop();
    });
    await check("unsupported JSPI still supports supplied stdin", async () => {
      const client = await createClient(true);
      client.send({ runId: randomUUID(), code: "print('RESULT:' + input('Name: '))", stdin: "Learner", interactive: false, timeoutMs: 5000 });
      const { result } = await client.result();
      assert.equal(result.exitCode, 0); assert.ok(result.stdout.includes("RESULT:Learner"));
      await client.stop();
    });
    await check("plt.show() returns bounded PNG charts with no library warnings, after one preparing window", async () => {
      const client = await createClient();
      const code = "import matplotlib.pyplot as plt\nplt.bar(['a', 'b'], [3, 5])\nplt.title('Votes')\nplt.show()\nfor n in range(5):\n    plt.figure(figsize=(40, 40))\n    plt.plot([1, 2], [n, n])\nplt.show()\nprint('done')";
      client.send({ runId: randomUUID(), code, timeoutMs: 5000 });
      const { result } = await client.result();
      assert.equal(result.exitCode, 0, result.stderr);
      assert.equal(result.stdout, "done\n");
      assert.equal(result.images.length, protocol.MAX_IMAGES);
      assert.ok(result.images.every(protocol.validImage));
      assert.match(result.stderr, /Only the first 4 charts are shown\./);
      assert.equal(/Deprecation/.test(result.stderr), false, result.stderr);
      const kinds = client.messages.map((message) => message.kind);
      assert.equal(kinds.filter((kind) => kind === "libraries-loading").length, 1);
      assert.equal(kinds.filter((kind) => kind === "libraries-loaded").length, 1);
      assert.ok(kinds.indexOf("libraries-loaded") < kinds.indexOf("output"));
      assert.ok(protocol.validResponse(result));
      await client.stop();
    });
    await check("a program that imports numpy loads the pinned wheel; other packages stay unavailable", async () => {
      const client = await createClient();
      client.send({ runId: randomUUID(), code: "import numpy as np\na = np.array([1, 2, 3])\nprint((a * 2).tolist(), np.__version__)", timeoutMs: 5000 });
      const { result } = await client.result();
      assert.equal(result.exitCode, 0, result.stderr); assert.ok(result.stdout.includes("[2, 4, 6] 2.4.6"));
      assert.equal(result.stdout.includes("Loading"), false);
      await client.stop();
      const other = await createClient();
      other.send({ runId: randomUUID(), code: "import scipy", timeoutMs: 5000 });
      const missing = (await other.result()).result;
      assert.equal(missing.exitCode, 1); assert.match(missing.stderr, /ModuleNotFoundError/);
      await other.stop();
    });
    await check("UTF-8 answers share a bounded aggregate byte budget", async () => {
      const client = await createClient();
      client.send({ runId: randomUUID(), code: "input('First: ')\ninput('Second: ')\nprint('over-budget-executed')", interactive: true, timeoutMs: 5000 });
      client.answer((await client.input(0)).input, "é".repeat(5000));
      client.answer((await client.input(1)).input, "x".repeat(6400));
      const { result } = await client.result();
      assert.equal(result.exitCode, 1); assert.match(result.stderr, /input.*size|size.*limit/i);
      assert.equal(result.stdout.includes("over-budget-executed"), false);
      await client.stop();
    });
    await check("prompts are byte bounded, empty answers work and prompt count cannot exceed policy", async () => {
      const client = await createClient();
      client.send({ runId: randomUUID(), code: `for i in range(${protocol.MAX_INPUT_REQUESTS + 1}):\n    input('🐍' * 4096 if i == 0 else 'Next: ')`, interactive: true, timeoutMs: 5000 });
      for (let index = 0; index < protocol.MAX_INPUT_REQUESTS; index++) {
        const input = (await client.input(index)).input;
        assert.ok(Buffer.byteLength(input.prompt) <= protocol.MAX_PROMPT_BYTES);
        client.answer(input, "");
      }
      const { result } = await client.result();
      assert.equal(result.exitCode, 1); assert.match(result.stderr, /prompt limit/i);
      assert.equal(client.messages.filter((message) => message.kind === "input").length, protocol.MAX_INPUT_REQUESTS);
      await client.stop();
    });
    await check("actual interpreter output remains bounded across streamed and final text", async () => {
      const client = await createClient();
      client.send({ runId: randomUUID(), code: "print('🐍' * 100000)", timeoutMs: 5000 });
      const { result } = await client.result();
      assert.equal(result.exitCode, 0); assert.ok(protocol.validResponse(result));
      assert.ok(Buffer.byteLength(result.stdout) <= protocol.MAX_OUTPUT_BYTES);
      const output = client.messages.filter((message) => message.kind === "output");
      assert.ok(output.length <= protocol.MAX_OUTPUT_MESSAGES);
      assert.ok(output.every((message) => protocol.validOutputChunk(message.chunk)));
      assert.ok(output.reduce((sum, message) => sum + Buffer.byteLength(message.chunk.text), 0) <= protocol.MAX_OUTPUT_BYTES);
      await client.stop();
    });
    await check("6,000 printed lines stream completely in coalesced messages before final result", async () => {
      const expected = Array.from({ length: 6000 }, (_, index) => `line-${index}\n`).join("");
      const sample = async (name, selectedRuntimeURL, path) => {
        const startupAt = performance.now();
        const client = await createClient(false, selectedRuntimeURL);
        const startupMs = performance.now() - startupAt;
        const executionAt = performance.now();
        client.send({ runId: randomUUID(), code: "for i in range(6000):\n    print(f'line-{i}')", timeoutMs: 5000 });
        const { result } = await client.result();
        const executionMs = performance.now() - executionAt;
        const messages = client.messages.filter((message) => message.kind === "output");
        const streamed = messages.filter((message) => message.chunk.stream === "stdout").map((message) => message.chunk.text).join("");
        assert.equal(result.exitCode, 0); assert.equal(result.stderr, "");
        assert.equal(result.stdout, expected);
        assert.ok(messages.every((message) => protocol.validOutputChunk(message.chunk)));
        const measurement = {
          name, runtimeSha256: sha256(await readFile(path)),
          startupMs: Math.round(startupMs * 100) / 100, executionMs: Math.round(executionMs * 100) / 100,
          outputMessages: messages.length, streamedBytes: Buffer.byteLength(streamed), expectedBytes: Buffer.byteLength(expected),
          finalOutputMatches: result.stdout === expected, streamedOutputMatches: streamed === expected,
        };
        outputBenchmarks.push(measurement);
        await client.stop();
        return measurement;
      };
      const current = await sample("current", runtimeURL, "runner/public/runtime.mjs");
      assert.equal(current.streamedOutputMatches, true);
      assert.ok(current.outputMessages < protocol.MAX_OUTPUT_MESSAGES, "Burst output must not exhaust its message budget");
      if (baselinePath) {
        const baseline = await sample("historical-runtime", pathToFileURL(resolve(baselinePath)).href, baselinePath);
        assert.ok(current.outputMessages < baseline.outputMessages, "Current runtime must emit fewer messages for the identical program");
      }
    });
    await check("terminating an input-suspended Worker stops it and the next interpreter is fresh", async () => {
      const client = await createClient();
      client.send({ runId: randomUUID(), code: "import builtins\nbuiltins.native_secret = 1\nopen('/tmp/native-secret', 'w').write('fixture')\ninput('Wait: ')\nprint('SHOULD-NOT-RUN')", interactive: true, timeoutMs: 5000 });
      await client.input(0);
      await client.stop();
      assert.equal(client.messages.some((message) => message.kind === "result"), false);
      const fresh = await createClient();
      fresh.send({ runId: randomUUID(), code: "import builtins, os\nprint(hasattr(builtins, 'native_secret'), os.path.exists('/tmp/native-secret'))", timeoutMs: 5000 });
      const { result } = await fresh.result();
      assert.equal(result.stdout, "False False\n"); assert.equal(result.exitCode, 0);
      await fresh.stop();
    });
    const report = {
      release: JSON.parse(await readFile("package.json", "utf8")).version,
      recordedAt: new Date().toISOString(), runtime: process.version, pyodide: manifest.version,
      protocol: protocol.PROTOCOL, runtimeSha256: sha256(await readFile("runner/public/runtime.mjs")),
      scope: "Actual emitted runtime.mjs and pinned Pyodide in Node worker_threads with JSPI; unsupported-feature cases simulate absent WebAssembly JSPI APIs in a separate Node process and retain the real suspension probe. Message transport and pinned asset locations are adapted. Standard library fetches native Miniflare/workerd ASSETS over loopback HTTP. No browser, application-origin, Windows-browser, CSP or frame watchdog claim.",
      browserTest: false, windowsTest: false, hosted: false, checks, outputBenchmarks,
    };
    await mkdir("docs/evidence", { recursive: true });
    const release = JSON.parse(await readFile("package.json", "utf8")).version.replaceAll(".", "");
    await writeFile(`docs/evidence/v${release}-runner-input-native.json`, JSON.stringify(report, null, 2) + "\n");
    console.log(`Actual-runtime Node integration: ${checks.length} checks passed`);
  } finally {
    await Promise.allSettled([...clients].map((client) => client.stop()));
    await assetsRuntime.dispose();
  }
}

if (isMainThread && process.argv.includes("--native-worker-adapter")) {
  await workerAdapter(await new Promise((resolveConfiguration) => process.once("message", resolveConfiguration)));
} else if (isMainThread) await main();
else await workerAdapter(workerData);
