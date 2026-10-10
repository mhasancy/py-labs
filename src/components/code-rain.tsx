"use client";

/**
 * Interactive Matrix-style Python digital code rain canvas.
 *
 * Renders falling streams of Python syntax and symbols.
 * Features real-time mouse interaction:
 *  1. Cursor Spotlight & Decode: Characters within mouse radius glow bright neon
 *     and rapidly scramble into Python keywords/operators.
 *  2. Ripple Flow: Cursor movement creates an energized ripple acceleration in falling streams.
 *  3. Seamless ambient flow when idle.
 */

import { useEffect, useRef } from "react";

const CHARS =
  "def class import from for while if return yield try except lambda print range len 0123456789{}[]():=>+-*__init__ self async await";

export function CodeRain({ className = "" }: { className?: string }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const prefersReducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    if (prefersReducedMotion) return;

    let animationFrameId: number;
    let width = (canvas.width = canvas.parentElement?.offsetWidth || 800);
    let height = (canvas.height = canvas.parentElement?.offsetHeight || 400);

    const fontSize = 18;
    let columns = Math.floor(width / fontSize);
    let drops: number[] = Array.from({ length: columns }, () =>
      Math.floor(Math.random() * -50),
    );
    let dropSpeeds: number[] = Array.from(
      { length: columns },
      () => 0.35 + Math.random() * 0.4,
    );

    // Mouse tracking
    const mouse = { x: -1000, y: -1000, active: false };

    const handlePointerMove = (e: MouseEvent) => {
      const rect = canvas.getBoundingClientRect();
      mouse.x = e.clientX - rect.left;
      mouse.y = e.clientY - rect.top;
      mouse.active = true;
    };

    const handlePointerLeave = () => {
      mouse.active = false;
      mouse.x = -1000;
      mouse.y = -1000;
    };

    const parent = canvas.parentElement;
    if (parent) {
      parent.addEventListener("mousemove", handlePointerMove);
      parent.addEventListener("mouseleave", handlePointerLeave);
    }

    const handleResize = () => {
      if (!canvas || !canvas.parentElement) return;
      width = canvas.width = canvas.parentElement.offsetWidth;
      height = canvas.height = canvas.parentElement.offsetHeight;
      columns = Math.floor(width / fontSize);
      drops = Array.from({ length: columns }, () =>
        Math.floor(Math.random() * -50),
      );
      dropSpeeds = Array.from(
        { length: columns },
        () => 0.35 + Math.random() * 0.4,
      );
    };

    window.addEventListener("resize", handleResize);

    // Colours come from the theme palette, read per frame so a flavour switch applies live.
    const rootStyle = getComputedStyle(document.documentElement);
    const palette = (name: string) => rootStyle.getPropertyValue(`--${name}`).trim();

    let lastTime = 0;
    const fps = 18;
    const interval = 1000 / fps;

    const render = (currentTime: number) => {
      animationFrameId = requestAnimationFrame(render);

      const delta = currentTime - lastTime;
      if (delta < interval) return;
      lastTime = currentTime - (delta % interval);

      const green = palette("success");
      const cyan = palette("primary");

      // Translucent fade over previous frame
      ctx.globalAlpha = 0.18;
      ctx.fillStyle = palette("background");
      ctx.fillRect(0, 0, width, height);
      ctx.globalAlpha = 1;

      ctx.font = `600 ${fontSize}px var(--font-mono, monospace)`;

      for (let i = 0; i < drops.length; i++) {
        const x = i * fontSize;
        const y = drops[i] * fontSize;

        // Calculate distance from mouse
        const dx = x - mouse.x;
        const dy = y - mouse.y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        const isNearMouse = mouse.active && dist < 95;

        // Pick character (scramble rapidly if near mouse)
        const char = CHARS[Math.floor(Math.random() * CHARS.length)];

        if (isNearMouse) {
          // Interactive Neon Spotlight mode
          ctx.fillStyle = green;
          ctx.shadowColor = green;
          ctx.shadowBlur = 10;
          ctx.fillText(char, x, y);
          ctx.shadowBlur = 0;

          // Accelerate drops near cursor
          drops[i] += 0.9;
        } else {
          // Regular stream rendering
          if (Math.random() > 0.85) {
            // Bright stream head
            ctx.fillStyle = cyan;
          } else {
            // Fainter body
            ctx.globalAlpha = 0.5;
            ctx.fillStyle = cyan;
          }
          ctx.fillText(char, x, y);
          ctx.globalAlpha = 1;

          if (Math.random() > 0.3) {
            drops[i] += dropSpeeds[i];
          }
        }

        // Reset drop when past bottom
        if (y > height && Math.random() > 0.98) {
          drops[i] = 0;
        }
      }
    };

    animationFrameId = requestAnimationFrame(render);

    return () => {
      window.removeEventListener("resize", handleResize);
      if (parent) {
        parent.removeEventListener("mousemove", handlePointerMove);
        parent.removeEventListener("mouseleave", handlePointerLeave);
      }
      cancelAnimationFrame(animationFrameId);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className={`pointer-events-none absolute inset-0 size-full ${className}`}
      style={{ opacity: 0.95 }}
      aria-hidden="true"
    />
  );
}
