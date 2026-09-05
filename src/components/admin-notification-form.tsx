"use client";

import { useState, useTransition } from "react";
import { Send, CheckCircle2, AlertCircle, Users, User } from "lucide-react";
import { Button, Input, Card } from "@/components/ui";
import { adminSendNotificationAction } from "@/app/actions/notifications";

export function AdminNotificationForm() {
  const [targetType, setTargetType] = useState<"broadcast" | "specific">("broadcast");
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);
    setSuccess(false);

    const form = e.currentTarget;
    const formData = new FormData(form);
    formData.set("targetType", targetType);

    startTransition(async () => {
      const res = await adminSendNotificationAction(formData);
      if (!res.ok) {
        setError(res.error ?? "Failed to send notification");
      } else {
        setSuccess(true);
        try {
          const bc = new BroadcastChannel("pylabs_notifications");
          bc.postMessage("sync");
          bc.close();
        } catch {
          // Ignore
        }
        form.reset();
        setTargetType("broadcast");
        setTimeout(() => setSuccess(false), 4000);
      }
    });
  };

  return (
    <Card className="border border-border/80 bg-card p-5 sm:p-6">
      <div className="border-b border-border pb-3">
        <h3 className="text-base font-semibold text-fg">Compose Notification</h3>
        <p className="mt-0.5 text-xs text-muted-fg">
          Send a system message, platform update, or personal learner notification.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="mt-4 space-y-4">
        {/* Target Audience selection */}
        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-fg">Target Audience</label>
          <div className="grid grid-cols-2 gap-2 sm:gap-3">
            <button
              type="button"
              onClick={() => setTargetType("broadcast")}
              className={`flex items-center justify-center gap-2 rounded-lg border p-2.5 text-xs font-semibold transition-all ${
                targetType === "broadcast"
                  ? "border-primary bg-primary/10 text-primary"
                  : "border-border bg-bg-subtle text-muted-fg hover:bg-card hover:text-fg"
              }`}
            >
              <Users size={14} />
              <span>All Learners (Broadcast)</span>
            </button>

            <button
              type="button"
              onClick={() => setTargetType("specific")}
              className={`flex items-center justify-center gap-2 rounded-lg border p-2.5 text-xs font-semibold transition-all ${
                targetType === "specific"
                  ? "border-primary bg-primary/10 text-primary"
                  : "border-border bg-bg-subtle text-muted-fg hover:bg-card hover:text-fg"
              }`}
            >
              <User size={14} />
              <span>Specific Learner (@username)</span>
            </button>
          </div>
        </div>

        {targetType === "specific" && (
          <div className="space-y-1.5 animate-in fade-in duration-150">
            <label className="text-xs font-semibold text-fg">
              Learner Username (e.g. @john_doe or alice)
            </label>
            <Input
              name="targetUsername"
              type="text"
              required
              placeholder="Enter learner username (e.g. alice)"
              autoCapitalize="none"
              autoCorrect="off"
            />
          </div>
        )}

        {/* Type & Title */}
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-fg">Type</label>
            <select
              name="type"
              className="w-full rounded-lg border border-border bg-bg px-3 py-2 text-xs font-medium text-fg focus:border-primary focus:outline-none"
            >
              <option value="info">Announcement (Info)</option>
              <option value="update">System Update</option>
              <option value="feature">New Feature</option>
              <option value="alert">Important Notice</option>
            </select>
          </div>

          <div className="space-y-1.5 sm:col-span-2">
            <label className="text-xs font-semibold text-fg">Title</label>
            <Input
              name="title"
              required
              placeholder="e.g. New Python Modules Available"
            />
          </div>
        </div>

        {/* Message */}
        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-fg">Message Body</label>
          <textarea
            name="message"
            rows={3}
            required
            placeholder="Write the notification details..."
            className="w-full rounded-lg border border-border bg-bg p-3 text-sm text-fg placeholder:text-muted-fg/60 focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
          />
        </div>

        {/* Optional Link */}
        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-fg">
            Destination Link (Optional)
          </label>
          <Input
            name="link"
            placeholder="e.g. /logs, /exam/final, /practice"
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
            <span>Notification dispatched successfully!</span>
          </div>
        )}

        <div className="flex justify-end pt-1">
          <Button type="submit" disabled={isPending}>
            <Send size={14} />
            {isPending ? "Dispatching..." : "Dispatch Notification"}
          </Button>
        </div>
      </form>
    </Card>
  );
}
