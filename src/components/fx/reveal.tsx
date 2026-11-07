"use client";

import { useLayoutEffect, useRef, useState, type ComponentPropsWithoutRef } from "react";
import { prefersReducedMotion } from "./use-reduced-motion";

/** Characters per tick for TypeIn. */
export const TYPE_MS = 28;

/**
 * Fades and lifts its content in when it scrolls into view. Server HTML has no
 * pending state, so content is visible without JavaScript; content already on
 * screen at mount, reduced motion and browsers without IntersectionObserver
 * never hide.
 */
export function Reveal({ className, ...props }: ComponentPropsWithoutRef<"div">) {
  const ref = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<"static" | "pending" | "revealed">("static");

  useLayoutEffect(() => {
    const element = ref.current;
    if (!element || prefersReducedMotion() || typeof IntersectionObserver !== "function") return;
    const box = element.getBoundingClientRect();
    if (box.top < window.innerHeight && box.bottom > 0) return;
    setState("pending");
    const observer = new IntersectionObserver((entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return;
      setState("revealed");
      observer.disconnect();
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      {...props}
      className={className ? `fx-reveal ${className}` : "fx-reveal"}
      data-revealed={state === "static" ? undefined : String(state === "revealed")}
    />
  );
}

/**
 * Types `text` in one character at a time (the terminal voice of Direction A).
 * Assistive technology reads the full text at once; the typing copy is
 * aria-hidden. Server HTML and reduced motion show the full text.
 */
export function TypeIn({ text, className }: { text: string; className?: string }) {
  const [count, setCount] = useState(text.length);

  useLayoutEffect(() => {
    if (prefersReducedMotion()) {
      setCount(text.length);
      return;
    }
    setCount(0);
    let typed = 0;
    const timer = window.setInterval(() => {
      typed += 1;
      setCount(typed);
      if (typed >= text.length) window.clearInterval(timer);
    }, TYPE_MS);
    return () => window.clearInterval(timer);
  }, [text]);

  return (
    <span className={className}>
      <span aria-hidden="true">{text.slice(0, count)}</span>
      <span className="sr-only">{text}</span>
    </span>
  );
}
