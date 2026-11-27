"use client";

import { useEffect } from "react";
import { recordPageVisit } from "@/app/actions/learn";
import { emitXpToast } from "@/components/xp-toast";

type PageVisitTrackerProps = {
  rewardKey:
    | "first_playground"
    | "first_reference"
    | "first_privacy"
    | "first_terms"
    | "first_bookmarks_visit"
    | "first_xp_tracker";
};

const REWARD_LABELS: Record<PageVisitTrackerProps["rewardKey"], string> = {
  first_playground: "First playground visit",
  first_reference: "First reference visit",
  first_privacy: "First privacy policy visit",
  first_terms: "First terms visit",
  first_bookmarks_visit: "First bookmarks page visit",
  first_xp_tracker: "First XP tracker visit",
};

export function PageVisitTracker({ rewardKey }: PageVisitTrackerProps) {
  useEffect(() => {
    let active = true;
    recordPageVisit(rewardKey)
      .then((res) => {
        if (active && res.ok && res.data?.awarded && res.data.xpAwarded > 0) {
          emitXpToast(res.data.xpAwarded, REWARD_LABELS[rewardKey] ?? "Page visit reward");
        }
      })
      .catch(() => {
        // Silently ignore guest or network failures
      });

    return () => {
      active = false;
    };
  }, [rewardKey]);

  return null;
}
