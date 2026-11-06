import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";

// Mock state
const cookieStore = new Map<string, string>();
const mockUser = { id: 42, username: "testlearner", role: "user" as const };
let currentUserValue: typeof mockUser | null = null;
const fontPrefsDb = new Map<number, { globalScale: number; localScales: Record<string, number> }>();
let timerEligibility = { eligible: true, activeSessions: 1 };
let timerAward = { xpAwarded: 25 };
let rateAllowed = true;

vi.mock("server-only", () => ({}));

vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) => (cookieStore.has(name) ? { value: cookieStore.get(name)! } : undefined),
    set: (name: string, value: string) => {
      cookieStore.set(name, value);
    },
    delete: (name: string) => {
      cookieStore.delete(name);
    },
  }),
}));

vi.mock("@/lib/session", () => ({
  currentUser: async () => currentUserValue,
}));

vi.mock("@/lib/rate-limit", () => ({
  enforceRateLimit: async () => rateAllowed,
}));

vi.mock("@/db/queries/users", () => ({
  setUserFontPreferences: async (userId: number, prefs: { globalScale: number; localScales: Record<string, number> }) => {
    fontPrefsDb.set(userId, prefs);
  },
  getUserFontPreferences: async (userId: number) => {
    return fontPrefsDb.get(userId) ?? null;
  },
}));

vi.mock("@/lib/xp/service", () => ({
  checkTimerSessionEligibility: async () => timerEligibility,
  recordTimerCompletion: async () => timerAward,
}));

// Imports after mocks
import {
  clampFontScale,
  snapToStep,
  formatFontScale,
  DEFAULT_FONT_SCALE,
  MIN_FONT_SCALE,
  MAX_FONT_SCALE,
  STEP_FONT_SCALE,
  FONT_SCALE_COOKIE,
} from "@/lib/font-size";
import {
  saveFontPreferencesAction,
  getServerFontScale,
  getAccountFontPreferences,
} from "@/app/actions/font-size";
import { toggleTheme, setThemeCookieAction } from "@/app/actions/theme";
import { THEME_COOKIE } from "@/lib/theme";
import { checkTimerSession, submitTimerCompletion } from "@/app/actions/timer";
import { TimerCoordinator, getTimerCoordinator } from "@/lib/timer/coordinator";

