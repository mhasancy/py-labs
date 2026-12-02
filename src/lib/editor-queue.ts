/**
 * Editors are built when they are about to be seen, one at a time. Building one
 * measures text and lays the page out again, so a lesson with twenty of them
 * froze for over a second when they were all built in the task that loaded
 * CodeMirror. Until its turn a snippet is static highlighted code of the same
 * size (`.code-still`), which can be read, found and copied.
 */

/** How far below or above the screen an editor is built. */
const AHEAD = "900px 0px";

const waiting: (() => void)[] = [];
let scheduled = false;

/** The quiet time an editor needs, and the longest a visible one waits for it. */
const ROOM_MS = 8;
const PATIENCE_MS = 350;

/** When the editor at the head of the queue started waiting for room. */
let headSince = 0;

function next(deadline?: IdleDeadline) {
  scheduled = false;
  // Mid-scroll there is no room: wait for a quiet moment, but not for long.
  // The wait is also measured here, because not every idle callback reports
  // `didTimeout` (a stubbed clock answers every call with no time and no timeout).
  const waited = performance.now() - headSince >= PATIENCE_MS;
  if (!deadline || deadline.didTimeout || waited || deadline.timeRemaining() > ROOM_MS) {
    waiting.shift()?.();
    headSince = performance.now();
  }
  if (waiting.length > 0) schedule();
}

function schedule() {
  if (scheduled) return;
  scheduled = true;
  // A task of its own: input and paint come between two editors.
  if (window.requestIdleCallback) window.requestIdleCallback(next, { timeout: PATIENCE_MS });
  else window.setTimeout(next, 0);
}

/** Runs `build` once `node` is near the screen, after the builds already waiting. Returns a cancel. */
export function buildWhenNear(node: Element, build: () => void): () => void {
  let cancelled = false;
  let observer: IntersectionObserver | null = null;
  const job = () => {
    if (!cancelled) build();
  };
  const enqueue = () => {
    if (waiting.length === 0) headSince = performance.now();
    waiting.push(job);
    schedule();
  };
  if (typeof IntersectionObserver === "undefined") {
    enqueue();
  } else {
    observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        observer?.disconnect();
        enqueue();
      },
      { rootMargin: AHEAD },
    );
    observer.observe(node);
  }
  return () => {
    cancelled = true;
    observer?.disconnect();
  };
}
