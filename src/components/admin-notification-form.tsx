"use client";

import { useState, useTransition } from "react";
import { Send, CheckCircle2, AlertCircle, Users, User } from "lucide-react";
import { Button, Input, Card, Select } from "@/components/ui";
import { adminSendNotificationAction } from "@/app/actions/notifications";

const NOTIFICATION_TYPES = [
  { value: "info", label: "Announcement (Info)" },
  { value: "update", label: "System Update" },
  { value: "feature", label: "New Feature" },
  { value: "alert", label: "Important Notice" },
];

export function AdminNotificationForm() {
  const [targetType, setTargetType] = useState<"broadcast" | "specific">("broadcast");
  const [noteType, setNoteType] = useState("info");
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
        setNoteType("info");
        setTimeout(() => setSuccess(false), 4000);
      }
    });
  };

  return (
    <Card className="border border-border bg-card p-5 sm:p-6">
      <div className="border-b border-border pb-3">
        <h3 className="text-base font-semibold text-foreground">Compose Notification</h3>
        <p className="mt-0.5 text-xs text-muted-foreground">
          Send a system message, platform update, or personal learner notification.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="mt-4 space-y-4">
        {/* Target Audience selection */}
        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-foreground">Target Audience</label>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setTargetType("broadcast")}
              className={`flex h-10 items-center justify-center gap-1.5 rounded-lg border px-2 text-xs font-semibold transition-all ${
                targetType === "broadcast"
                  ? "border-primary bg-primary-subtle text-primary-text"
                  : "border-border bg-muted text-muted-foreground hover:bg-card hover:text-foreground"
              }`}
            >
              <Users size={14} />
              <span>All Learners (Broadcast)</span>
            </button>

            <button
              type="button"
              onClick={() => setTargetType("specific")}
              className={`flex h-10 items-center justify-center gap-1.5 rounded-lg border px-2 text-xs font-semibold transition-all ${
                targetType === "specific"
                  ? "border-primary bg-primary-subtle text-primary-text"
                  : "border-border bg-muted text-muted-foreground hover:bg-card hover:text-foreground"
              }`}
            >
              <User size={14} />
              <span>Specific Learner (@username)</span>
            </button>
          </div>
        </div>

        {targetType === "specific" && (
          <div className="space-y-1.5 animate-in fade-in duration-150">
            <label className="text-xs font-semibold text-foreground">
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
            <label className="text-xs font-semibold text-foreground">Type</label>
            <Select
              name="type"
              value={noteType}
              onValueChange={setNoteType}
              aria-label="Notification type"
              options={NOTIFICATION_TYPES}
            />
          </div>

          <div className="space-y-1.5 sm:col-span-2">
            <label className="text-xs font-semibold text-foreground">Title</label>
            <Input
              name="title"
              required
              placeholder="e.g. New Python Modules Available"
            />
          </div>
        </div>

        {/* Message */}
        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-foreground">Message Body</label>
          <textarea
            name="message"
            rows={3}
            required
            placeholder="Write the notification details..."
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
