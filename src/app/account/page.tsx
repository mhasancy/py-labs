import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import {
  CheckCircle2,
  Flame,
  HardDrive,
  KeyRound,
  Layers,
  LifeBuoy,
  Link2,
  School,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Target,
  UserRound,
  Zap,
  LogOut,
} from "lucide-react";
import { Button, ButtonLink, Card, PageHeader } from "@/components/ui";
import { signOut } from "@/app/actions/auth";
import { ChangePasswordForm } from "@/components/change-password-form";
import { DailyGoalForm } from "@/components/daily-goal-form";
import { PhoneForm } from "@/components/phone-form";
import { ProfileNameForm } from "@/components/profile-form";
import { UserHandle } from "@/components/user-handle";
import { SecurityQuestionsForm } from "@/components/security-questions-form";
import {
  fileStorageSummary,
  hasPassword,
  linkedProviders,
  listSecurityQuestions,
  progressSnapshot,
} from "@/lib/queries";
import { currentUser, signInPath } from "@/lib/session";
import { googleEnabled } from "@/lib/google";
import { isPlaceholderEmail, maskPhone } from "@/lib/recovery";
import { formatBytes } from "@/lib/storage";

export const metadata: Metadata = {
  title: "Account & Profile",
  description: "Manage your profile identity, security credentials, and account recovery options.",
};

const memberSince = (stamp: number) =>
  new Intl.DateTimeFormat(undefined, { month: "long", year: "numeric" }).format(
    new Date(stamp),
  );

