"use client";

/**
 * Interactive glyph field for the landing hero.
 *
 * A grid of small monospace characters. Soft patches of the grid drift in and out
 * of view, a few glyphs keep changing and the cursor lights up the glyphs it
 * passes. Each click triggers one effect picked at random from EFFECTS below.
 * Colours come from the theme tokens, read per frame so a flavour switch applies live.
 */

import { useEffect, useRef } from "react";
import { motionPaused } from "@/components/motion/preferences";

const GLYPHS = "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ";
const CELL_W = 10;
const CELL_H = 16;
// The 10x16 cell grid is designed for a 13px glyph (the text-code step). Glyph
// size comes from the canvas's computed style so it follows the reader's
// font-size setting, and the grid scales with it.
const FONT = 13;
const HOVER_R = 130;
const FX_MS = 1600;
const SPEED = 0.45; // px per ms, base travel speed of waves

const pick = () => GLYPHS[Math.floor(Math.random() * GLYPHS.length)];

/** What one effect knows about one cell. */
type P = {
  x: number; // cell position (px)
  y: number;
  dx: number; // cell minus click point
  dy: number;
  dist: number;
  ang: number; // angle from the click point
  age: number; // 0..1 over the effect's life
  fade: number; // 1 - age
  W: number; // field size (px)
  H: number;
  dir: number; // random 0 or 1, flips axis/direction
  seed: number; // random per click
  col: number;
  row: number;
};
/** What an effect writes: light 0..1, pixel offset, and whether to scramble the glyph. */
type Out = { lit: number; ox: number; oy: number; scr: number };

/** Triangular band: 1 on the line, 0 at `w` px away. */
const band = (d: number, w: number) => Math.max(0, 1 - Math.abs(d) / w);
const lift = (o: Out, v: number, scr = 0.2) => {
  if (v > o.lit) o.lit = v;
  if (v > 0.05) o.scr = Math.max(o.scr, scr);
};

