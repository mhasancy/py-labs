"use client";

/**
 * The password policy as a live, colour-coded checklist. It renders the exact
 * rules the server enforces (PASSWORD_RULES in lib/scoring.ts), so the UI and
 * the validation can never drift apart. Green tick = met, red cross = missing.
 */
import { CheckCircle2, XCircle } from "lucide-react";
import { PASSWORD_RULES } from "@/lib/account-rules";

export function PasswordChecklist({
  password,
  matchState,
  testId = "password-rules",
}: {
  password: string;
  /** Confirm-field state, rendered as the sixth cell so the grid balances 3/3. */
  matchState?: "match" | "mismatch";
  testId?: string;
}) {
  return (
    <ul
      className="grid grid-cols-1 gap-x-4 gap-y-1.5 sm:grid-cols-2"
      data-testid={testId}
    >
      {PASSWORD_RULES.map((rule) => {
        const pass = rule.test(password);
        return (
          <li
            key={rule.label}
            className={`flex items-center gap-1.5 text-xs font-medium ${
              pass ? "text-success-text" : "text-danger-text"
            }`}
          >
            {pass ? (
              <CheckCircle2 size={13} className="shrink-0" />
            ) : (
              <XCircle size={13} className="shrink-0" />
            )}
            {rule.label}
          </li>
        );
      })}
      {matchState ? (
        <li
          role="status"
          className={`flex items-center gap-1.5 text-xs font-medium ${
            matchState === "match" ? "text-success-text" : "text-danger-text"
          }`}
          data-testid="text-confirm-status"
        >
          {matchState === "match" ? (
            <CheckCircle2 size={13} className="shrink-0" />
          ) : (
            <XCircle size={13} className="shrink-0" />
          )}
          {matchState === "match" ? "Passwords match" : "Passwords do not match yet"}
        </li>
      ) : null}
    </ul>
  );
}

/** One-line summary of every rule, for hints where a live list would be noise. */
export const PASSWORD_HINT =
  "8–64 characters with at least one lowercase letter, one uppercase letter, one digit and one symbol.";
