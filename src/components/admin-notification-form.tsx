"use client";

import { useState, useTransition } from "react";
import { Send, CheckCircle2, AlertCircle } from "lucide-react";
import { Button, Input } from "@/components/ui";
import { Select } from "@/components/ui-select";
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
    <section aria-labelledby="admin-compose-title">
      <h2 id="admin-compose-title" className="text-xl font-bold tracking-tight">
        Write a notification
      </h2>

      <form onSubmit={handleSubmit} className="mt-4 space-y-4">
        {/* Target Audience selection */}
        <div className="space-y-1.5">
          <p id="admin-audience-label" className="text-sm font-medium">
            Who gets it
          </p>
          <div className="segmented" role="group" aria-labelledby="admin-audience-label">
            <button type="button" aria-pressed={targetType === "broadcast"} onClick={() => setTargetType("broadcast")}>
              All learners
            </button>
            <button type="button" aria-pressed={targetType === "specific"} onClick={() => setTargetType("specific")}>
              One learner
            </button>
          </div>
        </div>

        {targetType === "specific" && (
          <div className="space-y-1.5">
            <label htmlFor="admin-notification-username" className="text-sm font-medium">
              Learner username
            </label>
            <Input
              id="admin-notification-username"
              name="targetUsername"
              type="text"
              required
              placeholder="alice"
              autoCapitalize="none"
              autoCorrect="off"
            />
          </div>
        )}

        {/* Type & Title */}
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="space-y-1.5">
            <p className="text-sm font-medium">Type</p>
            <Select
              name="type"
              value={noteType}
              onValueChange={setNoteType}
              aria-label="Notification type"
              options={NOTIFICATION_TYPES}
            />
          </div>

          <div className="space-y-1.5 sm:col-span-2">
            <label htmlFor="admin-notification-title" className="text-sm font-medium">Title</label>
            <Input
              id="admin-notification-title"
              name="title"
              required
              placeholder="e.g. New Python Modules Available"
            />
          </div>
        </div>

        {/* Message */}
        <div className="space-y-1.5">
          <label htmlFor="admin-notification-message" className="text-sm font-medium">Message</label>
          <textarea
            id="admin-notification-message"
            name="message"
            rows={5}
            required
            placeholder="Write the notification details..."
            className="w-full rounded-md border border-border bg-popover p-3 text-base text-foreground placeholder:text-muted-foreground focus-visible:border-primary md:text-sm"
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
            <span>Notification sent.</span>
          </div>
        )}

        <div className="pt-1">
          <Button type="submit" disabled={isPending}>
            <Send size={14} />
            {isPending ? "Sending" : "Send notification"}
          </Button>
        </div>
      </form>
    </section>
  );
}
