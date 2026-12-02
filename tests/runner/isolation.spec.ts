import { test, expect, type Page } from "@playwright/test";
import { appOrigin, runnerOrigin } from "../../runner/script/test-origins.mjs";
import { PROTOCOL, type ExecuteRequest, type ExecuteResponse, type InputPrompt } from "../../runner/src/protocol";
type Harness = Window & {
  ready: boolean;
  execute: (input: Omit<ExecuteRequest, "runId">, options?: { onStarted?: () => void; onOutput?: (chunk: string) => void; onStderr?: (chunk: string) => void; onInput?: (input: InputPrompt) => void; onInputResumed?: () => void }) => Promise<ExecuteResponse>;
  answer: (input: InputPrompt, value: string) => boolean;
  prompts: InputPrompt[];
  stop: () => void;
  prewarm: () => () => void;
  isWarm: () => boolean;
  result: Promise<ExecuteResponse>;
  runnerStarted: boolean;
  disposePrewarm?: () => void;
  outputChunks: string[];
  errorChunks: string[];
  completed: boolean;
  previousResultMessage?: unknown;
};
const run = (page: Page, code: string, extra: Partial<ExecuteRequest> = {}) => page.evaluate(
  ({ source, options }) => {
    const harness = window as unknown as Harness;
    harness.runnerStarted = false;
    return harness.execute({ code: source, timeoutMs: 5000, ...options }, { onStarted: () => { harness.runnerStarted = true; } });
  }, { source: code, options: extra });

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await page.waitForFunction(() => (window as unknown as Harness).ready);
});

test("ordinary code and two continuous prompts work without replaying pre-input effects", async ({ page }) => {
  const result = await run(page, "print('hello, isolated Python')");
  expect(result).toMatchObject({ stdout: "hello, isolated Python\n", exitCode: 0 });
  await page.evaluate(() => {
    const harness = window as unknown as Harness;
    harness.prompts = [];
    harness.result = harness.execute({
      code: "import random\ntoken = random.getrandbits(80)\nprint(f'ONCE:{token}', flush=True)\nname = input('Your name: ')\nanswer = input('Favourite number: ')\nprint(f'RESULT:{token}:{name}:{answer}')",
      interactive: true, timeoutMs: 5000,
    }, { onInput: (input) => harness.prompts.push(input) });
  });
  await page.waitForFunction(() => (window as unknown as Harness).prompts.length === 1);
  const first = await page.evaluate(() => (window as unknown as Harness).prompts[0]);
  expect(first).toMatchObject({ prompt: "Your name: ", index: 0 });
  // Input waiting must not spend the five-second active-computation budget.
  await page.waitForTimeout(5500);
  expect(await page.evaluate((input) => (window as unknown as Harness).answer(input, "Learner"), first)).toBe(true);
  await page.waitForFunction(() => (window as unknown as Harness).prompts.length === 2);
  const second = await page.evaluate(() => (window as unknown as Harness).prompts[1]);
  expect(second).toMatchObject({ prompt: "Favourite number: ", index: 1, runId: first.runId });
  expect(second.promptId).not.toBe(first.promptId);
  expect(await page.evaluate((input) => (window as unknown as Harness).answer(input, "duplicate"), first)).toBe(false);
  expect(await page.evaluate((input) => (window as unknown as Harness).answer(input, "42"), second)).toBe(true);
  const continuous = await page.evaluate(() => (window as unknown as Harness).result);
  expect(continuous.exitCode).toBe(0);
  const token = continuous.stdout.match(/ONCE:(\d+)/)?.[1];
  expect(token).toBeTruthy();
  expect(continuous.stdout.match(/ONCE:/g)).toHaveLength(1);
  expect(continuous.stdout).toContain(`RESULT:${token}:Learner:42`);
});

