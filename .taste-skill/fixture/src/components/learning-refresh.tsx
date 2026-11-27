"use client";

import { useEffect, useRef } from "react";
import { usePathname, useRouter } from "next/navigation";
import { createLearningNavigationRefresh } from "@/lib/learning-refresh";

/** Refresh a cached progress view upon entering it, never upon a practice save. */
export function LearningRefresh() {
  const pathname = usePathname();
  const router = useRouter();
  const navigation = useRef<ReturnType<typeof createLearningNavigationRefresh> | null>(null);
  if (navigation.current === null) navigation.current = createLearningNavigationRefresh();

  useEffect(() => {
    const refresh = (restoredFromBfcache = false) => {
      try {
        navigation.current?.(pathname, window.location.pathname, () => router.refresh(), restoredFromBfcache);
      } catch {
        // Keep the revision pending for a future navigation. A refresh failure
        // must not turn successfully persisted practice into an editor error.
      }
    };
    refresh();
    const onPageShow = (event: PageTransitionEvent) => {
      if (event.persisted) refresh(true);
    };
    window.addEventListener("pageshow", onPageShow);
    return () => window.removeEventListener("pageshow", onPageShow);
  }, [pathname, router]);
  return null;
}
