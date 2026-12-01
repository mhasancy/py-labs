"use client";

import { useEffect, useRef } from "react";
import { Search } from "lucide-react";
import { cn } from "@/lib/utils";
import { inputClass } from "./ui";

/**
 * The header search field. A plain form, so it works before hydration; the
 * island only adds the "/" and Ctrl K shortcuts. The placeholder stays still:
 * it names what can be searched and never types at the reader.
 */
export function SearchTypewriter() {
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (
        (event.key === "/" || ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k")) &&
        !["INPUT", "TEXTAREA"].includes((event.target as HTMLElement)?.tagName)
      ) {
        event.preventDefault();
        inputRef.current?.focus();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  return (
    <form action="/search" className="relative hidden md:block">
      <div className="relative flex items-center">
        <Search size={15} aria-hidden="true" className="pointer-events-none absolute left-3 text-muted-foreground" />
        <input
          ref={inputRef}
          name="q"
          type="search"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          placeholder="Search lessons"
          aria-label="Search the course"
          className={cn(inputClass, "h-9 w-48 bg-transparent pr-affix pl-affix text-sm pointer-fine:h-9 2xl:w-60")}
          data-testid="input-search"
        />
        <kbd
          className="pointer-events-none absolute right-2 inline-flex size-5 items-center justify-center rounded-sm border border-border font-mono text-xs text-muted-foreground"
          aria-hidden="true"
        >
          /
        </kbd>
      </div>
    </form>
  );
}
