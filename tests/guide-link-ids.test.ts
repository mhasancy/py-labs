/**
 * Every "How this works" link points at a real, public guide entry, and each
 * feature page carries one (plan V2). The quizzes page keeps its link in
 * the shared QuizHub, so that file stands in for the thin route file.
 */
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { guideEntries, type GuideLimits } from "../src/lib/guide/entries";

// limits.ts is server-only; the link ids do not depend on the numbers.
const LIMITS: GuideLimits = {
  storageMb: 100,
  uploadsPerHour: 30,
  classesTaught: 10,
  classesJoined: 10,
  classMembers: 60,
  classNameMax: 80,
  classFileShares: 200,
  classNoteShares: 200,
  classAssignments: 100,
  assignmentNoteMax: 280,
  shareCommentMax: 1000,
};
const entries = guideEntries(LIMITS);

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sourceFiles(path);
    return /\.tsx?$/.test(name) ? [path] : [];
  });
}

const SRC = join(process.cwd(), "src");
const used = sourceFiles(SRC).flatMap((file) => {
  const text = readFileSync(file, "utf8");
  return [...text.matchAll(/<GuideLink id="([a-z-]+)"/g)].map((m) => m[1]);
});

const PAGES = [
  "src/components/lab/lab-hub.tsx",
  "src/components/quizzes/quiz-hub.tsx",
  "src/app/flashcards/page.tsx",
  "src/app/review/page.tsx",
  "src/app/playground/page.tsx",
  "src/app/files/page.tsx",
  "src/app/notes/page.tsx",
  "src/app/classes/page.tsx",
  "src/app/classes/[id]/page.tsx",
  "src/app/leaderboard/page.tsx",
  "src/app/certificates/page.tsx",
  "src/app/dashboard/page.tsx",
  "src/app/xp/page.tsx",
  "src/app/achievements/page.tsx",
];

describe("GuideLink", () => {
  it("is used at least once", () => {
    expect(used.length).toBeGreaterThan(0);
  });

  it("points only at public guide entries", () => {
    const byId = new Map(entries.map((entry) => [entry.id, entry]));
    for (const id of used) {
      expect(byId.has(id), `unknown guide entry ${id}`).toBe(true);
      expect(byId.get(id)?.who, `admin entry ${id} linked from a learner page`).not.toBe("admin");
    }
  });

  it.each(PAGES)("%s carries a GuideLink", (file) => {
    expect(readFileSync(join(process.cwd(), file), "utf8")).toContain("<GuideLink");
  });
});
