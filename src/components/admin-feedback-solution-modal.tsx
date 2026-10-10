"use client";

import { useState, useTransition } from "react";
import { MessageSquare, Send, CheckCircle2, AlertCircle } from "lucide-react";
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
import { adminSendFeedbackSolutionAction } from "@/app/actions/notifications";

type AdminFeedbackSolutionModalProps = {
  userId: number;
  userName: string | null;
  userUsername: string | null;
  feedbackMessage: string;
};

export function AdminFeedbackSolutionModal({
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
    formData.set("userId", String(userId));
    formData.set("feedbackMessage", feedbackMessage);

    startTransition(async () => {
      const res = await adminSendFeedbackSolutionAction(formData);
      if (!res.ok) {
        setError(res.error ?? "Failed to send solution");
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
        <button
          type="button"
          className="inline-flex items-center gap-1.5 rounded-lg border border-primary-border bg-primary-subtle px-2.5 py-1 text-xs font-semibold text-primary-text transition-all hover:bg-primary-subtle hover:border-primary-border"
          title="Send solution notification to learner"
          data-testid={`btn-reply-feedback-${userId}`}
        >
          <Send size={12} />
          <span>Send Solution</span>
        </button>
      </DialogTrigger>

      <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader className="space-y-1">
          <div className="flex items-center gap-2 text-primary-text">
            <MessageSquare size={18} />
            <DialogTitle className="text-base font-semibold">
              Send Solution to Learner
            </DialogTitle>
          </div>
          <DialogDescription className="text-xs text-muted-foreground">
            Dispatch an in-app notification directly to this learner with your resolution or instructions.
          </DialogDescription>
        </DialogHeader>

        <div className="rounded-lg bg-muted border border-border p-3 text-xs space-y-1">
          <p className="font-semibold text-foreground">
            Recipient: {userName ?? "Learner"} (@ {userUsername ?? `user${userId}`})
          </p>
          <p className="text-muted-foreground line-clamp-2">
            <strong>Feedback:</strong> {feedbackMessage}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-foreground">
              Solution Message (sent as in-app notification)
            </label>
            <textarea
              name="solutionMessage"
              rows={3}
              required
              placeholder="Explain the fix, resolution, or instructions for this learner..."
              defaultValue={`Hi ${userName?.split(" ")[0] ?? "there"},\n\nWe have resolved the issue you reported. Please try again, and feel free to let us know if you need any more help!`}
              className="w-full rounded-lg border border-border bg-background p-3 text-sm text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
            />
          </div>

          {error && (
            <div className="flex items-center gap-1.5 rounded-lg border border-danger-border bg-danger-subtle p-2.5 text-xs text-danger-text">
              <AlertCircle size={14} />
              <span>{error}</span>
            </div>
          )}

          {success && (
            <div className="flex items-center gap-1.5 rounded-lg border border-success-border bg-success-subtle p-2.5 text-xs text-success-text">
              <CheckCircle2 size={14} />
              <span>Solution notification sent to learner!</span>
            </div>
          )}

          <DialogFooter className="flex items-center justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              size="sm"
              disabled={isPending || success}
            >
              <Send size={13} />
              {isPending ? "Sending..." : "Send Notification"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
