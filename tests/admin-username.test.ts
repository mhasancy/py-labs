/** Real-SQLite tests for admin username updates and realtime availability checks. */
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { beforeAll, describe, expect, it, vi } from "vite-plus/test";
import Database from "better-sqlite3";
import { applyLocalMigrations } from "../script/migrations";

process.env.PYLABS_DB = join(
  mkdtempSync(join(tmpdir(), "pylabs-admin-username-")),
  "test.db",
);
vi.mock("server-only", () => ({}));

// Mock requireAdmin to return our test admin user
const adminUser = { id: 999, name: "Admin Test", email: "admin@example.com", role: "admin" };
vi.mock("@/lib/session", () => ({
  requireAdmin: vi.fn(async () => adminUser),
  requireRecentAuthentication: vi.fn(async () => {}),
}));

vi.mock("@/lib/rate-limit", () => ({
  enforceRateLimit: vi.fn(async () => true),
}));

// Mock next/cache
vi.mock("next/cache", () => ({
  revalidatePath: vi.fn(),
}));

let learnerWithPlaceholderId: number;
let learnerWithRealEmailId: number;
let queries: typeof import("@/lib/queries");
let adminActions: typeof import("@/app/actions/admin");
let sqlite: Database.Database;

beforeAll(async () => {
  sqlite = new Database(process.env.PYLABS_DB);
  applyLocalMigrations(sqlite);
  queries = await import("@/lib/queries");
  adminActions = await import("@/app/actions/admin");

  const stamp = Date.now();
  const add = sqlite.prepare(
    `INSERT INTO users
       (email, username, name, password_hash, role, active, created_at)
     VALUES (?, ?, ?, 'hash', ?, 1, ?)`,
  );

  const adminRowId = Number(
    add.run("admin@example.com", "admintest", "Admin Test", "admin", stamp)
      .lastInsertRowid,
  );
  adminUser.id = adminRowId;

  learnerWithPlaceholderId = Number(
    add.run("student1@pylabs.local", "student1", "Student One", "learner", stamp)
      .lastInsertRowid,
  );
  learnerWithRealEmailId = Number(
    add.run("realstudent@example.com", "student2", "Student Two", "learner", stamp)
      .lastInsertRowid,
  );
  add.run("takenname@mahadi.net", "takenname", "Taken Name", "learner", stamp);
});

describe("checkUsernameAvailability", () => {
  it("rejects usernames with invalid format", async () => {
    // Starts with number
    const r1 = await adminActions.checkUsernameAvailability("1invalid");
    expect(r1.ok).toBe(false);
    expect(r1.available).toBe(false);

    // Too short (< 4 chars)
    const r2 = await adminActions.checkUsernameAvailability("abc");
    expect(r2.ok).toBe(false);

    // Too long (> 15 chars)
    const r3 = await adminActions.checkUsernameAvailability("toolongusername123");
    expect(r3.ok).toBe(false);

    // Special characters that are not dots, hyphens or underscores
    const r4 = await adminActions.checkUsernameAvailability("bad!username");
    expect(r4.ok).toBe(false);
  });

  it("accepts dots and hyphens in usernames", async () => {
    const result = await adminActions.checkUsernameAvailability("bad-username.1");
    expect(result.ok).toBe(true);
    expect(result.available).toBe(true);
  });

  it("detects when a username is already taken", async () => {
    const result = await adminActions.checkUsernameAvailability("takenname");
    expect(result.ok).toBe(true);
    expect(result.available).toBe(false);
    expect(result.message).toMatch(/already taken/i);
  });

  it("detects when candidate is the learner's own current username", async () => {
    const result = await adminActions.checkUsernameAvailability(
      "student1",
      learnerWithPlaceholderId,
    );
    expect(result.ok).toBe(true);
    expect(result.available).toBe(true);
    expect(result.isCurrent).toBe(true);
  });

  it("confirms when an unused, valid username is available", async () => {
    const result = await adminActions.checkUsernameAvailability("brand_new_id");
    expect(result.ok).toBe(true);
    expect(result.available).toBe(true);
    expect(result.isCurrent).toBeFalsy();
    expect(result.message).toMatch(/available/i);
  });
});

describe("updateUserUsername & setUserUsername", () => {
  it("updates username and syncs placeholder email for users without real email", async () => {
    const res = await adminActions.updateUserUsername(
      learnerWithPlaceholderId,
      "updated_s1",
    );
    expect(res.ok).toBe(true);
    expect(res.username).toBe("updated_s1");

    const user = await queries.getUserById(learnerWithPlaceholderId);
    expect(user?.username).toBe("updated_s1");
    // Placeholder email should sync to new username
    expect(user?.email).toBe("updated_s1@accounts.invalid");
  });

  it("updates username but preserves real email for users who linked an email", async () => {
    const res = await adminActions.updateUserUsername(
      learnerWithRealEmailId,
      "updated_s2",
    );
    expect(res.ok).toBe(true);
    expect(res.username).toBe("updated_s2");

    const user = await queries.getUserById(learnerWithRealEmailId);
    expect(user?.username).toBe("updated_s2");
    // Real email must remain untouched
    expect(user?.email).toBe("realstudent@example.com");
  });

  it("prevents changing username to one that is already taken", async () => {
    const res = await adminActions.updateUserUsername(
      learnerWithPlaceholderId,
      "takenname",
    );
    expect(res.ok).toBe(false);
    expect(res.message).toMatch(/already taken/i);

    // Verify it wasn't changed
    const user = await queries.getUserById(learnerWithPlaceholderId);
    expect(user?.username).toBe("updated_s1");
  });

  it("returns unchanged message if admin submits same username", async () => {
    const res = await adminActions.updateUserUsername(
      learnerWithPlaceholderId,
      "updated_s1",
    );
    expect(res.ok).toBe(true);
    expect(res.message).toMatch(/unchanged/i);
  });
});

describe("adminUsers list query", () => {
  it("includes username in the results and supports search by username", async () => {
    const page = await queries.adminUsers("updated_s1");
    expect(page.items.length).toBeGreaterThan(0);
    const item = page.items.find((u) => u.id === learnerWithPlaceholderId);
    expect(item).toBeDefined();
    expect(item?.username).toBe("updated_s1");
  });
});
