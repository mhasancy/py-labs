"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui";

const ITEMS = "details[data-interview-item]";

/**
 * Practice mode for the interview questions page: one button closes every
 * answer under `#interview-list`, so a learner can say the answer before
 * opening it, and opens them all again. The answers stay in the page for
 * search engines and readers without script; this only toggles <details>.
 */
export function InterviewPractice({ total }: { total: number }) {
  const [hidden, setHidden] = useState(false);
  const [opened, setOpened] = useState(0);

  useEffect(() => {
    const list = document.getElementById("interview-list");
    if (!list) return;
    // One capturing listener counts the open answers, not one per item.
    const count = () => setOpened(list.querySelectorAll(`${ITEMS}[open]`).length);
    list.addEventListener("toggle", count, true);
    return () => list.removeEventListener("toggle", count, true);
  }, []);

  function setAll(open: boolean) {
    const list = document.getElementById("interview-list");
    if (!list) return;
    for (const item of list.querySelectorAll<HTMLDetailsElement>(ITEMS)) item.open = open;
    setHidden(!open);
  }

  return (
    <div className="flex flex-col gap-3 border-y border-border py-3 sm:flex-row sm:items-center sm:justify-between" data-testid="interview-practice">
      <p className="text-base text-muted-foreground" aria-live="polite">
        {hidden
          ? `Practice mode: ${opened} of ${total} answers open. Say each answer, then open it to check.`
          : "Want to test yourself? Hide the answers and open each one after you say it."}
      </p>
      <Button
        type="button"
        variant={hidden ? "outline" : "primary"}
        className="shrink-0"
        onClick={() => setAll(hidden)}
        aria-pressed={hidden}
        data-testid="button-interview-practice"
      >
        {hidden ? "Show all answers" : "Hide the answers"}
      </Button>
    </div>
  );
}
