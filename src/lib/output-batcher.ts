import { MAX_OUTPUT_BYTES } from "../../runner/src/protocol";

export type OutputScheduler = (flush: () => void) => () => void;
export type OutputBatcher = {
  append: (chunk: string) => void;
  flush: () => void;
  snapshot: () => string;
  dispose: () => void;
};

/** Publish at paint cadence, with a bounded fallback when a background tab does
 * not receive animation frames. This scheduler never controls Python deadlines. */
export const scheduleOutputFrame: OutputScheduler = (flush) => {
  let active = true;
  let frame: number | undefined;
  const cancel = () => {
    active = false;
    clearTimeout(timer);
    if (frame !== undefined) globalThis.cancelAnimationFrame?.(frame);
  };
  const run = () => {
    if (!active) return;
    cancel();
    flush();
  };
  const timer = setTimeout(run, typeof globalThis.requestAnimationFrame === "function" ? 50 : 16);
  try {
    frame = globalThis.requestAnimationFrame?.(run);
  } catch {
    // The timer remains usable when frame scheduling is unavailable.
  }
  return cancel;
};

/** One run's validated stdout, coalesced into complete UI snapshots. Keep the
 * previous terminal visible until the first publication. Explicit flushes at
 * input, Stop and completion boundaries preserve ordering and the final tail. */
export function createOutputBatcher(
  publish: (snapshot: string) => void,
  schedule: OutputScheduler = scheduleOutputFrame,
): OutputBatcher {
  let text = "";
  let length = 0;
  let chunks: string[] = [];
  let disposed = false;
  let scheduled: { cancel?: () => void } | undefined;

  const snapshot = () => text + chunks.join("");
  const flush = () => {
    const previous = scheduled;
    scheduled = undefined;
    previous?.cancel?.();
    if (disposed || chunks.length === 0) return;
    text += chunks.join("");
    chunks = [];
    try { publish(text); } catch { /* A UI observer must not interrupt execution. */ }
  };
  return {
    append(chunk) {
      if (disposed || chunk.length === 0) return;
      // The bridge enforces the stricter UTF-8 byte bound. This secondary cap
      // also prevents accidental unbounded buffering by an application caller.
      if (length + chunk.length > MAX_OUTPUT_BYTES) throw new RangeError("Output exceeds the terminal limit");
      length += chunk.length;
      chunks.push(chunk);
      if (scheduled) return;
      const entry: { cancel?: () => void } = {};
      scheduled = entry;
      try {
        entry.cancel = schedule(() => { if (scheduled === entry) flush(); });
        if (scheduled !== entry) entry.cancel();
      } catch {
        // An unavailable scheduler should deliver the bounded output directly.
        if (scheduled === entry) flush();
      }
    },
    flush,
    snapshot,
    dispose() {
      if (disposed) return;
      disposed = true;
      const previous = scheduled;
      scheduled = undefined;
      previous?.cancel?.();
      chunks = [];
      text = "";
      length = 0;
    },
  };
}
