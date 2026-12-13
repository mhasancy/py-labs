"use client";

import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useTransition,
} from "react";
import { usePathname } from "next/navigation";
import {
  FONT_SCALE_COOKIE,
  FONT_SCALE_STORAGE_KEY,
  DEFAULT_FONT_SCALE,
  MIN_FONT_SCALE,
  MAX_FONT_SCALE,
  STEP_FONT_SCALE,
  clampFontScale,
  type FontPreferences,
} from "@/lib/font-size";
import { saveFontPreferencesAction } from "@/app/actions/font-size";

interface FontSizeContextType {
  currentScale: number;
  globalScale: number;
  scope: "global" | "local";
  isLocalOverride: boolean;
  canIncrease: boolean;
  canDecrease: boolean;
  canReset: boolean;
  increase: () => void;
  decrease: () => void;
  reset: () => void;
  resetAll: () => void;
  setScale: (scale: number) => void;
  setScope: (scope: "global" | "local") => void;
}

const FontSizeContext = createContext<FontSizeContextType | null>(null);

interface FontSizeProviderProps {
  children: React.ReactNode;
  initialScale?: number;
  /** Only signed-in learners keep an account copy; guests rely on the cookie and localStorage. */
  signedIn?: boolean;
  accountPreferences?: {
    globalScale: number;
    localScales: Record<string, number>;
  } | null;
}