describe("UI preferences & timer actions", () => {
  beforeEach(() => {
    cookieStore.clear();
    fontPrefsDb.clear();
    currentUserValue = null;
    timerEligibility = { eligible: true, activeSessions: 1 };
    timerAward = { xpAwarded: 25 };
    rateAllowed = true;
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe("font-size library utilities", () => {
    it("snaps arbitrary scale floats to 0.05 step grid points", () => {
      expect(STEP_FONT_SCALE).toBe(0.05);
      expect(snapToStep(1.0)).toBe(1.0);
      expect(snapToStep(1.02)).toBe(1.0);
      expect(snapToStep(1.03)).toBe(1.05);
      expect(snapToStep(1.24)).toBe(1.25);
      expect(snapToStep(1.28)).toBe(1.30);
    });

    it("clamps font scale within bounds [0.85, 1.30] and handles NaN", () => {
      expect(clampFontScale(0.5)).toBe(MIN_FONT_SCALE);
      expect(clampFontScale(2.0)).toBe(MAX_FONT_SCALE);
      expect(clampFontScale(NaN)).toBe(DEFAULT_FONT_SCALE);
      expect(clampFontScale(1.15)).toBe(1.15);
    });

    it("formats font scale as clean percentage label", () => {
      expect(formatFontScale(1.0)).toBe("100%");
      expect(formatFontScale(0.85)).toBe("85%");
      expect(formatFontScale(1.3)).toBe("130%");
    });
  });

  describe("font-size server actions", () => {
    it("reads server font scale from cookie and falls back to default", async () => {
      expect(await getServerFontScale()).toBe(DEFAULT_FONT_SCALE);

      cookieStore.set(FONT_SCALE_COOKIE, "1.15");
      expect(await getServerFontScale()).toBe(1.15);

      cookieStore.set(FONT_SCALE_COOKIE, "invalid");
      expect(await getServerFontScale()).toBe(DEFAULT_FONT_SCALE);
    });

    it("persists font scale to cookie and signed-in account in DB", async () => {
      currentUserValue = mockUser;
      const result = await saveFontPreferencesAction({
        globalScale: 1.2,
        localScales: { "/practice": 1.1 },
        activeScale: 1.2,
      });

      expect(result).toEqual({ ok: true });
      expect(cookieStore.get(FONT_SCALE_COOKIE)).toBe("1.2");
      expect(fontPrefsDb.get(42)).toEqual({
        globalScale: 1.2,
        localScales: { "/practice": 1.1 },
      });
    });

    it("stores only bounded, clamped per-page scales from the browser", async () => {
      currentUserValue = mockUser;
      const flood = Object.fromEntries(Array.from({ length: 250 }, (_, i) => [`/page/${i}`, 1.15]));
      await saveFontPreferencesAction({
        globalScale: 1.0,
        localScales: { ...flood, "/big": 9, "no-slash": 1.1, "/text": "1.1" as unknown as number, [`/${"x".repeat(300)}`]: 1.1 },
        activeScale: 1.0,
      });
      const stored = fontPrefsDb.get(42)!.localScales;
      // The newest 200 entries are kept, then 3 invalid ones among them are dropped.
      expect(Object.keys(stored)).toHaveLength(197);
      expect(stored["/big"]).toBe(MAX_FONT_SCALE);
      expect(stored["/page/0"]).toBeUndefined();
      expect(stored["/page/249"]).toBe(1.15);
      expect(stored["no-slash"]).toBeUndefined();
      expect(stored["/text"]).toBeUndefined();
    });

    it("keeps the cookie but skips the account write when over budget", async () => {
      currentUserValue = mockUser;
      rateAllowed = false;
      expect(await saveFontPreferencesAction({ globalScale: 1.15, localScales: {}, activeScale: 1.15 })).toEqual({ ok: true });
      expect(cookieStore.get(FONT_SCALE_COOKIE)).toBe("1.15");
      expect(fontPrefsDb.has(42)).toBe(false);
    });

    it("returns null font preferences for unauthenticated guests", async () => {
      currentUserValue = null;
      expect(await getAccountFontPreferences()).toBeNull();
    });

    it("returns account preferences for authenticated learners", async () => {
      currentUserValue = mockUser;
      fontPrefsDb.set(42, { globalScale: 1.15, localScales: {} });

      const prefs = await getAccountFontPreferences();
      expect(prefs).toEqual({ globalScale: 1.15, localScales: {} });
    });
  });

  describe("theme server actions", () => {
    it("toggles theme cookie between light and dark", async () => {
      // Default (no cookie) toggles to light
      await toggleTheme();
      expect(cookieStore.get(THEME_COOKIE)).toBe("light");

      // Next toggle switches back to dark
      await toggleTheme();
      expect(cookieStore.get(THEME_COOKIE)).toBe("dark");
    });

    it("sets explicit theme cookie", async () => {
      await setThemeCookieAction("light");
      expect(cookieStore.get(THEME_COOKIE)).toBe("light");

      await setThemeCookieAction("dark");
      expect(cookieStore.get(THEME_COOKIE)).toBe("dark");

      await setThemeCookieAction("x".repeat(5000) as "dark");
      expect(cookieStore.get(THEME_COOKIE)).toBe("dark");
    });
  });

  describe("timer server actions", () => {
    it("returns guest status when unauthenticated", async () => {
      currentUserValue = null;
      const status = await checkTimerSession();
      expect(status).toEqual({ eligible: true, reason: "guest", activeSessions: 0 });
    });

    it("checks eligibility for authenticated learners", async () => {
      currentUserValue = mockUser;
      timerEligibility = { eligible: true, activeSessions: 1 };

      const status = await checkTimerSession();
      expect(status.eligible).toBe(true);
      expect(status.activeSessions).toBe(1);
    });

    it("rejects completion submission for guests", async () => {
      currentUserValue = null;
      const res = await submitTimerCompletion("cheatsheet", 60);
      expect(res.ok).toBe(false);
      expect(res.xpAwarded).toBe(0);
      expect(res.message).toContain("Sign in");
    });

    it("rejects completion submission when multi-device session is detected", async () => {
      currentUserValue = mockUser;
      timerEligibility = { eligible: false, activeSessions: 2 };

      const res = await submitTimerCompletion("docs", 120);
      expect(res.ok).toBe(false);
      expect(res.xpAwarded).toBe(0);
      expect(res.message).toContain("concurrent sessions");
    });

    it("records completion and awards XP when eligible", async () => {
      currentUserValue = mockUser;
      timerEligibility = { eligible: true, activeSessions: 1 };
      timerAward = { xpAwarded: 50 };

      const res = await submitTimerCompletion("docs", 300);
      expect(res.ok).toBe(true);
      expect(res.xpAwarded).toBe(50);
    });
  });

  describe("timer coordinator client instance", () => {
    it("creates coordinator and retrieves global singleton instance", () => {
      const coordinator = new TimerCoordinator();
      expect(coordinator.getStatus().isPaused).toBe(false);
      expect(coordinator.getStatus().reason).toBe("none");

      const singleton = getTimerCoordinator();
      expect(singleton).toBeInstanceOf(TimerCoordinator);
      coordinator.destroy();
    });

    it("subscribes and unsubscribes listeners", () => {
      const coordinator = new TimerCoordinator();
      const listener = vi.fn();
      const unsubscribe = coordinator.subscribe(listener);

      expect(typeof unsubscribe).toBe("function");
      unsubscribe();
    });

    it("reports multi-device violation when flagged", () => {
      const coordinator = new TimerCoordinator();
      const listener = vi.fn();
      coordinator.subscribe(listener);

      coordinator.setMultiDeviceViolation(true);
      expect(coordinator.getStatus().isPaused).toBe(true);
      expect(coordinator.getStatus().reason).toBe("multi_device");
      expect(listener).toHaveBeenCalledWith(expect.objectContaining({ isPaused: true, reason: "multi_device" }));

      coordinator.setMultiDeviceViolation(false);
      expect(coordinator.getStatus().isPaused).toBe(false);
      expect(coordinator.getStatus().reason).toBe("none");
    });
  });
});
