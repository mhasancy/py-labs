import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import Database from "better-sqlite3";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { applyLocalMigrations } from "../script/migrations";
import {
  createUser,
  markLessonViewed,
  rankForUser,
} from "@/lib/queries";

vi.mock("server-only", () => ({}));

process.env.PYQUEST_DB = join(mkdtempSync(join(tmpdir(), "pyquest-rank-")), "test.db");
beforeAll(() => {
  const database = new Database(process.env.PYQUEST_DB);
  applyLocalMigrations(database);
  database.close();
});

describe("Full-population learner ranking", () => {
  it("resolves accurate rank position for users without arbitrary 1000 cap", async () => {
    // Create three learners
    const userA = await createUser({
      username: "ranker_a",
      name: "Ranker A",
      passwordHash: "dummyhash",
    });
    const userB = await createUser({
      username: "ranker_b",
      name: "Ranker B",
      passwordHash: "dummyhash",
    });
    const userC = await createUser({
      username: "ranker_c",
      name: "Ranker C",
      passwordHash: "dummyhash",
    });

    // Give userA 2 completions (20 XP)
    await markLessonViewed(userA.id, "m1-l1", true);
    await markLessonViewed(userA.id, "m1-l2", true);

    // Give userB 1 completion (10 XP)
    await markLessonViewed(userB.id, "m1-l1", true);

    // userC has 0 XP -> unranked (null)

    const rankA = await rankForUser(userA.id);
    const rankB = await rankForUser(userB.id);
    const rankC = await rankForUser(userC.id);

    expect(rankA).toBe(1);
    expect(rankB).toBe(2);
    expect(rankC).toBeNull(); // 0 XP is unranked

    // Non-existent user returns null
    const nonExistent = await rankForUser(9999999);
    expect(nonExistent).toBeNull();
  });
});