const EFFECTS: ((p: P, o: Out) => void)[] = [
  // 1 ring: one expanding circle
  (p, o) => lift(o, band(p.dist - p.age * FX_MS * SPEED, 36) * p.fade),
  // 2 burst: a growing disc whose glyphs scramble
  (p, o) => p.dist < 60 + p.age * 160 && lift(o, p.fade * (1 - p.dist / 260), 0.35),
  // 3 pulse: everything near the click flashes together
  (p, o) => p.dist < 180 && lift(o, (1 - p.dist / 180) * p.fade * p.fade),
  // 4 push: glyphs shoved away from the click, springing back
  (p, o) => {
    if (p.dist >= 200 || !p.dist) return;
    const k = (1 - p.dist / 200) * 26 * p.fade * p.fade;
    o.ox += (p.dx / p.dist) * k;
    o.oy += (p.dy / p.dist) * k;
    lift(o, (1 - p.dist / 200) * p.fade, 0);
  },
  // 5 sweep: a bright line crossing the field, horizontal or vertical
  (p, o) => lift(o, band((p.dir ? p.dy : p.dx) - p.age * FX_MS * SPEED * 1.6, 40) * Math.min(1, p.fade * 1.5)),
  // 6 double ring: two circles a beat apart
  (p, o) => {
    const r = p.age * FX_MS * SPEED;
    lift(o, Math.max(band(p.dist - r, 30), band(p.dist - r * 0.6, 30)) * p.fade);
  },
  // 7 spiral: two arms rotating around the click
  (p, o) => {
    const a = Math.sin(2 * (p.ang + p.dist * 0.02 - p.age * 9));
    if (p.dist < 60 + p.age * 420) lift(o, Math.max(0, a - 0.35) * p.fade * 1.2);
  },
  // 8 pull: glyphs sucked toward the click, then released
  (p, o) => {
    if (p.dist >= 220 || !p.dist) return;
    const k = -(1 - p.dist / 220) * 22 * Math.sin(p.age * Math.PI);
    o.ox += (p.dx / p.dist) * k;
    o.oy += (p.dy / p.dist) * k;
    lift(o, (1 - p.dist / 220) * Math.sin(p.age * Math.PI) * 0.8, 0.1);
  },
  // 9 swirl: glyphs twist around the click
  (p, o) => {
    if (p.dist >= 240) return;
    const a = (1 - p.dist / 240) * 1.6 * Math.sin(p.age * Math.PI);
    o.ox += p.dx * (Math.cos(a) - 1) - p.dy * Math.sin(a);
    o.oy += p.dx * Math.sin(a) + p.dy * (Math.cos(a) - 1);
    lift(o, (1 - p.dist / 240) * p.fade * 0.8, 0);
  },
  // 10 shockwave: a thick fast ring that also shoves glyphs
  (p, o) => {
    const m = band(p.dist - p.age * 1.3 * FX_MS * SPEED, 70);
    if (!m || !p.dist) return;
    o.ox += (p.dx / p.dist) * m * 14 * p.fade;
    o.oy += (p.dy / p.dist) * m * 14 * p.fade;
    lift(o, m * p.fade, 0.1);
  },
  // 11 cross: the click's row and column light up and spread
  (p, o) => {
    const w = 18 + p.age * 60;
    lift(o, Math.max(band(p.dx, w), band(p.dy, w)) * p.fade);
  },
  // 12 diagonal sweep
  (p, o) => lift(o, band(p.dx + p.dy - (p.dir ? 1 : -1) * p.age * FX_MS * SPEED * 2, 50) * Math.min(1, p.fade * 1.5)),
  // 13 checker: alternating cells flash, then swap
  (p, o) => {
    const on = (p.col + p.row + Math.floor(p.age * 6)) % 2 === 0;
    if (on && p.dist < 100 + p.age * 300) lift(o, p.fade * 0.9, 0.1);
  },
  // 14 rain: columns light and fall from the top
  (p, o) => {
    const head = ((p.age * 1.6 + ((p.col * 0.618 + p.seed) % 1)) % 1) * (p.H + 200) - 100;
    lift(o, band(p.y - head, 90) * Math.min(1, p.fade * 1.4), 0.3);
  },
  // 15 wave: a sine ripple lifts glyphs vertically
  (p, o) => {
    if (p.dist > 150 + p.age * FX_MS * SPEED) return;
    o.oy += Math.sin(p.dist * 0.05 - p.age * 18) * 9 * p.fade;
    lift(o, p.fade * 0.5, 0);
  },
  // 16 stripes: alternating rows flash outward from the click row
  (p, o) => {
    if (Math.floor(p.row + p.age * 12) % 2 === 0 && Math.abs(p.dy) < 40 + p.age * 400) lift(o, p.fade * 0.8, 0.1);
  },
  // 17 spotlight: a big disc that contracts onto the click
  (p, o) => p.dist < 320 * (1 - p.age) + 24 && lift(o, p.fade * 0.85, 0.05),
  // 18 sparkle: random glyphs around the click blink
  (p, o) => {
    if (p.dist < 260 && Math.random() < 0.06 * p.fade) lift(o, 1, 1);
  },
  // 19 implode: a ring that closes in on the click
  (p, o) => lift(o, band(p.dist - (1 - p.age) * FX_MS * SPEED * 1.1, 36) * Math.min(1, p.age * 4)),
  // 20 jitter: glyphs shake in place
  (p, o) => {
    if (p.dist >= 200) return;
    const k = (1 - p.dist / 200) * 7 * p.fade;
    o.ox += (Math.random() - 0.5) * k * 2;
    o.oy += (Math.random() - 0.5) * k * 2;
    lift(o, (1 - p.dist / 200) * p.fade * 0.7, 0.3);
  },
  // 21 rows: the click's row sweeps both ways, row by row
  (p, o) => lift(o, band(Math.abs(p.dy) - p.age * FX_MS * SPEED * 1.2, 22) * p.fade),
  // 22 bloom: petals around the click
  (p, o) => {
    const petal = Math.abs(Math.cos(3 * (p.ang + p.age * 2)));
    if (p.dist < 40 + p.age * 340) lift(o, petal * p.fade * (1 - p.dist / 380), 0.15);
  },
  // 23 scanline: a full-height bar sweeps across the whole field
  (p, o) => lift(o, band(p.x - (p.dir ? 1 - p.age : p.age) * p.W, 45) * 0.9, 0.2),
  // 24 ripples: three rings, each a little behind the last
  (p, o) => {
    const r = p.age * FX_MS * SPEED;
    lift(o, Math.max(band(p.dist - r, 24), band(p.dist - r * 0.75, 24), band(p.dist - r * 0.5, 24)) * p.fade);
  },
];

type Fx = { kind: number; x: number; y: number; t0: number; dir: number; seed: number };

