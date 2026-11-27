"use client";

/** Account recovery with an explicit, learner-selected method. */
import { useActionState, useEffect, useState } from "react";
import {
  AlertTriangle,
  HelpCircle,
  Info,
  KeyRound,
  Loader2,
  MessageSquareText,
  ShieldQuestion,
} from "lucide-react";
import Link from "next/link";
import {
  confirmAdminRecovery,
  confirmRecovery,
  confirmSecurityRecovery,
  requestAdminRecoveryHelp,
  sendRecoveryPhoneCode,
  startRecovery,
  type RecoveryCodeStart,
  type RecoveryStart,
} from "@/app/actions/auth";
import { Button, ButtonLink, Card, Field, Input } from "@/components/ui";
import { UserHandle } from "@/components/user-handle";
import { PasswordInput } from "@/components/password-input";
import { PASSWORD_HINT } from "@/components/password-rules";
import type { ActionResult, FormResult } from "@/lib/scoring";

type StartState = RecoveryStart | null;
type Method = "questions" | "admin" | null;

export function ForgotForm() {
  const [start, startSubmit, startPending] = useActionState<
    StartState,
    FormData
  >(startRecovery, null);
  const [phoneStart, phoneStartSubmit, phoneStartPending] = useActionState<
    RecoveryCodeStart | null,
    FormData
  >(sendRecoveryPhoneCode, null);
  const [phoneDone, phoneDoneSubmit, phoneDonePending] = useActionState<
    ActionResult | null,
    FormData
  >(confirmRecovery, null);
  const [questionDone, questionSubmit, questionPending] = useActionState<
    ActionResult | null,
    FormData
  >(confirmSecurityRecovery, null);
  const [adminDone, adminSubmit, adminPending] = useActionState<
    ActionResult | null,
    FormData
  >(confirmAdminRecovery, null);
  const [request, requestSubmit, requestPending] = useActionState<
    FormResult | null,
    FormData
  >(requestAdminRecoveryHelp, null);

  const [identity, setIdentity] = useState("");
  const [method, setMethod] = useState<Method>(null);
  const [phoneCode, setPhoneCode] = useState("");
  const [answer1, setAnswer1] = useState("");
  const [answer2, setAnswer2] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");

  if (!start) {
    return (
      <Card className="mx-auto w-full max-w-md space-y-5 rounded-2xl border-border bg-card p-6 shadow-card sm:p-8">
        <header className="space-y-1.5">
          <h1 className="text-3xl font-bold leading-snug tracking-tight">Recover your ID</h1>
          <p className="text-sm text-muted-foreground">
            Enter your username first. You will choose from the recovery methods
            that are ready on that ID.
          </p>
        </header>
        <form action={startSubmit} className="space-y-4">
          <Field label="Username or linked email">
            <Input
              name="identity"
              autoComplete="username"
              required
              value={identity}
              onChange={(event) => setIdentity(event.target.value)}
              data-testid="input-recovery-identity"
            />
          </Field>
          <Button
            type="submit"
            size="lg"
            className="w-full"
            disabled={startPending}
            data-testid="button-start-recovery"
          >
            {startPending ? (
              <Loader2 size={16} className="animate-spin" />
            ) : (
              <KeyRound size={16} />
            )}
            Find recovery methods
          </Button>
        </form>
        <p className="text-center text-sm text-muted-foreground">
          Remembered it?{" "}
          <Link href="/signin" className="font-medium text-primary-text hover:underline">
            Sign in
          </Link>
        </p>
      </Card>
    );
  }

  if (start.stage === "unknown") {
    return (
      <Shell>
        <Notice tone="bad" icon="warn" testid="text-recovery-unknown">
          {start.message}
        </Notice>
        <a
          href="/forgot"
          className="block text-center text-sm font-medium text-primary-text hover:underline"
        >
          Try another ID
        </a>
      </Shell>
    );
  }

  if (phoneStart?.ok) {
    return (
      <ResetShell
        title="Check your phone"
        lead={
          <>
            A six-digit code was sent to{" "}
            <strong data-testid="text-masked-phone">
              {phoneStart.maskedPhone}
            </strong>
            . It expires in ten minutes.
          </>
        }
      >
        <div
          className="rounded-lg border border-border bg-muted p-3 text-sm"
          data-testid="sample-sms"
        >
          <p className="flex items-center gap-1.5 font-medium">
            <MessageSquareText size={14} className="text-primary-text" /> The message
            looks like:
          </p>
          <p className="mt-1 rounded bg-card px-2.5 py-1.5 font-mono text-xs">
            PyLabs code: 123456. It expires in 10 minutes.
          </p>
          <p className="mt-1.5 flex items-center gap-1 text-xs text-warning-text">
            <AlertTriangle size={12} /> 123456 is a sample, not your real code.
          </p>
        </div>
        <form action={phoneDoneSubmit} className="space-y-4">
          <input type="hidden" name="identity" value={phoneStart.username} />
          <Field label="Code from the text" hint="Six digits (e.g. 583214).">
            <Input
              name="code"
              inputMode="numeric"
              pattern="\d{6}"
              maxLength={6}
              required
              className="tracking-[0.4em]"
              placeholder="••••••"
              value={phoneCode}
              onChange={(event) => setPhoneCode(event.target.value)}
              data-testid="input-otp"
            />
          </Field>
          <PasswordFields
            next={next}
            confirm={confirm}
            setNext={setNext}
            setConfirm={setConfirm}
          />
          <ActionError state={phoneDone} />
          <SubmitReset pending={phoneDonePending} />
        </form>
      </ResetShell>
    );
  }

  const automaticMethods =
    Number(start.google) +
    Number(Boolean(start.phone)) +
    Number(start.questions.length === 2);
  const approvedAdmin = start.admin.status === "approved";

  if (method === "questions" && start.questions.length === 2) {
    return (
      <ResetShell
        title="Answer your questions"
        lead="Capitalisation does not matter. Both private answers must match."
      >
        <form action={questionSubmit} className="space-y-4">
          <input type="hidden" name="identity" value={start.username} />
          {start.questions.map((question, index) => (
            <Field key={question.key} label={question.prompt}>
              <input
                type="hidden"
                name={`question${index + 1}`}
                value={question.key}
              />
              <Input
                name={`answer${index + 1}`}
                autoComplete="off"
                minLength={2}
                maxLength={80}
                required
                value={index === 0 ? answer1 : answer2}
                onChange={(event) =>
                  index === 0
                    ? setAnswer1(event.target.value)
                    : setAnswer2(event.target.value)
                }
                data-testid={`input-recovery-answer-${index + 1}`}
              />
            </Field>
          ))}
          <PasswordFields
            next={next}
            confirm={confirm}
            setNext={setNext}
            setConfirm={setConfirm}
          />
          <ActionError state={questionDone} />
          <SubmitReset pending={questionPending} />
        </form>
        <Button
          type="button"
          variant="ghost"
          className="w-full"
          onClick={() => setMethod(null)}
        >
          Choose another method
        </Button>
      </ResetShell>
    );
  }

  if (method === "admin" && approvedAdmin) {
    return (
      <ResetShell
        title="Reset your password"
        lead="An administrator approved your request. This one-time approval is ready in this browser. Choose your new password below."
      >
        <form action={adminSubmit} className="space-y-4">
          <input type="hidden" name="identity" value={start.username} />
          <PasswordFields
            next={next}
            confirm={confirm}
            setNext={setNext}
            setConfirm={setConfirm}
          />
          <ActionError state={adminDone} />
          <SubmitReset pending={adminPending} />
        </form>
        <Button
          type="button"
          variant="ghost"
          className="w-full"
          onClick={() => setMethod(null)}
        >
          Choose another method
        </Button>
      </ResetShell>
    );
  }

  return (
    <Shell>
      <header className="space-y-1.5">
        <h1 className="text-3xl font-bold leading-snug tracking-tight">Choose how to recover</h1>
        <p className="text-sm text-muted-foreground inline-flex items-center gap-1.5">
          <span>Recovery methods ready for</span>
          <UserHandle username={start.username} size="sm" />
        </p>
      </header>

      {!automaticMethods && start.admin.status === "none" ? (
        <Notice tone="warn" icon="warn" testid="text-recovery-none">
          This ID has no recovery method yet. You can request a supervised
          reset from an administrator below.
        </Notice>
      ) : null}

      <div className="space-y-3" role="list" aria-label="Recovery methods">
        {start.google ? (
          <MethodCard
            title="Continue with linked Google"
            detail="Use the Google account already attached to this ID."
          >
            <ButtonLink
              href="/signin"
              variant="outline"
              data-testid="link-google-signin"
            >
              Go to Google sign-in
            </ButtonLink>
          </MethodCard>
        ) : null}

        {start.phone ? (
          <MethodCard
            title="Text a verified phone"
            detail={`Send a six-digit code to ${start.phone.maskedPhone}.`}
          >
            <form action={phoneStartSubmit}>
              <input type="hidden" name="identity" value={start.username} />
              <Button
                type="submit"
                variant="outline"
                size="sm"
                disabled={phoneStartPending}
                data-testid="button-send-recovery-code"
              >
                {phoneStartPending ? (
                  <Loader2 size={14} className="animate-spin" />
                ) : null}
                Send code
              </Button>
            </form>
            {phoneStart && !phoneStart.ok ? (
              <p className="mt-2 text-sm font-medium text-danger-text" role="alert">
                {phoneStart.message}
              </p>
            ) : null}
          </MethodCard>
        ) : null}

        {start.questions.length === 2 ? (
          <MethodCard
            title="Answer security questions"
            detail="Answer the two private questions saved on this profile."
          >
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setMethod("questions")}
              data-testid="button-use-security-questions"
            >
              <ShieldQuestion size={14} /> Answer questions
            </Button>
          </MethodCard>
        ) : null}

        {approvedAdmin ? (
          <MethodCard
            title="Administrator-approved reset"
            detail="Administrator has approved your request. Click below to reset your password."
          >
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setMethod("admin")}
              data-testid="button-use-admin-reset"
            >
              Go to password reset
            </Button>
          </MethodCard>
        ) : null}
      </div>

      <div className="border-t border-border pt-5">
        <h2 className="flex items-center gap-2 text-sm font-semibold">
          <HelpCircle size={16} className="text-primary-text" />
          Don’t remember or cannot use these methods?
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Ask an administrator to approve a one-time reset in this browser.
          Approval does not reveal your files or profile secrets.
        </p>
        {start.admin.status === "pending" && start.admin.reference ? (
          <Notice tone="warn" icon="info" testid="text-admin-recovery-pending">
            Your request is waiting for an administrator. Your reference code
            is{" "}
            <span className="font-mono font-semibold" data-testid="text-admin-recovery-reference">
              {start.admin.reference}
            </span>
            . Give it to the administrator when they verify your identity. The
            special reset method appears only after approval.
          </Notice>
        ) : start.admin.status === "approved_elsewhere" ? (
          <Notice
            tone="warn"
            icon="info"
            testid="text-admin-recovery-other-browser"
          >
            Administrator approved this request, but it can only be used in the
            browser that sent it. Return to that browser to reset the password.
          </Notice>
        ) : start.admin.status === "cooldown" ? (
          <AdminCooldownRequest
            username={start.username}
            retryAt={start.admin.retryAt}
            serverNow={start.admin.serverNow}
            action={requestSubmit}
            pending={requestPending}
            state={request}
          />
        ) : !approvedAdmin ? (
          <form action={requestSubmit} className="mt-3 space-y-3">
            {start.admin.status === "pending" ? (
              <p className="text-sm text-muted-foreground" data-testid="text-admin-recovery-pending-elsewhere">
                A request for this account is waiting from another browser. If
                that was not you, send a new request from this browser. It
                replaces the other one, and you will get a reference code to
                give the administrator.
              </p>
            ) : null}
            <input type="hidden" name="identity" value={start.username} />
            <Button
              type="submit"
              variant="outline"
              size="sm"
              disabled={requestPending || request?.ok === true}
              data-testid="button-request-admin-recovery"
            >
              {requestPending ? (
                <Loader2 size={14} className="animate-spin" />
              ) : null}
              Request administrator help
            </Button>
            {request ? (
              <p
                role={request.ok ? "status" : "alert"}
                className={
                  request.ok
                    ? "text-sm font-medium text-success-text"
                    : "text-sm font-medium text-danger-text"
                }
                data-testid="text-admin-recovery-request"
              >
                {request.message}
              </p>
            ) : null}
          </form>
        ) : null}
        {start.admin.status === "pending" ? (
          <form action={startSubmit} className="mt-3">
            <input type="hidden" name="identity" value={start.username} />
            <Button
              type="submit"
              variant="ghost"
              size="sm"
              disabled={startPending}
            >
              {startPending ? (
                <Loader2 size={14} className="animate-spin" />
              ) : null}
              Check approval status
            </Button>
          </form>
        ) : null}
      </div>

      <a
        href="/forgot"
        className="block text-center text-sm font-medium text-primary-text hover:underline"
      >
        Start over with another ID
      </a>
    </Shell>
  );
}

