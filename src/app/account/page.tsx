import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import {
  Award,
  CheckCircle2,
  Fingerprint,
  Flame,
  HardDrive,
  KeyRound,
  Layers,
  LifeBuoy,
  School,
  Shield,
  ShieldAlert,
  ShieldCheck,
  ShieldQuestion,
  Smartphone,
  Sparkles,
  Trash2,
  UserRound,
  Zap,
  LogOut,
} from "lucide-react";
import { Button, ButtonLink, Card, PageHeader } from "@/components/ui";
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
  const [
    passwordEnabled,
    providers,
    securityQuestions,
    activeSessions,
    progress,
    storage,
    resolvedParams,
  ] = await Promise.all([
    hasPassword(user.id),
    linkedProviders(user.id),
    listSecurityQuestions(user.id),
    getActiveSessionsForUser(user.id, currentToken ?? undefined),
    progressSnapshot(user.id),
    fileStorageSummary(user.id),
    searchParams,
  ]);
  const { link } = resolvedParams;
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
    <div className="mx-auto max-w-5xl space-y-6">
      <PageHeader
        eyebrow="Account Settings"
        title="Account & Profile"
        lead="Manage your public profile details, sign-in credentials, and account recovery options."
        actions={
          <div className="flex items-center gap-2">
            <ButtonLink
              href="/certificate"
              variant="outline"
              size="sm"
              className="border-border text-foreground"
              data-testid="link-account-certificate"
            >
              <Award size={14} className="text-primary-text" />
              <span>Certificate</span>
            </ButtonLink>
            <form action={signOut}>
              <Button
                variant="danger-outline"
                type="submit"
                size="sm"
                data-testid="button-account-signout"
              >
                <LogOut size={15} />
                <span>Sign Out</span>
              </Button>
            </form>
          </div>
        }
      />

      {/* 1. Hero Profile Banner */}
      <Card className="relative overflow-hidden border-primary-border bg-gradient-to-br from-card via-card to-primary-subtle p-5 sm:p-6">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-tr from-primary to-success p-[2px] shadow-lg shadow-primary-border">
              <div className="flex h-full w-full items-center justify-center rounded-2xl bg-card text-lg font-bold tracking-wider text-primary-text">
                {initials}
              </div>
            </div>
            <div className="space-y-0.5">
              <div className="flex flex-wrap items-center gap-2">
                <h1
                  className="text-xl font-bold text-foreground"
                  data-testid="text-account-name"
                >
                  {user.name}
                </h1>
                {user.role === "admin" ? (
                  <span className="flex items-center gap-1 rounded-full border border-success-border bg-success-subtle px-2 py-0.5 text-2xs font-semibold text-success-text">
                    <Sparkles size={11} />
                    Admin
                  </span>
                ) : (
                  <span className="flex items-center gap-1 rounded-full border border-primary-border bg-primary-subtle px-2 py-0.5 text-2xs font-medium text-primary-text">
                    <UserRound size={11} />
                    Learner
                  </span>
                )}
              </div>
              <div
                className="flex items-center"
                data-testid="text-account-username"
              >
                <UserHandle username={user.username} email={user.email} size="sm" />
              </div>
              {user.school ? (
                <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <School size={12} className="text-primary-text" />
                  {user.school}
                </p>
              ) : null}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <div className="flex items-center gap-1.5 rounded-xl border border-border bg-muted px-2.5 py-1.5">
              <Zap size={13} className="text-primary-text" />
              <span className="font-semibold text-foreground tabular-nums">
                {progress.xp.toLocaleString()}
              </span>
              <span className="text-muted-foreground">XP</span>
            </div>
            <div className="flex items-center gap-1.5 rounded-xl border border-border bg-muted px-2.5 py-1.5">
              <Flame size={13} className="text-warning-text" />
              <span className="font-semibold text-foreground tabular-nums">
                {progress.streak}
              </span>
              <span className="text-muted-foreground">streak</span>
            </div>
            <div className="flex items-center gap-1.5 rounded-xl border border-border bg-muted px-2.5 py-1.5">
              <Layers size={13} className="text-primary-text" />
              <span className="font-semibold text-foreground tabular-nums">
                {completedLessonsCount}
              </span>
              <span className="text-muted-foreground">lessons</span>
            </div>
            <div className="flex items-center gap-1.5 rounded-xl border border-border bg-muted px-2.5 py-1.5">
              <HardDrive size={13} className="text-muted-foreground" />
              <span className="font-semibold text-foreground tabular-nums">
                {storage.count}
              </span>
              <span className="text-muted-foreground">files</span>
            </div>
          </div>
        </div>
      </Card>

      {/* 2. Admin Privileges Card (Admins Only) */}
      {user.role === "admin" ? (
        <Card className="border-success-border bg-gradient-to-r from-success-subtle via-card to-card p-4 sm:p-5" data-testid="card-admin-privileges">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-0.5">
              <div className="flex items-center gap-2">
                <ShieldCheck size={16} className="text-success-text" />
                <h2 className="text-sm font-semibold text-foreground">Administrator Controls Active</h2>
              </div>
              <p className="text-xs text-muted-foreground">
                Manage learners, approve account recovery, monitor storage safety, and review feedback.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <ButtonLink href="/admin" size="sm" variant="primary" className="text-xs">
                <Shield size={13} />
                Admin Console
              </ButtonLink>
              <ButtonLink href="/admin/files" size="sm" variant="outline" className="text-xs">
                <HardDrive size={13} />
                Storage & Quota
              </ButtonLink>
            </div>
          </div>
        </Card>
      ) : null}

      {/* 3. Main 2-Column Responsive Settings Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
        {/* Left Column: Edit Profile, Change Password, Account Identity, Authentication & Session Security */}
        <div className="space-y-6">
          {/* 1. Edit Profile Form */}
          <Card className="p-5 space-y-3.5">
            <div className="flex items-center gap-2.5">
              <span className="rounded-lg bg-accent p-2 text-primary-text">
                <UserRound size={16} />
              </span>
              <div>
                <h3 className="text-base font-semibold">Edit Profile</h3>
                <p className="text-xs text-muted-foreground">
                  Update how your name and school appear publicly.
                </p>
              </div>
            </div>
            <ProfileNameForm
              currentName={user.name}
              currentSchool={user.school}
              username={user.username ?? ""}
            />
          </Card>

          {/* 2. Change Password Form */}
          <Card className="p-5 space-y-3.5">
            <div className="flex items-center gap-2.5">
              <span className="rounded-lg bg-accent p-2 text-primary-text">
                <KeyRound size={16} />
              </span>
              <div>
                <h3 className="text-base font-semibold">Change Password</h3>
                <p className="text-xs text-muted-foreground">
                  Updates secure PBKDF2 hash and signs out other devices.
                </p>
              </div>
            </div>
            <ChangePasswordForm />
          </Card>

          {/* 3. Account details & sign-in security */}
          <Card className="p-5 space-y-3">
            <div className="flex items-center gap-2.5">
              <span className="rounded-lg bg-accent p-2 text-primary-text">
                <Fingerprint size={16} />
              </span>
              <div>
                <h3 className="text-base font-semibold">Account details</h3>
                <p className="text-xs text-muted-foreground">
                  Identity and sign-in status at a glance.
                </p>
              </div>
            </div>

            <dl className="space-y-2.5 text-xs">
              <div className="flex items-center justify-between border-b border-border-subtle pb-2">
                <dt className="font-medium text-muted-foreground">Email Address</dt>
                <dd className="font-medium text-foreground break-all text-right" data-testid="text-account-email">
                  {displayEmail ? (
                    displayEmail
                  ) : (
                    <span className="text-muted-foreground">None linked (add Google)</span>
                  )}
                </dd>
              </div>
              <div className="flex items-center justify-between border-b border-border-subtle pb-2">
                <dt className="font-medium text-muted-foreground">Password</dt>
                <dd className="flex items-center gap-1 font-semibold text-success-text">
                  <CheckCircle2 size={12} />
                  {passwordEnabled ? "Active & Configured" : "Not configured"}
                </dd>
              </div>
              <div className="flex items-center justify-between border-b border-border-subtle pb-2">
                <dt className="font-medium text-muted-foreground">Linked Providers</dt>
                <dd className="font-medium text-foreground">
                  {providers.length
                    ? providers
                        .map((p) => (p === "google" ? "Google OAuth" : p))
                        .join(", ")
                    : "None (ID & Password only)"}
                </dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="font-medium text-muted-foreground">Member Since</dt>
                <dd className="font-medium text-foreground">
                  {memberSince(user.createdAt)}
                </dd>
              </div>
            </dl>
          </Card>

          {/* 4. Delete account (learners only) */}
          {user.role !== "admin" ? (
            <Card className="space-y-3 border-danger-border p-5">
              <div className="flex items-center gap-2.5">
                <span className="rounded-lg bg-danger-subtle p-2 text-danger-text">
                  <Trash2 size={16} />
                </span>
                <h2 className="text-base font-semibold">Delete my account</h2>
              </div>
              <DeleteAccountForm />
            </Card>
          ) : null}
        </div>

        {/* Right Column: Account Recovery (“Ways Back In”) */}
        <div className="space-y-6">

          {/* Self-Service Recovery Center */}
          <Card className="p-5 space-y-4">
            <div className="flex items-center gap-2.5">
              <span className="rounded-lg bg-accent p-2 text-primary-text">
                <LifeBuoy size={16} />
              </span>
              <div>
                <h3 className="text-base font-semibold">Account Recovery (&ldquo;Ways Back In&rdquo;)</h3>
                <p className="text-xs text-muted-foreground">
                  Self-service reset options if password is ever forgotten.
                </p>
              </div>
            </div>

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
                <ShieldAlert size={15} className="mt-0.5 shrink-0" />
                <div>
                  <p className="font-semibold">No recovery method configured yet</p>
                  <p className="mt-0.5 leading-relaxed text-warning-text">
                    Save security questions, link Google, or verify an SMS number below.
                  </p>
                </div>
              </div>
            ) : (
              <div className="flex items-center gap-2 rounded-xl border border-success-border bg-success-subtle px-3 py-2 text-xs text-success-text font-medium">
                <ShieldCheck size={15} className="shrink-0" />
                <span>Your ID is protected with {recoveryMethodsCount} recovery method(s).</span>
              </div>
            )}

            <div className="space-y-3">
              {/* 1. Security Questions Card */}
              <div className="rounded-xl border border-border bg-muted p-3 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <h4 className="flex items-center gap-2 text-sm font-semibold text-foreground">
                    <span className="rounded-lg bg-primary-subtle p-1.5 text-primary-text">
                      <ShieldQuestion size={15} />
                    </span>
                    Private Security Questions
                    <span className="rounded-full border border-primary-border bg-primary-subtle px-2 py-0.5 text-3xs font-semibold text-primary-text">
                      +10 XP
                    </span>
                  </h4>
                  {securityQuestions.length >= 2 ? (
                    <span className="rounded-md bg-success-subtle px-2 py-0.5 text-2xs font-semibold text-success-text">
                      Configured (2/2) ✓
                    </span>
                  ) : (
                    <span className="rounded-md bg-muted px-2 py-0.5 text-2xs font-medium text-muted-foreground">
                      Not configured
                    </span>
                  )}
                </div>
                <p className="text-xs text-muted-foreground">
                  {securityQuestions.length >= 2
                    ? "Two private security questions active. Answer them on /forgot to reset (+10 XP earned)."
                    : "Save answers to two private questions to recover without email/phone (+10 XP on setup)."}
                </p>
                <SecurityQuestionsForm
                  configuredKeys={securityQuestions.map((q) => q.questionKey)}
                  passwordEnabled={passwordEnabled}
                />
              </div>

              {/* 2. Google OAuth Link Card */}
              <div className="rounded-xl border border-border bg-muted p-3 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <h4 className="flex items-center gap-2 text-sm font-semibold text-foreground">
                    <span className="flex items-center justify-center rounded-lg border border-border bg-card p-1.5">
                      <GoogleMark size={15} />
                    </span>
                    Google Linking
                    <span className="rounded-full border border-primary-border bg-primary-subtle px-2 py-0.5 text-3xs font-semibold text-primary-text">
                      +10 XP
                    </span>
                  </h4>
                  {googleLinked ? (
                    <span
                      className="rounded-md bg-success-subtle px-2 py-0.5 text-2xs font-semibold text-success-text"
                      data-testid="status-google-linked"
                    >
                      Linked ✓
                    </span>
                  ) : (
                    <span className="rounded-md bg-muted px-2 py-0.5 text-2xs font-medium text-muted-foreground">
                      Unlinked
                    </span>
                  )}
                </div>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  {googleLinked
                    ? "Linked for 1-click “Continue with Google” login (+10 XP earned)."
                    : "Link your Google account for 1-click login and verified recovery (+10 XP on link)."}
                </p>
                {googleEnabled() && !googleLinked ? (
                  <a
                    href="/api/auth/google?mode=link&next=/account"
                    className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-2.5 py-1 text-xs font-medium hover:bg-accent transition-colors"
                    data-testid="button-link-google"
                  >
                    <GoogleMark size={13} />
                    Link Google account (+10 XP)
                  </a>
                ) : null}
              </div>

              {/* 3. Phone SMS Card */}
              <div className="rounded-xl border border-border bg-muted p-3 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <h4 className="flex items-center gap-2 text-sm font-semibold text-foreground">
                    <span className="rounded-lg bg-primary-subtle p-1.5 text-primary-text">
                      <Smartphone size={15} />
                    </span>
                    SMS Phone Recovery
                    <span className="rounded-full border border-primary-border bg-primary-subtle px-2 py-0.5 text-3xs font-semibold text-primary-text">
                      +10 XP
                    </span>
                  </h4>
                  {verifiedPhone ? (
                    <span className="rounded-md bg-success-subtle px-2 py-0.5 text-2xs font-semibold text-success-text">
                      Verified ✓
                    </span>
                  ) : (
                    <span className="rounded-md bg-muted px-2 py-0.5 text-2xs font-medium text-muted-foreground">
                      Not added
                    </span>
                  )}
                </div>
                <p className="text-xs text-muted-foreground">
                  {verifiedPhone ? (
                    <>
                      Codes sent to:{" "}
                      <strong className="font-semibold text-foreground" data-testid="text-phone-masked">
                        {maskPhone(verifiedPhone)}
                      </strong>{" "}
                      (+10 XP earned)
                    </>
                  ) : (
                    "Add and verify a recovery phone number (+10 XP on verification)."
                  )}
                </p>
                <PhoneForm
                  currentPhone={verifiedPhone}
                  unverifiedPhone={user.phoneVerifiedAt ? null : user.phone}
                />
              </div>
            </div>

            <div className="flex items-center justify-between border-t border-border-subtle pt-3 text-xs text-muted-foreground">
              <span>Locked out right now?</span>
              <Link
                href="/forgot"
                className="font-medium text-primary-text hover:underline"
              >
                Recover your ID &rarr;
              </Link>
            </div>
          </Card>
        </div>
      </div>

      {/* Active sessions */}
      <ActiveSessionsCard sessions={activeSessions} />
    </div>
  );
}
