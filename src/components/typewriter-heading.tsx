"use client";

import { useEffect, useState } from "react";

const PHRASES = [
  "reading a little\nand running a lot.",
  "running real Python\nin your browser.",
  "solving 290+\ncode challenges.",
  "building muscle memory\nfrom day one.",
  "writing clean,\nconfident code.",
];

export function TypewriterHeading() {
  const [phraseIndex, setPhraseIndex] = useState(0);
  const [displayedText, setDisplayedText] = useState("");
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    const currentPhrase = PHRASES[phraseIndex];
    let timeout: NodeJS.Timeout;

    if (!isDeleting && displayedText === currentPhrase) {
      timeout = setTimeout(() => setIsDeleting(true), 2500);
    } else if (isDeleting && displayedText === "") {
      // Advance to the next phrase after a short beat. The state updates are
      // deliberately deferred into the timer rather than run in the effect
      // body: a synchronous setState here would trigger a cascading render on
      // every phrase change (and the React compiler flags it as such).
      timeout = setTimeout(() => {
        setIsDeleting(false);
        setPhraseIndex((prev) => (prev + 1) % PHRASES.length);
      }, 350);
    } else {
      const speed = isDeleting ? 25 : 55 + Math.random() * 25;
      timeout = setTimeout(() => {
        setDisplayedText((prev) =>
          isDeleting
            ? currentPhrase.substring(0, prev.length - 1)
            : currentPhrase.substring(0, prev.length + 1),
        );
      }, speed);
    }

    return () => clearTimeout(timeout);
  }, [displayedText, isDeleting, phraseIndex]);

  return (
    <div className="mt-3 mb-2 h-[7.8rem] sm:h-[8.8rem] md:h-[9.2rem] flex flex-col justify-start">
      <h1 className="text-[1.85rem] leading-[1.15] font-extrabold tracking-tight sm:text-[2.5rem] md:text-[2.85rem]">
        <span className="block gradient-heading">Learn Python by</span>
        <span className="block text-primary-text font-mono text-[1.45rem] sm:text-[2rem] md:text-[2.25rem] tracking-tight font-semibold whitespace-pre-line break-normal leading-tight mt-1">
          {displayedText || "\u00A0"}
          <span className="inline-block w-2.5 h-[0.85em] bg-primary animate-pulse ml-1 align-baseline shadow-[0_0_8px_var(--primary)]" />
        </span>
      </h1>
    </div>
  );
}
