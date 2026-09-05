/**
 * Seeds rich test learner accounts to comprehensively test all PyLabs features:
 * - Leaderboard (Podium Gold, Silver, Bronze, table rankings)
 * - Certificates (Verified Completion with verification ID vs. Keep Going progress)
 * - Achievements (20/20 unlocked with glow vs. active progress bars vs. beginner)
 * - Drive / Files (Storage quota, files, playground action, share modal, incoming shares)
 * - Flashcards / Spaced Repetition (Due cards vs. mastered cards)
 * - Dashboard (30-day streak, daily goals, activity heatmap)
 *
 * Usage:
 *   pnpm seed:learners
 */
import Database from "better-sqlite3";
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { join } from "node:path";
import { hashPassword } from "../src/lib/password";
import { ACHIEVEMENTS } from "../src/lib/achievements";

const DAY = 24 * 60 * 60 * 1000;
const HOUR = 60 * 60 * 1000;

type Bundle = {
  modules: Array<{
    id: string;
    title: string;
    lessons: Array<{
      id: string;
      title: string;
      quiz: Array<{ id: string }>;
      exercise?: unknown;
    }>;
    practice?: {
      labs: Array<{ id: string; title: string }>;
    };
  }>;
};

async function main() {
  const dbPath = process.env.PYQUEST_DB ?? "pyquest.db";
  const storageDir = process.env.STORAGE_DIR ?? join(process.cwd(), "storage", "uploads");

  if (!existsSync(storageDir)) {
    mkdirSync(storageDir, { recursive: true });
  }

  const bundleRaw = readFileSync(join(process.cwd(), "src", "content", "bundle.json"), "utf8");
  const bundle = JSON.parse(bundleRaw) as Bundle;

  const allLessons = bundle.modules.flatMap((m) =>
    m.lessons.map((l) => ({ ...l, moduleId: m.id })),
  );
  const allLabs = bundle.modules.flatMap((m) =>
    (m.practice?.labs || []).map((lab) => ({ ...lab, moduleId: m.id })),
  );

  console.log(`[seed-learners] Found ${bundle.modules.length} modules, ${allLessons.length} lessons, ${allLabs.length} labs.`);

  const db = new Database(dbPath);
  db.pragma("journal_mode = WAL");
  db.pragma("foreign_keys = ON");

  const now = Date.now();
  const testPassword = "TestPass123!";
  const passwordHash = await hashPassword(testPassword);

  const personas = [
    {
      username: "ada_lovelace",
      email: "ada@example.com",
      name: "Ada Lovelace",
      role: "learner",
      dailyGoal: 3,
      createdOffset: 35 * DAY,
    },
    {
      username: "guido_py",
      email: "guido@example.com",
      name: "Guido van Rossum",
      role: "learner",
      dailyGoal: 2,
      createdOffset: 20 * DAY,
    },
    {
      username: "grace_hopper",
      email: "grace@example.com",
      name: "Grace Hopper",
      role: "learner",
      dailyGoal: 2,
      createdOffset: 14 * DAY,
    },
    {
      username: "alan_turing",
      email: "alan@example.com",
      name: "Alan Turing",
      role: "learner",
      dailyGoal: 1,
      createdOffset: 5 * DAY,
    },
  ];

  const userIds: Record<string, number> = {};

  try {
    // 1. Upsert personas
    for (const p of personas) {
      const existing = db.prepare("SELECT id FROM users WHERE email = ? OR username = ?").get(p.email, p.username) as { id: number } | undefined;
      let userId: number;
      if (existing) {
        userId = existing.id;
        db.prepare(
          "UPDATE users SET username = ?, name = ?, password_hash = ?, role = ?, active = 1, daily_goal = ?, last_seen_at = ? WHERE id = ?",
        ).run(p.username, p.name, passwordHash, p.role, p.dailyGoal, now, userId);
      } else {
        const info = db.prepare(
          "INSERT INTO users (email, username, name, password_hash, role, active, created_at, last_seen_at, daily_goal) VALUES (?, ?, ?, ?, ?, 1, ?, ?, ?)",
        ).run(p.email, p.username, p.name, passwordHash, p.role, now - p.createdOffset, now, p.dailyGoal);
        userId = Number(info.lastInsertRowid);
      }
      userIds[p.username] = userId;
      console.log(`[seed-learners] Upserted @${p.username} (ID: ${userId})`);

      // Clean existing learner artifacts for idempotent re-runs
      db.prepare("DELETE FROM lesson_progress WHERE user_id = ?").run(userId);
      db.prepare("DELETE FROM exercise_attempts WHERE user_id = ?").run(userId);
      db.prepare("DELETE FROM quiz_attempts WHERE user_id = ?").run(userId);
      db.prepare("DELETE FROM achievements WHERE user_id = ?").run(userId);
      db.prepare("DELETE FROM review_items WHERE user_id = ?").run(userId);
      db.prepare("DELETE FROM notes WHERE user_id = ?").run(userId);
      db.prepare("DELETE FROM bookmarks WHERE user_id = ?").run(userId);
      db.prepare("DELETE FROM activity WHERE user_id = ?").run(userId);

      // Clean files
      const userFiles = db.prepare("SELECT id FROM files WHERE user_id = ?").all(userId) as { id: number }[];
      for (const f of userFiles) {
        db.prepare("DELETE FROM file_shares WHERE file_id = ?").run(f.id);
      }
      db.prepare("DELETE FROM file_shares WHERE recipient_user_id = ?").run(userId);
      db.prepare("DELETE FROM files WHERE user_id = ?").run(userId);
    }

    // Refresh Admin account password if admin exists
    const adminEmail = process.env.ADMIN_EMAIL ?? "mhasancy@gmail.com";
    const adminUser = db.prepare("SELECT id FROM users WHERE email = ?").get(adminEmail) as { id: number } | undefined;
    if (adminUser) {
      const adminPass = process.env.ADMIN_PASSWORD ?? "strongPass1@";
      const adminHash = await hashPassword(adminPass);
      db.prepare("UPDATE users SET password_hash = ?, role = 'admin', active = 1 WHERE id = ?").run(adminHash, adminUser.id);
      console.log(`[seed-learners] Refreshed admin ${adminEmail} (password: ${adminPass})`);
    }

    // Find Learner 1 (the browser session user) to share files with
    const learner1 = db.prepare("SELECT id FROM users WHERE username = 'learner1'").get() as { id: number } | undefined;

    // =========================================================================
    // PERSONA 1: ADA LOVELACE - #1 Champion, 100% Certificate, 20/20 Badges
    // =========================================================================
    const adaId = userIds["ada_lovelace"];

    // A) Lesson progress: All 29 lessons completed over 29 days
    const insertLessonProgress = db.prepare(
      "INSERT INTO lesson_progress (user_id, lesson_id, module_id, viewed_at, completed, completed_at) VALUES (?, ?, ?, ?, 1, ?)",
    );
    for (let i = 0; i < allLessons.length; i++) {
      const l = allLessons[i];
      const stamp = now - (29 - i) * DAY + 10 * 60 * 1000;
      insertLessonProgress.run(adaId, l.id, l.moduleId, stamp - 300000, stamp);
    }

    // B) Exercise attempts: All 29 lessons + 24 practice labs = 53 exercises
    // Spread across 30 consecutive days (including today)
    const insertExerciseAttempt = db.prepare(
      "INSERT INTO exercise_attempts (user_id, lesson_id, passed, hints_used, code, created_at) VALUES (?, ?, 1, 0, ?, ?)",
    );
    for (let i = 0; i < allLessons.length; i++) {
      const l = allLessons[i];
      const stamp = now - (29 - i) * DAY + 15 * 60 * 1000;
      insertExerciseAttempt.run(adaId, l.id, `# Ada's solution for ${l.id}\nprint("Solved efficiently!")`, stamp);
    }
    for (let i = 0; i < allLabs.length; i++) {
      const lab = allLabs[i];
      const stamp = now - (24 - i) * DAY + 20 * 60 * 1000;
      insertExerciseAttempt.run(adaId, `practice:${lab.id}`, `# Lab solution for ${lab.id}\nresult = True`, stamp);
    }
    // Extra repeat attempt on today (day 0) to ensure full 30-day streak
    insertExerciseAttempt.run(adaId, allLessons[0].id, `# Review practice today\nprint("30 day streak milestone")`, now);

    // C) Quiz attempts: 29 lesson quizzes + 6 module quizzes + 1 final exam (all perfect)
    const insertQuizAttempt = db.prepare(
      "INSERT INTO quiz_attempts (user_id, scope, target_id, score, total, seconds, answers, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
    );
    for (let i = 0; i < allLessons.length; i++) {
      const l = allLessons[i];
      const qCount = l.quiz.length || 5;
      const stamp = now - (29 - i) * DAY + 25 * 60 * 1000;
      insertQuizAttempt.run(adaId, "lesson", l.id, qCount, qCount, 35, JSON.stringify([]), stamp);
    }
    for (let i = 0; i < bundle.modules.length; i++) {
      const m = bundle.modules[i];
      const stamp = now - (6 - i) * (4 * DAY) + 30 * 60 * 1000;
      insertQuizAttempt.run(adaId, "module", m.id, 15, 15, 110, JSON.stringify([]), stamp);
    }
    // Final exam: 30 / 30 perfect score!
    insertQuizAttempt.run(adaId, "final", "all", 30, 30, 480, JSON.stringify([]), now - 2 * HOUR);

    // D) Activity & 30-day streak
    const insertActivity = db.prepare(
      "INSERT INTO activity (user_id, kind, detail, created_at) VALUES (?, ?, ?, ?)",
    );
    for (let day = 0; day < 30; day++) {
      const stamp = now - day * DAY;
      insertActivity.run(adaId, "lesson", "Completed daily Python practice", stamp);
    }
    // 12 playground runs for playground-10 badge
    for (let k = 0; k < 12; k++) {
      insertActivity.run(adaId, "playground", "Executed Python algorithm in playground", now - (12 - k) * DAY + 3600000);
    }

    // E) Review items: 25 items cleared (reviews = 1, box = 4)
    const insertReview = db.prepare(
      "INSERT INTO review_items (user_id, lesson_id, question_index, box, due_at, lapses, reviews, last_result, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
    );
    for (let i = 0; i < 25; i++) {
      const l = allLessons[i % allLessons.length];
      insertReview.run(adaId, l.id, i % 3, 4, now + 15 * DAY, 0, 1, 1, now - 20 * DAY, now - 2 * DAY);
    }

    // F) Notes on 5 lessons
    const insertNote = db.prepare(
      "INSERT INTO notes (user_id, lesson_id, body, updated_at) VALUES (?, ?, ?, ?)",
    );
    const noteLessons = ["what-is-python", "first-program", "syntax-comments", "variables-constants", "data-types-conversion"];
    for (let i = 0; i < noteLessons.length; i++) {
      insertNote.run(adaId, noteLessons[i], `Ada's key insights: Fundamental Python principles on ${noteLessons[i]}.`, now - (10 - i) * DAY);
    }

    // G) Bookmarks
    const insertBookmark = db.prepare(
      "INSERT INTO bookmarks (user_id, kind, target_id, created_at) VALUES (?, ?, ?, ?)",
    );
    insertBookmark.run(adaId, "lesson", "oop-classes", now - 5 * DAY);
    insertBookmark.run(adaId, "cheatsheet", "basics", now - 12 * DAY);

    // H) All 20 Achievements in `achievements` table
    const insertAchievement = db.prepare(
      "INSERT INTO achievements (user_id, code, earned_at) VALUES (?, ?, ?)",
    );
    for (let i = 0; i < ACHIEVEMENTS.length; i++) {
      const code = ACHIEVEMENTS[i].code;
      const stamp = now - (ACHIEVEMENTS.length - i) * DAY;
      insertAchievement.run(adaId, code, stamp);
    }

    // I) Files in Drive
    const insertFile = db.prepare(
      "INSERT INTO files (user_id, name, mime_type, size, storage_key, kind, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
    );
    const insertShare = db.prepare(
      "INSERT INTO file_shares (file_id, recipient_user_id, share_key, created_at) VALUES (?, ?, ?, ?)",
    );

    const adaFiles = [
      {
        name: "quantum_sim.py",
        code: `"""\nQuantum Gate Simulator in pure Python.\nSimulates superposition, Pauli-X, Hadamard, and CNOT gates.\n"""\nimport math\n\nclass Qubit:\n    def __init__(self, alpha=1.0, beta=0.0):\n        norm = math.sqrt(abs(alpha)**2 + abs(beta)**2)\n        self.alpha = complex(alpha / norm)\n        self.beta = complex(beta / norm)\n\n    def hadamard(self):\n        inv_sqrt2 = 1.0 / math.sqrt(2)\n        new_a = inv_sqrt2 * (self.alpha + self.beta)\n        new_b = inv_sqrt2 * (self.alpha - self.beta)\n        self.alpha, self.beta = new_a, new_b\n        return self\n\n    def pauli_x(self):\n        self.alpha, self.beta = self.beta, self.alpha\n        return self\n\n    def measure_prob(self):\n        return abs(self.alpha)**2, abs(self.beta)**2\n\nif __name__ == "__main__":\n    q = Qubit(1, 0)\n    print("Initial state |0>:", q.measure_prob())\n    q.hadamard()\n    print("After Hadamard (|0> + |1>)/sqrt(2):", q.measure_prob())\n`,
        kind: "code",
      },
      {
        name: "matrix_transforms.py",
        code: `"""\n2D & 3D Affine Transformations for Graphics.\n"""\nimport math\n\ndef rotation_matrix_2d(radians: float):\n    c, s = math.cos(radians), math.sin(radians)\n    return [\n        [c, -s, 0],\n        [s,  c, 0],\n        [0,  0, 1]\n    ]\n\ndef multiply_matrices(a, b):\n    rows_a, cols_a = len(a), len(a[0])\n    rows_b, cols_b = len(b), len(b[0])\n    res = [[0 for _ in range(cols_b)] for _ in range(rows_a)]\n    for i in range(rows_a):\n        for j in range(cols_b):\n            for k in range(cols_a):\n                res[i][j] += a[i][k] * b[k][j]\n    return res\n\nprint("Affine transform matrix initialized.")\n`,
        kind: "code",
      },
      {
        name: "data_pipeline.py",
        code: `"""\nLightweight ETL Pipeline in Python.\n"""\nimport json\n\ndef extract_records(data):\n    return [item for item in data if item.get("valid", False)]\n\ndef transform_metrics(records):\n    return [{"id": r["id"], "score": round(r["score"] * 1.25, 2)} for r in records]\n\nif __name__ == "__main__":\n    raw = [{"id": 1, "score": 80, "valid": True}, {"id": 2, "score": 45, "valid": False}]\n    print("Processed:", transform_metrics(extract_records(raw)))\n`,
        kind: "code",
      },
      {
        name: "shared_math_utils.py",
        code: `"""\nVector Math & Geometry Utilities.\nShared between Ada Lovelace and fellow learners.\n"""\nimport math\n\ndef dot_product(v1, v2):\n    return sum(x * y for x, y in zip(v1, v2))\n\ndef vector_norm(v):\n    return math.sqrt(sum(x**2 for x in v))\n\ndef angle_between(v1, v2):\n    cos_theta = dot_product(v1, v2) / (vector_norm(v1) * vector_norm(v2))\n    return math.degrees(math.acos(max(-1.0, min(1.0, cos_theta))))\n\nif __name__ == "__main__":\n    a = [1.0, 0.0]\n    b = [1.0, 1.0]\n    print(f"Angle between {a} and {b}: {angle_between(a, b):.1f} degrees")\n`,
        kind: "code",
        shared: true,
      },
    ];

    for (let i = 0; i < adaFiles.length; i++) {
      const f = adaFiles[i];
      const buffer = Buffer.from(f.code, "utf8");
      const storageKey = `seed-ada-${Date.now().toString(36)}-${i}`;
      writeFileSync(join(storageDir, storageKey), buffer);

      const res = insertFile.run(adaId, f.name, "text/x-python", buffer.length, storageKey, f.kind, now - (4 - i) * DAY);
      const fileId = Number(res.lastInsertRowid);

      if (f.shared) {
        // Share with Guido
        const guidoId = userIds["guido_py"];
        insertShare.run(fileId, guidoId, `user:${guidoId}`, now - 1 * DAY);
        // Share with Admin
        insertShare.run(fileId, null, "admin", now - 1 * DAY);
        // Share with learner1 (active session in browser)
        if (learner1 && learner1.id !== adaId) {
          insertShare.run(fileId, learner1.id, `user:${learner1.id}`, now - 1 * DAY);
        }
      }
    }

    console.log(`[seed-learners] Created Ada Lovelace: #1 Leaderboard, 29/29 Lessons, Final Exam Passed (30/30), 20/20 Badges, 30-Day Streak!`);

    // =========================================================================
    // PERSONA 2: GUIDO VAN ROSSUM - #2 Runner-up, 18 Lessons, 7-Day Streak
    // =========================================================================
    const guidoId = userIds["guido_py"];
    const guidoLessons = allLessons.slice(0, 18);

    // Lessons completed across the last 7 days (including today) for a 7-day streak
    for (let i = 0; i < guidoLessons.length; i++) {
      const l = guidoLessons[i];
      const dayOffset = (18 - i) % 7; // 0 to 6 days ago
      const stamp = now - dayOffset * DAY + (i * 2) * 60 * 1000;
      insertLessonProgress.run(guidoId, l.id, l.moduleId, stamp - 300000, stamp);
    }
    // Exercises: 14 passed across last 7 days
    for (let i = 0; i < 14; i++) {
      const l = guidoLessons[i];
      const dayOffset = (14 - i) % 7;
      const stamp = now - dayOffset * DAY + (i * 3) * 60 * 1000;
      insertExerciseAttempt.run(guidoId, l.id, `# Guido solution for ${l.id}\nprint("Pythonic code!")`, stamp);
    }
    // Quizzes: 12 lesson quizzes + 2 module quizzes (no final exam)
    for (let i = 0; i < 12; i++) {
      const l = guidoLessons[i];
      const qCount = l.quiz.length || 5;
      const stamp = now - (i % 7) * DAY + 22 * 60 * 1000;
      insertQuizAttempt.run(guidoId, "lesson", l.id, qCount, qCount, 40, JSON.stringify([]), stamp);
    }
    insertQuizAttempt.run(guidoId, "module", "basics", 14, 15, 130, JSON.stringify([]), now - 3 * DAY);
    insertQuizAttempt.run(guidoId, "module", "flow", 15, 15, 115, JSON.stringify([]), now - 1 * DAY);

    // 7-day streak activity
    for (let day = 0; day < 7; day++) {
      insertActivity.run(guidoId, "lesson", "Practised Python coding", now - day * DAY);
    }
    for (let k = 0; k < 4; k++) {
      insertActivity.run(guidoId, "playground", "Testing generator syntax", now - (4 - k) * DAY);
    }

    // Review items: 5 cleared, 3 DUE RIGHT NOW for testing /review
    for (let i = 0; i < 5; i++) {
      insertReview.run(guidoId, guidoLessons[i].id, 0, 3, now + 4 * DAY, 0, 1, 1, now - 10 * DAY, now - 1 * DAY);
    }
    // 3 cards due now
    insertReview.run(guidoId, "for-loop", 1, 0, now - 2 * HOUR, 1, 0, 0, now - 2 * DAY, now - 2 * HOUR);
    insertReview.run(guidoId, "lists", 0, 0, now - 4 * HOUR, 0, 0, 0, now - 2 * DAY, now - 4 * HOUR);
    insertReview.run(guidoId, "functions", 0, 0, now - 1 * HOUR, 0, 0, 0, now - 1 * DAY, now - 1 * HOUR);

    // Notes
    insertNote.run(guidoId, "for-loop", "Iterating over sequences with clean enumerate() syntax.", now - 5 * DAY);
    insertNote.run(guidoId, "functions", "First-class functions and closure scope in Python.", now - 2 * DAY);

    // 12 Badges
    const guidoBadges = [
      "first-lesson", "first-exercise", "ten-lessons", "ten-exercises",
      "first-quiz", "perfect-quiz", "five-perfect", "module-done",
      "streak-3", "streak-7", "xp-500", "xp-2000",
    ];
    for (let i = 0; i < guidoBadges.length; i++) {
      insertAchievement.run(guidoId, guidoBadges[i], now - (guidoBadges.length - i) * DAY);
    }

    // Drive file
    const guidoFile = `"""\nQuicksort demonstration with pivot partitioning.\n"""\ndef quicksort(arr):\n    if len(arr) <= 1: return arr\n    pivot = arr[len(arr) // 2]\n    return quicksort([x for x in arr if x < pivot]) + [x for x in arr if x == pivot] + quicksort([x for x in arr if x > pivot])\n\nif __name__ == "__main__":\n    print("Sorted:", quicksort([42, 12, 88, 3, 19, 77, 5, 29]))\n`;
    const guidoBuffer = Buffer.from(guidoFile, "utf8");
    const guidoKey = `seed-guido-${Date.now().toString(36)}`;
    writeFileSync(join(storageDir, guidoKey), guidoBuffer);
    insertFile.run(guidoId, "quick_sort_demo.py", "text/x-python", guidoBuffer.length, guidoKey, "code", now - 2 * DAY);

    console.log(`[seed-learners] Created Guido van Rossum: #2 Leaderboard, 18 Lessons, 12 Badges, 7-Day Streak, Flashcards Due!`);

    // =========================================================================
    // PERSONA 3: GRACE HOPPER - #3 Third Place, 10 Lessons, 3-Day Streak
    // =========================================================================
    const graceId = userIds["grace_hopper"];
    const graceLessons = allLessons.slice(0, 10);

    for (let i = 0; i < graceLessons.length; i++) {
      const l = graceLessons[i];
      const dayOffset = (10 - i) % 3; // 0 to 2 days ago for 3-day streak
      const stamp = now - dayOffset * DAY + 14 * 60 * 1000;
      insertLessonProgress.run(graceId, l.id, l.moduleId, stamp - 300000, stamp);
      insertExerciseAttempt.run(graceId, l.id, `# Grace compiler notes for ${l.id}\nval = True`, stamp + 600000);
    }
    for (let i = 0; i < 6; i++) {
      const l = graceLessons[i];
      const dayOffset = i % 3; // 0 to 2 days ago
      insertQuizAttempt.run(graceId, "lesson", l.id, 5, 5, 45, JSON.stringify([]), now - dayOffset * DAY + 20 * 60 * 1000);
    }
    for (let day = 0; day < 3; day++) {
      insertActivity.run(graceId, "lesson", "Grace completed lesson", now - day * DAY);
    }
    insertNote.run(graceId, "what-is-python", "High level abstraction speeds development 10x.", now - 3 * DAY);

    const graceBadges = ["first-lesson", "first-exercise", "ten-lessons", "ten-exercises", "first-quiz", "streak-3"];
    for (let i = 0; i < graceBadges.length; i++) {
      insertAchievement.run(graceId, graceBadges[i], now - (graceBadges.length - i) * DAY);
    }

    console.log(`[seed-learners] Created Grace Hopper: #3 Leaderboard, 10 Lessons, 6 Badges, 3-Day Streak!`);

    // =========================================================================
    // PERSONA 4: ALAN TURING - Beginner / Clean Slate
    // =========================================================================
    const alanId = userIds["alan_turing"];
    const l1 = allLessons[0];
    insertLessonProgress.run(alanId, l1.id, l1.moduleId, now - 2 * HOUR, now - 1 * HOUR);
    insertExerciseAttempt.run(alanId, l1.id, `# Alan first program\nprint("Hello World")`, now - 1 * HOUR);
    insertQuizAttempt.run(alanId, "lesson", l1.id, 4, 5, 60, JSON.stringify([]), now - 1 * HOUR);
    insertActivity.run(alanId, "lesson", "Finished first lesson", now - 1 * HOUR);
    insertAchievement.run(alanId, "first-lesson", now - 1 * HOUR);
    insertAchievement.run(alanId, "first-exercise", now - 1 * HOUR);

    console.log(`[seed-learners] Created Alan Turing: Beginner, 1 Lesson, 2 Badges, Clean Drive!`);

    console.log(`\n======================================================`);
    console.log(`[seed-learners] SEEDING COMPLETED SUCCESSFULLY!`);
    console.log(`======================================================`);
    console.log(`All accounts have password: ${testPassword}`);
    console.log(`1. Ada Lovelace   : ada_lovelace  (ada@example.com)  -> #1 Champion, Verified Certificate, 20/20 Badges`);
    console.log(`2. Guido v. Rossum: guido_py      (guido@example.com) -> #2 Runner-up, In-Progress Cert, Flashcards Due`);
    console.log(`3. Grace Hopper   : grace_hopper  (grace@example.com) -> #3 Third Place, 10 Lessons, 3-Day Streak`);
    console.log(`4. Alan Turing    : alan_turing   (alan@example.com) -> Beginner, 1 Lesson, Empty Drive`);
    if (adminUser) {
      console.log(`5. Admin          : ${adminEmail} (password: ${process.env.ADMIN_PASSWORD ?? "strongPass1@"}) -> Full Admin Portal`);
    }
    console.log(`======================================================\n`);
  } finally {
    db.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
