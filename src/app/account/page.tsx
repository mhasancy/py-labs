import type { Metadata } from "next";
import Link from "@/components/link";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { Check, LogOut, ShieldCheck } from "lucide-react";
import { Button, ButtonLink, buttonClass } from "@/components/ui";
import { PageHero, StatStrip } from "@/components/run-it";
import { cn } from "@/lib/utils";
import { signOut } from "@/app/actions/sign-out";
import { ChangePasswordForm } from "@/components/change-password-form";
import { DeleteAccountForm } from "@/components/delete-account-form";
import { PhoneForm } from "@/components/phone-form";
import { ProfileNameForm } from "@/components/profile-form";
import { GoogleMark } from "@/components/google-mark";
import { UserHandle } from "@/components/user-handle";
import { SecurityQuestionsForm } from "@/components/security-questions-form";
import { fileStorageSummary } from "@/db/queries/files";
import { leaderboardHiddenFor, learningTotalsFor, streakForUser } from "@/db/queries/analytics";
import { LeaderboardVisibilityForm } from "@/components/leaderboard-visibility-form";
import { hasPassword, linkedProviders, listSecurityQuestions } from "@/db/queries/auth";
import { ActiveSessionsCard } from "@/components/active-sessions-card";
import { getActiveSessionsForUser } from "@/db/queries/sessions";
import { currentUser, currentSessionToken, signInPath } from "@/lib/session";
import { googleEnabled } from "@/lib/google";
import { isPlaceholderEmail, maskPhone } from "@/lib/recovery";
import { PHONE_RECOVERY_ENABLED } from "@/lib/recovery-channels";

export const metadata: Metadata = {
  title: "Account and profile",
  description: "Manage your profile identity, security credentials, and account recovery options.",
};

const memberSince = (stamp: number) =>
  new Intl.DateTimeFormat("en-US", { month: "long", year: "numeric" }).format(
    new Date(stamp),
  );

