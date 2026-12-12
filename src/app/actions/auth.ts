"use server";

/**
 * Auth server actions.
 *
 * Accounts are created with a unique username and a password, no email
 * required. After signup a member may optionally add a recovery path on
 * /account: link Google (verified email) and/or a phone number that can
 * receive one-time codes. The browser never sees a fetch: React posts the
 * form to the server, the action mutates, sets the session cookie and returns
 * a plain object the form renders.
 */
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { cookies, headers } from "next/headers";
import { verifyTurnstile } from "@/lib/turnstile";
import { PHONE_RECOVERY_ENABLED } from "@/lib/recovery-channels";
import { signOut as leanSignOut } from "./sign-out";
import { eraseOwnAccount } from "@/lib/account-erasure";
import { errorCode, logEvent } from "@/lib/observability";
import { normalizeDisplayName } from "@/lib/names";
import {
  approvedAdminResetSchema,
  loginSchema,
  otpResetSchema,
  passwordSchema,
  securityResetSchema,
  signupSchema,
} from "@/lib/scoring";
import type {
  ActionResult,
  AuthActionResult,
  FormResult,
} from "@/lib/scoring";
import { safeInternalDestination } from "@/lib/auth-navigation";
import { isAdminEmail } from "@/lib/roles";
import {
  createUser,
  getUserById,
  getUserByIdentity,
  getUserByUsername,
  setUserProfile,
  setUserPhone,
} from "@/db/queries/users";
import {
  verifiedPhoneBelongsToAnother,
  findRecoveryCode,
  findPhoneVerificationCode,
  burnPhoneVerificationCode,
  countRecoveryAttempt,
  countPhoneVerificationAttempt,
  createRecoveryCode,
  createPhoneVerificationCode,
  deletePhoneVerificationCodes,
  linkedProviders,
  listSecurityQuestions,
  replaceSecurityQuestions,
  securityRecoveryLockedUntil,
  countSecurityRecoveryFailure,
  clearSecurityRecoveryFailures,
  activeAdminRecoveryState,
  adminRecoveryGrantMatches,
  adminRecoveryPendingGrantMatches,
  createAdminRecoveryRequest,
  deleteSessionsForUser,
} from "@/db/queries/auth";
import { deleteOtherSessionsForUser } from "@/db/queries/sessions";
import { setLeaderboardHidden } from "@/db/queries/analytics";
import { getLeaderboardOverride } from "@/db/queries/admin";
import {
  logActivity,
} from "@/db/queries/activity";
import {
  hashPassword,
  passwordHashNeedsUpgrade,
  verifyPassword,
  startSession,
  endSession,
  requireUser,
  requireRecentAuthentication,
  SESSION_COOKIE,
  currentSessionToken,
} from "@/lib/session";
import { SESSION_RENEWED_COOKIE } from "@/lib/session-cookie";
import {
  generateOtp,
  hashCode,
  maskPhone,
  normalizePhone,
  OTP_MAX_ATTEMPTS,
  OTP_TTL_MS,
  adminRecoveryReference,
} from "@/lib/recovery";
import {
  clearAdminRecoveryGrant,
  currentAdminRecoveryGrant,
  newAdminRecoveryGrant,
  rememberAdminRecoveryGrant,
} from "@/lib/admin-recovery-grant";
import { sendSms } from "@/lib/sms";
import { accountRateKey, enforceAccountRateLimit, enforceRateLimit } from "@/lib/rate-limit";
import { changePasswordConditionally, resetPasswordWithOtp, resetPasswordWithAdminGrant, resetPasswordWithQuestions, verifyPhoneWithOtp, invalidateSmsProof } from "@/lib/auth-security";
import {
  isSecurityQuestionKey,
  normalizeSecurityAnswer,
  securityQuestionPrompt,
  validSecurityAnswer,
} from "@/lib/security-questions";

const firstIssue = (error: { issues: { message: string }[] }) =>
  error.issues[0]?.message ?? "Please check the form and try again.";

