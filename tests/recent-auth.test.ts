import { readFileSync } from "node:fs";
import { describe, expect, it } from "vite-plus/test";

const admin = readFileSync(new URL("../src/app/actions/admin.ts", import.meta.url), "utf8");
const files = readFileSync(new URL("../src/app/actions/files.ts", import.meta.url), "utf8");
const notifications = readFileSync(
  new URL("../src/app/actions/notifications.ts", import.meta.url),
  "utf8",
);
const auth = readFileSync(new URL("../src/app/actions/auth.ts", import.meta.url), "utf8");
const feedback = readFileSync(new URL("../src/app/actions/feedback.ts", import.meta.url), "utf8");

/** Every destructive or admin write mutation must be preceded by a fresh-login gate. */
const adminWrites = [
  "updateRole",
  "updateActive",
  "removeUser",
  "adminDeleteFile",
  "adminDeleteFileCompletely",
  "adminLiftQuarantine",
  "revokeSessions",
  "approveRecovery",
  "rejectRecovery",
  "updateUserUsername",
  "toggleLeaderboardVisibility",
  "adminUpdateUserName",
  "adminToggleForceNameChange",
];

function bodyOf(source: string, name: string): string {
  const start = source.indexOf(`export async function ${name}(`);
  expect(start, `${name} exists`).toBeGreaterThan(-1);
  const next = source.indexOf("export async function", start + 10);
  return source.slice(start, next === -1 ? undefined : next);
}

describe("recent-authentication gates", () => {
  it("gates every admin write mutation", () => {
    for (const name of adminWrites) {
      expect(bodyOf(admin, name)).toContain("await requireRecentAuthentication();");
    }
  });
  it("gates file quarantine, notification admin writes, feedback deletion and credential changes", () => {
    expect(files).toContain("await requireRecentAuthentication();");
    for (const name of [
      "adminSendNotificationAction",
      "adminSendFeedbackSolutionAction",
      "adminDeleteNotificationAction",
    ]) {
      expect(bodyOf(notifications, name)).toContain("await requireRecentAuthentication();");
    }
    expect(feedback).toContain("await requireRecentAuthentication();");
    const changePassword = auth.slice(auth.indexOf("export async function changePassword("));
    expect(changePassword.slice(0, 800)).toContain('await requireRecentAuthentication("/account");');
    const signOutAll = auth.slice(auth.indexOf("export async function signOutAllDevices("));
    expect(signOutAll.slice(0, 400)).toContain('await requireRecentAuthentication("/account");');
  });
  it("leaves read-only lookups ungated", () => {
    expect(bodyOf(admin, "checkUsernameAvailability")).not.toContain("requireRecentAuthentication");
    expect(notifications).not.toMatch(/getLatestNotificationsAction[\s\S]{0,200}requireRecentAuthentication/);
  });
});
