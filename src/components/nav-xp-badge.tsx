"use client";

import { useEffect, useRef, useState } from "react";
import Link from "@/components/link";
import { Zap } from "lucide-react";
import { NavTooltip } from "./nav-tooltip";
import { emitLevelUp, onXpAward } from "./xp-toast";
import { levelForXp, levelUpBetween } from "@/lib/xp/levels";
import { cn } from "@/lib/utils";

/**
 * Navbar XP pill with the learner's level (XP_SEASONS_PLAN.md section 3).
 * The server renders `initialXp`; awards confirmed since then arrive through
 * `onXpAward` (same tab and other tabs, each once). A same-tab award that
 * crosses a level line starts the level-up moment. The parent keys this on
 * `initialXp`, so a fresh server value remounts it with nothing added.
 */
export function NavXpBadge({ initialXp }: { initialXp: number }) {
  const [earned, setEarned] = useState(0);
  // The running total, read synchronously when an award lands.
  const total = useRef(initialXp);

  useEffect(
    () =>
      onXpAward(({ amount, sameTab }) => {
        const before = total.current;
        total.current = before + amount;
        setEarned((n) => n + amount);
        const level = sameTab ? levelUpBetween(before, amount) : null;
        if (level !== null) emitLevelUp(level, before + amount);
      }),
    [],
  );

  const xpValue = initialXp + earned;
  const xp = xpValue.toLocaleString("en-US");
  const level = levelForXp(xpValue);

  return (
    <NavTooltip label={`Level ${level}, ${xp} total XP. View XP and level`}>
      <Link
        href="/xp"
        className="tap flex h-9 shrink-0 items-center gap-2 whitespace-nowrap rounded-md border border-border px-2 text-xs font-semibold text-foreground transition-colors duration-(--motion-quick) ease-crisp hover:bg-muted sm:px-2.5"
        // Named by its own text (WCAG 2.5.3, label in name): "Lv 6 1,250 XP. View XP and level".
        // On a phone only the level shows (gate G5); the total stays in the name.
        data-testid="link-xp"
      >
        <span className="text-primary-text" data-testid="nav-level">
          Lv {level}
        </span>
        <Zap size={12} className="text-muted-foreground max-sm:hidden" aria-hidden="true" />
        {/* Re-keyed on each award so the number pops in (rests under reduced or paused motion). */}
        <span key={earned} className={cn(earned > 0 ? "pop-in tabular-nums" : "tabular-nums", "max-sm:sr-only")} data-testid="nav-xp">
          {xp}
        </span>
        <span className="sr-only"> XP. View XP and level</span>
      </Link>
    </NavTooltip>
  );
}
