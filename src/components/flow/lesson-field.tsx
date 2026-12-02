"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import Link from "@/components/link";
import { Pause, Play } from "lucide-react";
import { useMotionPaused } from "@/components/motion";
import { cn } from "@/lib/utils";
import { setHeroHeld, useHeroHeld } from "./hero-hold";
import type { FieldRow, LessonFieldHandle } from "./lesson-field-scene";

/**
 * The hero's picture: every lesson title as a row of blocks, run from top to
 * bottom (lesson-field-scene.ts). Decorative for assistive technology, because
 * the whole list is written out further down the page. A mouse can name a row
 * and open it. The scene arrives after first paint, its loop stops off screen
 * and in a hidden tab, and reduced or paused motion draws one still frame.
 * Software WebGL (no GPU) draws one still frame too. Without WebGL the same
 * rows are drawn once, flat, as a still picture.
 */
export function LessonField({ rows, className }: { rows: readonly FieldRow[]; className?: string }) {
  const paused = useMotionPaused();
  const canvas = useRef<HTMLCanvasElement>(null);
  const label = useRef<HTMLAnchorElement>(null);
  const mouse = useRef({ x: 0, y: 0 });
  const handle = useRef<LessonFieldHandle | null>(null);
  const [ready, setReady] = useState(false);
  const [refused, setRefused] = useState(false);
  const [software, setSoftware] = useState(false);
  const held = useHeroHeld();
  const [row, setRow] = useState<FieldRow | null>(null);
  const still = paused || held || software;

  useEffect(() => {
    const node = canvas.current;
    if (!node) return;
    let cancelled = false;
    const start = async () => {
      const { createLessonField } = await import("./lesson-field-scene");
      if (cancelled) return;
      const made = createLessonField(node, rows, () => {
        const style = getComputedStyle(node.parentElement ?? node);
        return { field: style.getPropertyValue("--primary").trim(), ink: style.getPropertyValue("--primary-foreground").trim() };
      });
      if (!made) {
        setRefused(true);
        return;
      }
      handle.current = made;
      setSoftware(made.software);
      setReady(true);
    };
    // After the first paint and the first idle moment, so the hero's text is never waiting on it.
    const idle = window.requestIdleCallback
      ? window.requestIdleCallback(() => void start(), { timeout: 1200 })
      : window.setTimeout(() => void start(), 300);
    const theme = new MutationObserver(() => handle.current?.recolor());
    theme.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
    return () => {
      cancelled = true;
      if (window.cancelIdleCallback) window.cancelIdleCallback(idle as number);
      else window.clearTimeout(idle as number);
      theme.disconnect();
      handle.current?.dispose();
      handle.current = null;
    };
  }, [rows]);

  // Run only while the field can be seen.
  useEffect(() => {
    const node = canvas.current;
    if (!node || !ready) return;
    let seen = true;
    // The hero is pinned while the next sheet slides over it, so after a screen
    // of scroll it is covered even though it still intersects.
    let covered = false;
    const sync = () => handle.current?.play(!still && seen && !covered && !document.hidden);
    const observer = new IntersectionObserver((entries) => {
      seen = entries.some((entry) => entry.isIntersecting);
      sync();
    });
    const onScroll = () => {
      const progress = Math.min(1, window.scrollY / Math.max(1, window.innerHeight));
      handle.current?.scroll(progress);
      if (covered === progress >= 1) return;
      covered = progress >= 1;
      sync();
    };
    observer.observe(node);
    onScroll();
    sync();
    document.addEventListener("visibilitychange", sync);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", sync);
      window.removeEventListener("scroll", onScroll);
    };
  }, [ready, still]);

  /** Keeps the name beside the mouse and inside the canvas. */
  const place = useCallback(() => {
    const tag = label.current;
    const box = canvas.current?.getBoundingClientRect();
    if (!tag || !box) return;
    const left = Math.min(mouse.current.x - box.left + 18, box.width - tag.offsetWidth - 16);
    tag.style.translate = `${left}px ${mouse.current.y - box.top + 18}px`;
  }, []);
  useLayoutEffect(place, [row, place]);

  // The mouse names the row under it, and a press opens it. The listeners are
  // on the section, so the canvas can stay behind the text.
  useEffect(() => {
    const node = canvas.current;
    const host = node?.closest<HTMLElement>("[data-field-host]");
    if (!node || !host || !ready) return;
    /** Text and buttons keep their own meaning. */
    const own = (event: Event) => Boolean((event.target as Element).closest("a, button, h1, p, .tilt"));
    const clear = () => {
      setRow(null);
      host.style.cursor = "";
    };
    const onMove = (event: PointerEvent) => {
      if (event.pointerType !== "mouse") return;
      mouse.current = { x: event.clientX, y: event.clientY };
      const box = node.getBoundingClientRect();
      const x = (event.clientX - box.left) / box.width;
      const found = handle.current?.point({ x, y: (event.clientY - box.top) / box.height }) ?? null;
      if (!found || found.head || own(event) || x < 0.4) return clear();
      setRow(found);
      host.style.cursor = "pointer";
      place();
    };
    const onLeave = () => {
      handle.current?.point(null);
      clear();
    };
    const onClick = (event: MouseEvent) => {
      if (!own(event)) label.current?.click();
    };
    host.addEventListener("pointermove", onMove);
    host.addEventListener("pointerleave", onLeave);
    host.addEventListener("click", onClick);
    return () => {
      host.removeEventListener("pointermove", onMove);
      host.removeEventListener("pointerleave", onLeave);
      host.removeEventListener("click", onClick);
      host.style.cursor = "";
    };
  }, [ready, place]);

  return (
    <div className={cn("lesson-field", className)} data-ready={ready}>
      <canvas ref={canvas} aria-hidden="true" data-testid="home-field" />
      {refused ? (
        <div className="lesson-field-still" aria-hidden="true">
          {rows.map((line) => (
            <span key={line.href + line.title} data-head={line.head} style={{ inlineSize: `${Math.min(100, 12 + line.title.length * 2.4)}%` }} />
          ))}
        </div>
      ) : null}
      {row ? (
        <Link ref={label} href={row.href} prefetch={false} tabIndex={-1} aria-hidden="true" className="lesson-field-label">
          {row.title}
        </Link>
      ) : null}
      {ready ? <p className="lesson-field-hint">Each line is a lesson. Point at one to read its name, press to open it.</p> : null}
      {ready && !paused && !software ? (
        <button
          type="button"
          aria-pressed={held}
          aria-label="Pause the first screen"
          onClick={() => setHeroHeld(!held)}
          className="lesson-field-pause"
        >
          {held ? <Play size={16} aria-hidden="true" /> : <Pause size={16} aria-hidden="true" />}
        </button>
      ) : null}
    </div>
  );
}