/** Self-service erasure: authenticated identity only, fresh session, explicit intent. */
export async function deleteAccount(_previous: unknown, formData: FormData): Promise<ActionResult> {
  const user = await requireUser();
  await requireRecentAuthentication("/account");
  if (user.role === "admin") return { ok: false, message: "The platform operator account cannot be deleted here. Arrange an operator transfer before requesting its erasure." };
  if (!await enforceRateLimit("credentials", String(user.id))) return { ok: false, message: "Please wait before trying again." };
  if (!(formData instanceof FormData) || formData.get("confirmation") !== "DELETE") return { ok: false, message: "Type DELETE to confirm account deletion." };
  const store = await cookies();
  const bearer = store.get(SESSION_COOKIE)?.value;
  try {
    if (!bearer || !await eraseOwnAccount(user.id, bearer)) return { ok: false, message: "Your session changed. Sign in again before deleting this account." };
  } catch {
    logEvent("account.erasure_failed", { component: "account" }, "error");
    return { ok: false, message: "Account deletion could not be completed. Please try again or contact support." };
  }
  // The successful DELETE already revoked every session in the same transaction.
  // Keep redirects outside the catch: Next uses a redirect exception as control flow.
  store.delete(SESSION_COOKIE);
  store.delete(SESSION_RENEWED_COOKIE);
  revalidatePath("/", "layout");
  redirect("/signin?reason=account-deleted");
}

/**
 * Public sign-up: unique username + display name + password.
 *
 * New accounts are always learners, only ADMIN_EMAIL may hold the admin role,
 * and that account is provisioned by the seed script or Google linking.
 */
const TURNSTILE_FAILED: AuthActionResult = { ok: false, message: "Please complete the verification check and try again." };
/** Bot check; a no-op unless a Turnstile site key is configured. Runs after the cheap rate limit, before any hashing. */
async function turnstilePassed(formData: FormData): Promise<boolean> {
  const ip = (await headers()).get("cf-connecting-ip") ?? undefined;
  return verifyTurnstile(formData.get("cf-turnstile-response"), ip);
}

export async function signUp(
  _prev: unknown,
  formData: FormData,
): Promise<AuthActionResult> {
  if (!await enforceRateLimit("signup", String(formData.get("username") ?? ""))) return { ok: false, message: "Please wait before trying again." };
  if (!await turnstilePassed(formData)) return TURNSTILE_FAILED;
  try {
    const parsed = signupSchema.safeParse({
      username: formData.get("username"),
      name: formData.get("name"),
      password: formData.get("password"),
      confirm: formData.get("confirm"),
    });
    if (!parsed.success) return { ok: false, message: firstIssue(parsed.error) };

    const { username, name, password } = parsed.data;

    if (await getUserByUsername(username)) {
      return {
        ok: false,
        message: "That username is taken. Try another one.",
      };
    }

    const user = await createUser({
      username,
      name,
      passwordHash: await hashPassword(password),
    });
    await logActivity(user.id, "signup", username);
    await startSession(user.id);
    // New IDs land on the dashboard: the first lesson is the next step, and the
    // recovery-method notice stands there as one line. Someone sent to sign-up
    // from a page that needed an ID goes back to that page instead: the form
    // carries the same hidden `next` field sign-in uses.
    const redirectTo = safeInternalDestination(formData.get("next"), "/dashboard");

    // Hydrated `useActionState` submissions receive a normal HTTP 200 action
    // response. Returning the destination lets the client deliberately perform
    // a full document navigation after the session cookie has been written.
    // That fresh request is important: it prevents a stale anonymous layout
    // from surviving after an otherwise successful account creation.
    return { ok: true, data: { redirectTo } };
  } catch (error) {
    // Only a fixed class: a constraint message can quote the submitted values.
    logEvent("signup_failed", { code: errorCode(error) }, "error");
    const message =
      error instanceof Error && error.message.includes("UNIQUE")
        ? "That username is taken. Try another one."
        : "Could not create your ID. Please try again.";
    return { ok: false, message };
  }
}

