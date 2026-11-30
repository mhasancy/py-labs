"use client";

import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type CSSProperties } from "react";
import { motionPaused } from "@/components/motion/preferences";

/** Milliseconds a character; long titles go faster so none takes over a second and a bit. */
const pace = (length: number) => Math.min(42, Math.round(1150 / Math.max(1, length)));

const noop = () => () => {};
/** False while hydrating server HTML, true for anything mounted by the client afterwards. */
const useMountedByClient = () => {
  const now = useSyncExternalStore(noop, () => true, () => false);
  const [first] = useState(now);
  return first;
};
const useBrowserLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

/**
 * A title that types itself once. `view`: when it is scrolled to. `nav`: when
 * its page is opened by a link (a page loaded from the server is already
 * readable, so it is left alone). The server HTML and the finished state are
 * plain text; while it types, every letter already holds its place, so nothing
 * reflows. Reduced or paused motion leaves it as written.
 */
export function TypedText({ text, when }: { text: string; when: "view" | "nav" }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [mode, setMode] = useState<"plain" | "wait" | "run">("plain");
  const byClient = useMountedByClient();

  useBrowserLayoutEffect(() => {
    const node = ref.current;
    if (!node || motionPaused() || typeof IntersectionObserver === "undefined") return;
    if (when === "nav") {
      if (byClient) setMode("run");
      return;
    }
    if (node.getBoundingClientRect().top < window.innerHeight * 0.92) return;
    setMode("wait");
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        observer.disconnect();
        setMode("run");
      },
      { rootMargin: "0px 0px -14% 0px" },
    );
    observer.observe(node);
    return () => {
      observer.disconnect();
      setMode("plain");
    };
  }, [when, byClient]);

  // The markup goes back to plain text once the last letter is down and the caret has blinked.
  useEffect(() => {
    if (mode !== "run") return;
    const timer = window.setTimeout(() => setMode("plain"), text.length * pace(text.length) + 1400);
    return () => window.clearTimeout(timer);
  }, [mode, text]);

  if (mode === "plain") return <span ref={ref}>{text}</span>;
  return (
    <span ref={ref} className="typed-text" data-mode={mode} style={{ "--pace": `${pace(text.length)}ms`, "--n": text.length } as CSSProperties}>
      {Array.from(text).map((char, index) => (
        <span key={index} style={{ "--i": index } as CSSProperties}>
          {char}
        </span>
      ))}
      <span className="caret" aria-hidden="true" />
    </span>
  );
}
