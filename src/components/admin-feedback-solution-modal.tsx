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
import { Button, Input } from "@/components/ui";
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
          className="inline-flex items-center gap-1.5 rounded-lg border border-primary/30 bg-primary/10 px-2.5 py-1 text-xs font-semibold text-primary transition-all hover:bg-primary/20 hover:border-primary/50"
          title="Send solution notification to learner"
          data-testid={`btn-reply-feedback-${userId}`}
        >
          <Send size={12} />
          <span>Send Solution</span>
        </button>
      </DialogTrigger>

      <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader className="space-y-1">
          <div className="flex items-center gap-2 text-primary">
            <MessageSquare size={18} />
            <DialogTitle className="text-base font-semibold">
              Send Solution to Learner
            </DialogTitle>
          </div>
          <DialogDescription className="text-xs text-muted-fg">
            Dispatch an in-app notification directly to this learner with your resolution or instructions.
          </DialogDescription>
        </DialogHeader>

        <div className="rounded-lg bg-bg-subtle/90 border border-border/80 p-3 text-xs space-y-1">
          <p className="font-semibold text-fg">
            Recipient: {userName ?? "Learner"} (@ {userUsername ?? `user${userId}`})
          </p>
          <p className="text-muted-fg line-clamp-2">
            <strong>Feedback:</strong> {feedbackMessage}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-fg">
              Solution Message (sent as in-app notification)
            </label>
            <textarea
              name="solutionMessage"
              rows={3}
              required
              placeholder="Explain the fix, resolution, or instructions for this learner..."
              defaultValue={`Hi ${userName?.split(" ")[0] ?? "there"},\n\nWe have resolved the issue you reported. Please try again, and feel free to let us know if you need any more help!`}
              className="w-full rounded-lg border border-border bg-bg p-3 text-sm text-fg placeholder:text-muted-fg/60 focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-fg">
              Destination Link (Optional)
            </label>
            <Input
              name="link"
              defaultValue="/dashboard"
              placeholder="/dashboard, /signup, etc."
            />
          </div>

          {error && (
            <div className="flex items-center gap-1.5 rounded-lg border border-bad/30 bg-bad/10 p-2.5 text-xs text-bad">
              <AlertCircle size={14} />
              <span>{error}</span>
            </div>
          )}

          {success && (
            <div className="flex items-center gap-1.5 rounded-lg border border-good/30 bg-good/10 p-2.5 text-xs text-good">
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