function PasswordFields({
  next,
  confirm,
  setNext,
  setConfirm,
}: {
  next: string;
  confirm: string;
  setNext: (value: string) => void;
  setConfirm: (value: string) => void;
}) {
  return (
    <>
      <Field label="New password" hint={PASSWORD_HINT}>
        <PasswordInput
          name="next"
          autoComplete="new-password"
          minLength={8}
          maxLength={64}
          required
          value={next}
          onChange={(event) => setNext(event.target.value)}
          data-testid="input-new-password"
        />
      </Field>
      <Field label="Confirm new password" hint="Type the same password again.">
        <PasswordInput
          name="confirm"
          autoComplete="new-password"
          minLength={8}
          maxLength={64}
          required
          value={confirm}
          onChange={(event) => setConfirm(event.target.value)}
          data-testid="input-confirm-new-password"
        />
      </Field>
    </>
  );
}

function AdminCooldownRequest({
  username,
  retryAt,
  serverNow,
  action,
  pending,
  state,
}: {
  username: string;
  retryAt: number;
  serverNow: number;
  action: (payload: FormData) => void;
  pending: boolean;
  state: FormResult | null;
}) {
  const [clock, setClock] = useState(serverNow);

  useEffect(() => {
    const timer = window.setInterval(() => setClock(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const seconds = Math.max(0, Math.ceil((retryAt - clock) / 1000));
  const ready = seconds === 0;
  const wait =
    seconds >= 3600
      ? `${Math.ceil(seconds / 3600)} hour${Math.ceil(seconds / 3600) === 1 ? "" : "s"}`
      : seconds >= 60
        ? `${Math.ceil(seconds / 60)} minute${Math.ceil(seconds / 60) === 1 ? "" : "s"}`
        : `${seconds} second${seconds === 1 ? "" : "s"}`;

  return (
    <form action={action} className="mt-3 space-y-3">
      <input type="hidden" name="identity" value={username} />
      <Notice tone="warn" icon="info" testid="text-admin-recovery-cooldown">
        {ready
          ? "You can request administrator help again now."
          : `You can request administrator help again in ${wait}. Each completed request doubles the next waiting time.`}
      </Notice>
      <Button
        type="submit"
        variant="outline"
        size="sm"
        disabled={!ready || pending || state?.ok === true}
        data-testid="button-request-admin-recovery"
      >
        {pending ? <Loader2 size={14} className="animate-spin" /> : null}
        Request administrator help again
      </Button>
      {state ? (
        <p
          role={state.ok ? "status" : "alert"}
          className={
            state.ok
              ? "text-sm font-medium text-success-text"
              : "text-sm font-medium text-danger-text"
          }
          data-testid="text-admin-recovery-request"
        >
          {state.message}
        </p>
      ) : null}
    </form>
  );
}

function ActionError({ state }: { state: ActionResult | null }) {
  return state && !state.ok ? (
    <p
      role="alert"
      className="rounded-lg border border-danger-border bg-danger-subtle px-3 py-2 text-sm text-danger-text"
      data-testid="text-recovery-error"
    >
      {state.message}
    </p>
  ) : null;
}

function SubmitReset({ pending }: { pending: boolean }) {
  return (
    <Button
      type="submit"
      size="lg"
      className="w-full"
      disabled={pending}
      data-testid="button-confirm-recovery"
    >
      {pending ? <Loader2 size={16} className="animate-spin" /> : null}
      Set new password
    </Button>
  );
}

function MethodCard({
  title,
  detail,
  children,
}: {
  title: string;
  detail: string;
  children: React.ReactNode;
}) {
  return (
    <div
      className="rounded-lg border border-border bg-card p-4 transition-colors hover:border-primary-border hover:bg-primary-subtle"
      role="listitem"
    >
      <h2 className="font-semibold">{title}</h2>
      <p className="mt-1 mb-3 text-sm text-muted-foreground">{detail}</p>
      {children}
    </div>
  );
}

function ResetShell({
  title,
  lead,
  children,
}: {
  title: string;
  lead: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <Card className="mx-auto w-full max-w-md space-y-5 rounded-2xl border-border bg-card p-6 shadow-card sm:p-8">
      <header className="space-y-1.5">
        <h1 className="text-3xl font-bold leading-snug tracking-tight">{title}</h1>
        <p className="text-sm text-muted-foreground">{lead}</p>
      </header>
      {children}
    </Card>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <Card className="mx-auto w-full max-w-lg space-y-5 rounded-2xl border-border bg-card p-6 shadow-card sm:p-8">
      {children}
    </Card>
  );
}

function Notice({
  tone,
  icon,
  testid,
  children,
}: {
  tone: "good" | "warn" | "bad";
  icon: "info" | "warn";
  testid: string;
  children: React.ReactNode;
}) {
  const styles = {
    good: "border-success-border bg-success-subtle text-success-text",
    warn: "border-warning-border bg-warning-subtle text-warning-text",
    bad: "border-danger-border bg-danger-subtle text-danger-text",
  }[tone];
  const Icon = icon === "warn" ? AlertTriangle : Info;
  return (
    <div
      className={`flex items-start gap-2.5 rounded-lg border px-3 py-2.5 text-sm ${styles}`}
      data-testid={testid}
    >
      <Icon size={16} className="mt-0.5 shrink-0" />
      <div className="[&_strong]:font-semibold">{children}</div>
    </div>
  );
}
