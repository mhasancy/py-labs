"use client";

/**
 * The one stepper every lesson activity uses, styled like "Watch it run": a
 * status line on the left ("Example 2 of 3: Fast maths"), Back and Next on
 * the right, and a progress bar under them. `Stepper` is controlled, for
 * activities that hold one state and swap what it points at (the robot's
 * level, the turtle's shape). `Deck` wraps it, inside one card frame, for a
 * list of slides shown one at a time. Every card stays in the HTML and keeps its layout (stacked in
 * one grid cell, the others `invisible`), so editors inside measure
 * correctly, state survives switching, and the deck height does not jump.
 */
import { useState, type ReactNode } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { Button, Progress } from "@/components/ui";

export function Stepper({
  index,
  count,
  noun,
  title,
  aside,
  pill = true,
  onChange,
  disabled = false,
}: {
  index: number;
  count: number;
  /** What one step is called: "Level" reads "Level 2 of 3". */
  noun: string;
  /** Optional name of the current step, shown after the counter. */
  title?: ReactNode;
  /** Optional content on the status line, between the counter and the buttons. */
  aside?: ReactNode;
  /** Shows the counter as a capsule (default); false gives plain "Noun 1 of 3: title". */
  pill?: boolean;
  onChange: (index: number) => void;
  /** Locks both buttons, for example while the robot is moving. */
  disabled?: boolean;
}) {
  const go = (next: number) => onChange(Math.max(0, Math.min(count - 1, next)));
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm font-semibold text-foreground" aria-live="polite" data-testid="deck-counter">
          <span className={pill ? "rounded-full border border-primary-border bg-primary-subtle px-2.5 py-0.5 text-xs text-primary-text" : "text-primary-text"}>
            {noun} {index + 1} of {count}
          </span>
          {title ? pill ? <span className="ml-2">{title}</span> : <span>: {title}</span> : null}
        </p>
        {aside ? <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">{aside}</div> : null}
        <div className="flex gap-2">
          <Button type="button" variant="outline" size="sm" onClick={() => go(index - 1)} disabled={disabled || index === 0}>
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" /> Back
          </Button>
          <Button type="button" size="sm" onClick={() => go(index + 1)} disabled={disabled || index === count - 1} data-testid="deck-next">
            Next <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Button>
        </div>
      </div>
      <Progress value={((index + 1) / count) * 100} label={`${noun} ${index + 1} of ${count}`} />
    </div>
  );
}

/** The one card frame every deck sits in, matching the other lesson activities (stepper inside, not above). */
const FRAME = "space-y-5 rounded-2xl border border-border bg-card p-5 shadow-card sm:p-6";

export function Deck({
  items,
  label,
  noun = "Card",
  titles,
  footer,
  onIndexChange,
}: {
  /** Slide contents without card chrome: the deck draws the frame. */
  items: ReactNode[];
  /** Names the deck for assistive technology, such as "Worked examples". */
  label: string;
  /** What one card is called in the counter: "Example 2 of 3". */
  noun?: string;
  /** Optional per-card names shown after the counter. */
  titles?: ReactNode[];
  /** Optional line inside the frame under the slides, such as a running score. */
  footer?: ReactNode;
  onIndexChange?: (index: number) => void;
}) {
  const [index, setIndex] = useState(0);
  if (items.length <= 1)
    return (
      <div className={FRAME}>
        {items}
        {footer}
      </div>
    );
  const go = (next: number) => {
    setIndex(next);
    onIndexChange?.(next);
  };

  return (
    <div role="group" aria-roledescription="carousel" aria-label={label} className={FRAME}>
      <Stepper index={index} count={items.length} noun={noun} title={titles?.[index]} onChange={go} />
      <div className="grid">
        {items.map((item, at) => (
          <div
            key={at}
            role="group"
            aria-roledescription="slide"
            aria-label={`${noun} ${at + 1} of ${items.length}`}
            aria-hidden={at === index ? undefined : true}
            className={`col-start-1 row-start-1 ${at === index ? "visible" : "invisible"}`}
          >
            {item}
          </div>
        ))}
      </div>
      {footer}
    </div>
  );
}