export default async function AccountPage({
  searchParams,
}: {
  searchParams: Promise<{ link?: string }>;
}) {
  const user = await currentUser();
  if (!user) redirect(await signInPath("/account"));
  const currentToken = await currentSessionToken();
  // XP and completed lessons come from the totals row the header already read;
  // the full progress snapshot would add five reads for three figures.
  const [passwordEnabled, providers, securityQuestions, activeSessions, totals, streak, storage, leaderboardHidden, { link }] = await Promise.all([
    hasPassword(user.id),
    linkedProviders(user.id),
    listSecurityQuestions(user.id),
    getActiveSessionsForUser(user.id, currentToken ?? undefined),
    learningTotalsFor(user.id),
    streakForUser(user.id),
    fileStorageSummary(user.id),
    leaderboardHiddenFor(user.id),
    searchParams,
  ]);
  const googleLinked = providers.includes("google");
  const verifiedPhone = PHONE_RECOVERY_ENABLED && user.phoneVerifiedAt ? user.phone : null;
  const noRecoveryYet =
    !googleLinked && !verifiedPhone && securityQuestions.length < 2;
  const displayEmail = isPlaceholderEmail(user.email) ? null : user.email;

  const completedLessonsCount = totals.completedLessons;

  const initials = (user.name || user.username || "U")
    .split(" ")
    .map((w) => w[0])
    .filter(Boolean)
    .slice(0, 2)
    .join("")
    .toUpperCase();

  const recoveryMethodsCount =
    (googleLinked ? 1 : 0) +
    (verifiedPhone ? 1 : 0) +
    (securityQuestions.length >= 2 ? 1 : 0);


  return (
    <div className="page-stack">
      <PageHero
        id="account-title"
        className="head-wide"
        title="Account & Profile"
        lede={`Member since ${memberSince(user.createdAt)}${user.school ? `, ${user.school}` : ""}.`}
        panel={
          <div className="flex flex-wrap items-center gap-x-5 gap-y-3 lg:justify-end">
            <div className="flex min-w-0 items-center gap-4">
              <div
                className="flex size-14 shrink-0 items-center justify-center rounded-md bg-primary text-xl font-bold text-primary-foreground"
                aria-hidden="true"
              >
                {initials}
              </div>
              <div className="min-w-0">
                <h2 className="truncate text-xl font-bold tracking-tight" data-testid="text-account-name">
                  {user.name}
                </h2>
                <div className="flex items-center gap-2" data-testid="text-account-username">
                  <UserHandle username={user.username} email={user.email} size="sm" />
                  <span className="text-sm text-muted-foreground">{user.role === "admin" ? "Admin" : "Learner"}</span>
                </div>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <ButtonLink href="/certificates" variant="outline" size="sm" data-testid="link-account-certificate">
                Certificate
              </ButtonLink>
              <form action={signOut}>
                <Button variant="danger-outline" size="sm" type="submit" data-testid="button-account-signout">
                  <LogOut aria-hidden="true" />
                  <span>Sign out</span>
                </Button>
              </form>
            </div>
          </div>
        }
      />

      {noRecoveryYet ? (
        <div
          role="status"
          className="stack-near flex flex-col gap-3 rounded-md border border-warning-border bg-warning-subtle px-panel py-3 sm:flex-row sm:items-center sm:justify-between"
          data-testid="text-no-recovery"
        >
          <div>
            <p className="text-base font-semibold text-warning-text">No recovery method configured yet</p>
            <p className="max-w-2xl text-base">
              If you forget your password, nobody can let you back in without one. Save security questions or link Google
              {PHONE_RECOVERY_ENABLED ? ", or verify a phone number" : ""}.
            </p>
          </div>
          <a href="#account-recovery" className={cn(buttonClass({ variant: "outline" }), "shrink-0")}>
            Set one up
          </a>
        </div>
      ) : null}

      <StatStrip
        label="Your learning at a glance"
        testId="account-stats"
        stats={[
          { label: "Lifetime XP", value: totals.totalXp.toLocaleString() },
          { label: "Streak", value: `${streak} ${streak === 1 ? "day" : "days"}` },
          { label: "Lessons completed", value: completedLessonsCount },
          { label: "Files", value: storage.count },
        ]}
      />

      {/* Admin Privileges (Admins Only) */}
      {user.role === "admin" ? (
        <section
          aria-labelledby="account-admin"
          className="flex flex-col gap-3 rounded-md border border-border bg-muted px-panel py-4 sm:flex-row sm:items-center sm:justify-between"
          data-testid="card-admin-privileges"
        >
          <div>
            <h2 id="account-admin" className="text-title">
              You are an administrator
            </h2>
            <p className="text-base text-muted-foreground">
              Manage learners, approve account recovery, watch storage, and read feedback.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <ButtonLink href="/admin">Admin console</ButtonLink>
            <ButtonLink href="/admin/files" variant="outline">
              Storage and quota
            </ButtonLink>
          </div>
        </section>
      ) : null}

      <div>
        <SettingsRow id="account-profile" title="Profile" lede="Your name and institute, as other learners see them.">
          <ProfileNameForm currentName={user.name} currentSchool={user.school} username={user.username ?? ""} />
        </SettingsRow>

        <SettingsRow id="account-leaderboard" title="Leaderboard" lede="Boards show your first name and last initial, never your username.">
          <LeaderboardVisibilityForm initialShown={!leaderboardHidden} />
        </SettingsRow>

        <SettingsRow id="account-password" title="Password" lede="A new password signs out your other devices.">
          <ChangePasswordForm />
        </SettingsRow>

        <SettingsRow
          id="account-recovery"
          title="Ways back in"
          lede="How you get your ID back if you forget the password. One is enough, two is safer."
        >
          <div className="space-y-block">
            {link === "ok" ? (
              <p
                role="status"
                className="rounded-md border border-success-border bg-success-subtle px-3 py-2 text-sm font-medium text-success-text"
                data-testid="text-link-ok"
              >
                Google is now linked to your ID.
              </p>
            ) : null}
            {link === "taken" ? (
              <p
                role="alert"
                className="rounded-md border border-danger-border bg-danger-subtle px-3 py-2 text-sm font-medium text-danger-text"
                data-testid="text-link-taken"
              >
                That Google account is already linked to a different ID.
              </p>
            ) : null}
            {link === "email-conflict" ? (
              <p
                role="alert"
                className="rounded-md border border-danger-border bg-danger-subtle px-3 py-2 text-sm font-medium text-danger-text"
                data-testid="text-link-conflict"
              >
                Another PyLabs ID already uses that Google email address.
              </p>
            ) : null}

            {noRecoveryYet ? null : (
              <p className="flex items-center gap-2 text-base font-semibold text-success-text">
                <ShieldCheck className="size-5 shrink-0" aria-hidden="true" />
                Your ID is protected with {recoveryMethodsCount} recovery {recoveryMethodsCount === 1 ? "method" : "methods"}.
              </p>
            )}

            <div className="grid items-start gap-x-column gap-y-block xl:grid-cols-2">
            <RecoveryMethod
              title="Private security questions"
              done={securityQuestions.length >= 2}
              doneLabel="Configured (2/2)"
              todoLabel="Not configured"
              lede={
                securityQuestions.length >= 2
                  ? "Two private questions are saved. Answer them on the recovery page to reset your password."
                  : "Save answers to two private questions, and recover without an email."
              }
            >
              <SecurityQuestionsForm
                configuredKeys={securityQuestions.map((q) => q.questionKey)}
                passwordEnabled={passwordEnabled}
              />
            </RecoveryMethod>

            <div className="space-y-block">
            <RecoveryMethod
              title="Google linking"
              done={googleLinked}
              doneLabel="Linked"
              todoLabel="Unlinked"
              doneTestId="status-google-linked"
              lede={
                googleLinked
                  ? "You can sign in with “Continue with Google”."
                  : "Link your Google account to sign in with one press and to recover your ID."
              }
            >
              {googleEnabled() && !googleLinked ? (
                <form method="post" action="/api/auth/google">
                  <input type="hidden" name="mode" value="link" />
                  <input type="hidden" name="next" value="/account" />
                  <button
                    type="submit"
                    className={buttonClass({ variant: "outline" })}
                    data-testid="button-link-google"
                  >
                    <GoogleMark size={15} />
                    Link Google account
                  </button>
                </form>
              ) : null}
            </RecoveryMethod>

            {PHONE_RECOVERY_ENABLED ? (
              <RecoveryMethod
                title="SMS phone recovery"
                done={Boolean(verifiedPhone)}
                doneLabel="Verified"
                todoLabel="Not added"
                lede={
                  verifiedPhone ? (
                    <>
                      Codes sent to:{" "}
                      <strong className="font-semibold text-foreground" data-testid="text-phone-masked">
                        {maskPhone(verifiedPhone)}
                      </strong>
                    </>
                  ) : (
                    "Add and verify a recovery phone number."
                  )
                }
              >
                <PhoneForm currentPhone={verifiedPhone} unverifiedPhone={user.phoneVerifiedAt ? null : user.phone} />
              </RecoveryMethod>
            ) : null}
            </div>
            </div>

            <p className="text-base text-muted-foreground">
              If you are ever locked out, choose Forgot your password on the sign-in page.
            </p>
          </div>
        </SettingsRow>

        <SettingsRow id="account-details" title="Account details" lede="Identity and sign-in status.">
          <dl className="border-b border-border-subtle text-base">
            <div className="flex flex-wrap items-baseline justify-between gap-x-block border-t border-border-subtle py-3">
              <dt className="text-muted-foreground">Email address</dt>
              <dd className="font-semibold break-all" data-testid="text-account-email">
                {displayEmail ? displayEmail : <span className="font-normal text-muted-foreground">None linked (add Google)</span>}
              </dd>
            </div>
            <div className="flex flex-wrap items-baseline justify-between gap-x-block border-t border-border-subtle py-3">
              <dt className="text-muted-foreground">Password</dt>
              <dd className="flex items-center gap-1.5 font-semibold">
                {passwordEnabled ? <Check className="size-4 text-success-text" aria-hidden="true" /> : null}
                {passwordEnabled ? "Set" : "Not configured"}
              </dd>
            </div>
            <div className="flex flex-wrap items-baseline justify-between gap-x-block border-t border-border-subtle py-3">
              <dt className="text-muted-foreground">Linked providers</dt>
              <dd className="font-semibold">
                {providers.length ? providers.map((p) => (p === "google" ? "Google" : p)).join(", ") : "None (ID and password only)"}
              </dd>
            </div>
          </dl>
        </SettingsRow>

        <SettingsRow id="account-sessions" title="Signed-in devices" lede="Sign out a device you do not recognise.">
          <ActiveSessionsCard sessions={activeSessions} />
        </SettingsRow>

        {/* Delete account (learners only) */}
        {user.role !== "admin" ? (
          <SettingsRow id="account-delete" title="Delete my account" lede="Permanent. Your progress, files and certificates go with it." tone="danger">
            <DeleteAccountForm />
          </SettingsRow>
        ) : null}
      </div>
    </div>
  );
}

