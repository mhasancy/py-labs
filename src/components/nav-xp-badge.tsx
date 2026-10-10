"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Zap } from "lucide-react";
import { NavTooltip } from "./nav-tooltip";
import { XP_CHANNEL } from "./xp-toast";

/**
 * Navbar XP pill. Server renders `initialXp`; XP earned since then arrives on
 * the BroadcastChannel, which reaches this tab's other channel objects too, so
 * one listener covers same-tab and cross-tab. Parent keys it on initialXp so a
 * fresh server value remounts it with a zero offset.
 */
export function NavXpBadge({ initialXp }: { initialXp: number }) {
  const [earned, setEarned] = useState(0);

  useEffect(() => {
    // ponytail: no BroadcastChannel (very old browsers) = no live update until reload
    if (typeof BroadcastChannel === "undefined") return;
    const bc = new BroadcastChannel(XP_CHANNEL);
    bc.onmessage = (e) => {
      if (typeof e.data?.amount === "number") setEarned((n) => n + e.data.amount);
    };
    return () => bc.close();
  }, []);

  const xp = (initialXp + earned).toLocaleString();

  return (
    <NavTooltip label={`${xp} total XP earned — View XP Tracker`}>
      <Link
        href="/xp"
        className="hidden shrink-0 whitespace-nowrap items-center gap-1 rounded-full border border-primary-border bg-primary-subtle px-2.5 py-1 text-xs font-semibold text-primary-text transition hover:bg-primary-subtle sm:flex"
        aria-label={`${xp} XP — View XP Tracker`}
        data-testid="link-xp"
      >
        <Zap size={11} className="fill-primary-text text-primary-text" />
        <span>{xp}</span>
      </Link>
    </NavTooltip>
  );
}
