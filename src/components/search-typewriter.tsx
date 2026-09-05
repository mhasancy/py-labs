"use client";

import { useEffect, useState } from "react";
import { Search } from "lucide-react";
import { cn } from "@/lib/utils";
import { inputClass } from "./ui";

const SEARCH_SUGGESTIONS = [
  "list comprehension",
  "dictionaries",
  "for loops & range",
  "def functions",
  "try / except",
  "classes & objects",
  "string methods",
  "lambda functions",
  "lessons & methods",
];

export function SearchTypewriter() {
  const [suggestionIndex, setSuggestionIndex] = useState(0);
  const [displayedText, setDisplayedText] = useState("");
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    const currentSuggestion = SEARCH_SUGGESTIONS[suggestionIndex];
    let timeout: NodeJS.Timeout;

    if (!isDeleting && displayedText === currentSuggestion) {
      // Pause realistically after completing the phrase so the user can read it
      timeout = setTimeout(() => setIsDeleting(true), 2600);
    } else if (isDeleting && displayedText === "") {
      // Pause briefly before starting the next phrase
      timeout = setTimeout(() => {
        setIsDeleting(false);
        setSuggestionIndex((prev) => (prev + 1) % SEARCH_SUGGESTIONS.length);
      }, 450);
    } else {
      // Slow and realistic typing speed with natural human jitter
      const speed = isDeleting ? 35 : 95 + Math.random() * 45;
      timeout = setTimeout(() => {
        setDisplayedText((prev) =>
          isDeleting
            ? currentSuggestion.substring(0, prev.length - 1)
            : currentSuggestion.substring(0, prev.length + 1),
        );
      }, speed);
    }

    return () => clearTimeout(timeout);
  }, [displayedText, isDeleting, suggestionIndex]);

  return (
    <form action="/search" className="relative hidden md:block">
      <div className="relative flex items-center">
        <Search
          size={14}
          className="pointer-events-none absolute left-2.5 text-muted-fg/80 transition-colors"
        />
        <input
          name="q"
          type="search"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          value={undefined}
          defaultValue={undefined}
          placeholder={displayedText}
          aria-label="Search the course"
          className={cn(
            inputClass,
            "h-8.5 w-36 lg:w-40 xl:w-48 2xl:w-56 pl-8 pr-3 text-xs rounded-xl bg-bg-subtle/70 border-border/70 focus:bg-card focus:border-primary/60 transition-all placeholder:text-muted-fg/75",
          )}
          data-testid="input-search"
        />
      </div>
    </form>
  );
}
