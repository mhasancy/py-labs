"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { TrendingUp, X, Zap } from "lucide-react";
import { levelProgress } from "@/lib/xp/levels";

/**
 * XP moments (XP_SEASONS_PLAN.md X5, REDESIGN_PLAN XP row): a short "+N XP"
 * toast when the server confirms an award, and a level-up card when that award
 * carries lifetime XP over a level line. Display only: the ledger is the
 * authority, and every figure here comes from a server response or the
 * server-rendered nav total.
 *
 * Wiring: `emitXpToast` fires a same-tab window event and posts the amount on
 * a BroadcastChannel for other tabs (tagged with this tab's id, so the nav
 * pill counts each award once). The nav pill detects a level crossing from
 * same-tab awards only and calls `emitLevelUp`; the moment therefore shows in
 * the tab that earned it, never in every open tab.
 */

export type XpToastEvent = { id: string; amount: number; reason: string };
export type LevelUpEvent = { id: string; level: number; xp: number };

const XP_TOAST_EVENT_NAME = "pylabs_xp_toast_event";
const LEVEL_UP_EVENT_NAME = "pylabs_level_up_event";
export const XP_CHANNEL = "pylabs_xp";

const TOAST_MS = 3000;
const LEVEL_UP_MS = 6000;
const MAX_TOASTS = 3;

/** This tab's id on the channel; a module value, so every island in the tab shares it. */
const TAB_ID = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
const eventId = () => `${Date.now()}_${Math.random()}`;

/** Announces a confirmed award. Zero, negative and non-numeric amounts are ignored (there are no penalties). */
export function emitXpToast(amount: number, reason: string) {
  if (typeof window === "undefined" || !Number.isSafeInteger(amount) || amount <= 0) return;
  window.dispatchEvent(new CustomEvent<XpToastEvent>(XP_TOAST_EVENT_NAME, { detail: { id: eventId(), amount, reason } }));
  try {
    const channel = new BroadcastChannel(XP_CHANNEL);
    channel.postMessage({ amount, tab: TAB_ID });
    channel.close();
  } catch {
    // No BroadcastChannel: other tabs update on their next load.
  }
}

/**
 * Calls `listener` once per award: same-tab awards from the window event,
 * other tabs' awards from the channel (this tab's own channel posts are
 * skipped). Returns the unsubscribe function.
 */
export function onXpAward(listener: (award: { amount: number; sameTab: boolean }) => void): () => void {
  const onLocal = (event: Event) => {
    const amount = (event as CustomEvent<XpToastEvent>).detail?.amount;
    if (typeof amount === "number" && amount > 0) listener({ amount, sameTab: true });
  };
  window.addEventListener(XP_TOAST_EVENT_NAME, onLocal);
  let channel: BroadcastChannel | null = null;
  if (typeof BroadcastChannel !== "undefined") {
    channel = new BroadcastChannel(XP_CHANNEL);
    channel.onmessage = (event: MessageEvent) => {
      const data = event.data as { amount?: unknown; tab?: unknown } | null;
      if (data?.tab === TAB_ID || typeof data?.amount !== "number" || !(data.amount > 0)) return;
      listener({ amount: data.amount, sameTab: false });
    };
  }
  return () => {
    window.removeEventListener(XP_TOAST_EVENT_NAME, onLocal);
    channel?.close();
  };
}

/** Shows the level-up moment in this tab. */
export function emitLevelUp(level: number, xp: number) {
  if (typeof window === "undefined" || !Number.isSafeInteger(level) || level < 1) return;
  window.dispatchEvent(new CustomEvent<LevelUpEvent>(LEVEL_UP_EVENT_NAME, { detail: { id: eventId(), level, xp } }));
}

