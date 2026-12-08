"use client";

import { useEffect } from "react";

/**
 * Rendered by pages that found no session. Navigation keeps the shared layout,
 * so the header can still show a learner whose session has since expired. Reload
 * once to draw both from the same render. After the reload the header carries no
 * `data-signed-in`, so it cannot loop. No request is made unless they disagree.
 */
export function StaleSession() {
  useEffect(() => {
    if (document.querySelector("#navigation[data-signed-in]")) window.location.reload();
  }, []);
  return null;
}
