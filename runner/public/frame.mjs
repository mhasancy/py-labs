import { MAX_INPUT_REQUESTS, MAX_INPUT_WAIT_MS, MAX_OUTPUT_BYTES, MAX_PREPARE_MS, MAX_RUN_LIFETIME_MS, librariesNeeded, MAX_STDIN_BYTES, PREPARED_IDLE_MS, PROTOCOL, STARTUP_TIMEOUT_MS, record, validId, validInputAnswer, validInputPrompt, validOutputChunk, validRequest, validResponse } from "./protocol.mjs";
const configured = document.querySelector('meta[name="allowed-origins"]')?.content ?? "[]";
const allowed = JSON.parse(configured);
if (!Array.isArray(allowed) || allowed.some((origin) => typeof origin !== "string" || new URL(origin).origin !== origin))
    throw new Error("Invalid runner origin allowlist");
let owner;
let slot;
let lastRunId;
const send = (kind, fields = {}) => {
    if (owner)
        window.parent.postMessage({ protocol: PROTOCOL, kind, sessionId: owner.sessionId, token: owner.token, ...fields }, owner.origin);
};
function dispose() {
    if (!slot)
        return;
    clearTimeout(slot.timer);
    clearTimeout(slot.lifetimeTimer);
    clearTimeout(slot.heartbeatTimer);
    slot.worker.terminate();
    slot = undefined;
}
function finish(current, result) {
    if (slot !== current)
        return;
    dispose();
    send("result", { runId: result.runId, result });
}
function fail(current, message, timedOut = false) {
    if (slot !== current)
        return;
    if (current.request)
        finish(current, { runId: current.request.runId, stdout: current.stdout, stderr: message, exitCode: timedOut ? 124 : 1, timedOut });
    else {
        dispose();
        send("unavailable", { timedOut });
    }
}
function armActive(current) {
    clearTimeout(current.timer);
    current.activeAt = performance.now();
    current.timer = setTimeout(() => fail(current, "Execution timed out (5 second active execution limit).", true), current.remainingMs);
}
function heartbeat(current) {
    if (slot !== current || !current.waiting || current.waiting.answered)
        return;
    current.heartbeatNonce = crypto.randomUUID();
    current.heartbeatTimer = setTimeout(() => fail(current, "The Python worker stopped responding while waiting for input.", true), 5000);
    current.worker.postMessage({ kind: "input-ping", runId: current.waiting.input.runId, promptId: current.waiting.input.promptId, nonce: current.heartbeatNonce });
}
function start(current) {
    if (slot !== current || !current.ready || !current.request || current.started)
        return;
    current.started = true;
    clearTimeout(current.timer);
    current.remainingMs = current.request.timeoutMs;
    current.inputBytes = new TextEncoder().encode(current.request.stdin ?? "").byteLength;
    // Both deadlines are outside learner WebAssembly. Input messages cannot
    // reset the absolute deadline; active-time accounting is not a CPU quota.
    current.lifetimeTimer = setTimeout(() => fail(current, "The program reached the maximum session duration. Run again to start over.", true), MAX_RUN_LIFETIME_MS);
    armActive(current);
    send("started", { runId: current.request.runId, interactiveInput: current.interactiveInput });
    current.worker.postMessage(current.request);
}
function prepare() {
    if (slot)
        return slot;
    try {
        const current = { worker: new Worker("/runtime.mjs", { type: "module", name: "disposable-python" }), ready: false, interactiveInput: false, started: false, sequence: 0, bytes: 0, stdout: "", stderr: "", remainingMs: 0, prompts: 0, inputBytes: 0 };
        slot = current;
        current.timer = setTimeout(() => fail(current, "Python startup timed out.", true), STARTUP_TIMEOUT_MS);
        current.worker.addEventListener("error", () => fail(current, "The Python worker stopped unexpectedly. Run again to reset."));
        current.worker.addEventListener("messageerror", () => fail(current, "Invalid worker message."));
        current.worker.addEventListener("message", (event) => {
            if (slot !== current || !record(event.data))
                return;
            const reply = event.data;
            if (reply.kind === "ready" && !current.ready && typeof reply.interactiveInput === "boolean") {
                current.ready = true;
                current.interactiveInput = reply.interactiveInput;
                clearTimeout(current.timer);
                if (current.request)
                    start(current);
                else {
                    current.timer = setTimeout(() => { if (slot === current && !current.request) {
                        dispose();
                        send("idle");
                    } }, PREPARED_IDLE_MS);
                    send("prepared", { interactiveInput: current.interactiveInput });
                }
            }
            else if (reply.kind === "libraries-loading" && current.request && current.started && current.loading === undefined && current.sequence === 0 && current.prompts === 0 && reply.runId === current.request.runId && librariesNeeded(current.request)) {
                // Loading pinned wheels happens before any learner code, outside the
                // active budget, once a Run and bounded; the absolute lifetime still applies.
                current.remainingMs = Math.max(0, current.remainingMs - (performance.now() - (current.activeAt ?? performance.now())));
                clearTimeout(current.timer);
                current.activeAt = undefined;
                current.loading = "open";
                current.timer = setTimeout(() => fail(current, "Loading Python libraries took too long. Check your connection, then run again.", true), MAX_PREPARE_MS);
                // The app keeps its own active watchdog, so it must pause for the same window.
                send("libraries-loading", { runId: current.request.runId });
            }
            else if (reply.kind === "libraries-loaded" && current.loading === "open" && reply.runId === current.request?.runId) {
                current.loading = "used";
                if (current.remainingMs <= 0) {
                    fail(current, "Execution timed out (5 second active execution limit).", true);
                    return;
                }
                armActive(current);
                send("libraries-loaded", { runId: reply.runId });
            }
            else if (reply.kind === "input" && current.request?.interactive && current.started && current.interactiveInput && !current.waiting && validInputPrompt(reply.input) && reply.input.runId === current.request.runId && reply.input.index === current.prompts && current.prompts < MAX_INPUT_REQUESTS) {
                current.remainingMs = Math.max(0, current.remainingMs - (performance.now() - (current.activeAt ?? performance.now())));
                if (current.remainingMs <= 0) {
                    fail(current, "Execution timed out (5 second active execution limit).", true);
                    return;
                }
                clearTimeout(current.timer);
                current.activeAt = undefined;
                current.prompts++;
                current.waiting = { input: reply.input, answered: false };
                current.timer = setTimeout(() => fail(current, "Input timed out. Run again when you are ready.", true), MAX_INPUT_WAIT_MS);
                // JSPI suspension leaves the event loop responsive. A fresh challenge
                // detects a forged waiting message followed by synchronous busy work.
                // Cooperative malicious code can still yield: keep the absolute cap.
                heartbeat(current);
                send("input", { runId: current.request.runId, input: reply.input });
            }
            else if (reply.kind === "input-pong" && current.waiting && !current.waiting.answered && reply.runId === current.waiting.input.runId && reply.promptId === current.waiting.input.promptId && typeof current.heartbeatNonce === "string" && reply.nonce === current.heartbeatNonce) {
                current.heartbeatNonce = undefined;
                clearTimeout(current.heartbeatTimer);
                current.heartbeatTimer = setTimeout(() => heartbeat(current), 1000);
            }
            else if (reply.kind === "resumed" && current.waiting?.answered && reply.runId === current.request?.runId && reply.promptId === current.waiting.input.promptId) {
                current.waiting = undefined;
                send("resumed", { runId: reply.runId, promptId: reply.promptId });
            }
            else if (reply.kind === "output" && current.request && current.started && validOutputChunk(reply.chunk) && reply.chunk.runId === current.request.runId && reply.chunk.sequence === current.sequence) {
                const bytes = new TextEncoder().encode(reply.chunk.text).byteLength;
                if (current.bytes + bytes > MAX_OUTPUT_BYTES)
                    return;
                current.bytes += bytes;
                current.sequence++;
                current[reply.chunk.stream] += reply.chunk.text;
                send("output", { runId: current.request.runId, chunk: reply.chunk });
            }
            else if (reply.kind === "result" && current.request && current.started && validResponse(reply.result) && reply.result.runId === current.request.runId) {
                finish(current, reply.result);
            }
            else if (reply.kind === "startup-error") {
                fail(current, "Python runtime files could not load. Check the runner connection. If a download manager opened, exclude this site and retry.");
            }
        });
        return current;
    }
    catch {
        send("unavailable");
        return undefined;
    }
}
window.addEventListener("pagehide", dispose);
window.addEventListener("message", (event) => {
    if (event.source !== window.parent || !allowed.includes(event.origin) || !record(event.data))
        return;
    const data = event.data;
    if (data.protocol !== PROTOCOL || !validId(data.sessionId) || !validId(data.token))
        return;
    if (!owner && data.kind === "init") {
        owner = { origin: event.origin, sessionId: data.sessionId, token: data.token };
        send("ready");
        return;
    }
    if (!owner || event.origin !== owner.origin || data.sessionId !== owner.sessionId || data.token !== owner.token)
        return;
    if (data.kind === "dispose") {
        dispose();
        return;
    }
    if (data.kind === "stop" && validId(data.runId) && data.runId === slot?.request?.runId) {
        dispose();
        return;
    }
    if (data.kind === "prepare") {
        prepare();
        return;
    }
    if (data.kind === "input-answer" && slot?.waiting && !slot.waiting.answered && validInputAnswer(data.answer) && data.runId === slot.request?.runId && data.answer.runId === data.runId && data.answer.promptId === slot.waiting.input.promptId) {
        const bytes = new TextEncoder().encode(data.answer.value).byteLength + 1;
        if (slot.inputBytes + bytes > MAX_STDIN_BYTES) {
            fail(slot, "The program exceeded the input size limit.");
            return;
        }
        slot.inputBytes += bytes;
        slot.waiting.answered = true;
        clearTimeout(slot.heartbeatTimer);
        slot.heartbeatNonce = undefined;
        // Charge time when the answer is delivered, not when the untrusted worker
        // claims to have resumed. Missing acknowledgement cannot park execution.
        armActive(slot);
        slot.worker.postMessage({ kind: "input-answer", answer: data.answer });
        return;
    }
    if (data.kind !== "execute" || !validId(data.runId) || data.runId === lastRunId || slot?.request || !validRequest(data.request) || data.request.runId !== data.runId)
        return;
    lastRunId = data.runId;
    const current = prepare();
    if (!current)
        return;
    current.request = data.request;
    if (current.ready)
        start(current);
});