export function XpToastContainer() {
  const [toasts, setToasts] = useState<XpToastEvent[]>([]);
  const [levelUp, setLevelUp] = useState<LevelUpEvent | null>(null);

  useEffect(() => {
    const timers = new Set<number>();
    const later = (run: () => void, ms: number) => {
      const timer = window.setTimeout(() => {
        timers.delete(timer);
        run();
      }, ms);
      timers.add(timer);
    };
    const onToast = (event: Event) => {
      const toast = (event as CustomEvent<XpToastEvent>).detail;
      if (!toast) return;
      setToasts((list) => [...list, toast].slice(-MAX_TOASTS));
      later(() => setToasts((list) => list.filter((item) => item.id !== toast.id)), TOAST_MS);
    };
    const onLevelUp = (event: Event) => {
      const next = (event as CustomEvent<LevelUpEvent>).detail;
      if (!next) return;
      setLevelUp(next);
      later(() => setLevelUp((shown) => (shown?.id === next.id ? null : shown)), LEVEL_UP_MS);
    };
    window.addEventListener(XP_TOAST_EVENT_NAME, onToast);
    window.addEventListener(LEVEL_UP_EVENT_NAME, onLevelUp);
    return () => {
      window.removeEventListener(XP_TOAST_EVENT_NAME, onToast);
      window.removeEventListener(LEVEL_UP_EVENT_NAME, onLevelUp);
      timers.forEach((timer) => window.clearTimeout(timer));
    };
  }, []);

  // The live region stays mounted, so the first announcement is not lost.
  return (
    <div className="pointer-events-none fixed bottom-4 left-4 z-50 flex max-w-[calc(100vw-2rem)] flex-col gap-2" aria-live="polite" role="status">
      {levelUp ? <LevelUpCard event={levelUp} onClose={() => setLevelUp(null)} /> : null}
      {toasts.map((toast) => (
        <div
          key={toast.id}
          data-testid="xp-toast"
          className="pop-in pointer-events-auto flex items-center gap-2.5 rounded-xl border border-primary-border bg-popover px-3.5 py-2.5 text-sm font-medium text-foreground shadow-card"
        >
          <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary-subtle text-primary-text" aria-hidden="true">
            <Zap size={13} />
          </span>
          <span className="font-mono font-semibold tabular-nums text-primary-text">+{toast.amount} XP</span>
          <span className="text-muted-foreground">{toast.reason}</span>
        </div>
      ))}
    </div>
  );
}

function LevelUpCard({ event, onClose }: { event: LevelUpEvent; onClose: () => void }) {
  const progress = levelProgress(event.xp);
  return (
    <div
      data-testid="level-up"
      className="pop-in pointer-events-auto w-72 max-w-full overflow-hidden rounded-xl border border-highlight-border bg-popover shadow-card"
    >
      <div className="flex items-center gap-3 border-b border-border-subtle bg-highlight-subtle px-4 py-3">
        <span
          className="pulse-ring flex size-11 shrink-0 items-center justify-center rounded-full bg-highlight font-mono text-lg font-semibold tabular-nums text-highlight-foreground"
          aria-hidden="true"
        >
          {event.level}
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-mono text-2xs font-medium uppercase tracking-wider text-highlight-text">Level up</p>
          <p className="font-semibold text-foreground">Level {event.level} reached</p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="press -mr-1 flex size-8 items-center justify-center rounded-full text-muted-foreground transition-colors duration-(--motion-quick) ease-crisp hover:bg-muted hover:text-foreground"
          aria-label="Dismiss level up"
        >
          <X size={15} aria-hidden="true" />
        </button>
      </div>
      <div className="space-y-2 px-4 py-3 text-sm">
        <p className="text-muted-foreground">
          <span className="font-mono tabular-nums text-foreground">{event.xp.toLocaleString()}</span> lifetime XP.{" "}
          {progress.toNext.toLocaleString()} XP to level {event.level + 1}.
        </p>
        <Link href="/xp" className="inline-flex items-center gap-1.5 font-medium text-primary-text hover:underline">
          <TrendingUp size={14} aria-hidden="true" /> See your level
        </Link>
      </div>
    </div>
  );
}
