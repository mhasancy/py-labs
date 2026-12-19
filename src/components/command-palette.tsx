"use client";

import { useId, useMemo, useState, type KeyboardEvent } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Compass, LayoutDashboard, Layers, RotateCcw, Search, TerminalSquare, type LucideIcon } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { guideEntries, type GuideLimits } from "@/lib/guide/entries";
import { featureSearch } from "@/lib/guide/feature-search";
import { STATS } from "@/content/stats";
import { cn } from "@/lib/utils";

type Choice = { id: string; label: string; detail?: string; href: string; icon: LucideIcon };

/** Places one keystroke away, shown before anything is typed and matched by name after. */
const QUICK: readonly Choice[] = [
  { id: "go-playground", label: "Open the Playground", detail: "Write and run any program", href: "/playground", icon: TerminalSquare },
  { id: "go-dashboard", label: "Open your dashboard", detail: "What to do next", href: "/dashboard", icon: LayoutDashboard },
  { id: "go-flashcards", label: "Open flashcards", detail: "Short cards for syntax", href: "/flashcards", icon: Layers },
  { id: "go-review", label: "Open review", detail: "Questions due again", href: "/review", icon: RotateCcw },
  { id: "go-guide", label: "Open the guide", detail: "How every part of PyLabs works", href: "/guide", icon: Compass },
];

/**
 * The command palette (design elevation WP-09, gate G5): Ctrl K or Cmd K, or
 * "/" where the header field is hidden. Loaded only when reached for, so no
 * page carries it. The first choice searches the whole course on /search;
 * below it are the parts of PyLabs whose guide entry matches, then quick places.
 * Arrow keys move, Enter opens, Escape closes (the dialog's own).
 */
export function CommandPalette({
  open,
  onOpenChange,
  limits,
  initialQuery = "",
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  limits: GuideLimits;
  initialQuery?: string;
}) {
  const router = useRouter();
  const listId = useId();
  const [query, setQuery] = useState(initialQuery);
  const [active, setActive] = useState(0);
  const entries = useMemo(() => guideEntries(limits), [limits]);

  const choices = useMemo<Choice[]>(() => {
    const phrase = query.trim();
    const searchAll: Choice = {
      id: "search-all",
      label: phrase ? `Search the course for “${phrase}”` : "Search the course",
      detail: `${STATS.lessons} lessons, ${STATS.labTasks} Lab tasks, ${STATS.questions.toLocaleString()} quiz questions and ${STATS.referenceEntries} reference entries`,
      href: phrase ? `/search?q=${encodeURIComponent(phrase)}` : "/search",
      icon: Search,
    };
    const parts: Choice[] = featureSearch(phrase, entries, 5).map((hit) => ({
      id: `part-${hit.id}`,
      label: hit.title,
      detail: hit.what,
      href: hit.href,
      icon: ArrowRight,
    }));
    const lower = phrase.toLowerCase();
    const quick = phrase ? QUICK.filter((item) => item.label.toLowerCase().includes(lower)) : QUICK;
    return [searchAll, ...parts, ...quick];
  }, [query, entries]);

  const current = Math.min(active, choices.length - 1);

  const go = (choice: Choice | undefined) => {
    if (!choice) return;
    onOpenChange(false);
    router.push(choice.href);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActive((index) => (Math.min(index, choices.length - 1) + 1) % choices.length);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActive((index) => (Math.min(index, choices.length - 1) - 1 + choices.length) % choices.length);
    } else if (event.key === "Enter") {
      event.preventDefault();
      go(choices[current]);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent showCloseButton={false} className="top-24 translate-y-0 gap-0 p-0 sm:max-w-xl" data-testid="command-palette">
        <DialogTitle className="sr-only">Search PyLabs</DialogTitle>
        <DialogDescription className="sr-only">Type to search. Use the arrow keys to choose and Enter to open.</DialogDescription>
        <div className="relative border-b border-border">
          <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-muted-foreground" />
          <input
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setActive(0);
            }}
            onKeyDown={onKeyDown}
            role="combobox"
            aria-expanded="true"
            aria-controls={listId}
            aria-activedescendant={`${listId}-${choices[current]?.id}`}
            aria-label="Search PyLabs"
            placeholder="Search lessons, Labs and parts of PyLabs"
            autoComplete="off"
            spellCheck={false}
            className="h-12 w-full bg-transparent pr-4 pl-affix text-base text-foreground outline-none placeholder:text-muted-foreground"
            data-testid="input-command-palette"
          />
        </div>
        <ul id={listId} role="listbox" aria-label="Choices" className="max-h-96 overflow-y-auto p-1.5">
          {choices.map((choice, index) => {
            const Icon = choice.icon;
            const selected = index === current;
            return (
              <li
                key={choice.id}
                id={`${listId}-${choice.id}`}
                role="option"
                aria-selected={selected}
                onPointerMove={() => setActive(index)}
                onClick={() => go(choice)}
                className={cn(
                  "flex cursor-pointer items-start gap-3 rounded-md px-3 py-2",
                  selected ? "bg-muted text-foreground" : "text-foreground",
                )}
                data-testid={`palette-choice-${choice.id}`}
              >
                <Icon aria-hidden="true" className={cn("mt-0.5 size-4 shrink-0", selected ? "text-primary-text" : "text-muted-foreground")} />
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-medium">{choice.label}</span>
                  {choice.detail ? <span className="block truncate text-xs text-muted-foreground">{choice.detail}</span> : null}
                </span>
              </li>
            );
          })}
        </ul>
        <p className="m-0 border-t border-border px-4 py-2 text-xs text-muted-foreground">
          Arrow keys to choose, Enter to open, Esc to close
        </p>
      </DialogContent>
    </Dialog>
  );
}
