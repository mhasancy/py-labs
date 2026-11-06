import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, it, expect, beforeAll, vi } from "vite-plus/test";
import Database from "better-sqlite3";
import { applyLocalMigrations } from "../script/migrations";
import { revalidatePath } from "next/cache";

// Set environment for test DB and local object storage
const directory = mkdtempSync(join(tmpdir(), "pylabs-playground-save-"));
process.env.PYLABS_DB = join(directory, "test.db");
process.env.STORAGE_DIR = join(directory, "objects");
vi.mock("server-only", () => ({}));

const learnerUser = {
  id: 101,
  name: "Playground Learner",
  email: "learner@mahadi.net",
  role: "learner",
};

let loggedInUser: typeof learnerUser | null = learnerUser;

vi.mock("@/lib/session", () => ({
  currentUser: vi.fn(async () => loggedInUser),
  requireUser: vi.fn(async () => {
    if (!loggedInUser) throw new Error("GUEST");
    return loggedInUser;
  }),
}));

vi.mock("@/lib/rate-limit", () => ({
  enforceRateLimit: vi.fn(async () => true),
}));

vi.mock("next/cache", () => ({
  revalidatePath: vi.fn(),
}));

let queries: typeof import("@/lib/queries");
let playgroundActions: typeof import("@/app/actions/playground");
let sqlite: Database.Database;

beforeAll(async () => {
  sqlite = new Database(process.env.PYLABS_DB);
  applyLocalMigrations(sqlite);

  const now = Date.now();
  sqlite
    .prepare(
      `INSERT INTO users (id, email, username, name, password_hash, role, active, created_at)
       VALUES (?, ?, ?, ?, 'hash', ?, 1, ?)`,
    )
    .run(learnerUser.id, learnerUser.email, "learner101", learnerUser.name, "learner", now);

  queries = await import("@/lib/queries");
  playgroundActions = await import("@/app/actions/playground");
});

describe("Playground File Saving & Autosave", () => {
  it("refuses save for guest visitors", async () => {
    loggedInUser = null;
    const res = await playgroundActions.savePlaygroundFile({
      filename: "test.py",
      code: "print('hello')",
    });
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.signedIn).toBe(false);
      expect(res.message).toContain("Sign in");
    }
    loggedInUser = learnerUser;
  });

  it("saves a new Python file for signed-in user", async () => {
    const code = "def greet():\n    return 'Hello, PyLabs!'\n";
    const res = await playgroundActions.savePlaygroundFile({
      filename: "main.py",
      code,
    });

    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.filename).toBe("main.py");
      expect(res.fileId).toBeGreaterThan(0);

      const dbFile = await queries.getFile(res.fileId);
      expect(dbFile).toBeDefined();
      expect(dbFile?.name).toBe("main.py");
      expect(dbFile?.kind).toBe("code");
      expect(dbFile?.size).toBe(Buffer.byteLength(code));
    }
  });

  it("detects duplicate filename and returns suggested alternative name", async () => {
    const res = await playgroundActions.savePlaygroundFile({
      fileId: null,
      filename: "main.py",
      code: "print('another code')",
      overwrite: false,
    });

    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.duplicate).toBe(true);
      expect(res.filename).toBe("main.py");
      expect(res.suggestedName).toMatch(/^main-[a-f0-9]{8}\.py$/);
      expect(res.existingVersion).toBeGreaterThan(0);
      expect(res.existingFileId).toBeGreaterThan(0);
    }
  });

  it("overwrites existing file when overwrite is true", async () => {
    const existing = await queries.findUserFileByName(learnerUser.id, "main.py");
    expect(existing).toBeDefined();

    const updatedCode = "print('updated main content')\n";
    const res = await playgroundActions.savePlaygroundFile({
      fileId: null,
      filename: "main.py",
      code: updatedCode,
      overwrite: true,
      expectedVersion: existing!.version,
    });

    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.fileId).toBe(existing?.id);
      expect(res.filename).toBe("main.py");

      const loaded = await playgroundActions.loadPlaygroundFile(existing!.id);
      expect(loaded.ok).toBe(true);
      if (loaded.ok) {
        expect(loaded.code).toBe(updatedCode);
      }
    }
  });

  it("auto-saves updates when fileId matches", async () => {
    vi.mocked(revalidatePath).mockClear();
    const existing = await queries.findUserFileByName(learnerUser.id, "main.py");
    expect(existing).toBeDefined();

    const newDraft = "total = 42\nprint(total)\n";
    const res = await playgroundActions.savePlaygroundFile({
      fileId: existing!.id,
      filename: "main.py",
      code: newDraft,
      expectedVersion: existing!.version,
    });

    expect(res.ok).toBe(true);
    // Any revalidatePath from a Server Action can render the active Next page.
    // Autosave must return fresh metadata without refreshing a live terminal.
    expect(revalidatePath).not.toHaveBeenCalled();
    if (res.ok) {
      expect(res.fileId).toBe(existing!.id);
      expect(res.version).toBe(existing!.version + 1);
      const driveFiles = await playgroundActions.listPlaygroundFiles();
      expect(driveFiles.find((file) => file.id === existing!.id)?.size).toBe(Buffer.byteLength(newDraft));
      const loaded = await playgroundActions.loadPlaygroundFile(existing!.id);
      expect(loaded.ok).toBe(true);
      if (loaded.ok) {
        expect(loaded.code).toBe(newDraft);
        expect(loaded.version).toBe(res.version);
      }
    }
  });

  it("saves file under suggested name without collision", async () => {
    const code = "print('saved with suggested name')\n";
    const res = await playgroundActions.savePlaygroundFile({
      filename: "main (1).py",
      code,
    });

    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.filename).toBe("main (1).py");
      const dbFile = await queries.findUserFileByName(learnerUser.id, "main (1).py");
      expect(dbFile).toBeDefined();
    }
  });

  it("lists all user code files for playground drive browser", async () => {
    const files = await playgroundActions.listPlaygroundFiles();
    expect(files.length).toBeGreaterThanOrEqual(2);
    const names = files.map((f) => f.name);
    expect(names).toContain("main.py");
    expect(names).toContain("main (1).py");
  });
});
