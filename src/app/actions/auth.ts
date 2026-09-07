"use server";

/**
 * Auth server actions.
 *
 * Accounts are created with a unique username and a password — no email
 * required. After signup a member may optionally add a recovery path on
 * /account: link Google (verified email) and/or a phone number that can
 * receive one-time codes. The browser never sees a fetch: React posts the
 * form to the server, the action mutates, sets the session cookie and returns
 * a plain object the form renders.
 */
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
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
import {
  createUser,
  findRecoveryCode,
  findPhoneVerificationCode,
  burnRecoveryCode,
  burnPhoneVerificationCode,
  countRecoveryAttempt,
  countPhoneVerificationAttempt,
  createRecoveryCode,
  createPhoneVerificationCode,
  deletePhoneVerificationCodes,
  getUserById,
  getUserByIdentity,
  getUserByUsername,
  linkedProviders,
  logActivity,
  setUserProfile,
  setUserPassword,
  setUserPhone,
  setUserVerifiedPhone,
  verifiedPhoneBelongsToAnother,
  listSecurityQuestions,
  replaceSecurityQuestions,
  securityRecoveryLockedUntil,
  countSecurityRecoveryFailure,
  clearSecurityRecoveryFailures,
  activeAdminRecoveryState,
  adminRecoveryGrantMatches,
  consumeAdminRecoveryGrant,
  createAdminRecoveryRequest,
  deleteSessionsForUser,
  deleteRecoveryCodesForUser,
} from "@/lib/queries";
import { checkAuthRateLimit, checkSmsRateLimit } from "@/lib/rate-limit";
import {
  hashPassword,
  passwordHashNeedsUpgrade,
  verifyPassword,
  startSession,
  endSession,
  requireUser,
} from "@/lib/session";
import {
  generateOtp,
  hashCode,
  maskPhone,
  normalizePhone,
  OTP_MAX_ATTEMPTS,
  OTP_TTL_MS,
} from "@/lib/recovery";
import {
  clearAdminRecoveryGrant,
  currentAdminRecoveryGrant,
  newAdminRecoveryGrant,
  rememberAdminRecoveryGrant,
} from "@/lib/admin-recovery-grant";
import { sendSms } from "@/lib/sms";
import {
  isSecurityQuestionKey,
  normalizeSecurityAnswer,
  securityQuestionPrompt,
  validSecurityAnswer,
} from "@/lib/security-questions";

const firstIssue = (error: { issues: { message: string }[] }) =>
  error.issues[0]?.message ?? "Please check the form and try again.";

/**
 * Public sign-up: unique username + display name + password.
 *
 * New accounts are always learners — only ADMIN_EMAIL may hold the admin role,
 * and that account is provisioned by the seed script or Google linking.
 */
export async function signUp(
  _prev: unknown,
  formData: FormData,
): Promise<AuthActionResult> {
  try {
    const parsed = signupSchema.safeParse({
      username: formData.get("username"),
      name: formData.get("name"),
      password: formData.get("password"),
      confirm: formData.get("confirm"),
    });
    if (!parsed.success) return { ok: false, message: firstIssue(parsed.error) };

    const { username, name, password } = parsed.data;

    const rate = checkAuthRateLimit(username);
    if (!rate.allowed) {
      return { ok: false, message: "Too many registration attempts. Please try again in a few minutes." };
    }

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
    // New IDs land on Account first: that page carries the recovery-method
    // notice, so adding a phone or Google is one obvious next step. Someone sent
    // to sign-up from a page that needed an ID goes back to that page instead —
    // the form carries the same hidden `next` field sign-in uses, and it was
    // being ignored here, dropping people on Account with no way back to what
    // they were doing.
    const redirectTo = safeInternalDestination(formData.get("next"), "/account");

    // Hydrated `useActionState` submissions receive a normal HTTP 200 action
    // response. Returning the destination lets the client deliberately perform
    // a full document navigation after the session cookie has been written.
    // That fresh request is important: it prevents a stale anonymous layout
    // from surviving after an otherwise successful account creation.
    return { ok: true, data: { redirectTo } };
  } catch (error) {
    console.error("signUp server action error:", error);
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

    const rate = checkAuthRateLimit(parsed.data.identity);
    if (!rate.allowed) {
      return { ok: false, message: "Too many sign-in attempts. Please try again in a few minutes." };
    }

    const user = await getUserByIdentity(parsed.data.identity);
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
      await setUserPassword(user.id, await hashPassword(parsed.data.password));
    }

    await logActivity(user.id, "login", user.username ?? "");
    await startSession(user.id);
    const redirectTo = safeInternalDestination(
      formData.get("next"),
      "/dashboard",
    );
    return { ok: true, data: { redirectTo } };
  } catch (error) {
    console.error("signIn server action error:", error);
    return { ok: false, message: "Sign-in failed. Please try again." };
  }
}