/** Sign-in accepts the username or a linked email address. */
export async function signIn(
  _prev: unknown,
  formData: FormData,
): Promise<AuthActionResult> {
  try {
    const parsed = loginSchema.safeParse({
      identity: formData.get("identity"),
      password: formData.get("password"),
    });
    if (!parsed.success) return { ok: false, message: firstIssue(parsed.error) };

    const user = await getUserByIdentity(parsed.data.identity);
    // Keyed on the resolved account, so aliases share one budget. Checked
    // before the password hash is computed.
    if (!await enforceRateLimit("login", accountRateKey(user, parsed.data.identity))) return { ok: false, message: "Please wait before trying again." };
    if (!await turnstilePassed(formData)) return TURNSTILE_FAILED;
    // One message for both branches: revealing whether an identifier exists
    // would let anyone probe which usernames are registered.
    if (
      !user ||
      !(await verifyPassword(parsed.data.password, user.passwordHash))
    ) {
      return { ok: false, message: "That ID and password do not match." };
    }
    if (!user.passwordHash) {
      return {
        ok: false,
        message:
          "This account signs in with Google. Use Continue with Google above.",
      };
    }
    if (user.active !== 1) {
      return {
        ok: false,
        message: "This account has been banned. Contact an administrator.",
      };
    }

    // A successful legacy bcrypt login upgrades only this credential. Existing
    // users migrate gradually without a forced reset or a plaintext export.
    if (passwordHashNeedsUpgrade(user.passwordHash)) {
      const upgraded = await hashPassword(parsed.data.password);
      if (!await changePasswordConditionally(user.id, user.passwordHash, upgraded)) return { ok: false, message: "Your credentials changed. Please sign in again." };
      user.passwordHash = upgraded;
    }

    await logActivity(user.id, "login", user.username ?? "");
    await startSession(user.id, user.passwordHash);

    const store = await cookies();
    if (parsed.data.password.length < 8) {
      store.set("pylabs_require_password_upgrade", "1", {
        path: "/",
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
        httpOnly: false,
        maxAge: 86400 * 30,
      });
      return { ok: true, data: { redirectTo: "/account?upgrade_password=1" } };
    } else {
      store.delete("pylabs_require_password_upgrade");
    }

    const redirectTo = safeInternalDestination(
      formData.get("next"),
      "/dashboard",
    );
    return { ok: true, data: { redirectTo } };
  } catch {
    console.error(JSON.stringify({ event: "signin_failed" }));
    return { ok: false, message: "Sign-in failed. Please try again." };
  }
}

/** Implementation is in ./sign-out so the shared nav does not import this module. */
export async function signOut(): Promise<void> {
  await leanSignOut();
}

export async function changePassword(
  _prev: unknown,
  formData: FormData,
): Promise<ActionResult> {
  const me = await requireUser();
  await requireRecentAuthentication("/account");
  if (!await enforceRateLimit("credentials", String(me.id))) return { ok: false, message: "Please wait before trying again." };
  const parsed = passwordSchema.safeParse({
    current: formData.get("current"),
    next: formData.get("next"),
    confirm: formData.get("confirm"),
  });
  if (!parsed.success) return { ok: false, message: firstIssue(parsed.error) };

  const user = await getUserById(me.id);
  if (
    !user ||
    !user.passwordHash ||
    !(await verifyPassword(parsed.data.current, user.passwordHash))
  ) {
    return { ok: false, message: "Your current password is not correct." };
  }
  if (!await changePasswordConditionally(me.id, user.passwordHash, await hashPassword(parsed.data.next))) return { ok: false, message: "Your credentials changed. Please sign in again." };
  // Every other device is signed out; the current cookie is re-issued below.
  await deleteSessionsForUser(me.id);
  await startSession(me.id);
  const store = await cookies();
  store.delete("pylabs_require_password_upgrade");
  await logActivity(me.id, "password-change", "");
  return { ok: true };
}

/* --------------------------------------------------------- account: phone */

export type PhoneVerificationStart =
  | { ok: true; stage: "code"; phone: string; maskedPhone: string; message: string }
  | { ok: false; stage: "error"; message: string };

const PHONE_PAUSED = "Phone recovery is paused. Use your security questions or ask for admin help.";

/** Sends an OTP but does not trust or save the number yet. */
export async function startPhoneVerification(
  _prev: unknown,
  formData: FormData,
): Promise<PhoneVerificationStart> {
  if (!PHONE_RECOVERY_ENABLED) return { ok: false, stage: "error", message: PHONE_PAUSED };
  const me = await requireUser();
  await requireRecentAuthentication();
  if (!await enforceRateLimit("sms", String(me.id))) return { ok: false, stage: "error", message: "Please wait before trying again." };
  const phone = normalizePhone(String(formData.get("phone") ?? ""));
  if (!phone) {
    return {
      ok: false,
      stage: "error",
      message:
        "That does not look like a phone number. Use digits with an optional +country code.",
    };
  }
  if (!await enforceAccountRateLimit("sms", phone)) return { ok: false, stage: "error", message: "Please wait before trying again." };
  if (await verifiedPhoneBelongsToAnother(phone, me.id)) {
    return {
      ok: false,
      stage: "error",
      message: "That verified number already belongs to another PyLabs ID.",
    };
  }

  const code = generateOtp();
  await createPhoneVerificationCode(me.id, phone, hashCode(code), OTP_TTL_MS);
  try {
    await sendSms(
      phone,
      `PyLabs code: ${code}. Verify this number within 10 minutes.`,
    );
  } catch {
    await invalidateSmsProof(me.id, hashCode(code), "verification");
    return {
      ok: false,
      stage: "error",
      message: "The verification text could not be sent. Try again in a moment.",
    };
  }
  return {
    ok: true,
    stage: "code",
    phone,
    maskedPhone: maskPhone(phone),
    message: `A six-digit code was sent to ${maskPhone(phone)}.`,
  };
}

