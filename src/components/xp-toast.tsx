"use client";

import { useEffect, useState } from "react";
import { Sparkles, AlertTriangle } from "lucide-react";

export type XpToastEvent = {
  id: string;
  amount: number;
  reason: string;
};

const XP_TOAST_EVENT_NAME = "pylabs_xp_toast_event";
export const XP_CHANNEL = "pylabs_xp";

/**
 * Fires an XP Toast globally from anywhere in client code.
 */
export function emitXpToast(amount: number, reason: string) {
  if (typeof window === "undefined" || amount === 0) return;
  const event = new CustomEvent<XpToastEvent>(XP_TOAST_EVENT_NAME, {
    detail: {
      id: `${Date.now()}_${Math.random()}`,
      amount,
      reason,
    },
  });
  window.dispatchEvent(event);

  try {
    const bc = new BroadcastChannel(XP_CHANNEL);
    bc.postMessage({ amount });
    bc.close();
  } catch {
    // BroadcastChannel unavailable
  }
}

/**
 * Parses and consumes any server-set XP toast cookie (e.g. after OAuth redirect).
 */
function consumeServerToastCookie() {
  if (typeof document === "undefined") return;
  const match = document.cookie.match(/(?:^|;\s*)pylabs_xp_toast=([^;]+)/);
  if (match && match[1]) {
    try {
      const decoded = decodeURIComponent(match[1]);
      const data = JSON.parse(decoded) as { amount: number; reason: string };
      if (data?.amount && data?.reason) {
        emitXpToast(data.amount, data.reason);
      }
    } catch {
      // Ignore malformed cookie
    }
    // Delete the cookie
    document.cookie = "pylabs_xp_toast=; path=/; max-age=0; SameSite=Lax";
  }
}

export function XpToastContainer() {
  const [toasts, setToasts] = useState<XpToastEvent[]>([]);

  useEffect(() => {
    // Check for server-set redirect toast cookie on mount
    consumeServerToastCookie();

    const handleToast = (e: Event) => {
      const customEvent = e as CustomEvent<XpToastEvent>;
      if (!customEvent.detail) return;
      const newToast = customEvent.detail;

      setToasts((prev) => [...prev, newToast]);

      // Dismiss after exactly 3 seconds
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== newToast.id));
      }, 3000);
    };

    window.addEventListener(XP_TOAST_EVENT_NAME, handleToast);
    return () => {
      window.removeEventListener(XP_TOAST_EVENT_NAME, handleToast);
    };
  }, []);

  if (toasts.length === 0) return null;

  return (
    <div
      className="fixed bottom-4 left-4 z-50 flex flex-col gap-2 pointer-events-none"
      aria-live="polite"
      role="status"
    >
      {toasts.map((toast) => {
        const isPositive = toast.amount > 0;
        return (
          <div
            key={toast.id}
            data-testid="xp-toast"
            className={`pointer-events-auto flex items-center gap-2.5 rounded-xl border px-3.5 py-2.5 text-sm font-medium shadow-lg backdrop-blur-md transition-all duration-300 animate-in fade-in slide-in-from-bottom-3 ${
              isPositive
                ? "border-success-border bg-card text-foreground shadow-success-border"
                : "border-warning-border bg-card text-foreground shadow-warning-border"
            }`}
          >
            <span
              className={`flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                isPositive
                  ? "bg-success-subtle text-success-text"
                  : "bg-warning-subtle text-warning-text"
              }`}
            >
              {isPositive ? (
                <Sparkles size={13} className="text-success-text" />
              ) : (
                <AlertTriangle size={13} className="text-warning-text" />
              )}
            </span>
            <div className="flex items-center gap-1.5 leading-snug">
              <span className={`font-bold ${isPositive ? "text-success-text" : "text-warning-text"}`}>
                {isPositive ? `+${toast.amount}` : toast.amount} XP
              </span>
              <span className="text-muted-foreground font-normal">—</span>
              <span className="text-foreground">{toast.reason}</span>
            </div>
          </div>
        );
      })}
    </div>
  );
}
