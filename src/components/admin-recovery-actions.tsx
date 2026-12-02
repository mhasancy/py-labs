"use client";

import { useState, useTransition } from "react";
import { Check, Loader2, X } from "lucide-react";
import {
  approveRecovery,
  rejectRecovery,
  type AdminRecoveryDecision,
} from "@/app/actions/admin";
import { Button, Field, Input } from "@/components/ui";
import { ConfirmModal } from "@/components/confirm-modal";

export function AdminRecoveryActions({
  requestId,
  pendingRequest,
}: {
  requestId: number;
  pendingRequest: boolean;
}) {
  const [pending, startTransition] = useTransition();
  const [result, setResult] = useState<AdminRecoveryDecision | null>(null);
  const [confirmReject, setConfirmReject] = useState(false);
  const [reference, setReference] = useState("");

  const executeDecision = (decision: "approve" | "reject") => {
    setConfirmReject(false);
    startTransition(async () => {
      const next =
        decision === "approve"
          ? await approveRecovery(requestId, reference)
          : await rejectRecovery(requestId);
      setResult(next);
    });
  };

  return (
    <div className="space-y-3">
      {pendingRequest && !result?.ok ? (
        <div className="space-y-2">
        <Field
          label="Reference code from the learner"
          htmlFor={`recovery-reference-${requestId}`}
          hint="Verify the learner's identity first, then ask them for the code shown in the browser that sent the request. Anyone can file a request for a username; approve only the one whose code matches."
        >
          <Input
            id={`recovery-reference-${requestId}`}
            value={reference}
            onChange={(event) => setReference(event.target.value)}
            placeholder="XXXX-XXXX"
            autoComplete="off"
            spellCheck={false}
            maxLength={16}
            className="max-w-48 font-mono uppercase placeholder:normal-case"
            data-testid={`input-recovery-reference-${requestId}`}
          />
        </Field>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            size="sm"
            onClick={() => executeDecision("approve")}
            disabled={pending || reference.trim().length === 0}
            data-testid={`button-approve-recovery-${requestId}`}
          >
            {pending ? <Loader2 size={14} className="animate-spin" /> : <Check size={14} />}
            Approve reset request
          </Button>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={() => setConfirmReject(true)}
            disabled={pending}
            data-testid={`button-reject-recovery-${requestId}`}
          >
            <X size={14} /> Reject
          </Button>
        </div>
        </div>
      ) : null}

      {result ? (
        <div
          role={result.ok ? "status" : "alert"}
          className={
            result.ok
              ? "rounded-md border border-success-border bg-success-subtle px-3 py-2 text-sm text-success-text"
              : "rounded-md border border-danger-border bg-danger-subtle px-3 py-2 text-sm text-danger-text"
          }
          data-testid={`text-recovery-decision-${requestId}`}
        >
          <p className="font-medium">{result.message}</p>
        </div>
      ) : null}

      <ConfirmModal
        open={confirmReject}
        onOpenChange={setConfirmReject}
        title="Reject password-reset request?"
        description="Are you sure you want to reject this account recovery request?"
        confirmText="Reject request"
        cancelText="Cancel"
        tone="danger"
        pending={pending}
        onConfirm={() => executeDecision("reject")}
      />
    </div>
  );
}

