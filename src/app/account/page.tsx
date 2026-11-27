import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import {
  Award,
  CheckCircle2,
  Fingerprint,
  Flame,
  HardDrive,
  KeyRound,
  Layers,
  LifeBuoy,
  LogOut,
  School,
  Shield,
  ShieldAlert,
  ShieldCheck,
  ShieldQuestion,
  Smartphone,
  Trash2,
  UserRound,
  Zap,
} from "lucide-react";
import { Button, ButtonLink, buttonClass } from "@/components/ui";
import { PageHero, StatStrip, Window } from "@/components/run-it";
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
import { progressSnapshot } from "@/db/queries/analytics";
import { hasPassword, linkedProviders, listSecurityQuestions } from "@/db/queries/auth";
import { ActiveSessionsCard } from "@/components/active-sessions-card";
import { getActiveSessionsForUser } from "@/db/queries/sessions";
import { currentUser, currentSessionToken, signInPath } from "@/lib/session";
import { googleEnabled } from "@/lib/google";
import { isPlaceholderEmail, maskPhone } from "@/lib/recovery";

export const metadata: Metadata = {
  title: "Account & Profile",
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
  const [passwordEnabled, providers, securityQuestions, activeSessions, progress, storage, { link }] = await Promise.all([
    hasPassword(user.id),
    linkedProviders(user.id),
    listSecurityQuestions(user.id),
    getActiveSessionsForUser(user.id, currentToken ?? undefined),
    progressSnapshot(user.id),
    fileStorageSummary(user.id),
    searchParams,
  ]);
  const googleLinked = providers.includes("google");
  const verifiedPhone = user.phoneVerifiedAt ? user.phone : null;
  const noRecoveryYet =
    !googleLinked && !verifiedPhone && securityQuestions.length < 2;
  const displayEmail = isPlaceholderEmail(user.email) ? null : user.email;

  const completedLessonsCount = Object.values(progress.lessons).filter(
    (l) => Boolean(l.completed),
  ).length;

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
    <div className="mx-auto max-w-6xl space-y-10">
      <PageHero
        id="account-title"
        eyebrow="Account settings"
        title="Account & Profile"
        lede="Manage your public profile details, sign-in credentials, and account recovery options."
        actions={
          <>
            <ButtonLink
              href="/certificate"
              variant="outline"
              className="press rounded-full"
              data-testid="link-account-certificate"
            >
              <Award size={15} className="text-highlight-text" aria-hidden="true" />
              <span>Certificate</span>
            </ButtonLink>
            <form action={signOut}>
              <Button
                variant="danger-outline"
                type="submit"
                className="press rounded-full"
                data-testid="button-account-signout"
              >
                <LogOut size={15} aria-hidden="true" />
                <span>Sign Out</span>
              </Button>
            </form>
          </>
        }
        panel={
          <Window
            label="profile"
            tone="primary"
            status={
              user.role === "admin" ? (
                <span className="flex items-center gap-1 text-success-text">
                  <ShieldCheck size={13} aria-hidden="true" /> Admin
                </span>
              ) : (
                <span className="flex items-center gap-1 text-primary-text">
                  <UserRound size={13} aria-hidden="true" /> Learner
                </span>
              )
            }
          >
            <div className="flex items-center gap-4">
              <div
                className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl border border-primary-border bg-primary-subtle font-mono text-lg font-bold tracking-wider text-primary-text"
                aria-hidden="true"
              >
                {initials}
              </div>
              <div className="min-w-0 space-y-1">
                <h2 className="truncate text-xl font-bold text-foreground" data-testid="text-account-name">
                  {user.name}
                </h2>
                <div className="flex items-center" data-testid="text-account-username">
                  <UserHandle username={user.username} email={user.email} size="sm" />
                </div>
                {user.school ? (
                  <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    <School size={12} className="text-primary-text" aria-hidden="true" />
                    {user.school}
                  </p>
                ) : null}
              </div>
            </div>
            <p className="mt-4 border-t border-border-subtle pt-3 text-xs text-muted-foreground">
              Member since <span className="font-medium text-foreground">{memberSince(user.createdAt)}</span>
            </p>
          </Window>
        }
      />

      <StatStrip
        label="Your learning at a glance"
        testId="account-stats"
        stats={[
          {
            label: "Lifetime XP",
            value: (
              <span className="inline-flex items-center gap-1.5">
                <Zap size={18} className="text-primary-text" aria-hidden="true" />
                {progress.xp.toLocaleString()}
              </span>
            ),
          },
          {
            label: "Streak",
            value: (
              <span className="inline-flex items-center gap-1.5">
                <Flame size={18} className="text-warning-text" aria-hidden="true" />
                {progress.streak}
              </span>
            ),
            hint: progress.streak === 1 ? "day" : "days",
          },
          {
            label: "Lessons completed",
            value: (
              <span className="inline-flex items-center gap-1.5">
                <Layers size={18} className="text-primary-text" aria-hidden="true" />
                {completedLessonsCount}
              </span>
            ),
          },
          {
            label: "Files",
            value: (
              <span className="inline-flex items-center gap-1.5">
                <HardDrive size={18} className="text-muted-foreground" aria-hidden="true" />
                {storage.count}
              </span>
            ),
          },
        ]}
      />

      {/* Admin Privileges Card (Admins Only) */}
      {user.role === "admin" ? (
        <section
          aria-labelledby="account-admin"
          className="flex flex-col gap-4 rounded-xl border border-success-border bg-success-subtle p-5 sm:flex-row sm:items-center sm:justify-between"
          data-testid="card-admin-privileges"
        >
          <div className="space-y-1">
            <h2 id="account-admin" className="flex items-center gap-2 text-sm font-semibold text-foreground">
              <ShieldCheck size={16} className="text-success-text" aria-hidden="true" />
              Administrator Controls Active
            </h2>
            <p className="text-xs text-muted-foreground">
              Manage learners, approve account recovery, monitor storage safety, and review feedback.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <ButtonLink href="/admin" size="sm" variant="primary" className="press rounded-full">
              <Shield size={13} aria-hidden="true" />
              Admin Console
            </ButtonLink>
            <ButtonLink href="/admin/files" size="sm" variant="outline" className="press rounded-full">
              <HardDrive size={13} aria-hidden="true" />
              Storage & Quota
            </ButtonLink>
          </div>
        </section>
      ) : null}

      {/* Two settings columns: profile and sign-in on the left, ways back in on the right */}
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-2">
        <div className="space-y-6">
          <SettingsCard id="account-profile" icon={UserRound} title="Edit Profile" lede="Update how your name and school appear publicly.">
            <ProfileNameForm
              currentName={user.name}
              currentSchool={user.school}
              username={user.username ?? ""}
            />
          </SettingsCard>

          <SettingsCard id="account-password" icon={KeyRound} title="Change Password" lede="Updates secure PBKDF2 hash and signs out other devices.">
            <ChangePasswordForm />
          </SettingsCard>

          <SettingsCard id="account-details" icon={Fingerprint} title="Account details" lede="Identity and sign-in status at a glance.">
            <dl className="divide-y divide-border-subtle text-xs">
              <div className="flex items-center justify-between gap-4 pb-2">
                <dt className="font-medium text-muted-foreground">Email Address</dt>
                <dd className="break-all text-right font-medium text-foreground" data-testid="text-account-email">
                  {displayEmail ? (
                    displayEmail
                  ) : (
                    <span className="text-muted-foreground">None linked (add Google)</span>
                  )}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-4 py-2">
                <dt className="font-medium text-muted-foreground">Password</dt>
                <dd className={cn("flex items-center gap-1 font-semibold", passwordEnabled ? "text-success-text" : "text-muted-foreground")}>
                  {passwordEnabled ? <CheckCircle2 size={12} aria-hidden="true" /> : null}
                  {passwordEnabled ? "Active & Configured" : "Not configured"}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-4 py-2">
                <dt className="font-medium text-muted-foreground">Linked Providers</dt>
                <dd className="text-right font-medium text-foreground">
                  {providers.length
                    ? providers
                        .map((p) => (p === "google" ? "Google OAuth" : p))
                        .join(", ")
                    : "None (ID & Password only)"}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-4 pt-2">
                <dt className="font-medium text-muted-foreground">Member Since</dt>
                <dd className="font-medium text-foreground">{memberSince(user.createdAt)}</dd>
              </div>
            </dl>
          </SettingsCard>

          {/* Delete account (learners only) */}
          {user.role !== "admin" ? (
            <SettingsCard id="account-delete" icon={Trash2} title="Delete my account" tone="danger">
              <DeleteAccountForm />
            </SettingsCard>
          ) : null}
        </div>

        {/* Right column: account recovery ("Ways Back In") */}
        <SettingsCard
          id="account-recovery"
          icon={LifeBuoy}
          title="Account Recovery (“Ways Back In”)"
          lede="Self-service reset options if password is ever forgotten."
        >
          <div className="space-y-4">
            {link === "ok" ? (
              <p
                role="status"
                className="rounded-lg border border-success-border bg-success-subtle px-3 py-1.5 text-xs font-medium text-success-text"
                data-testid="text-link-ok"
              >
                Google is now linked to your ID.
              </p>
            ) : null}
            {link === "taken" ? (
              <p
                role="alert"
                className="rounded-lg border border-danger-border bg-danger-subtle px-3 py-1.5 text-xs font-medium text-danger-text"
                data-testid="text-link-taken"
              >
                That Google account is already linked to a different ID.
              </p>
            ) : null}
            {link === "email-conflict" ? (
              <p
                role="alert"
                className="rounded-lg border border-danger-border bg-danger-subtle px-3 py-1.5 text-xs font-medium text-danger-text"
                data-testid="text-link-conflict"
              >
                Another MahadiLabs ID already uses that Google email address.
              </p>
            ) : null}

            {noRecoveryYet ? (
              <div
                role="status"
                className="flex items-start gap-2.5 rounded-xl border border-warning-border bg-warning-subtle p-3 text-xs text-warning-text"
                data-testid="text-no-recovery"
              >
                <ShieldAlert size={15} className="mt-0.5 shrink-0" aria-hidden="true" />
                <div>
                  <p className="font-semibold">No recovery method configured yet</p>
                  <p className="mt-0.5 leading-relaxed text-warning-text">
                    Save security questions, link Google, or verify an SMS number below.
                  </p>
                </div>
              </div>
            ) : (
              <div className="flex items-center gap-2 rounded-xl border border-success-border bg-success-subtle px-3 py-2 text-xs font-medium text-success-text">
                <ShieldCheck size={15} className="shrink-0" aria-hidden="true" />
                <span>Your ID is protected with {recoveryMethodsCount} recovery method(s).</span>
              </div>
            )}

            <RecoveryMethod
              icon={<ShieldQuestion size={15} className="text-primary-text" aria-hidden="true" />}
              title="Private Security Questions"
              done={securityQuestions.length >= 2}
              doneLabel="Configured (2/2)"
              todoLabel="Not configured"
              lede={
                securityQuestions.length >= 2
                  ? "Two private security questions active. Answer them on /forgot to reset."
                  : "Save answers to two private questions to recover without email/phone."
              }
            >
              <SecurityQuestionsForm
                configuredKeys={securityQuestions.map((q) => q.questionKey)}
                passwordEnabled={passwordEnabled}
              />
            </RecoveryMethod>

            <RecoveryMethod
              icon={<GoogleMark size={15} />}
              title="Google Linking"
              done={googleLinked}
              doneLabel="Linked"
              todoLabel="Unlinked"
              doneTestId="status-google-linked"
              lede={
                googleLinked
                  ? "Linked for 1-click “Continue with Google” login."
                  : "Link your Google account for 1-click login and verified recovery."
              }
            >
              {googleEnabled() && !googleLinked ? (
                <a
                  href="/api/auth/google?mode=link&next=/account"
                  className={cn(buttonClass({ variant: "outline", size: "sm" }), "press rounded-full")}
                  data-testid="button-link-google"
                >
                  <GoogleMark size={13} />
                  Link Google account
                </a>
              ) : null}
            </RecoveryMethod>

            <RecoveryMethod
              icon={<Smartphone size={15} className="text-primary-text" aria-hidden="true" />}
              title="SMS Phone Recovery"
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
              <PhoneForm
                currentPhone={verifiedPhone}
                unverifiedPhone={user.phoneVerifiedAt ? null : user.phone}
              />
            </RecoveryMethod>

            <div className="flex items-center justify-between border-t border-border-subtle pt-3 text-xs text-muted-foreground">
              <span>Locked out right now?</span>
              <Link href="/forgot" className="font-medium text-primary-text hover:underline">
                Recover your ID &rarr;
              </Link>
            </div>
          </div>
        </SettingsCard>
      </div>

      {/* Active sessions */}
      <ActiveSessionsCard sessions={activeSessions} />
    </div>
  );
}