/** Spends the profile OTP; only this action makes a number recoverable. */
export async function confirmPhoneVerification(
  _prev: unknown,
  formData: FormData,
): Promise<FormResult> {
  if (!PHONE_RECOVERY_ENABLED) return { ok: false, message: PHONE_PAUSED };
  const me = await requireUser();
  if (!await enforceRateLimit("reset", String(me.id))) return { ok: false, message: "Please wait before trying again." };
  const code = String(formData.get("code") ?? "").trim();
  if (!/^\d{6}$/.test(code)) {
    return { ok: false, message: "Enter the six-digit code from the text." };
  }
  const record = await findPhoneVerificationCode(me.id);
  if (
    !record ||
    record.usedAt ||
    record.expiresAt < Date.now() ||
    record.attempts >= OTP_MAX_ATTEMPTS
  ) {
    return {
      ok: false,
      message: "That code is not right, or it expired. Send a new one.",
    };
  }
  if (hashCode(code) !== record.codeHash) {
    const attempts = record.attempts + 1;
    await countPhoneVerificationAttempt(record.id, attempts);
    return {
      ok: false,
      message:
        attempts >= OTP_MAX_ATTEMPTS
          ? "Too many wrong codes. Send a fresh one."
          : "That code is not right. Check the text and try again.",
    };
  }
  if (await verifiedPhoneBelongsToAnother(record.phone, me.id)) {
    await burnPhoneVerificationCode(record.id);
    return {
      ok: false,
      message: "That verified number already belongs to another PyLabs ID.",
    };
  }
  if (!await verifyPhoneWithOtp(me.id, hashCode(code))) {
    return {
      ok: false,
      message: "That number could not be attached to this ID.",
    };
  }
  await logActivity(me.id, "phone-verified", "");
  revalidatePath("/account");
  revalidatePath("/dashboard");
  return {
    ok: true,
    message: `Verified. Recovery codes can now go to ${maskPhone(record.phone)}.`,
  };
}

export async function removeMyPhone(): Promise<FormResult> {
  const me = await requireUser();
  await requireRecentAuthentication();
  await setUserPhone(me.id, null);
  await deletePhoneVerificationCodes(me.id);
  await logActivity(me.id, "phone-remove", "");
  revalidatePath("/account");
  return { ok: true, message: "Recovery number removed." };
}

/* ------------------------------------------------------ profile: identity */

/**
 * Updates the display name, the one identity field a member may edit. The
 * username is the permanent login and the email (when linked) is managed by
 * Google, so neither appears here by design.
 */
export async function updateMyProfile(
  _prev: unknown,
  formData: FormData,
): Promise<FormResult> {
  const me = await requireUser();
  if (!await enforceRateLimit("profile", String(me.id))) return { ok: false, message: "Please wait before trying again." };
  const name = normalizeDisplayName(String(formData.get("name") ?? ""));
  const school = String(formData.get("school") ?? "").trim();
  if (name.length < 4 || name.length > 30) {
    return {
      ok: false,
      message: "Names are 4–30 characters.",
    };
  }
  if (school.length > 60) {
    return { ok: false, message: "Institute names can be up to 60 characters." };
  }

  // A name change never moves XP (XP_SEASONS_PLAN.md: no penalties).

  await setUserProfile(me.id, { name, school: school || null });
  await logActivity(me.id, "profile-change", school ? `${name} · ${school}` : name);
  revalidatePath("/account");
  revalidatePath("/dashboard");
  revalidatePath("/", "layout");
  return { ok: true, message: "Profile updated." };
}

/**
 * The learner's own leaderboard choice (improvement guide WI-22). Boards show
 * the first name, last initial and XP; turning this off removes the learner from every board
 * at once. An administrator's hide always wins, so a learner the administrator
 * hid stays off the board whatever they choose here.
 */
