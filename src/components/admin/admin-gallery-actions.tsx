"use client";

import { useState, useTransition } from "react";
import { adminSetGalleryState } from "@/app/actions/files";
import { Button } from "@/components/ui";

/**
 * Approve or reject one gallery request (plan T12). Approval names the file
 * version shown on the page, so a file edited since the page loaded is not
 * approved unseen.
 */
export function AdminGalleryActions({ linkId, fileVersion, canApprove }: { linkId: string; fileVersion: number; canApprove: boolean }) {
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<string | null>(null);
  const decide = (state: "approved" | "rejected") =>
    startTransition(async () => {
      const result = await adminSetGalleryState(linkId, state, fileVersion);
      setMessage(result.message ?? (result.ok ? "Saved." : "That did not work."));
    });

  return (
    <div className="inline-flex flex-wrap items-center gap-1.5">
      {canApprove ? (
        <Button type="button" size="sm" variant="outline" disabled={pending} onClick={() => decide("approved")} data-testid={`button-gallery-approve-${linkId}`}>
          Approve
        </Button>
      ) : null}
      <Button type="button" size="sm" variant="danger-outline" disabled={pending} onClick={() => decide("rejected")} data-testid={`button-gallery-reject-${linkId}`}>
        {canApprove ? "Reject" : "Remove"}
      </Button>
      {message ? <span className="text-xs text-muted-foreground" role="status">{message}</span> : null}
    </div>
  );
}