test("Stop cancels a suspended input and the next Run uses a fresh interpreter", async ({ page }) => {
  await page.evaluate(() => {
    const harness = window as unknown as Harness;
    harness.prompts = [];
    harness.result = harness.execute({ code: "import builtins\nbuiltins.input_marker = 1\ninput('Waiting: ')\nprint('unreachable')", interactive: true, timeoutMs: 5000 }, { onInput: (input) => harness.prompts.push(input) });
  });
  await page.waitForFunction(() => (window as unknown as Harness).prompts.length === 1);
  const pending = await page.evaluate(() => (window as unknown as Harness).prompts[0]);
  await page.evaluate(() => (window as unknown as Harness).stop());
  const result = await page.evaluate(() => (window as unknown as Harness).result);
  expect(result).toMatchObject({ cancelled: true, exitCode: 130 });
  expect(result.stdout).not.toContain("unreachable");
  expect(await page.evaluate((input) => (window as unknown as Harness).answer(input, "late"), pending)).toBe(false);
  await expect(page.locator("iframe")).toHaveCount(0);
  expect((await run(page, "import builtins\nprint(hasattr(builtins, 'input_marker'))")).stdout).toBe("False\n");
});

test("input resumes with the remaining cumulative computation budget", async ({ page }) => {
  await page.evaluate(() => {
    const harness = window as unknown as Harness;
    harness.prompts = [];
    harness.result = harness.execute({
      code: "import time\nend = time.perf_counter() + 0.65\nwhile time.perf_counter() < end: pass\ninput('Continue: ')\nend = time.perf_counter() + 0.65\nwhile time.perf_counter() < end: pass\nprint('budget-reset-bug')",
      interactive: true, timeoutMs: 1000,
    }, { onInput: (input) => harness.prompts.push(input) });
  });
  await page.waitForFunction(() => (window as unknown as Harness).prompts.length === 1);
  expect(await page.evaluate(() => {
    const harness = window as unknown as Harness;
    return harness.answer(harness.prompts[0], "continue");
  })).toBe(true);
  const result = await page.evaluate(() => (window as unknown as Harness).result);
  expect(result).toMatchObject({ timedOut: true, exitCode: 124 });
  expect(result.stdout).not.toContain("budget-reset-bug");
});

test("learner code has no DOM or app credentialed network access", async ({ page, request }) => {
  // The observer and destination must belong to the same disposable app fixture.
  const metrics = await request.get("/metrics");
  expect(new URL(metrics.url()).origin).toBe(appOrigin);
  expect(new URL(page.url()).origin).toBe(new URL(metrics.url()).origin);
  const before = await metrics.json() as { privateRequests: number };
  const destination = new URL("/api/private", appOrigin).href;
  const runtime = await request.get(new URL("/runtime.mjs", runnerOrigin).href);
  expect(runtime.ok()).toBe(true);
  const directives = runtime.headers()["content-security-policy"].split(";").map(value => value.trim());
  expect(directives.find(value => value.startsWith("connect-src "))).toBe(`connect-src ${runnerOrigin}/pyodide/v314.0.5/`);
  // A synchronous request in the disposable worker settles before it exits.
  // An app-side CORS rejection would still increase the server's request count.
  const result = await run(page, [
    "import js",
    "from pyodide.ffi import JsException",
    "print(hasattr(js, 'document'), hasattr(js, 'window'))",
    "request = js.XMLHttpRequest.new()",
    `request.open('GET', ${JSON.stringify(destination)}, False)`,
    "request.withCredentials = True",
    "try:",
    "    request.send()",
    "except JsException as error:",
    "    print(error.js_error.name)",
  ].join("\n"));
  expect(result.exitCode).toBe(0);
  expect(result.stdout).toBe("False False\nNetworkError\n");
  const after = await (await request.get("/metrics")).json() as { privateRequests: number };
  expect(after.privateRequests).toBe(before.privateRequests);
});

test("nonterminating Python with disabled tracing is killed while the app responds", async ({ page }) => {
  const pending = run(page, "import sys\nsys.settrace(None)\nwhile True: pass");
  await page.waitForFunction(() => (window as unknown as Harness).runnerStarted);
  await page.locator("#responsive").click();
  await expect(page.locator("#count")).toHaveText("1");
  const result = await pending;
  expect(result).toMatchObject({ timedOut: true, exitCode: 124 });
  expect((await run(page, "print('reset works')")).stdout).toBe("reset works\n");
});