export async function setMyLeaderboardVisibility(
  show: boolean,
): Promise<{ ok: boolean; message: string; shown: boolean }> {
  const me = await requireUser();
  if (typeof show !== "boolean") return { ok: false, message: "Choose show or hide.", shown: false };
  if (!await enforceRateLimit("profile", String(me.id))) return { ok: false, message: "Please wait before trying again.", shown: !show };
  await setLeaderboardHidden(me.id, !show);
  await logActivity(me.id, "leaderboard-preference", show ? "shown" : "hidden");
  revalidatePath("/account");
  revalidatePath("/leaderboard");
  if (!show) return { ok: true, message: "You have left the leaderboard. Others no longer see you there.", shown: false };
  if (me.role === "admin") return { ok: true, message: "Saved. Administrators are not shown on the leaderboard.", shown: true };
  if (await getLeaderboardOverride(me.id) === 0) {
    return { ok: true, message: "Saved, but an administrator has hidden you from the leaderboard, so you stay off it.", shown: true };
  }
  return { ok: true, message: "You are back on the leaderboard. You appear at the next hourly refresh.", shown: true };
}

/** Sets or removes two hashed security-question answers. */
export async function updateMySecurityQuestions(
  _prev: unknown,
  formData: FormData,
): Promise<FormResult> {
  const me = await requireUser();
  await requireRecentAuthentication();
  if (!await enforceRateLimit("credentials", String(me.id))) return { ok: false, message: "Please wait before trying again." };
  const user = await getUserById(me.id);
  if (!user) return { ok: false, message: "Your account is no longer available." };
  // Guessable answers must never reset the operator; see confirmSecurityRecovery.
  if (isAdminEmail(user.email)) return { ok: false, message: "The operator account cannot use security questions. Use Google or a verified phone for recovery." };

  const current = String(formData.get("current") ?? "");
  if (
    user.passwordHash &&
    !(await verifyPassword(current, user.passwordHash))
  ) {
    return { ok: false, message: "Enter your current password to change recovery questions." };
  }

  if (String(formData.get("remove") ?? "") === "1") {
    await replaceSecurityQuestions(me.id, []);
    await logActivity(me.id, "security-questions-remove", "");
    revalidatePath("/account");
    return { ok: true, message: "Security questions removed." };
  }

  const question1 = String(formData.get("question1") ?? "");
  const question2 = String(formData.get("question2") ?? "");
  const answer1 = String(formData.get("answer1") ?? "");
  const answer2 = String(formData.get("answer2") ?? "");
  if (
    !isSecurityQuestionKey(question1) ||
    !isSecurityQuestionKey(question2) ||
    question1 === question2
  ) {
    return { ok: false, message: "Choose two different security questions." };
  }
  if (!validSecurityAnswer(answer1) || !validSecurityAnswer(answer2)) {
    return { ok: false, message: "Each answer must be 2–80 characters." };
  }
  await replaceSecurityQuestions(me.id, [
    {
      questionKey: question1,
      answerHash: await hashPassword(normalizeSecurityAnswer(answer1)),
    },
    {
      questionKey: question2,
      answerHash: await hashPassword(normalizeSecurityAnswer(answer2)),
    },
  ]);
  await clearSecurityRecoveryFailures(me.id);
  await logActivity(me.id, "security-questions-set", "2 questions");
  revalidatePath("/account");
  revalidatePath("/dashboard");
  return { ok: true, message: "Two security questions are ready for recovery." };
}

/* ------------------------------------------------------- password recovery */

export type RecoveryQuestionView = { key: string; prompt: string };

export type RecoveryStart =
  | {
      stage: "methods";
      username: string;
      google: boolean;
      phone: { maskedPhone: string } | null;
      questions: RecoveryQuestionView[];
      admin:
        | { status: "none" }
        | { status: "pending"; reference?: string }
        | { status: "approved"; expiresAt?: number }
        | { status: "approved_elsewhere"; expiresAt?: number }
        | { status: "cooldown"; retryAt: number; serverNow: number };
    }
  | { stage: "unknown"; message: string };

export type RecoveryCodeStart =
  | { ok: true; username: string; maskedPhone: string; message: string }
  | { ok: false; message: string };

const GENERIC_NO_ID =
  "Recovery is unavailable for that ID. Check the spelling or contact support.";

