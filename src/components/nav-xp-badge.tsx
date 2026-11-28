"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Zap } from "lucide-react";
import { NavTooltip } from "./nav-tooltip";
import { emitLevelUp, onXpAward } from "./xp-toast";
import { levelForXp, levelUpBetween } from "@/lib/xp/levels";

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
        className="hidden shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-primary-border bg-primary-subtle py-1 pr-2.5 pl-1 text-xs font-semibold text-primary-text transition-colors duration-(--motion-quick) ease-crisp sm:flex"
        // Named by its own text (WCAG 2.5.3, label in name): "Lv 6 1,250 XP. View XP and level".
        data-testid="link-xp"
      >
        <span className="rounded-full bg-primary px-1.5 py-px font-mono text-3xs text-primary-foreground" data-testid="nav-level">
          Lv {level}
        </span>
        <Zap size={11} className="fill-primary-text text-primary-text" aria-hidden="true" />
        {/* Re-keyed on each award so the number pops in (rests under reduced or paused motion). */}
        <span key={earned} className={earned > 0 ? "pop-in tabular-nums" : "tabular-nums"} data-testid="nav-xp">
          {xp}
        </span>
        <span className="sr-only"> XP. View XP and level</span>
      </Link>
    </NavTooltip>
  );
}
