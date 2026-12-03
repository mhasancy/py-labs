"use client";

import { useEffect, useRef } from "react";
import { Search } from "lucide-react";
import { inputClass } from "@/components/ui";
import { cn } from "@/lib/utils";

export function HeaderSearch() {
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const focusSearch = (event: KeyboardEvent) => {
      const target = event.target;
      if (target instanceof HTMLElement && (target.isContentEditable || target.closest("input, textarea, select"))) return;
      if (event.defaultPrevented || !input.current?.getClientRects().length) return;
      if (event.key === "/" || ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k")) {
        event.preventDefault();
        input.current.focus();
      }
    };
    window.addEventListener("keydown", focusSearch);
    return () => window.removeEventListener("keydown", focusSearch);
  }, []);

  return (
    <form action="/search" role="search" aria-label="Site search" className="relative">
      <Search size={15} className="pointer-events-none absolute inset-y-0 left-3 my-auto text-muted-foreground" aria-hidden="true" />
      <input
        ref={input}
        name="q"
        type="search"
        autoComplete="off"
        placeholder="Search Python"
        aria-label="Search the course"
        className={cn(inputClass, "h-9 w-40 rounded-full border-border bg-muted pl-8 pr-3 text-sm xl:w-44 xl:pr-8")}
        data-testid="input-search"
      />
      <kbd className="pointer-events-none absolute inset-y-0 right-3 my-auto hidden h-fit text-xs text-muted-foreground xl:block" aria-hidden="true">/</kbd>
    </form>
  );
}