/**
 * Step one names the account and returns every available path. It does not send
 * an SMS yet: the learner chooses the channel first, avoiding surprise texts
 * when Google or questions are more convenient.
 */
export async function startRecovery(
  _prev: unknown,
  formData: FormData,
): Promise<RecoveryStart> {
  const identifier = String(formData.get("identity") ?? "").trim();
  const user = identifier ? await getUserByIdentity(identifier) : undefined;
  if (!await enforceRateLimit("recovery", accountRateKey(user, identifier))) return { stage: "unknown", message: "Please wait before trying again." };
  if (!identifier) return { stage: "unknown", message: GENERIC_NO_ID };

  if (!user || user.active !== 1) {
    return { stage: "unknown", message: GENERIC_NO_ID };
  }

  const username = user.username ?? user.email;
  const questions = (await listSecurityQuestions(user.id))
    .map((question) => ({
      key: question.questionKey,
      prompt: securityQuestionPrompt(question.questionKey),
    }))
    .filter(
      (question): question is RecoveryQuestionView =>
        Boolean(question.prompt),
    )
    .slice(0, 2);
  const adminState = await activeAdminRecoveryState(user.id);
  let admin: Extract<RecoveryStart, { stage: "methods" }>["admin"];
  if (adminState.status === "pending" && adminState.requestId) {
    // Only the browser holding the pending grant sees its reference; any other
    // browser is offered a replacement request instead of a dead end.
    const grant = await currentAdminRecoveryGrant();
    const mine = Boolean(
      grant &&
        grant.requestId === adminState.requestId &&
        await adminRecoveryPendingGrantMatches(grant.requestId, user.id, grant.tokenHash),
    );
    admin = mine && grant
      ? { status: "pending", reference: adminRecoveryReference(grant.tokenHash) }
      : { status: "pending" };
  } else if (adminState.status === "approved" && adminState.requestId) {
    const grant = await currentAdminRecoveryGrant();
    const available = Boolean(
      grant &&
        grant.requestId === adminState.requestId &&
        await adminRecoveryGrantMatches(grant.requestId, user.id, grant.tokenHash),
    );
    admin = {
      status: available ? "approved" : "approved_elsewhere",
      ...(adminState.expiresAt ? { expiresAt: adminState.expiresAt } : {}),
    };
  } else if (adminState.status === "cooldown" && adminState.retryAt) {
    admin = {
      status: "cooldown",
      retryAt: adminState.retryAt,
      serverNow: Date.now(),
    };
  } else {
    admin = { status: "none" };
  }

  return {
    stage: "methods",
    username,
    google: (await linkedProviders(user.id)).includes("google"),
    phone:
      PHONE_RECOVERY_ENABLED && user.phone && user.phoneVerifiedAt
        ? { maskedPhone: maskPhone(user.phone) }
        : null,
    questions: questions.length === 2 && !isAdminEmail(user.email) ? questions : [],
    admin,
  };
}

/** Sends the selected verified-phone reset code. */
export async function sendRecoveryPhoneCode(
  _prev: unknown,
  formData: FormData,
): Promise<RecoveryCodeStart> {
  if (!PHONE_RECOVERY_ENABLED) return { ok: false, message: PHONE_PAUSED };
  const identity = String(formData.get("identity") ?? "");
  const user = await getUserByIdentity(identity);
  if (!await enforceRateLimit("sms", accountRateKey(user, identity))) return { ok: false, message: "Please wait before trying again." };
  if (!user || user.active !== 1 || !user.phone || !user.phoneVerifiedAt) {
    return { ok: false, message: "That recovery method is no longer available." };
  }

  if (!await enforceAccountRateLimit("sms", user.phone)) return { ok: false, message: "Please wait before trying again." };
  const code = generateOtp();
  await createRecoveryCode(user.id, hashCode(code), OTP_TTL_MS);
  try {
    await sendSms(user.phone, `PyLabs code: ${code}. It expires in 10 minutes.`);
  } catch {
    await invalidateSmsProof(user.id, hashCode(code), "recovery");
    return {
      ok: false,
      message: "The text message could not be sent. Try again in a moment.",
    };
  }
  return {
    ok: true,
    username: user.username ?? user.email,
    maskedPhone: maskPhone(user.phone),
    message: "Code sent.",
  };
}