export default async function AccountPage({
  searchParams,
}: {
  searchParams: Promise<{ link?: string }>;
}) {
  const user = await currentUser();
  if (!user) redirect(await signInPath("/account"));
  const { link } = await searchParams;
  const passwordEnabled = await hasPassword(user.id);
  const providers = await linkedProviders(user.id);
  const googleLinked = providers.includes("google");
  const securityQuestions = await listSecurityQuestions(user.id);
  const verifiedPhone = user.phoneVerifiedAt ? user.phone : null;
  const noRecoveryYet =
    !googleLinked && !verifiedPhone && securityQuestions.length < 2;
  const displayEmail = isPlaceholderEmail(user.email) ? null : user.email;

  const progress = await progressSnapshot(user.id);
  const storage = await fileStorageSummary(user.id);
  const completedLessonsCount = Object.values(progress.lessons).filter(
    (l: { completed?: boolean }) => Boolean(l.completed),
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
    <div className="mx-auto max-w-4xl space-y-8">
      <PageHeader
        eyebrow="Account Settings"
        title="Account & Profile"
        lead="Manage your public profile details, sign-in credentials, and account recovery options."
        actions={
          <form action={signOut}>
            <Button
              variant="outline"
              type="submit"
              size="sm"
              className="text-bad hover:bg-bad/10 hover:text-bad border-border/80"
              data-testid="button-account-signout"
            >
              <LogOut size={15} />
              <span>Sign Out</span>
            </Button>
          </form>
        }
      />

      {/* 1. Hero Profile Banner */}
      <Card className="relative overflow-hidden border-primary/25 bg-gradient-to-br from-card via-card/90 to-primary/5 p-6 sm:p-8">
        <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-tr from-primary/30 to-emerald-400/30 p-[2px] shadow-lg shadow-primary/10">
              <div className="flex h-full w-full items-center justify-center rounded-2xl bg-card text-xl font-bold tracking-wider text-primary">
                {initials}
              </div>
            </div>
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h1
                  className="text-2xl font-bold text-fg"
                  data-testid="text-account-name"
                >
                  {user.name}
                </h1>
                {user.role === "admin" ? (
                  <span className="flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-xs font-semibold text-emerald-400">
                    <Sparkles size={12} />
                    Administrator
                  </span>
                ) : (
                  <span className="flex items-center gap-1 rounded-full border border-primary/30 bg-primary/10 px-2.5 py-0.5 text-xs font-medium text-primary">
                    <UserRound size={12} />
                    Learner
                  </span>
                )}
              </div>
              <div
                className="mt-1 flex items-center"
                data-testid="text-account-username"
              >
                <UserHandle username={user.username} email={user.email} size="sm" />
              </div>
              {user.school ? (
                <p className="flex items-center gap-1.5 text-xs text-muted-fg">
                  <School size={13} className="text-primary/70" />
                  {user.school}
                </p>
              ) : null}
            </div>
          </div>

          <div className="flex flex-wrap gap-2 text-xs">
            <div className="flex items-center gap-1.5 rounded-xl border border-border/80 bg-bg-subtle/80 px-3 py-2">
              <Zap size={14} className="text-primary" />
              <span className="font-semibold text-fg tabular-nums">
                {progress.xp.toLocaleString()}
              </span>
              <span className="text-muted-fg">XP</span>
            </div>
            <div className="flex items-center gap-1.5 rounded-xl border border-border/80 bg-bg-subtle/80 px-3 py-2">
              <Flame size={14} className="text-warn" />
              <span className="font-semibold text-fg tabular-nums">
                {progress.streak}
              </span>
              <span className="text-muted-fg">day streak</span>
            </div>
            <div className="flex items-center gap-1.5 rounded-xl border border-border/80 bg-bg-subtle/80 px-3 py-2">
              <Layers size={14} className="text-primary" />
              <span className="font-semibold text-fg tabular-nums">
                {completedLessonsCount}
              </span>
              <span className="text-muted-fg">lessons</span>
            </div>
            <div className="flex items-center gap-1.5 rounded-xl border border-border/80 bg-bg-subtle/80 px-3 py-2">
              <HardDrive size={14} className="text-muted-fg" />
              <span className="font-semibold text-fg tabular-nums">
                {storage.count}
              </span>
              <span className="text-muted-fg">files ({formatBytes(storage.bytes)})</span>
            </div>
          </div>
        </div>
      </Card>

      {/* 2. Admin Privileges Card (Admins Only) */}
      {user.role === "admin" ? (
        <Card className="border-emerald-500/30 bg-gradient-to-r from-emerald-950/20 via-card to-card p-5 sm:p-6" data-testid="card-admin-privileges">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <ShieldCheck size={18} className="text-emerald-400" />
                <h2 className="text-base font-semibold text-fg">Administrator Controls Active</h2>
              </div>
              <p className="text-xs text-muted-fg">
                You have elevated instance permissions to manage learners, approve account recovery, monitor storage safety, and review feedback.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <ButtonLink href="/admin" size="sm" variant="primary" className="bg-emerald-600 hover:bg-emerald-500 text-white">
                <Shield size={14} />
                Admin Console
              </ButtonLink>
              <ButtonLink href="/admin/files" size="sm" variant="outline">
                <HardDrive size={14} />
                Storage & Quota
              </ButtonLink>
            </div>
          </div>
        </Card>
      ) : null}

      {/* 3. Section: Profile & Learning Settings */}
      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <UserRound size={18} className="text-primary" />
          <h2 className="text-lg font-semibold">Profile & Learning Details</h2>
        </div>

        <div className="grid gap-6 md:grid-cols-2">
          {/* Edit Profile Form */}
          <Card className="p-5 sm:p-6 space-y-4">
            <div>
              <h3 className="text-base font-semibold">Edit Profile</h3>
              <p className="mt-1 text-xs text-muted-fg">
                Update how your name and school appear on public leaderboards and certificates.
              </p>
            </div>
            <ProfileNameForm
              currentName={user.name}
              currentSchool={user.school}
              username={user.username ?? ""}
            />
          </Card>

          {/* Account Overview & Daily Goal */}
          <div className="space-y-6">
            <Card className="p-5 sm:p-6 space-y-4">
              <div>
                <h3 className="text-base font-semibold">Account Identity</h3>
                <p className="mt-1 text-xs text-muted-fg">
                  Core identity metadata attached to your login ID.
                </p>
              </div>

              <dl className="space-y-3 text-sm">
                <div className="flex items-center justify-between border-b border-border/60 pb-2.5">
                  <dt className="text-xs font-medium text-muted-fg">Login Handle</dt>
                  <dd className="font-sans text-xs font-semibold text-fg">
                    <UserHandle username={user.username} email={user.email} size="xs" />
                  </dd>
                </div>
                <div className="flex items-center justify-between border-b border-border/60 pb-2.5">
                  <dt className="text-xs font-medium text-muted-fg">Email Address</dt>
                  <dd className="text-xs font-medium text-fg break-all text-right" data-testid="text-account-email">
                    {displayEmail ? (
                      displayEmail
                    ) : (
                      <span className="text-muted-fg">None linked (add Google below)</span>
                    )}
                  </dd>
                </div>
                <div className="flex items-center justify-between border-b border-border/60 pb-2.5">
                  <dt className="text-xs font-medium text-muted-fg">Role & Privileges</dt>
                  <dd className="text-xs font-medium text-fg capitalize">
                    {user.role === "admin" ? "Platform Administrator" : "Learner"}
                  </dd>
                </div>
                <div className="flex items-center justify-between border-b border-border/60 pb-2.5">
                  <dt className="text-xs font-medium text-muted-fg">School</dt>
                  <dd className="text-xs font-medium text-fg" data-testid="text-account-school">
                    {user.school || <span className="text-muted-fg">Not added</span>}
                  </dd>
                </div>
                <div className="flex items-center justify-between">
                  <dt className="text-xs font-medium text-muted-fg">Member Since</dt>
                  <dd className="text-xs font-medium text-fg">
                    {memberSince(user.createdAt)}
                  </dd>
                </div>
              </dl>
            </Card>

            <Card className="p-5 sm:p-6 space-y-4">
              <div className="flex items-center gap-2">
                <Target size={16} className="text-primary" />
                <div>
                  <h3 className="text-base font-semibold">Daily Learning Target</h3>
                  <p className="mt-0.5 text-xs text-muted-fg">
                    Set how many exercises, lessons or quizzes you aim to finish daily.
                  </p>
                </div>
              </div>
              <DailyGoalForm initialGoal={user.dailyGoal} />
            </Card>
          </div>
        </div>
      </section>

      {/* 4. Section: Security & Password */}
      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <KeyRound size={18} className="text-primary" />
          <h2 className="text-lg font-semibold">Password & Authentication</h2>
        </div>

        <div className="grid gap-6 md:grid-cols-2">
          {/* Change Password Form */}
          <Card className="p-5 sm:p-6 space-y-4">
            <div>
              <h3 className="text-base font-semibold">Change Password</h3>
              <p className="mt-1 text-xs text-muted-fg">
                Updating your password creates a fresh secure hash and signs out other devices.
              </p>
            </div>
            <ChangePasswordForm />
          </Card>

          {/* Sign-in Methods Overview */}
          <Card className="p-5 sm:p-6 space-y-4">
            <div>
              <h3 className="text-base font-semibold">Sign-in & Session Security</h3>
              <p className="mt-1 text-xs text-muted-fg">
                Active credentials and connection status.
              </p>
            </div>

            <dl className="space-y-3.5 text-sm">
              <div className="flex items-center justify-between border-b border-border/60 pb-2.5">
                <dt className="text-xs font-medium text-muted-fg">Password Authentication</dt>
                <dd className="flex items-center gap-1 text-xs font-semibold text-good">
                  <CheckCircle2 size={13} />
                  {passwordEnabled ? "Active & Configured" : "Not configured"}
                </dd>
              </div>

              <div className="flex items-center justify-between border-b border-border/60 pb-2.5">
                <dt className="text-xs font-medium text-muted-fg">Linked Providers</dt>
                <dd className="text-xs font-medium text-fg">
                  {providers.length
                    ? providers
                        .map((p) => (p === "google" ? "Google OAuth" : p))
                        .join(", ")
                    : "None (ID & Password only)"}
                </dd>
              </div>

              <div className="flex items-center justify-between border-b border-border/60 pb-2.5">
                <dt className="text-xs font-medium text-muted-fg">Session Cookie</dt>
                <dd className="text-xs font-mono text-muted-fg">
                  httpOnly, SameSite=Lax
                </dd>
              </div>

              <div className="flex items-center justify-between">
                <dt className="text-xs font-medium text-muted-fg">Account Protection</dt>
                <dd className="text-xs font-semibold text-good">
                  {recoveryMethodsCount >= 1 ? `${recoveryMethodsCount} Recovery Path(s)` : "Needs Recovery Setup"}
                </dd>
              </div>
            </dl>
          </Card>
        </div>
      </section>

      {/* 5. Section: Recovery Center ("Ways Back In") */}
      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <LifeBuoy size={18} className="text-primary" />
          <h2 className="text-lg font-semibold">
            Account Recovery (&ldquo;Ways Back In&rdquo;)
          </h2>
        </div>

        <Card className="p-5 sm:p-8 space-y-6">
          <div className="space-y-1">
            <h3 className="text-base font-semibold">Self-Service Recovery Options</h3>
            <p className="text-xs text-muted-fg leading-relaxed">
              If you ever forget your password, configured recovery options let you reset your credentials in 30 seconds.
              Configure at least one recovery route below.
            </p>
          </div>

          {link === "ok" ? (
            <p
              role="status"
              className="rounded-lg border border-good/35 bg-good/10 px-3 py-2 text-sm font-medium text-good"
              data-testid="text-link-ok"
            >
              Google is now linked to your ID.
            </p>
          ) : null}
          {link === "taken" ? (
            <p
              role="alert"
              className="rounded-lg border border-bad/35 bg-bad/10 px-3 py-2 text-sm font-medium text-bad"
              data-testid="text-link-taken"
            >
              That Google account is already linked to a different ID.
            </p>
          ) : null}
          {link === "email-conflict" ? (
            <p
              role="alert"
              className="rounded-lg border border-bad/35 bg-bad/10 px-3 py-2 text-sm font-medium text-bad"
              data-testid="text-link-conflict"
            >
              Another MahadiLabs ID already uses that Google email address.
            </p>
          ) : null}

          {noRecoveryYet ? (
            <div
              role="status"
              className="flex items-start gap-2.5 rounded-xl border border-warn/35 bg-warn/10 p-3.5 text-xs text-warn"
              data-testid="text-no-recovery"
            >
              <ShieldAlert size={16} className="mt-0.5 shrink-0" />
              <div>
                <p className="font-semibold">No recovery method configured yet</p>
                <p className="mt-0.5 leading-relaxed text-warn/90">
                  If you forget your password, this ID cannot be recovered automatically.
                  Link Google, verify an SMS phone number, or save security questions below.
                </p>
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-2 rounded-xl border border-good/30 bg-good/10 px-3.5 py-2.5 text-xs text-good font-medium">
              <ShieldCheck size={16} className="shrink-0" />
              <span>Your ID is protected with {recoveryMethodsCount} recovery method(s).</span>
            </div>
          )}

          <div className="grid gap-5 md:grid-cols-2">
            {/* Google OAuth Link Card */}
            <div className="rounded-xl border border-border bg-bg-subtle/50 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-semibold flex items-center gap-1.5">
                  <span className="font-bold text-primary">G</span> Google Linking
                </h4>
                {googleLinked ? (
                  <span
                    className="rounded-md bg-good/15 px-2 py-0.5 text-xs font-semibold text-good"
                    data-testid="status-google-linked"
                  >
                    Linked ✓
                  </span>
                ) : (
                  <span className="rounded-md bg-muted px-2 py-0.5 text-xs font-medium text-muted-fg">
                    Unlinked
                  </span>
                )}
              </div>
              <p className="text-xs text-muted-fg leading-relaxed">
                {googleLinked
                  ? "Linked. You can always sign in with 1-click using “Continue with Google”."
                  : "Link your Google account for 1-click login and verified email recovery."}
              </p>
              {googleEnabled() ? (
                !googleLinked ? (
                  <a
                    href="/api/auth/google?mode=link&next=/account"
                    className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-1.5 text-xs font-medium hover:bg-accent transition-colors"
                    data-testid="button-link-google"
                  >
                    <Link2 size={13} />
                    Link Google account
                  </a>
                ) : null
              ) : (
                <p className="text-xs text-muted-fg">
                  Google sign-in is not configured on this server.
                </p>
              )}
            </div>

            {/* Phone SMS Card */}
            <div className="rounded-xl border border-border bg-bg-subtle/50 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-semibold">SMS Phone Recovery</h4>
                {verifiedPhone ? (
                  <span className="rounded-md bg-good/15 px-2 py-0.5 text-xs font-semibold text-good">
                    Verified ✓
                  </span>
                ) : (
                  <span className="rounded-md bg-muted px-2 py-0.5 text-xs font-medium text-muted-fg">
                    Not added
                  </span>
                )}
              </div>
              {verifiedPhone ? (
                <p className="text-xs text-muted-fg">
                  Codes sent to:{" "}
                  <strong className="font-semibold text-fg" data-testid="text-phone-masked">
                    {maskPhone(verifiedPhone)}
                  </strong>
                </p>
              ) : (
                <p className="text-xs text-muted-fg">
                  Save a phone number to receive 6-digit SMS recovery codes.
                </p>
              )}
              <PhoneForm
                currentPhone={verifiedPhone}
                unverifiedPhone={user.phoneVerifiedAt ? null : user.phone}
              />
            </div>

            {/* Security Questions Card */}
            <div className="rounded-xl border border-border bg-bg-subtle/50 p-4 space-y-3 md:col-span-2">
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-semibold">Private Security Questions</h4>
                {securityQuestions.length >= 2 ? (
                  <span className="rounded-md bg-good/15 px-2 py-0.5 text-xs font-semibold text-good">
                    Configured (2/2) ✓
                  </span>
                ) : (
                  <span className="rounded-md bg-muted px-2 py-0.5 text-xs font-medium text-muted-fg">
                    Not configured
                  </span>
                )}
              </div>
              <p className="text-xs text-muted-fg">
                {securityQuestions.length >= 2
                  ? "Two private security questions are active. You can answer them anytime on /forgot to reset your password."
                  : "Save answers to two private questions to recover your password without requiring email or phone."}
              </p>
              <SecurityQuestionsForm
                configuredKeys={securityQuestions.map((q) => q.questionKey)}
                passwordEnabled={passwordEnabled}
              />
            </div>
          </div>

          <div className="flex items-center justify-between border-t border-border/60 pt-4 text-xs text-muted-fg">
            <span>Locked out right now?</span>
            <Link
              href="/forgot"
              className="font-medium text-primary hover:underline"
            >
              Recover your ID &rarr;
            </Link>
          </div>
        </Card>
      </section>

      {/* 5. Active Session & Sign Out */}
      <section className="space-y-4">
        <div>
          <h2 className="text-lg font-semibold">Active Session</h2>
          <p className="mt-1 text-sm text-muted-fg">
            Manage your authenticated session on this browser.
          </p>
        </div>

        <Card className="p-6 border-border/80">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="space-y-1">
              <p className="text-sm font-semibold text-fg">Signed in as @{user.username || user.email}</p>
              <p className="text-xs text-muted-fg">
                Signing out ends your active session and removes your session token from this device.
              </p>
            </div>
            <form action={signOut}>
              <Button
                variant="outline"
                type="submit"
                className="text-bad hover:bg-bad/10 hover:text-bad border-bad/30"
                data-testid="button-account-signout-bottom"
              >
                <LogOut size={15} />
                <span>Sign Out of PyLabs</span>
              </Button>
            </form>
          </div>
        </Card>
      </section>
    </div>
  );
}
