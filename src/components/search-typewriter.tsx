"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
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
  const router = useRouter();

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented) return;
      const shortcut = event.key === "/" || ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k");
      if (!shortcut) return;
      // Never take a key from something the reader is typing in: fields,
      // menus, rich text and the code editors.
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName) ||
          target.isContentEditable ||
          target.closest(".cm-editor, .CodeMirror, [role='dialog']"))
      ) {
        return;
      }
      event.preventDefault();
      const input = inputRef.current;
      // Where the header hides the field (middle widths), open the search page instead.
      if (input && input.offsetParent !== null) input.focus();
      else router.push("/search");
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [router]);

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
          aria-label="Search lessons"
          className={cn(inputClass, "h-9 w-48 bg-transparent pr-9 pl-9 text-sm pointer-fine:h-9 2xl:w-60")}
          data-testid="input-search"
        />
        <kbd
          className="pointer-events-none absolute right-2.5 inline-flex size-5 items-center justify-center rounded-sm border border-border font-mono text-2xs text-muted-foreground"
          aria-hidden="true"
        >
          /
        </kbd>
      </div>
    </form>
  );
}