/** Requests human help without granting any reset capability by itself. */
export async function requestAdminRecoveryHelp(
  _prev: unknown,
  formData: FormData,
): Promise<FormResult> {
  const identity = String(formData.get("identity") ?? "");
  const user = await getUserByIdentity(identity);
  if (!await enforceRateLimit("recovery", accountRateKey(user, identity))) return { ok: false, message: "Please wait before trying again." };
  if (!user || user.active !== 1) {
    return { ok: false, message: GENERIC_NO_ID };
  }
  const grant = newAdminRecoveryGrant();
  const request = await createAdminRecoveryRequest(user.id, grant.tokenHash);
  if (request.status === "approved") {
    const existingGrant = await currentAdminRecoveryGrant();
    const available = Boolean(
      existingGrant &&
        existingGrant.requestId === request.id &&
        await adminRecoveryGrantMatches(
          request.id,
          user.id,
          existingGrant.tokenHash,
        ),
    );
    return {
      ok: available,
      message: available
        ? "An administrator has approved your request. Check recovery methods to reset your password."
        : "This request was approved in the browser that submitted it. Continue there to reset the password.",
    };
  }
  if (request.status === "cooldown") {
    const seconds = Math.max(
      1,
      Math.ceil(((request.retryAt ?? Date.now()) - Date.now()) / 1000),
    );
    return {
      ok: false,
      message: `Please wait ${seconds} second${seconds === 1 ? "" : "s"} before requesting administrator help again.`,
    };
  }
  if (request.created) {
    await rememberAdminRecoveryGrant(request.id, grant.token);
    await logActivity(user.id, "admin-recovery-request", String(request.id));
    revalidatePath("/admin");
    revalidatePath("/admin/recovery");
  }
  return {
    ok: true,
    message: request.created
      ? `Request sent. Your reference code is ${adminRecoveryReference(grant.tokenHash)}. Give it to the administrator when they verify your identity; they approve only the request with this code.`
      : "Your request is still waiting for an administrator.",
  };
}

/**
 * Step two: spend the one-time code and set a new password. Wrong entries are
 * counted against the code; five burns it and a new one must be requested.
 */
export async function confirmRecovery(
  _prev: unknown,
  formData: FormData,
): Promise<ActionResult> {
  if (!PHONE_RECOVERY_ENABLED) return { ok: false, message: PHONE_PAUSED };
  const identifier = String(formData.get("identity") ?? "").trim();
  const user = await getUserByIdentity(identifier);
  if (!await enforceRateLimit("reset", accountRateKey(user, identifier))) return { ok: false, message: "Please wait before trying again." };

  // Deliberately identical to the wrong-code answer below: guessing usernames
  // here must not be cheaper than guessing codes.
  if (!user || !user.active) {
    return { ok: false, message: "That code is not right, or it expired." };
  }

  const record = await findRecoveryCode(user.id);
  if (
    !record ||
    record.usedAt ||
    record.expiresAt < Date.now() ||
    record.attempts >= OTP_MAX_ATTEMPTS
  ) {
    return {
      ok: false,
      message: "That code is not right, or it expired. Request a new one.",
    };
  }

  const parsed = otpResetSchema.safeParse({
    code: formData.get("code"),
    next: formData.get("next"),
    confirm: formData.get("confirm"),
  });
  if (!parsed.success) return { ok: false, message: firstIssue(parsed.error) };

  const code = String(formData.get("code") ?? "").trim();
  if (hashCode(code) !== record.codeHash) {
    await countRecoveryAttempt(record.id, record.attempts + 1);
    return {
      ok: false,
      message:
        record.attempts + 1 >= OTP_MAX_ATTEMPTS
          ? "Too many wrong codes. Request a fresh one."
          : "That code is not right. Check the text message and try again.",
    };
  }

  if (!await resetPasswordWithOtp(user.id, hashCode(code), await hashPassword(parsed.data.next))) {
    return { ok: false, message: "That code was already used, expired, or replaced." };
  }
  await logActivity(user.id, "password-reset", "phone");

  redirect("/signin?reset=1");
}