/** One settings block: an icon chip, an `h2`, one line and the form below. */
function SettingsCard({
  id,
  icon: Icon,
  title,
  lede,
  tone = "neutral",
  children,
}: {
  id: string;
  icon: LucideIcon;
  title: string;
  lede?: string;
  tone?: "neutral" | "danger";
  children: ReactNode;
}) {
  return (
    <section
      aria-labelledby={id}
      className={cn("space-y-4 rounded-xl border bg-card p-5", tone === "danger" ? "border-danger-border" : "border-border")}
    >
      <div className="flex items-center gap-3">
        <span
          className={cn(
            "rounded-lg p-2",
            tone === "danger" ? "bg-danger-subtle text-danger-text" : "bg-primary-subtle text-primary-text",
          )}
        >
          <Icon size={16} aria-hidden="true" />
        </span>
        <div>
          <h2 id={id} className="text-base font-semibold">
            {title}
          </h2>
          {lede ? <p className="text-xs text-muted-foreground">{lede}</p> : null}
        </div>
      </div>
      {children}
    </section>
  );
}

/** A recovery method inside "Ways back in": title, a done or to-do chip, one line and its form. */
function RecoveryMethod({
  icon,
  title,
  done,
  doneLabel,
  todoLabel,
  doneTestId,
  lede,
  children,
}: {
  icon: ReactNode;
  title: string;
  done: boolean;
  doneLabel: string;
  todoLabel: string;
  doneTestId?: string;
  lede: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div className="space-y-2.5 rounded-xl border border-border-subtle bg-muted p-4">
      <div className="flex items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 text-sm font-semibold text-foreground">
          <span className="flex items-center justify-center rounded-lg border border-border bg-card p-1.5">{icon}</span>
          {title}
        </h3>
        {done ? (
          <span
            className="flex items-center gap-1 rounded-full border border-success-border bg-success-subtle px-2 py-0.5 text-2xs font-semibold text-success-text"
            data-testid={doneTestId}
          >
            <CheckCircle2 size={11} aria-hidden="true" /> {doneLabel}
          </span>
        ) : (
          <span className="rounded-full border border-border bg-card px-2 py-0.5 text-2xs font-medium text-muted-foreground">
            {todoLabel}
          </span>
        )}
      </div>
      <p className="text-xs leading-relaxed text-muted-foreground">{lede}</p>
      {children}
    </div>
  );
}
