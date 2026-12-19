"use client";

import { useState, useTransition } from "react";
import { Send, CheckCircle2, AlertCircle } from "lucide-react";
import { ConfirmModal } from "@/components/confirm-modal";
import { Button, Input, Callout, Textarea } from "@/components/ui";
import { adminSendMessage } from "@/app/actions/admin";
import { MESSAGE_MAX_LENGTH } from "@/lib/message-validation";

/**
 * Writes a one-time message to every learner or to one learner. The learner
 * sees it once, in the same dialog a feedback reply uses. One learner is the
 * default, and a message to everyone waits for a confirmation, since it
 * cannot be taken back.
 */
export function AdminMessageForm() {
  const [audience, setAudience] = useState<"all" | "one">("one");
  const [pendingAll, setPendingAll] = useState<{ form: HTMLFormElement; data: FormData } | null>(null);
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState<string | null>(null);

  const send = (form: HTMLFormElement, formData: FormData) => {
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

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setSent(null);
    const form = event.currentTarget;
    const formData = new FormData(form);
    formData.set("audience", audience);
    if (audience === "all") {
      setPendingAll({ form, data: formData });
      return;
    }
    send(form, formData);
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
            <button type="button" aria-pressed={audience === "one"} onClick={() => setAudience("one")}>
              One learner
            </button>
            <button type="button" aria-pressed={audience === "all"} onClick={() => setAudience("all")}>
              All learners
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
          <Textarea
            id="admin-message-body"
            name="body"
            rows={6}
            required
            maxLength={MESSAGE_MAX_LENGTH}
            placeholder="New labs are out for every module. Open Labs to try them."
          />
          <p className="text-sm text-muted-foreground">Plain text, up to 2,000 characters. Each learner sees it once, on their next page.</p>
        </div>

        {error ? (
          <Callout role="alert" tone="danger" icon={AlertCircle}>{error}</Callout>
        ) : null}

        {sent ? (
          <Callout role="status" tone="success" icon={CheckCircle2}>{sent}</Callout>
        ) : null}

        <Button type="submit" disabled={isPending} data-testid="btn-admin-send-message">
          <Send aria-hidden="true" className="size-3.5" />
          {isPending ? "Sending" : "Send message"}
        </Button>
      </form>

      <ConfirmModal
        open={pendingAll !== null}
        onOpenChange={(open) => {
          if (!open) setPendingAll(null);
        }}
        title="Send to every learner?"
        description="Every active learner gets this message once, on their next page. A sent message cannot be taken back."
        confirmText="Send to everyone"
        tone="warn"
        icon={Send}
        pending={isPending}
        onConfirm={() => {
          const target = pendingAll;
          setPendingAll(null);
          if (target) send(target.form, target.data);
        }}
      />
    </section>
  );
}