export function GlyphField({ className = "" }: { className?: string }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const parent = canvas?.parentElement;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !parent || !ctx) return;
    // Reduced or paused motion (the footer's "Pause motion") draws the field once.
    const still = motionPaused();

    let cols = 0;
    let rows = 0;
    let cellW = CELL_W;
    let cellH = CELL_H;
    let cells: string[] = [];
    let raf = 0;
    let last = 0;
    const mouse = { x: -1000, y: -1000 };
    const effects: Fx[] = [];
    const out: Out = { lit: 0, ox: 0, oy: 0, scr: 0 };
    const rootStyle = getComputedStyle(document.documentElement);
    const token = (name: string) => rootStyle.getPropertyValue(`--${name}`).trim();
    // Cached once and refreshed when <html> changes class or style: a theme flip
    // swaps the tokens, the A-/A+ control rewrites the font scale.
    let base = token("primary");
    let hot = token("highlight");

    const draw = (now: number) => {
      const W = cols * cellW;
      const H = rows * cellH;
      ctx.clearRect(0, 0, W, H);
      const p = { W, H } as P;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const x = c * cellW;
          const y = r * cellH;
          // Drifting soft patches: three slow waves summed, squashed to 0..1.
          const n =
            (Math.sin(c * 0.07 + now * 0.0004) +
              Math.sin(r * 0.1 - now * 0.0003) +
              Math.sin((c + r) * 0.045 + now * 0.00025)) /
            3;
          let alpha = Math.max(0, n * 1.3 - 0.1) ** 2 * 0.55;
          let color = base;

          const dm = Math.hypot(x - mouse.x, y - mouse.y);
          if (dm < HOVER_R) {
            const k = 1 - dm / HOVER_R;
            alpha = Math.max(alpha, k * 0.95);
            if (k > 0.35) color = hot;
          }

          out.lit = out.ox = out.oy = out.scr = 0;
          for (const fx of effects) {
            p.x = x;
            p.y = y;
            p.dx = x - fx.x;
            p.dy = y - fx.y;
            p.dist = Math.hypot(p.dx, p.dy);
            p.ang = Math.atan2(p.dy, p.dx);
            p.age = (now - fx.t0) / FX_MS;
            p.fade = 1 - p.age;
            p.dir = fx.dir;
            p.seed = fx.seed;
            p.col = c;
            p.row = r;
            EFFECTS[fx.kind](p, out);
          }
          if (out.lit > 0) {
            alpha = Math.max(alpha, out.lit);
            color = hot;
            if (Math.random() < out.scr) cells[r * cols + c] = pick();
          }
          if (alpha < 0.03) continue;
          ctx.globalAlpha = Math.min(alpha, 1);
          ctx.fillStyle = color;
          ctx.fillText(cells[r * cols + c], x + out.ox, y + out.oy);
        }
      }
      ctx.globalAlpha = 1;
    };

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const width = parent.offsetWidth;
      const height = parent.offsetHeight;
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      // text-code/font-mono resolve the glyph size and family through the computed
      // style, so the grid follows the reader's font scale. `var()` is not valid
      // inside ctx.font and would be silently ignored.
      const style = getComputedStyle(canvas);
      const size = parseFloat(style.fontSize) || FONT;
      const scale = size / FONT;
      cellW = CELL_W * scale;
      cellH = CELL_H * scale;
      cols = Math.ceil(width / cellW);
      rows = Math.ceil(height / cellH);
      cells = Array.from({ length: cols * rows }, pick);
      ctx.font = `500 ${size}px ${style.fontFamily || "monospace"}`;
      ctx.textBaseline = "top";
      draw(performance.now());
    };

    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      if (now - last < 33) return; // ~30 fps is plenty for a background
      last = now;
      while (effects.length && now - effects[0].t0 > FX_MS) effects.shift();
      for (let i = 0; i < cells.length * 0.004; i++) {
        cells[Math.floor(Math.random() * cells.length)] = pick();
      }
      draw(now);
    };

    const local = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      return { x: e.clientX - rect.left, y: e.clientY - rect.top };
    };
    const onMove = (e: PointerEvent) => Object.assign(mouse, local(e));
    const onLeave = () => {
      mouse.x = mouse.y = -1000;
    };
    // Each click triggers one effect picked at random, so no two clicks feel the same.
    // Cap concurrent effects so rapid clicking cannot stack the per-frame cost.
    const onDown = (e: PointerEvent) => {
      if (effects.length >= 4) effects.shift();
      effects.push({
        kind: Math.floor(Math.random() * EFFECTS.length),
        ...local(e),
        t0: performance.now(),
        dir: Math.random() < 0.5 ? 0 : 1,
        seed: Math.random(),
      });
    };

    resize();
    window.addEventListener("resize", resize);
    // The hero card changes size without a window resize (layout shifts, font
    // scale), so watch the element itself.
    const ro = new ResizeObserver(resize);
    ro.observe(parent);
    // A theme flip (class on <html>) or the A-/A+ font scale (style on <html>)
    // swaps the tokens and the computed font size without resizing the window.
    const onHtmlChange = () => {
      base = token("primary");
      hot = token("highlight");
      resize();
    };
    const themeObserver = new MutationObserver(onHtmlChange);
    themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ["class", "style"] });
    if (!still) {
      parent.addEventListener("pointermove", onMove);
      parent.addEventListener("pointerleave", onLeave);
      parent.addEventListener("pointerdown", onDown);
      raf = requestAnimationFrame(tick);
    }

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
      ro.disconnect();
      themeObserver.disconnect();
      parent.removeEventListener("pointermove", onMove);
      parent.removeEventListener("pointerleave", onLeave);
      parent.removeEventListener("pointerdown", onDown);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className={`pointer-events-none absolute inset-0 size-full font-mono text-code ${className}`}
      aria-hidden="true"
    />
  );
}
