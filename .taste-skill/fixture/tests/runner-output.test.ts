import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { createOutputBuffer, OUTPUT_FLUSH_INTERVAL_MS } from "../runner/src/output-buffer";
import { MAX_OUTPUT_CHUNK_BYTES, MAX_OUTPUT_MESSAGES, validOutputChunk, type OutputChunk } from "../runner/src/protocol";

const ID = "11111111-1111-4111-8111-111111111111";
function harness() {
  const chunks: OutputChunk[] = [];
  const buffer = createOutputBuffer(ID, (chunk) => chunks.push(chunk));
  return { ...buffer, chunks, text: (stream: OutputChunk["stream"] = "stdout") => chunks.filter((chunk) => chunk.stream === stream).map((chunk) => chunk.text).join("") };
}

describe("runner output coalescing", () => {
  beforeEach(() => vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "performance"] }));
  afterEach(() => { vi.clearAllTimers(); vi.useRealTimers(); });

  it("shows the first output immediately and combines a burst without dropping text", () => {
    const buffer = harness();
    buffer.push("stdout", "first");
    expect(buffer.text()).toBe("first");
    for (let index = 0; index < 3000; index++) buffer.push("stdout", "x");
    expect(buffer.chunks).toHaveLength(1);
    buffer.flush();
    expect(buffer.chunks).toHaveLength(2);
    expect(buffer.text()).toBe("first" + "x".repeat(3000));
    expect(vi.getTimerCount()).toBe(0);
  });

  it("flushes a yielding program's partial output on the bounded timer", () => {
    const buffer = harness();
    buffer.push("stdout", "a");
    buffer.push("stdout", "b");
    vi.advanceTimersByTime(OUTPUT_FLUSH_INTERVAL_MS - 1);
    expect(buffer.text()).toBe("a");
    vi.advanceTimersByTime(1);
    expect(buffer.text()).toBe("ab");
    expect(vi.getTimerCount()).toBe(0);
  });

  it("flushes during synchronous writes when the worker event loop cannot run timers", () => {
    const buffer = harness();
    buffer.push("stdout", "a");
    buffer.push("stdout", "b");
    const now = vi.spyOn(performance, "now").mockReturnValue(OUTPUT_FLUSH_INTERVAL_MS);
    buffer.push("stdout", "c");
    expect(buffer.text()).toBe("abc");
    expect(vi.getTimerCount()).toBe(0);
    now.mockRestore();
  });

  it("drains a large burst in bounded UTF-8 chunks without splitting code points", () => {
    const buffer = harness();
    const expected = "শিখি🐍é".repeat(1500);
    buffer.push("stdout", expected);
    buffer.flush();
    expect(buffer.text()).toBe(expected);
    expect(buffer.text()).not.toContain("�");
    expect(buffer.chunks.length).toBeGreaterThan(1);
    expect(buffer.chunks.every(validOutputChunk)).toBe(true);
    expect(buffer.chunks.every((chunk) => new TextEncoder().encode(chunk.text).byteLength <= MAX_OUTPUT_CHUNK_BYTES)).toBe(true);
    expect(buffer.chunks.map((chunk) => chunk.sequence)).toEqual(buffer.chunks.map((_, index) => index));
  });

  it("preserves each stream and flushes pending text at prompt/final boundaries", () => {
    const buffer = harness();
    buffer.push("stdout", "before\n");
    buffer.push("stdout", "Name? ");
    buffer.push("stderr", "warning\n");
    buffer.flush();
    const atPrompt = [...buffer.chunks];
    expect(buffer.text()).toBe("before\nName? ");
    expect(buffer.text("stderr")).toBe("warning\n");
    vi.advanceTimersByTime(OUTPUT_FLUSH_INTERVAL_MS);
    expect(buffer.chunks).toEqual(atPrompt);
    buffer.push("stdout", "Ada\n");
    buffer.flush();
    expect(buffer.text()).toBe("before\nName? Ada\n");
  });

  it("retains the protocol message cap even when callers force tiny repeated flushes", () => {
    const buffer = harness();
    for (let index = 0; index < MAX_OUTPUT_MESSAGES + 100; index++) {
      buffer.push(index % 2 ? "stderr" : "stdout", "x");
      buffer.flush();
    }
    expect(buffer.chunks).toHaveLength(MAX_OUTPUT_MESSAGES);
    expect(buffer.chunks.every(validOutputChunk)).toBe(true);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("ignores empty decoder fragments without scheduling timers or emitting empty messages", () => {
    const buffer = harness();
    buffer.push("stdout", "");
    buffer.push("stderr", "");
    buffer.flush();
    expect(buffer.chunks).toHaveLength(0);
    expect(vi.getTimerCount()).toBe(0);
  });
});
