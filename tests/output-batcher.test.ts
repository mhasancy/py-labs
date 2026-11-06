import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import { createOutputBatcher, scheduleOutputFrame, type OutputScheduler } from "@/lib/output-batcher";
import { MAX_OUTPUT_BYTES } from "../runner/src/protocol";

function controlledClock() {
  const queued: Array<() => void> = [];
  const cancelled = vi.fn();
  const schedule: OutputScheduler = (callback) => { queued.push(callback); return cancelled; };
  return { queued, cancelled, schedule };
}
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

describe("terminal output publication", () => {
  it("coalesces a burst without losing text or publishing before the frame", () => {
    const clock = controlledClock(); const publish = vi.fn();
    const output = createOutputBatcher(publish, clock.schedule);
    for (let index = 0; index < 500; index++) output.append(`${index}\n`);
    expect(publish).not.toHaveBeenCalled(); expect(clock.queued).toHaveLength(1);
    const expected = Array.from({ length: 500 }, (_, index) => `${index}\n`).join("");
    expect(output.snapshot()).toBe(expected);
    clock.queued[0]();
    expect(publish).toHaveBeenCalledExactlyOnceWith(expected);
    output.append("tail"); expect(clock.queued).toHaveLength(2);
    clock.queued[1](); expect(publish).toHaveBeenLastCalledWith(`${expected}tail`);
  });
  it("flushes output before an input boundary and rejects the cancelled frame callback", () => {
    const clock = controlledClock(); const events: string[] = [];
    const output = createOutputBatcher(value => events.push(value), clock.schedule);
    output.append("Name: "); output.flush(); events.push("INPUT");
    clock.queued[0]();
    output.append("Ada\n"); output.append("Hello Ada\n"); output.flush();
    clock.queued[1]();
    expect(events).toEqual(["Name: ", "INPUT", "Name: Ada\nHello Ada\n"]);
    output.flush(); expect(events).toHaveLength(3);
  });
  it("flushes Stop's last received tail and then releases buffers without stale publications", () => {
    const clock = controlledClock(); const publish = vi.fn();
    const output = createOutputBatcher(publish, clock.schedule);
    output.append("before stop"); output.flush(); output.dispose(); output.dispose();
    for (const callback of clock.queued) callback();
    output.append("obsolete"); output.flush();
    expect(publish).toHaveBeenCalledExactlyOnceWith("before stop");
    expect(output.snapshot()).toBe("");
  });
  it("drops pending frames on reset/unmount without resurrecting cleared output", () => {
    const clock = controlledClock(); const publish = vi.fn();
    const output = createOutputBatcher(publish, clock.schedule);
    output.append("stale"); output.dispose(); clock.queued[0]();
    expect(publish).not.toHaveBeenCalled(); expect(output.snapshot()).toBe("");
  });
  it("keeps Unicode and a split surrogate pair exact and ignores empty fragments", () => {
    const clock = controlledClock(); const publish = vi.fn();
    const output = createOutputBatcher(publish, clock.schedule);
    output.append(""); expect(clock.queued).toHaveLength(0);
    output.append("বাংলা\n"); output.append("\ud83d"); output.append("\ude00"); output.flush();
    expect(publish).toHaveBeenCalledExactlyOnceWith("বাংলা\n😀");
  });
  it("caps accidental application buffering and preserves already admitted output", () => {
    const output = createOutputBatcher(vi.fn(), controlledClock().schedule);
    output.append("x".repeat(MAX_OUTPUT_BYTES));
    expect(() => output.append("overflow")).toThrow(RangeError);
    expect(output.snapshot()).toHaveLength(MAX_OUTPUT_BYTES); output.dispose();
  });
  it("handles a synchronous or failing scheduler without a stuck pending publication", () => {
    const cancel = vi.fn(); const publish = vi.fn();
    const immediate = createOutputBatcher(publish, flush => { flush(); return cancel; });
    immediate.append("one"); immediate.append("two");
    expect(publish.mock.calls).toEqual([["one"], ["onetwo"]]); expect(cancel).toHaveBeenCalledTimes(2);
    const failed = createOutputBatcher(publish, () => { throw new Error("scheduler unavailable"); });
    expect(() => failed.append("fallback")).not.toThrow();
    expect(publish).toHaveBeenLastCalledWith("fallback");
  });
  it("isolates an observer failure so later chunks and final snapshots remain usable", () => {
    const publish = vi.fn().mockImplementationOnce(() => { throw new Error("UI detached"); });
    const output = createOutputBatcher(publish, controlledClock().schedule);
    output.append("one"); expect(() => output.flush()).not.toThrow();
    output.append("two"); output.flush(); expect(publish).toHaveBeenLastCalledWith("onetwo");
  });
});

describe("output frame scheduling", () => {
  it("publishes once at the next animation frame and cancels the fallback timer", () => {
    vi.useFakeTimers(); let frame!: FrameRequestCallback;
    vi.stubGlobal("requestAnimationFrame", vi.fn((callback: FrameRequestCallback) => { frame = callback; return 7; }));
    const cancel = vi.fn(); vi.stubGlobal("cancelAnimationFrame", cancel);
    const flush = vi.fn(); scheduleOutputFrame(flush);
    frame(16); vi.runAllTimers(); frame(32);
    expect(flush).toHaveBeenCalledOnce(); expect(cancel).toHaveBeenCalledWith(7);
  });
  it("uses the bounded fallback for suspended frames and cancellation prevents late work", () => {
    vi.useFakeTimers(); let frame!: FrameRequestCallback;
    vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => { frame = callback; return 2; });
    vi.stubGlobal("cancelAnimationFrame", vi.fn());
    const flush = vi.fn(); const cancel = scheduleOutputFrame(flush);
    vi.advanceTimersByTime(49); expect(flush).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1); frame(60); cancel(); expect(flush).toHaveBeenCalledOnce();
    const stopped = vi.fn(); const stop = scheduleOutputFrame(stopped); stop();
    vi.runAllTimers(); frame(100); expect(stopped).not.toHaveBeenCalled();
  });
  it("works without browser frame APIs or when frame scheduling throws", () => {
    vi.useFakeTimers(); vi.stubGlobal("requestAnimationFrame", undefined); vi.stubGlobal("cancelAnimationFrame", undefined);
    const flush = vi.fn(); scheduleOutputFrame(flush);
    vi.advanceTimersByTime(16); expect(flush).toHaveBeenCalledOnce();
    vi.stubGlobal("requestAnimationFrame", () => { throw new Error("window closing"); });
    scheduleOutputFrame(flush); vi.advanceTimersByTime(50); expect(flush).toHaveBeenCalledTimes(2);
  });
});
