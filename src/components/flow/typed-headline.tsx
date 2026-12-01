"use client";

import { useEffect, useState, type CSSProperties } from "react";
import { useMotionPaused } from "@/components/motion";
import { useHeroHeld } from "./hero-hold";

/** Four letters at most, so a new word never changes where the line breaks. */
const WORDS = ["line", "loop", "idea", "test", "bug"] as const;
const FIRST_SWAP_MS = 3400;
const HOLD_MS = 2100;
const TYPE_MS = 110;
const DELETE_MS = 65;

/** One span a character; CSS shows them in order, so the first paint already types. */
const typed = (text: string, start: number) =>
  Array.from(text).map((char, index) => (
    <span key={index} className="tc" style={{ "--i": start + index } as CSSProperties}>
      {char}
    </span>
  ));

/**
 * The Home headline types itself once on load (CSS, no JavaScript), then one
 * word of it is deleted and retyped: one line, loop, idea, test, bug at a time.
 * Its accessible name never changes. Reduced or paused motion shows the
 * headline as written; the hero's pause button stops the swapping.
 */
export function TypedHeadline({ id }: { id: string }) {
  const paused = useMotionPaused();
  const held = useHeroHeld();
  /** null until the first swap: the word is then still the one that was typed on load. */
  const [word, setWord] = useState<string | null>(null);
  const live = !paused && !held;

  useEffect(() => {
    if (!live) return;
    let at = 0;
    let text: string = WORDS[0];
    let deleting = true;
    let timer = window.setTimeout(function step() {
      let wait: number;
      if (deleting) {
        text = text.slice(0, -1);
        deleting = text.length > 0;
        if (!deleting) at = (at + 1) % WORDS.length;
        wait = deleting ? DELETE_MS : TYPE_MS * 2;
      } else {
        text = WORDS[at].slice(0, text.length + 1);
        deleting = text.length === WORDS[at].length;
        wait = deleting ? HOLD_MS : TYPE_MS;
      }
      setWord(text);
      timer = window.setTimeout(step, wait);
    }, FIRST_SWAP_MS);
    return () => {
      window.clearTimeout(timer);
      // Stopped halfway through a word: rest on the headline as written.
      setWord(null);
    };
  }, [live]);

  const swapping = word !== null;
  return (
    <h1 id={id} aria-label="Python, one line at a time" className="text-display" data-settled={swapping || undefined}>
      <span className="typed-line">{typed("Python, one", 0)}</span>{" "}
      <span className="typed-line">
        {swapping ? <span>{word}</span> : typed("line", 11)}
        {swapping ? <span className="caret" aria-hidden="true" /> : null}
        {typed(" at a time", 15)}
        {swapping ? null : <span className="caret caret-late" aria-hidden="true" />}
      </span>
    </h1>
  );
}
