"use client";

import { useEffect, useRef, useState } from "react";
import Link from "@/components/link";
import { X, Zap } from "lucide-react";
import { levelProgress } from "@/lib/xp/levels";
import { ACHIEVEMENTS } from "@/lib/achievements";
import { achievementIcon } from "@/components/achievement-icon";
import { CheckDraw } from "@/components/motion";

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
 *
 * Badge moments (improvement guide WI-2a): `emitBadgeEarned` shows a card for
 * each badge a learning action just inserted (the action returns the codes),
 * in this tab only. Badges never pay XP; the card is display only.
 */

export type XpToastEvent = { id: string; amount: number; reason: string };
export type LevelUpEvent = { id: string; level: number; xp: number };
export type BadgeEvent = { id: string; code: string; title: string; icon: string };

const XP_TOAST_EVENT_NAME = "pylabs_xp_toast_event";
const LEVEL_UP_EVENT_NAME = "pylabs_level_up_event";
const BADGE_EVENT_NAME = "pylabs_badge_event";
export const XP_CHANNEL = "pylabs_xp";

const TOAST_MS = 3000;
const LEVEL_UP_MS = 6000;
const BADGE_MS = 6000;
/** How long a held card stays after the pointer or focus leaves it. */
const RESUME_MS = 1500;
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

/**
 * Shows the badge-earned moment in this tab for each code a learning action
 * returned. Unknown codes are ignored, so a stale client never shows a blank card.
 */
export function emitBadgeEarned(codes: readonly string[] | undefined) {
  if (typeof window === "undefined" || !codes?.length) return;
  for (const code of new Set(codes)) {
    const badge = ACHIEVEMENTS.find((achievement) => achievement.code === code);
    if (!badge) continue;
    window.dispatchEvent(new CustomEvent<BadgeEvent>(BADGE_EVENT_NAME, {
      detail: { id: eventId(), code: badge.code, title: badge.title, icon: badge.icon },
    }));
  }
}

