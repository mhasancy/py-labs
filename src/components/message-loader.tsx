"use client";

import { useCallback, useEffect, useState } from "react";
import type { LearnerMessage } from "@/lib/message-validation";

type Dialog = typeof import("./learner-message-modal").LearnerMessageModal;

/**
 * Shows one-time messages from PyLabs. The root layout passes `pending` from the
 * session's users row, so a page with nothing waiting does no work at all; when
 * something is waiting this claims it once and loads the dialog on demand.
 */
export function MessageLoader({ pending }: { pending: boolean }) {
  const [shown, setShown] = useState<{ Dialog: Dialog; messages: LearnerMessage[] } | null>(null);

  useEffect(() => {
    if (!pending) return;
    let cancelled = false;
    void (async () => {
      const [{ claimMyMessages }, { LearnerMessageModal }] = await Promise.all([
        import("@/app/actions/messages"),
        import("./learner-message-modal"),
      ]);
      const messages = await claimMyMessages().catch(() => []);
      if (!cancelled && messages.length) setShown({ Dialog: LearnerMessageModal, messages });
    })();
    return () => {
      cancelled = true;
    };
  }, [pending]);

  const close = useCallback(() => setShown(null), []);
  if (!shown) return null;
  const { Dialog } = shown;
  return <Dialog messages={shown.messages} onClose={close} />;
}
