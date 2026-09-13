"use client";

/**
 * Client-Side Global Timer Coordinator adhering to Section 12 invariants:
 * - Tab isolation & multi-tab detection via BroadcastChannel.
 * - Genuine active engagement tracking (visibility, focus, mouse/key/touch/scroll watchdog).
 * - Multi-device concurrent session checks.
 */

export type TimerPauseReason = "none" | "multi_tab" | "multi_device" | "idle" | "unfocused";

export class TimerCoordinator {
  private channel: BroadcastChannel | null = null;
  private tabId: string;
  private otherTabs = new Set<string>();
  private activeListeners = new Set<(status: { isPaused: boolean; reason: TimerPauseReason }) => void>();
  private lastActivityTime = Date.now();
  private isDocumentFocused = true;
  private isDocumentVisible = true;
  private multiDeviceViolation = false;
  private idleWatchdogTimer?: number;

  constructor() {
    this.tabId = typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID() : `tab_${Math.random()}`;
    if (typeof window !== "undefined") {
      this.initBroadcast();
      this.initEngagementListeners();
    }
  }

  private initBroadcast() {
    if (typeof BroadcastChannel === "undefined") return;
    try {
      this.channel = new BroadcastChannel("pylabs_timer_coordinator");
      this.channel.onmessage = (e) => {
        const data = e.data;
        if (!data || data.tabId === this.tabId) return;

        if (data.type === "ANNOUNCE") {
          this.otherTabs.add(data.tabId);
          this.channel?.postMessage({ type: "ACK", tabId: this.tabId });
          this.notify();
        } else if (data.type === "ACK") {
          this.otherTabs.add(data.tabId);
          this.notify();
        } else if (data.type === "CLOSE") {
          this.otherTabs.delete(data.tabId);
          this.notify();
        }
      };

      // Announce this tab to others
      this.channel.postMessage({ type: "ANNOUNCE", tabId: this.tabId });

      window.addEventListener("beforeunload", () => {
        try {
          this.channel?.postMessage({ type: "CLOSE", tabId: this.tabId });
        } catch {
          // Ignore unload errors
        }
      });
    } catch {
      // BroadcastChannel unavailable fallback
    }
  }

  private initEngagementListeners() {
    const onUserActivity = () => {
      const wasPaused = this.lastStatus?.isPaused;
      this.lastActivityTime = Date.now();
      if (wasPaused) {
        this.notify();
      }
    };

    window.addEventListener("mousemove", onUserActivity, { passive: true });
    window.addEventListener("keydown", onUserActivity, { passive: true });
    window.addEventListener("scroll", onUserActivity, { passive: true });
    window.addEventListener("touchstart", onUserActivity, { passive: true });
    window.addEventListener("click", onUserActivity, { passive: true });

    document.addEventListener("visibilitychange", () => {
      this.isDocumentVisible = document.visibilityState === "visible";
      this.notify();
    });

    window.addEventListener("focus", () => {
      this.isDocumentFocused = true;
      this.lastActivityTime = Date.now();
      this.notify();
    });

    window.addEventListener("blur", () => {
      this.isDocumentFocused = false;
      this.notify();
    });

    // 60-second idle check interval
    this.idleWatchdogTimer = window.setInterval(() => {
      this.notify();
    }, 1000);
  }

  public setMultiDeviceViolation(violation: boolean) {
    this.multiDeviceViolation = violation;
    this.notify();
  }

  public getStatus(): { isPaused: boolean; reason: TimerPauseReason } {
    if (this.otherTabs.size > 0) {
      return { isPaused: true, reason: "multi_tab" };
    }
    if (this.multiDeviceViolation) {
      return { isPaused: true, reason: "multi_device" };
    }
    if (!this.isDocumentVisible || !this.isDocumentFocused) {
      return { isPaused: true, reason: "unfocused" };
    }
    const idleSeconds = (Date.now() - this.lastActivityTime) / 1000;
    if (idleSeconds > 60) {
      return { isPaused: true, reason: "idle" };
    }
    return { isPaused: false, reason: "none" };
  }

  public subscribe(listener: (status: { isPaused: boolean; reason: TimerPauseReason }) => void): () => void {
    this.activeListeners.add(listener);
    listener(this.getStatus());
    return () => {
      this.activeListeners.delete(listener);
    };
  }

  private lastStatus: { isPaused: boolean; reason: TimerPauseReason } | null = null;

  private notify() {
    const status = this.getStatus();
    if (
      this.lastStatus &&
      this.lastStatus.isPaused === status.isPaused &&
      this.lastStatus.reason === status.reason
    ) {
      return;
    }
    this.lastStatus = status;
    for (const listener of this.activeListeners) {
      try {
        listener(status);
      } catch {
        // Skip errored listeners
      }
    }
  }

  public destroy() {
    if (typeof window !== "undefined") {
      window.clearInterval(this.idleWatchdogTimer);
      try {
        this.channel?.postMessage({ type: "CLOSE", tabId: this.tabId });
        this.channel?.close();
      } catch {
        // Ignore
      }
    }
    this.activeListeners.clear();
  }
}

let globalCoordinator: TimerCoordinator | null = null;

export function getTimerCoordinator(): TimerCoordinator {
  if (!globalCoordinator) {
    globalCoordinator = new TimerCoordinator();
  }
  return globalCoordinator;
}