/** One settings row: what it is on the left, the form on the right, a rule between rows. */
function SettingsRow({
  id,
  title,
  lede,
  tone = "neutral",
  children,
}: {
  id: string;
  title: string;
  lede?: string;
  tone?: "neutral" | "danger";
  children: ReactNode;
}) {
  return (
    <section aria-labelledby={id} className="frame scroll-mt-16 gap-y-4 border-t border-border py-group first:border-t-0 first:pt-0 lg:gap-x-section">
      <div className="lg:col-span-4">
        <h2 id={id} className={`scroll-mt-20 text-title ${tone === "danger" ? "text-danger-text" : ""}`}>
          {title}
        </h2>
        {lede ? <p className="max-w-sm text-base text-muted-foreground">{lede}</p> : null}
      </div>
      <div className="min-w-0 lg:col-span-8">{children}</div>
    </section>
  );
}

/** A recovery method inside "Ways back in": title, a done or to-do mark, one line and its form. */
function RecoveryMethod({
  title,
  done,
  doneLabel,
  todoLabel,
  doneTestId,
  lede,
  children,
}: {
  title: string;
  done: boolean;
  doneLabel: string;
  todoLabel: string;
  doneTestId?: string;
  lede: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div className="min-w-0 space-y-3 border-t border-border-subtle pt-4">
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-item">{title}</h3>
          {done ? (
            <span
              className="flex items-center gap-1 rounded-sm border border-success-border bg-success-subtle px-2 py-0.5 text-xs font-semibold text-success-text"
              data-testid={doneTestId}
            >
              <Check aria-hidden="true" className="size-3" /> {doneLabel}
            </span>
          ) : (
            <span className="text-sm text-muted-foreground">{todoLabel}</span>
          )}
        </div>
        <p className="text-base text-muted-foreground">{lede}</p>
      </div>
      {children}
    </div>
  );
}