test("Stop terminates execution and no filesystem or builtins persist", async ({ page }) => {
  await run(page, "import builtins\nbuiltins.leaked = 42\nopen('/tmp/leaked.txt','w').write('secret')");
  const fresh = await run(page, "import builtins, os\nprint(hasattr(builtins,'leaked'), os.path.exists('/tmp/leaked.txt'))");
  expect(fresh.stdout).toBe("False False\n");
  await page.evaluate(() => {
    const harness = window as unknown as Harness;
    harness.runnerStarted = false;
    harness.result = harness.execute({ code: "while True: pass", timeoutMs: 5000 }, { onStarted: () => { harness.runnerStarted = true; } });
  });
  await page.waitForFunction(() => (window as unknown as Harness).runnerStarted);
  await page.evaluate(() => (window as unknown as Harness).stop());
  const result = await page.evaluate(() => (window as unknown as Harness).result);
  expect(result).toMatchObject({ cancelled: true, exitCode: 130 });
  await expect(page.locator("iframe")).toHaveCount(0);
});

test("follow-up grading shares the external deadline and output is bounded", async ({ page }) => {
  const stalled = await run(page, "print('practice')", { followUp: "while True: pass" });
  expect(stalled.timedOut).toBe(true);
  const large = await run(page, "print('🐍' * 100000)");
  expect(new TextEncoder().encode(large.stdout).byteLength).toBeLessThanOrEqual(120 * 1024);
  expect(large.exitCode).toBe(0);
});

