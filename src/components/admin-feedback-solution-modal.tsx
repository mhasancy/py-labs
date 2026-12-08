"use client";

import { useState, useTransition } from "react";
import { Send, CheckCircle2, AlertCircle } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui";
import { adminReplyToFeedback } from "@/app/actions/admin";
import { MESSAGE_MAX_LENGTH } from "@/lib/message-validation";

type AdminFeedbackSolutionModalProps = {
  feedbackId: number;
  userId: number;
  userName: string | null;
  userUsername: string | null;
  feedbackMessage: string;
};

export function AdminFeedbackSolutionModal({
  feedbackId,
  userId,
  userName,
  userUsername,
  feedbackMessage,
}: AdminFeedbackSolutionModalProps) {
  const [open, setOpen] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);
    setSuccess(false);

    const formData = new FormData(e.currentTarget);
    formData.set("feedbackId", String(feedbackId));

    startTransition(async () => {
      const res = await adminReplyToFeedback(formData);
      if (!res.ok) {
        setError(res.message ?? "The reply could not be sent.");
      } else {
        setSuccess(true);
        setTimeout(() => {
          setOpen(false);
          setSuccess(false);
        }, 1200);
      }
    });
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button type="button" variant="outline" size="sm" title="Reply to this learner" data-testid={`btn-reply-feedback-${feedbackId}`}>
          <Send aria-hidden="true" />
          <span>Reply</span>
        </Button>
      </DialogTrigger>

      <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Reply to {userName ?? "this learner"}</DialogTitle>
          <DialogDescription>They see it once, in a message on their next page in PyLabs. Plain text only.</DialogDescription>
        </DialogHeader>

        <div className="space-y-1 rounded-md border border-border-subtle bg-muted px-3 py-2 text-sm">
          <p className="font-semibold">@{userUsername ?? `user${userId}`} wrote</p>
          <p className="line-clamp-3 text-muted-foreground">{feedbackMessage}</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="admin-feedback-reply" className="text-sm font-medium">
              Your reply
            </label>
            <textarea
              id="admin-feedback-reply"
              name="body"
              rows={6}
              required
              maxLength={MESSAGE_MAX_LENGTH}
              placeholder="Explain the fix, resolution, or instructions for this learner..."
              defaultValue={`Hi ${userName?.split(" ")[0] ?? "there"},\n\nWe have resolved the issue you reported. Please try again, and feel free to let us know if you need any more help!`}
              className="w-full rounded-md border border-input bg-popover p-3 text-base text-foreground placeholder:text-muted-foreground focus-visible:border-primary"
            />
          </div>

          {error && (
            <div role="alert" className="flex items-center gap-2 rounded-md border border-danger-border bg-danger-subtle px-3 py-2 text-sm text-danger-text">
              <AlertCircle size={14} />
              <span>{error}</span>
            </div>
          )}

          {success && (
            <div role="status" className="flex items-center gap-2 rounded-md border border-success-border bg-success-subtle px-3 py-2 text-sm text-success-text">
              <CheckCircle2 size={14} />
              <span>Reply sent.</span>
            </div>
          )}

          <DialogFooter className="flex items-center justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={isPending || success}
            >
              <Send size={13} />
              {isPending ? "Sending" : "Send reply"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