export function XpToastContainer() {
  const [toasts, setToasts] = useState<XpToastEvent[]>([]);
  const [levelUp, setLevelUp] = useState<LevelUpEvent | null>(null);
  const [badges, setBadges] = useState<BadgeEvent[]>([]);
  // While a card is pointed at or focused, nothing leaves (B-36): its timer
  // waits, and runs a moment after the pointer or focus moves away.
  const held = useRef(false);
  const waiting = useRef<Array<() => void>>([]);
  const resume = useRef<(() => void) | null>(null);

  useEffect(() => {
    const timers = new Set<number>();
    const later = (run: () => void, ms: number) => {
      const timer = window.setTimeout(() => {
        timers.delete(timer);
        if (held.current) waiting.current.push(run);
        else run();
      }, ms);
      timers.add(timer);
    };
    resume.current = () => {
      const due = waiting.current.splice(0);
      if (due.length) later(() => due.forEach((run) => run()), RESUME_MS);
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
    const onBadge = (event: Event) => {
      const badge = (event as CustomEvent<BadgeEvent>).detail;
      if (!badge) return;
      setBadges((list) => [...list.filter((item) => item.code !== badge.code), badge].slice(-MAX_TOASTS));
      later(() => setBadges((list) => list.filter((item) => item.id !== badge.id)), BADGE_MS);
    };
    window.addEventListener(XP_TOAST_EVENT_NAME, onToast);
    window.addEventListener(LEVEL_UP_EVENT_NAME, onLevelUp);
    window.addEventListener(BADGE_EVENT_NAME, onBadge);
    return () => {
      window.removeEventListener(XP_TOAST_EVENT_NAME, onToast);
      window.removeEventListener(LEVEL_UP_EVENT_NAME, onLevelUp);
      window.removeEventListener(BADGE_EVENT_NAME, onBadge);
      timers.forEach((timer) => window.clearTimeout(timer));
      resume.current = null;
    };
  }, []);

  const hold = () => {
    held.current = true;
  };
  const release = (event: { currentTarget: HTMLElement; relatedTarget: EventTarget | null }) => {
    if (event.relatedTarget instanceof Node && event.currentTarget.contains(event.relatedTarget)) return;
    held.current = false;
    resume.current?.();
  };

  // The live region stays mounted, so the first announcement is not lost.
  return (
    <div
      className="xp-toasts pointer-events-none fixed bottom-4 left-4 z-(--layer-overlay) flex w-80 max-w-[calc(100vw-2rem)] flex-col gap-2"
      aria-live="polite"
      role="status"
      onPointerEnter={hold}
      onPointerLeave={release}
      onFocus={hold}
      onBlur={release}
    >
      {levelUp ? <LevelUpCard event={levelUp} onClose={() => setLevelUp(null)} /> : null}
      {badges.map((badge) => (
        <BadgeCard key={badge.id} event={badge} onClose={() => setBadges((list) => list.filter((item) => item.id !== badge.id))} />
      ))}
      {toasts.map((toast) => (
        <div key={toast.id} data-testid="xp-toast" className={`${CARD} items-center border-border`}>
          <span className={`${TILE} bg-primary text-primary-foreground`} aria-hidden="true">
            <Zap className="size-5" />
          </span>
          <p className="min-w-0 flex-1">
            <span className="block text-item tabular-nums text-foreground">+{toast.amount} XP</span>
            <span className="block text-sm text-muted-foreground">{toast.reason}</span>
          </p>
        </div>
      ))}
    </div>
  );
}

/*
 * One look for every card in the stack (a toast is a message: docs/DESIGN_SYSTEM.md,
 * Radius and Shadow): the same opaque surface, width, corner and 40px icon column,
 * so the titles line up whatever mix of cards is showing. Each card adds its own
 * border colour and vertical alignment.
 */
const CARD = "pop-in pointer-events-auto flex w-full gap-3 rounded-md border bg-popover px-4 py-3 shadow-card";
const TILE = "relative flex size-10 shrink-0 items-center justify-center rounded-md";
const DISMISS =
  "press -mr-1 flex size-9 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors duration-(--motion-quick) ease-crisp hover:bg-muted hover:text-foreground";

function LevelUpCard({ event, onClose }: { event: LevelUpEvent; onClose: () => void }) {
  const progress = levelProgress(event.xp);
  return (
    <div data-testid="level-up" className={`${CARD} items-start border-highlight-border`}>
      <span className={`${TILE} bg-highlight text-item tabular-nums text-highlight-foreground`} aria-hidden="true">
        {event.level}
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-item text-foreground">Level {event.level} reached</p>
        <p className="text-sm text-muted-foreground">
          <span className="tabular-nums text-foreground">{event.xp.toLocaleString()}</span> lifetime XP.{" "}
          {progress.toNext.toLocaleString()} XP to level {event.level + 1}.
        </p>
        <Link href="/xp" className="text-sm text-link text-primary-text">
          See your level
        </Link>
      </div>
      <button type="button" onClick={onClose} className={DISMISS} aria-label="Dismiss level up">
        <X aria-hidden="true" className="size-3.5" />
      </button>
    </div>
  );
}

function BadgeCard({ event, onClose }: { event: BadgeEvent; onClose: () => void }) {
  const Icon = achievementIcon(event.icon);
  // The tick draws once the card is on screen; under reduced motion it lands drawn.
  const [drawn, setDrawn] = useState(false);
  useEffect(() => {
    const frame = window.requestAnimationFrame(() => setDrawn(true));
    return () => window.cancelAnimationFrame(frame);
  }, []);
  return (
    <div data-testid="badge-earned" data-badge={event.code} className={`${CARD} items-start border-border`}>
      <span className={`${TILE} bg-primary text-primary-foreground`} aria-hidden="true">
        <Icon className="size-5" />
        <CheckDraw checked={drawn} className="absolute -right-1 -bottom-1 size-4 rounded-full bg-success-subtle text-success-text" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-item text-foreground">{event.title}</p>
        <p className="text-sm text-muted-foreground">Badge earned.</p>
        <Link href="/achievements" className="text-sm text-link text-primary-text">
          See all your badges.
        </Link>
      </div>
      <button type="button" onClick={onClose} className={DISMISS} aria-label="Dismiss badge">
        <X aria-hidden="true" className="size-3.5" />
      </button>
    </div>
  );
}
