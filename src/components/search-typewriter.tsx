"use client";

import { useEffect, useRef, useState, type ComponentType } from "react";
import { useRouter } from "next/navigation";
import { Search } from "lucide-react";
import { cn } from "@/lib/utils";
import { inputClass } from "./ui";
import type { GuideLimits } from "@/lib/guide/entries";

type Palette = ComponentType<{ open: boolean; onOpenChange: (open: boolean) => void; limits: GuideLimits; initialQuery?: string }>;
const loadPalette = () => import("./command-palette").then((module) => module.CommandPalette);

/**
 * The header search field. A plain form, so it works before hydration; the
 * island adds the shortcuts. "/" focuses the field, or opens the command
 * palette where the field is hidden; Ctrl K or Cmd K opens the palette
 * (gate G5). The palette loads only then, so no page carries it. The
 * placeholder stays still: it names what can be searched.
 */
export function SearchTypewriter({ limits }: { limits?: GuideLimits }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const router = useRouter();
  const [Palette, setPalette] = useState<Palette | null>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented) return;
      const palette = (event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k";
      const shortcut = event.key === "/" || palette;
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
      if (!palette && input && input.offsetParent !== null) {
        input.focus();
        return;
      }
      if (!limits) {
        router.push("/search");
        return;
      }
      loadPalette().then(
        (Loaded) => {
          setPalette(() => Loaded);
          setOpen(true);
        },
        // Offline or a replaced build: the search page still works.
        () => router.push("/search"),
      );
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [router, limits]);

  return (
    <>
    {Palette && limits ? <Palette open={open} onOpenChange={setOpen} limits={limits} /> : null}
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
    </>
  );
}