test("mounting the editor warms the interpreter before an explicit Run", async ({ page }) => {
  const runnerRequests: string[] = [];
  page.on("request", (request) => {
    if (new URL(request.url()).origin === runnerOrigin) runnerRequests.push(request.url());
  });
  await page.evaluate(() => {
    const harness = window as unknown as Harness;
    harness.disposePrewarm = harness.prewarm();
    window.dispatchEvent(new PageTransitionEvent("pageshow"));
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await page.waitForFunction(() => (window as unknown as Harness).isWarm());
  expect(runnerRequests.length).toBeGreaterThan(0);
  expect((await run(page, "print('explicit Run')")).stdout).toBe("explicit Run\n");
  await page.evaluate(() => (window as unknown as Harness).disposePrewarm?.());
  // Exercise the persisted page lifecycle handlers directly: BFCache retains
  // editor leases and module state even though the previous visit has ended.
  await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent("pagehide", { persisted: true })));
  await page.evaluate(() => {
    const harness = window as unknown as Harness;
    harness.disposePrewarm = harness.prewarm();
    window.dispatchEvent(new PageTransitionEvent("pageshow", { persisted: true }));
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await page.waitForFunction(() => (window as unknown as Harness).isWarm());
  expect((await run(page, "print('Run after return')")).stdout).toBe("Run after return\n");
  await page.evaluate(() => (window as unknown as Harness).disposePrewarm?.());
});

test("prewarming prepares an unused interpreter and reuses only the iframe between runs", async ({ page }) => {
  await page.evaluate(() => {
    const harness = window as unknown as Harness;
    harness.disposePrewarm = harness.prewarm();
  });
  await page.waitForFunction(() => (window as unknown as Harness).isWarm());
  expect((await run(page, "pass")).exitCode).toBe(0);
  await page.waitForFunction(() => (window as unknown as Harness).isWarm());
  await expect(page.locator("iframe")).toHaveCount(1);
  await page.locator("iframe").evaluate((element) => element.setAttribute("data-test-frame", "persistent"));
  const first = await run(page, "import builtins\nbuiltins.leaked = 42\nopen('/tmp/leaked.txt','w').write('secret')\nprint('first worker')");
  expect(first).toMatchObject({ stdout: "first worker\n", exitCode: 0 });
  await expect(page.locator("iframe[data-test-frame=persistent]")).toHaveCount(1);
  await page.waitForFunction(() => (window as unknown as Harness).isWarm());
  const second = await run(page, "import builtins, os\nprint(hasattr(builtins,'leaked'), os.path.exists('/tmp/leaked.txt'))");
  expect(second).toMatchObject({ stdout: "False False\n", exitCode: 0 });
  await expect(page.locator("iframe[data-test-frame=persistent]")).toHaveCount(1);
  await page.evaluate(() => {
    const harness = window as unknown as Harness;
    harness.disposePrewarm?.();
    harness.stop();
  });
  await expect(page.locator("iframe")).toHaveCount(0);
});

test("stdout and stderr arrive before Python completes without being duplicated in the result", async ({ page }) => {
  await page.evaluate(() => {
    const harness = window as unknown as Harness;
    harness.prewarm();
  });
  expect((await run(page, "pass")).exitCode).toBe(0);
  await page.waitForFunction(() => (window as unknown as Harness).isWarm());
  await page.evaluate(() => {
    const harness = window as unknown as Harness;
    harness.outputChunks = [];
    harness.errorChunks = [];
    harness.completed = false;
    harness.result = harness.execute({
      code: "import sys, time\nprint('first output', flush=True)\nprint('first warning', file=sys.stderr, flush=True)\ndeadline = time.perf_counter() + 0.8\nwhile time.perf_counter() < deadline: pass\nprint('finished')",
      timeoutMs: 5000,
    }, {
      onOutput: (chunk) => harness.outputChunks.push(chunk),
      onStderr: (chunk) => harness.errorChunks.push(chunk),
    }).then((result) => {
      harness.completed = true;
      return result;
    });
  });
  await page.waitForFunction(() => {
    const harness = window as unknown as Harness;
    return harness.outputChunks.join("").includes("first output") && harness.errorChunks.join("").includes("first warning");
  });
  expect(await page.evaluate(() => (window as unknown as Harness).completed)).toBe(false);
  const result = await page.evaluate(() => (window as unknown as Harness).result);
  expect(result).toMatchObject({ stdout: "first output\nfinished\n", stderr: "first warning\n", exitCode: 0 });
  const streamed = await page.evaluate(() => {
    const harness = window as unknown as Harness;
    return { stdout: harness.outputChunks.join(""), stderr: harness.errorChunks.join("") };
  });
  expect(streamed).toEqual({ stdout: result.stdout, stderr: result.stderr });
});

test("stale and uncorrelated result messages cannot finish a live prepared run", async ({ page }) => {
  await page.evaluate((origin) => {
    const harness = window as unknown as Harness;
    const rememberResult = (event: MessageEvent<unknown>) => {
      if (event.origin !== origin || typeof event.data !== "object" || event.data === null || !("kind" in event.data) || event.data.kind !== "result") return;
      harness.previousResultMessage = event.data;
      window.removeEventListener("message", rememberResult);
    };
    window.addEventListener("message", rememberResult);
    harness.prewarm();
  }, runnerOrigin);
  expect((await run(page, "print('previous result')")).stdout).toBe("previous result\n");
  await page.waitForFunction(() => (window as unknown as Harness).isWarm());
  await page.evaluate(({ protocol, origin }) => {
    const harness = window as unknown as Harness;
    harness.completed = false;
    harness.runnerStarted = false;
    harness.result = harness.execute({
      code: "import time\ndeadline = time.perf_counter() + 0.8\nwhile time.perf_counter() < deadline: pass\nprint('real result')",
      timeoutMs: 5000,
    }, { onStarted: () => {
      harness.runnerStarted = true;
      const runId = crypto.randomUUID();
      const data = { protocol, kind: "result", runId, token: crypto.randomUUID(), result: { runId, stdout: "forged", stderr: "", exitCode: 0, timedOut: false } };
      // A genuine previous result has valid-looking capabilities, but they belong to the old run.
      window.dispatchEvent(new MessageEvent("message", { origin, source: document.querySelector("iframe")!.contentWindow, data: harness.previousResultMessage }));
      // A forged event also lacks the live per-run capability.
      window.dispatchEvent(new MessageEvent("message", { origin, source: document.querySelector("iframe")!.contentWindow, data }));
    } }).then((result) => {
      harness.completed = true;
      return result;
    });
  }, { protocol: PROTOCOL, origin: runnerOrigin });
  await page.waitForFunction(() => (window as unknown as Harness).runnerStarted);
  expect(await page.evaluate(() => (window as unknown as Harness).completed)).toBe(false);
  expect(await page.evaluate(() => (window as unknown as Harness).result)).toMatchObject({ stdout: "real result\n", exitCode: 0 });
});