/** Verifies the two saved answers and resets the password when both match. */
export async function confirmSecurityRecovery(
  _prev: unknown,
  formData: FormData,
): Promise<ActionResult> {
  const identity = String(formData.get("identity") ?? "");
  const user = await getUserByIdentity(identity);
  if (!await enforceRateLimit("reset", accountRateKey(user, identity))) return { ok: false, message: "Please wait before trying again." };
  // Answers are low-entropy, so the operator account never recovers this way.
  if (!user || user.active !== 1 || isAdminEmail(user.email)) {
    return { ok: false, message: "Those answers do not match." };
  }
  if (await securityRecoveryLockedUntil(user.id)) {
    return {
      ok: false,
      message: "Too many wrong attempts. Try again later or choose another recovery method.",
    };
  }
  const parsed = securityResetSchema.safeParse({
    question1: formData.get("question1"),
    answer1: formData.get("answer1"),
    question2: formData.get("question2"),
    answer2: formData.get("answer2"),
    next: formData.get("next"),
    confirm: formData.get("confirm"),
  });
  if (!parsed.success) return { ok: false, message: firstIssue(parsed.error) };

  const stored = new Map(
    (await listSecurityQuestions(user.id)).map((question) => [
      question.questionKey,
      question.answerHash,
    ]),
  );
  const checks = [
    [parsed.data.question1, parsed.data.answer1],
    [parsed.data.question2, parsed.data.answer2],
  ] as const;
  const matches =
    stored.size >= 2 &&
    (
      await Promise.all(
        checks.map(async ([key, answer]) => {
          const answerHash = stored.get(key);
          return Boolean(
            answerHash &&
              (await verifyPassword(
                normalizeSecurityAnswer(answer),
                answerHash,
              )),
          );
        }),
      )
    ).every(Boolean);
  if (!matches) {
    const locked = await countSecurityRecoveryFailure(user.id);
    return {
      ok: false,
      message: locked
        ? "Too many wrong attempts. Try again later or choose another recovery method."
        : "Those answers do not match. Check spelling and try again.",
    };
  }

  if (!await resetPasswordWithQuestions(user.id, user.passwordHash, await hashPassword(parsed.data.next), checks.map(([key]) => ({ key, hash: stored.get(key)! })))) {
    return { ok: false, message: "Your credentials changed. Restart recovery." };
  }
  await clearSecurityRecoveryFailures(user.id);
  await logActivity(user.id, "password-reset", "questions");
  redirect("/signin?reset=1");
}

/** Spends the browser-bound administrator approval and closes its request. */
export async function confirmAdminRecovery(
  _prev: unknown,
  formData: FormData,
): Promise<ActionResult> {
  const identity = String(formData.get("identity") ?? "");
  const user = await getUserByIdentity(identity);
  if (!await enforceRateLimit("reset", accountRateKey(user, identity))) return { ok: false, message: "Please wait before trying again." };
  if (!user || user.active !== 1) {
    return { ok: false, message: "That approval is no longer available." };
  }
  const parsed = approvedAdminResetSchema.safeParse({
    next: formData.get("next"),
    confirm: formData.get("confirm"),
  });
  if (!parsed.success) return { ok: false, message: firstIssue(parsed.error) };

  const grant = await currentAdminRecoveryGrant();
  if (
    !grant ||
    !await resetPasswordWithAdminGrant(user.id, grant.requestId, grant.tokenHash, await hashPassword(parsed.data.next))
  ) {
    return {
      ok: false,
      message:
        "That approval was already used, expired, or belongs to another browser. Request administrator help again.",
    };
  }

  await logActivity(user.id, "password-reset", "admin");
  await clearAdminRecoveryGrant();
  revalidatePath("/admin/recovery");
  redirect("/signin?reset=1");
}

/** Explicit account control; ordinary Sign out still closes only this browser. */
export async function signOutAllDevices(): Promise<void> {
  const me = await requireUser();
  await requireRecentAuthentication("/account");
  await deleteSessionsForUser(me.id);
  await endSession();
  revalidatePath("/", "layout");
  redirect("/signin?reason=signed-out-all");
}

/**
 * Signs out of all sessions except the current browser session.
 * Keeps the learner signed in on this browser.
 */
export async function signOutOtherDevices(): Promise<{ ok: boolean; count?: number; message?: string }> {
  try {
    const [me, token] = await Promise.all([
      requireUser(),
      currentSessionToken(),
    ]);
    if (!token) {
      return { ok: false, message: "No active session found." };
    }
    const count = await deleteOtherSessionsForUser(me.id, token);
    await logActivity(me.id, "auth-signout-others", `cleared other sessions`);
    revalidatePath("/dashboard");
    revalidatePath("/account");
    revalidatePath("/", "layout");
    return { ok: true, count, message: "Successfully signed out of all other devices." };
  } catch {
    return { ok: false, message: "Could not sign out of other devices." };
  }
}
