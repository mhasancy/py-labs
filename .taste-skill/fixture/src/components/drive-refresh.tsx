"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { refreshDriveIfDirty, subscribeDriveChanges } from "@/lib/drive-refresh";

/** A cached browser-back Drive page refreshes after a Playground save. The
 * running Playground never receives a refresh or an invalidation response. */
export function DriveRefresh() {
  const pathname = usePathname();
  const router = useRouter();
  useEffect(() => {
    const refresh = () => {
      // Read the actual location too: a retained cached page can outlive its
      // pathname closure while navigation/React effect cleanup is in progress.
      if (pathname !== "/files" || window.location.pathname !== "/files") return;
      refreshDriveIfDirty(pathname, () => router.refresh());
    };
    refresh();
    const unsubscribe = subscribeDriveChanges(refresh);
    window.addEventListener("pageshow", refresh);
    return () => {
      unsubscribe();
      window.removeEventListener("pageshow", refresh);
    };
  }, [pathname, router]);
  return null;
}
