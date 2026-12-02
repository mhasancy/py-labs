"use client";

import { useEffect, useRef } from "react";
import { useMotionPaused } from "@/components/motion";

type Bar = { x: number; y: number; width: number };

/**
 * The name at the foot of the page, written in lines of code: the letters are
 * cut into rows, each row a few bars. They draw from the left when the footer
 * comes into view and part around the mouse. A 2D canvas that only runs while
 * something moves; the text under it stays for browsers that do not draw it.
 */
export function WordmarkLines({ text }: { text: string }) {
  const paused = useMotionPaused();
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const node = canvas.current;
    const host = node?.parentElement;
    const context = node?.getContext("2d");
    if (!node || !host || !context) return;

    let bars: Bar[] = [];
    let step = 8;
    let width = 0;
    let height = 0;
    let started = paused ? -Infinity : 0;
    let frame = 0;
    const mouse = { x: 0, y: 0, on: 0, goal: 0 };

    const build = () => {
      const box = host.getBoundingClientRect();
      if (!box.width || !box.height) return;
      width = box.width;
      height = box.height;
      step = Math.max(5, width / 130);
      const ratio = Math.min(2, window.devicePixelRatio || 1);
      node.width = Math.round(width * ratio);
      node.height = Math.round(height * ratio);
      context.setTransform(ratio, 0, 0, ratio, 0, 0);

      const probe = document.createElement("canvas");
      probe.width = Math.ceil(width);
      probe.height = Math.ceil(height);
      const ink = probe.getContext("2d", { willReadFrequently: true });
      const style = getComputedStyle(host.querySelector("span") ?? host);
      if (!ink) return;
      ink.font = `900 ${style.fontSize} ${style.fontFamily}`;
      ink.letterSpacing = style.letterSpacing === "normal" ? "0px" : style.letterSpacing;
      ink.textBaseline = "alphabetic";
      ink.fillText(text, 0, Number.parseFloat(style.fontSize) * 0.79);
      const data = ink.getImageData(0, 0, probe.width, probe.height).data;
      bars = [];
      for (let y = step / 2; y < height; y += step) {
        const row = Math.floor(y) * probe.width;
        let from = -1;
        for (let x = 0; x <= probe.width; x++) {
          const on = x < probe.width && data[(row + x) * 4 + 3] > 120;
          if (on && from < 0) from = x;
          if (!on && from >= 0) {
            if (x - from > 2) bars.push({ x: from, y: y - step * 0.31, width: x - from });
            from = -1;
          }
        }
      }
      host.dataset.live = "true";
    };

    const draw = (now: number) => {
      frame = 0;
      context.clearRect(0, 0, width, height);
      context.fillStyle = getComputedStyle(host).getPropertyValue("--primary").trim();
      mouse.on += (mouse.goal - mouse.on) * 0.14;
      const age = now - started;
      const reach = width * 0.1;
      for (const bar of bars) {
        const t = Math.min(1, Math.max(0, (age - (bar.y / height) * 380 - (bar.x / width) * 620) / 480));
        if (t === 0) continue;
        const drawn = 1 - (1 - t) ** 4;
        const dx = bar.x + bar.width / 2 - mouse.x;
        const dy = bar.y - mouse.y;
        const pull = Math.exp(-(dx * dx + dy * dy) / (2 * reach * reach)) * mouse.on;
        const shift = Math.sign(dx || 1) * pull * width * 0.022;
        context.fillRect(bar.x + shift, bar.y, Math.max(1, bar.width * drawn * (1 - pull * 0.6)), step * 0.62);
      }
      const moving = age < 1800 || Math.abs(mouse.goal - mouse.on) > 0.004 || mouse.goal > 0;
      if (moving && Number.isFinite(started)) frame = requestAnimationFrame(draw);
    };
    const kick = () => {
      if (!frame) frame = requestAnimationFrame(draw);
    };

    let seen = paused;
    const observer = new IntersectionObserver(
      (entries) => {
        if (seen || !entries.some((entry) => entry.isIntersecting)) return;
        seen = true;
        started = performance.now();
        kick();
      },
      { threshold: 0.25 },
    );
    const resize = new ResizeObserver(() => {
      build();
      if (seen) kick();
    });
    const theme = new MutationObserver(() => {
      if (seen) kick();
    });
    const onMove = (event: PointerEvent) => {
      if (paused || event.pointerType !== "mouse") return;
      const box = host.getBoundingClientRect();
      mouse.x = event.clientX - box.left;
      mouse.y = event.clientY - box.top;
      mouse.goal = 1;
      kick();
    };
    const onLeave = () => {
      mouse.goal = 0;
      kick();
    };
    void document.fonts.ready.then(() => {
      build();
      if (seen) kick();
    });
    observer.observe(host);
    resize.observe(host);
    theme.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
    host.addEventListener("pointermove", onMove);
    host.addEventListener("pointerleave", onLeave);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      resize.disconnect();
      theme.disconnect();
      host.removeEventListener("pointermove", onMove);
      host.removeEventListener("pointerleave", onLeave);
      delete host.dataset.live;
    };
  }, [paused, text]);

  return <canvas ref={canvas} aria-hidden="true" />;
}