export async function signOut(): Promise<void> {
  await endSession();
  revalidatePath("/", "layout");
  redirect("/");
}

export async function changePassword(
  _prev: unknown,
  formData: FormData,
): Promise<ActionResult> {
  const me = await requireUser();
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
  await setUserPassword(me.id, await hashPassword(parsed.data.next));
  await deleteRecoveryCodesForUser(me.id);
  // Every other device is signed out; the current cookie is re-issued below.
  await deleteSessionsForUser(me.id);
  await startSession(me.id);
  await logActivity(me.id, "password-change", "");
  return { ok: true };
}

/* --------------------------------------------------------- account: phone */

export type PhoneVerificationStart =
  | { ok: true; stage: "code"; phone: string; maskedPhone: string; message: string }
  | { ok: false; stage: "error"; message: string };

/** Sends an OTP but does not trust or save the number yet. */
export async function startPhoneVerification(
  _prev: unknown,
  formData: FormData,
): Promise<PhoneVerificationStart> {
  const me = await requireUser();
  const phone = normalizePhone(String(formData.get("phone") ?? ""));
  if (!phone) {
    return {
      ok: false,
      stage: "error",
      message:
        "That does not look like a phone number. Use digits with an optional +country code.",
    };
  }
  if (await verifiedPhoneBelongsToAnother(phone, me.id)) {
    return {
      ok: false,
      stage: "error",
      message: "That verified number already belongs to another MahadiLabs ID.",
    };
  }

  const smsRate = checkSmsRateLimit(phone);
  if (!smsRate.allowed) {
    return {
      ok: false,
      stage: "error",
      message: "Too many verification codes requested. Please wait an hour before trying again.",
    };
  }

  const code = generateOtp();
  await createPhoneVerificationCode(me.id, phone, hashCode(code), OTP_TTL_MS);
  try {
    await sendSms(
      phone,
      `MahadiLabs code: ${code}. Verify this number within 10 minutes.`,
    );
  } catch {
    await deletePhoneVerificationCodes(me.id);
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
  const me = await requireUser();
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
      message: "That verified number already belongs to another MahadiLabs ID.",
    };
  }
  if (!await setUserVerifiedPhone(me.id, record.phone)) {
    return {
      ok: false,
      message: "That number could not be attached to this ID.",
    };
  }
  await burnPhoneVerificationCode(record.id);
  await logActivity(me.id, "phone-verified", "");
  revalidatePath("/account");
  return {
    ok: true,
    message: `Verified. Recovery codes can now go to ${maskPhone(record.phone)}.`,
  };
}

export async function removeMyPhone(): Promise<FormResult> {
  const me = await requireUser();
  await setUserPhone(me.id, null);
  await deletePhoneVerificationCodes(me.id);
  await deleteRecoveryCodesForUser(me.id);
  await logActivity(me.id, "phone-remove", "");
  revalidatePath("/account");
  return { ok: true, message: "Recovery number removed." };
}

/* ------------------------------------------------------ profile: identity */

/**
 * Updates the display name — the one identity field a member may edit. The
 * username is the permanent login and the email (when linked) is managed by
 * Google, so neither appears here by design.
 */
export async function updateMyProfile(
  _prev: unknown,
  formData: FormData,
): Promise<FormResult> {
  const me = await requireUser();
  const name = String(formData.get("name") ?? "").trim();
  const school = String(formData.get("school") ?? "").trim();
  if (name.length < 2 || name.length > 60) {
    return {
      ok: false,
      message: "Display names are 2–60 characters.",
    };
  }
  if (school.length > 100) {
    return { ok: false, message: "School names can be up to 100 characters." };
  }
  await setUserProfile(me.id, { name, school: school || null });
  await logActivity(me.id, "profile-change", school ? `${name} · ${school}` : name);
  revalidatePath("/account");
  revalidatePath("/", "layout");
  return { ok: true, message: "Profile updated." };
}

/** Sets or removes two hashed security-question answers. */
export async function updateMySecurityQuestions(
  _prev: unknown,
  formData: FormData,
): Promise<FormResult> {
  const me = await requireUser();
  const user = await getUserById(me.id);
  if (!user) return { ok: false, message: "Your account is no longer available." };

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
        | { status: "pending" }
        | { status: "approved"; expiresAt?: number }
        | { status: "approved_elsewhere"; expiresAt?: number }
        | { status: "cooldown"; retryAt: number; serverNow: number };
    }
  | { stage: "unknown"; message: string };