export function FontSizeProvider({
  children,
  initialScale = DEFAULT_FONT_SCALE,
  signedIn = false,
  accountPreferences,
}: FontSizeProviderProps) {
  const pathname = usePathname() || "/";
  const [, startTransition] = useTransition();

  const [globalScale, setGlobalScale] = useState<number>(() => {
    return accountPreferences?.globalScale ?? initialScale ?? DEFAULT_FONT_SCALE;
  });

  const [localScales, setLocalScales] = useState<Record<string, number>>(() => {
    return accountPreferences?.localScales ?? {};
  });

  const [scope, setScopeState] = useState<"global" | "local">("global");
  const [hydrated, setHydrated] = useState(false);

  // 1. Client hydration from localStorage & accountPreferences
  useEffect(() => {
    queueMicrotask(() => {
      try {
        const stored = localStorage.getItem(FONT_SCALE_STORAGE_KEY);
        if (stored) {
          const parsed = JSON.parse(stored) as Partial<FontPreferences>;
          if (parsed.globalScale != null) {
            setGlobalScale(clampFontScale(parsed.globalScale));
          }
          if (parsed.localScales && typeof parsed.localScales === "object") {
            setLocalScales(parsed.localScales);
          }
          if (parsed.scope === "global" || parsed.scope === "local") {
            setScopeState(parsed.scope);
          }
        } else if (accountPreferences) {
          setGlobalScale(clampFontScale(accountPreferences.globalScale));
          setLocalScales(accountPreferences.localScales ?? {});
        }
      } catch {
        // Ignore in restricted environments
      } finally {
        setHydrated(true);
      }
    });
  }, [accountPreferences]);

  // Compute active scale for the current page
  const hasLocalOverride = localScales[pathname] != null;
  const currentScale = hasLocalOverride
    ? clampFontScale(localScales[pathname])
    : clampFontScale(globalScale);

  // The scale that the current scope operates on.
  // In "All Pages" mode this is the global scale (not the local page override).
  // In "This Page" mode this is the effective page scale (local if set, else global).
  const displayScale = scope === "global" ? clampFontScale(globalScale) : currentScale;

  // 2. Immediate DOM & cookie synchronization with 0ms latency
  useEffect(() => {
    try {
      const pct = Math.round(currentScale * 100);
      document.documentElement.style.fontSize = `${pct}%`;
      document.documentElement.style.setProperty("--font-scale", String(currentScale));
      document.cookie = `${FONT_SCALE_COOKIE}=${currentScale}; path=/; max-age=31536000; SameSite=Lax`;
    } catch {
      // Ignore DOM errors in SSR or restricted contexts
    }
  }, [currentScale, pathname]);

  // 3. Persist to localStorage and server account
  const persist = useCallback(
    (newGlobal: number, newLocals: Record<string, number>, newScope: "global" | "local") => {
      try {
        localStorage.setItem(
          FONT_SCALE_STORAGE_KEY,
          JSON.stringify({
            globalScale: newGlobal,
            localScales: newLocals,
            scope: newScope,
          }),
        );
      } catch {
        // localStorage not available
      }

      // The scale cookie is written by the effect above, so a guest's click
      // needs no request at all.
      if (!signedIn) return;
      startTransition(async () => {
        await saveFontPreferencesAction({
          globalScale: newGlobal,
          localScales: newLocals,
        });
      });
    },
    [signedIn],
  );

  // In "All Pages" mode: increase global AND remove the current page's local override
  // so the effect is immediately visible on the current page.
  const increase = useCallback(() => {
    if (scope === "global") {
      const next = clampFontScale(globalScale + STEP_FONT_SCALE);
      const nextLocals = { ...localScales };
      delete nextLocals[pathname]; // clear page override so global takes effect here
      setGlobalScale(next);
      setLocalScales(nextLocals);
      persist(next, nextLocals, scope);
    } else {
      const base = localScales[pathname] ?? globalScale;
      const next = clampFontScale(base + STEP_FONT_SCALE);
      const nextLocals = { ...localScales, [pathname]: next };
      setLocalScales(nextLocals);
      persist(globalScale, nextLocals, scope);
    }
  }, [scope, globalScale, localScales, pathname, persist]);

  const decrease = useCallback(() => {
    if (scope === "global") {
      const next = clampFontScale(globalScale - STEP_FONT_SCALE);
      const nextLocals = { ...localScales };
      delete nextLocals[pathname];
      setGlobalScale(next);
      setLocalScales(nextLocals);
      persist(next, nextLocals, scope);
    } else {
      const base = localScales[pathname] ?? globalScale;
      const next = clampFontScale(base - STEP_FONT_SCALE);
      const nextLocals = { ...localScales, [pathname]: next };
      setLocalScales(nextLocals);
      persist(globalScale, nextLocals, scope);
    }
  }, [scope, globalScale, localScales, pathname, persist]);

  const reset = useCallback(() => {
    if (scope === "local") {
      // Clear override for this page only, falling back to globalScale
      const nextLocals = { ...localScales };
      delete nextLocals[pathname];
      setLocalScales(nextLocals);
      persist(globalScale, nextLocals, scope);
    } else {
      // "All Pages" reset: clear global back to 100% AND wipe ALL local overrides
      setGlobalScale(DEFAULT_FONT_SCALE);
      setLocalScales({});
      persist(DEFAULT_FONT_SCALE, {}, scope);
    }
  }, [scope, globalScale, localScales, pathname, persist]);

  const resetAll = useCallback(() => {
    setGlobalScale(DEFAULT_FONT_SCALE);
    setLocalScales({});
    persist(DEFAULT_FONT_SCALE, {}, "global");
  }, [persist]);

  // In "All Pages" mode: setScale updates global AND removes current page's local override
  const setScale = useCallback(
    (targetScale: number) => {
      const clamped = clampFontScale(targetScale);
      if (scope === "global") {
        const nextLocals = { ...localScales };
        delete nextLocals[pathname];
        setGlobalScale(clamped);
        setLocalScales(nextLocals);
        persist(clamped, nextLocals, scope);
      } else {
        const nextLocals = { ...localScales, [pathname]: clamped };
        setLocalScales(nextLocals);
        persist(globalScale, nextLocals, scope);
      }
    },
    [scope, globalScale, localScales, pathname, persist],
  );

  const setScope = useCallback(
    (newScope: "global" | "local") => {
      setScopeState(newScope);
      if (hydrated) {
        try {
          localStorage.setItem(
            FONT_SCALE_STORAGE_KEY,
            JSON.stringify({
              globalScale,
              localScales,
              scope: newScope,
            }),
          );
        } catch {}
      }
    },
    [globalScale, localScales, hydrated],
  );

  // canReset in "All Pages" mode: true if global isn't 100% OR any local overrides exist
  const hasAnyLocalOverride = Object.keys(localScales).length > 0;
  const canIncrease = displayScale < MAX_FONT_SCALE - 0.01;
  const canDecrease = displayScale > MIN_FONT_SCALE + 0.01;
  const canReset =
    scope === "local"
      ? hasLocalOverride
      : globalScale !== DEFAULT_FONT_SCALE || hasAnyLocalOverride;

  return (
    <FontSizeContext
      value={{
        currentScale: displayScale, // expose displayScale so the badge/buttons reflect active scope
        globalScale,
        scope,
        isLocalOverride: hasLocalOverride,
        canIncrease,
        canDecrease,
        canReset,
        increase,
        decrease,
        reset,
        resetAll,
        setScale,
        setScope,
      }}
    >
      {children}
    </FontSizeContext>
  );
}

export function useFontSize() {
  const context = useContext(FontSizeContext);
  if (!context) {
    throw new Error("useFontSize must be used within a FontSizeProvider");
  }
  return context;
}
