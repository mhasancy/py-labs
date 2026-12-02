"use client";

import { useEffect, useState } from "react";
import { useMotionPaused } from "@/components/motion";
import { useHeroHeld } from "./hero-hold";

/** Four letters at most, so a new word never changes where the line breaks. */
const WORDS = ["line", "loop", "idea", "test", "bug"] as const;
const FIRST_SWAP_MS = 2400;
const HOLD_MS = 2200;

type Rotor = { at: number; previous: number | null; turn: number };
const REST: Rotor = { at: 0, previous: null, turn: 0 };

/**
 * The Home headline, "Python, one line at a time", with one word that turns
 * over: line, loop, idea, test, bug. The old word rises out as the new one
 * rises in (CSS, `word-rotor`). Its accessible name never changes. Reduced or
 * paused motion shows the headline as written; the hero's pause button stops
 * the turning.
 */
export function RotatingHeadline({ id }: { id: string }) {
  const paused = useMotionPaused();
  const held = useHeroHeld();
  const [rotor, setRotor] = useState<Rotor>(REST);
  const live = !paused && !held;

  useEffect(() => {
    if (!live) return;
    const turn = () => setRotor(({ at, turn }) => ({ at: (at + 1) % WORDS.length, previous: at, turn: turn + 1 }));
    let interval = 0;
    const first = window.setTimeout(() => {
      turn();
      interval = window.setInterval(turn, HOLD_MS);
    }, FIRST_SWAP_MS);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(interval);
      // Stopped: rest on the headline as written.
      setRotor(REST);
    };
  }, [live]);

  const { at, previous, turn } = rotor;
  return (
    <h1 id={id} aria-label="Python, one line at a time" className="text-hero">
      <span className="block">Python, one</span>{" "}
      <span className="block">
        <span className="word-rotor">
          {previous !== null ? (
            <span
              key={`out-${turn}`}
              className="word-out"
              aria-hidden="true"
              onAnimationEnd={() => setRotor((current) => (current.turn === turn ? { ...current, previous: null } : current))}
            >
              {WORDS[previous]}
            </span>
          ) : null}
          <span key={`in-${turn}`} className={turn > 0 ? "word-in" : undefined}>
            {WORDS[at]}
          </span>
        </span>{" "}
        at a time
      </span>
    </h1>
  );
}