export type RecoveryCodeStart =
  | { ok: true; username: string; maskedPhone: string; message: string }
  | { ok: false; message: string };

const GENERIC_NO_ID =
  "No account answers to that ID. Check the spelling: it is the username you picked at sign-up.";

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
  if (!identifier) return { stage: "unknown", message: GENERIC_NO_ID };

  const user = await getUserByIdentity(identifier);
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
  if (adminState.status === "pending") {
    admin = { status: "pending" };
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
      user.phone && user.phoneVerifiedAt
        ? { maskedPhone: maskPhone(user.phone) }
        : null,
    questions: questions.length === 2 ? questions : [],
    admin,
  };
}

/** Sends the selected verified-phone reset code. */
export async function sendRecoveryPhoneCode(
  _prev: unknown,
  formData: FormData,
): Promise<RecoveryCodeStart> {
  const user = await getUserByIdentity(String(formData.get("identity") ?? ""));
  if (!user || user.active !== 1 || !user.phone || !user.phoneVerifiedAt) {
    return { ok: false, message: "That recovery method is no longer available." };
  }

  const smsRate = checkSmsRateLimit(user.phone);
  if (!smsRate.allowed) {
    return {
      ok: false,
      message: "Too many recovery attempts. Please wait an hour before requesting another code.",
    };
  }

  const code = generateOtp();
  await createRecoveryCode(user.id, hashCode(code), OTP_TTL_MS);
  try {
    await sendSms(user.phone, `MahadiLabs code: ${code}. It expires in 10 minutes.`);
  } catch {
    const record = await findRecoveryCode(user.id);
    if (record) await burnRecoveryCode(record.id);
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
  const user = await getUserByIdentity(String(formData.get("identity") ?? ""));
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
      ? "Request sent. An administrator must approve it before the reset option appears."
      : "Your request is still waiting for an administrator.",
  };
}

async function finishPasswordReset(
  userId: number,
  password: string,
  method: "phone" | "questions" | "admin",
): Promise<void> {
  await setUserPassword(userId, await hashPassword(password));
  await deleteRecoveryCodesForUser(userId);
  await deleteSessionsForUser(userId);
  await logActivity(userId, "password-reset", method);
}

/**
 * Step two: spend the one-time code and set a new password. Wrong entries are
 * counted against the code; five burns it and a new one must be requested.
 */
export async function confirmRecovery(
  _prev: unknown,
  formData: FormData,
): Promise<ActionResult> {
  const identifier = String(formData.get("identity") ?? "").trim();
  const user = await getUserByIdentity(identifier);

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

  await finishPasswordReset(user.id, parsed.data.next, "phone");
  await burnRecoveryCode(record.id);

  redirect("/signin?reset=1");
}

/** Verifies the two saved answers and resets the password when both match. */
export async function confirmSecurityRecovery(
  _prev: unknown,
  formData: FormData,
): Promise<ActionResult> {
  const user = await getUserByIdentity(String(formData.get("identity") ?? ""));
  if (!user || user.active !== 1) {
    return { ok: false, message: "Those answers do not match." };
  }
  if (await securityRecoveryLockedUntil(user.id)) {
    return {
      ok: false,
      message: "Too many wrong attempts. Wait 15 minutes or choose another recovery method.",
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
        ? "Too many wrong attempts. Wait 15 minutes or choose another recovery method."
        : "Those answers do not match. Check spelling and try again.",
    };
  }

  await clearSecurityRecoveryFailures(user.id);
  await finishPasswordReset(user.id, parsed.data.next, "questions");
  redirect("/signin?reset=1");
}

/** Spends the browser-bound administrator approval and closes its request. */
export async function confirmAdminRecovery(
  _prev: unknown,
  formData: FormData,
): Promise<ActionResult> {
  const user = await getUserByIdentity(String(formData.get("identity") ?? ""));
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
    !await consumeAdminRecoveryGrant(grant.requestId, user.id, grant.tokenHash)
  ) {
    return {
      ok: false,
      message:
        "That approval was already used, expired, or belongs to another browser. Request administrator help again.",
    };
  }

  await finishPasswordReset(user.id, parsed.data.next, "admin");
  await clearAdminRecoveryGrant();
  revalidatePath("/admin/recovery");
  redirect("/signin?reset=1");
}
