"use client";

/**
 * Report a public code link (WI-19 step 2). The report joins the file report
 * queue the administrator already reviews; signed-in readers only, because a
 * report is tied to an account (one report per reader per file).
 */
import { useState, useTransition } from "react";
import { Flag } from "lucide-react";
import { reportPublicLink } from "@/app/actions/files";
import { Button } from "@/components/ui";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

export function PublicLinkReport({ linkId }: { linkId: string }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, startTransition] = useTransition();

  const submit = () => {
    setMessage(null);
    startTransition(async () => {
      try {
        const result = await reportPublicLink(linkId, reason);
        if (result.ok) setReason("");
        setMessage({ ok: result.ok, text: result.message ?? "Report unavailable. Try again later." });
      } catch {
        setMessage({ ok: false, text: "Report unavailable. Try again later." });
      }
    });
  };

  return (
    <>
      <Button
        type="button"
        variant="outline"
        size="sm"
        aria-haspopup="dialog"
        onClick={() => {
          setOpen(true);
          setMessage(null);
        }}
        data-testid="button-report-public-link"
      >
        <Flag size={14} />
        Report this code
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-md" data-testid="dialog-report-public-link">
          <DialogHeader>
            <DialogTitle>Report this code</DialogTitle>
            <DialogDescription>
              Describe the safety concern in 10 to 500 characters. An administrator will review your report.
            </DialogDescription>
          </DialogHeader>
          <form
            className="space-y-3"
            onSubmit={(event) => {
              event.preventDefault();
              submit();
            }}
          >
            <label htmlFor="public-link-report" className="block text-sm font-medium">
              Safety concern
            </label>
            <textarea
              id="public-link-report"
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              minLength={10}
              maxLength={500}
              required
              rows={4}
              disabled={pending}
              placeholder="What feels unsafe about this code?"
              data-testid="input-report-public-link"
              className="w-full rounded-md border border-input bg-popover p-3 text-base text-foreground placeholder:text-muted-foreground focus-visible:border-primary"
            />
            {message ? (
              <p
                role={message.ok ? "status" : "alert"}
                className={`text-sm ${message.ok ? "text-success-text" : "text-danger-text"}`}
                data-testid="text-report-public-link-status"
              >
                {message.text}
              </p>
            ) : null}
            <DialogFooter>
              <Button type="submit" disabled={pending} data-testid="button-report-public-link-submit">
                Submit report
              </Button>
              <DialogClose asChild>
                <Button type="button" variant="outline">
                  {message?.ok ? "Done" : "Cancel"}
                </Button>
              </DialogClose>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
