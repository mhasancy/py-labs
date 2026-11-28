"use client";

import { useState } from "react";
import { Minus, Plus, Rotate3d } from "lucide-react";

const turns = Math.PI * 2;

// Project rings around the circular spine of a torus onto the plotting plane.
function ringTransform(angle: number, tilt: number) {
  const x = Math.cos(angle);
  const y = Math.sin(angle) * Math.sin(tilt);
  return `matrix(${[x, y, 0, Math.cos(tilt), 99 * x, 99 * y].map(n => n.toFixed(4)).join(" ")})`;
}

export function CurveInstrument() {
  const [rings, setRings] = useState(64);
  const [angle, setAngle] = useState(1);
  const tilt = [0.12, 0.48, 0.85, 1.25][angle];
  return (
    <section aria-label="Interactive ring plot" className="plot-instrument">
      <header className="flex items-center justify-between border-b border-border px-4 py-3 font-mono text-xs">
        <span>orbit.py</span><span className="text-muted-foreground">Curve study</span>
      </header>
      <div className="plot-plane">
        <svg viewBox="-180 -135 360 270" role="img" aria-label={`Torus drawn with ${rings} rings at tilt ${tilt} radians`}>
          <g transform="rotate(-23)" fill="none" stroke="currentColor" strokeWidth=".9">
            {Array.from({ length: rings }, (_, i) => <circle key={i} r={47} vectorEffect="non-scaling-stroke" transform={ringTransform(turns * i / rings, tilt)} />)}
          </g>
        </svg>
      </div>
      <div className="border-t border-border bg-muted px-4 py-3 font-mono text-code">
        <span className="text-syn-keyword">for</span> ring <span className="text-syn-keyword">in</span> range(<span className="text-syn-number">{rings}</span>):<br />
        &nbsp;&nbsp;&nbsp;&nbsp;draw_ring(ring, tilt=<span className="text-syn-number">{tilt}</span>)
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border px-4 py-2">
        <div className="flex items-center gap-2"><span className="font-mono text-xs">Rings</span>
          <button className="plot-control" aria-label="Fewer rings" disabled={rings <= 16} onClick={() => setRings(rings - 8)}><Minus size={16} /></button>
          <output className="font-mono tabular-nums">{rings}</output>
          <button className="plot-control" aria-label="More rings" disabled={rings >= 96} onClick={() => setRings(rings + 8)}><Plus size={16} /></button>
        </div>
        <button className="plot-control gap-2 px-3" onClick={() => setAngle((angle + 1) % 4)}><Rotate3d size={16} /> Tilt</button>
      </div>
    </section>
  );
}
