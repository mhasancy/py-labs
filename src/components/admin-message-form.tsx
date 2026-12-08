"use client";

import { useState, useTransition } from "react";
import { Send, CheckCircle2, AlertCircle } from "lucide-react";
import { Button, Input } from "@/components/ui";
import { adminSendMessage } from "@/app/actions/admin";
import { MESSAGE_MAX_LENGTH } from "@/lib/message-validation";

/**
 * Writes a one-time message to every learner or to one learner. The learner
 * sees it once, in the same dialog a feedback reply uses.
 */
export function AdminMessageForm() {
  const [audience, setAudience] = useState<"all" | "one">("all");
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState<string | null>(null);

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setSent(null);
    const form = event.currentTarget;
    const formData = new FormData(form);
    formData.set("audience", audience);
    startTransition(async () => {
      const result = await adminSendMessage(formData);
      if (!result.ok) {
        setError(result.message ?? "The message could not be sent.");
        return;
      }
      setSent(result.message ?? "Sent.");
      form.reset();
    });
  };

  return (
    <section aria-labelledby="admin-compose-title" className="measure">
      <h2 id="admin-compose-title" className="text-title">
        Write a message
      </h2>

      <form onSubmit={handleSubmit} className="mt-4 space-y-4">
        <div className="space-y-1.5">
          <p id="admin-audience-label" className="text-sm font-medium">
            Who gets it
          </p>
          <div className="segmented" role="group" aria-labelledby="admin-audience-label">
            <button type="button" aria-pressed={audience === "all"} onClick={() => setAudience("all")}>
              All learners
            </button>
            <button type="button" aria-pressed={audience === "one"} onClick={() => setAudience("one")}>
              One learner
            </button>
          </div>
        </div>

        {audience === "one" ? (
          <div className="space-y-1.5">
            <label htmlFor="admin-message-username" className="text-sm font-medium">
              Learner username
            </label>
            <Input
              id="admin-message-username"
              name="username"
              type="text"
              required
              placeholder="mim"
              autoCapitalize="none"
              autoCorrect="off"
            />
          </div>
        ) : null}

        <div className="space-y-1.5">
          <label htmlFor="admin-message-body" className="text-sm font-medium">
            Message
          </label>
          <textarea
            id="admin-message-body"
            name="body"
            rows={6}
            required
            maxLength={MESSAGE_MAX_LENGTH}
            placeholder="New labs are out for every module. Open Labs to try them."
            className="w-full rounded-md border border-input bg-popover p-3 text-base text-foreground placeholder:text-muted-foreground focus-visible:border-primary"
          />
          <p className="text-sm text-muted-foreground">Plain text, up to 2,000 characters. Each learner sees it once, on their next page.</p>
        </div>

        {error ? (
          <div role="alert" className="flex items-center gap-2 rounded-md border border-danger-border bg-danger-subtle px-3 py-2 text-sm text-danger-text">
            <AlertCircle size={14} aria-hidden="true" />
            <span>{error}</span>
          </div>
        ) : null}

        {sent ? (
          <div role="status" className="flex items-center gap-2 rounded-md border border-success-border bg-success-subtle px-3 py-2 text-sm text-success-text">
            <CheckCircle2 size={14} aria-hidden="true" />
            <span>{sent}</span>
          </div>
        ) : null}

        <Button type="submit" disabled={isPending} data-testid="btn-admin-send-message">
          <Send size={14} aria-hidden="true" />
          {isPending ? "Sending" : "Send message"}
        </Button>
      </form>
    </section>
  );
}
