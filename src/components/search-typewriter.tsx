"use client";

import { useEffect, useRef, useState } from "react";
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
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (
        (e.key === "/" || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k")) &&
        !["INPUT", "TEXTAREA"].includes((e.target as HTMLElement)?.tagName)
      ) {
        e.preventDefault();
        inputRef.current?.focus();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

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
          className="pointer-events-none absolute left-2.5 text-muted-fg/80 dark:text-zinc-300 transition-colors"
        />
        <input
          ref={inputRef}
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
            "h-8.5 w-36 pl-8 pr-8 text-base md:text-xs rounded-xl lg:w-40 xl:w-48 2xl:w-56",
            "bg-bg-subtle/70 border-border/70 placeholder:text-muted-fg/75",
            "dark:bg-white/[0.08] dark:hover:bg-white/[0.12] dark:border-white/20 dark:hover:border-white/35 dark:text-zinc-100 dark:placeholder:text-zinc-400",
            "focus:bg-card dark:focus:bg-white/[0.12] focus:border-primary focus:ring-2 focus:ring-primary/25 transition-all shadow-xs",
          )}
          data-testid="input-search"
        />
        <kbd
          className="pointer-events-none absolute right-2.5 hidden xl:inline-flex items-center px-1.5 py-0.5 text-[10px] font-mono font-medium text-muted-fg/80 dark:text-zinc-400 bg-black/5 dark:bg-white/10 rounded border border-border/80 dark:border-white/15"
          aria-hidden="true"
        >
          /
        </kbd>
      </div>
    </form>
  );
}
