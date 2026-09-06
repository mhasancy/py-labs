# Content & Learning Engine Specification

## 1. Curriculum Structure & Content Pipeline

PyLabs is structured as a complete, 6-module interactive Python curriculum.

### 1.1 Course Architecture

```
Module 1: Python Fundamentals (Variables, Types, Operators, Input/Output)
Module 2: Control Flow & Logic (Conditionals, While Loops, For Loops)
Module 3: Data Structures (Lists, Tuples, Dictionaries, Sets)
Module 4: Functions & Modularity (Def, Arguments, Scope, Modules, Imports)
Module 5: Object-Oriented Programming (Classes, Objects, Methods, Inheritance)
Module 6: Advanced Topics & File Handling (Exceptions, File I/O, Generators, Lambdas)
```

### 1.2 Content Volume & Inventory
* **Modules**: 6
* **Lessons**: 29 structured lesson units
* **Quizzes**: 290 multiple-choice questions
* **Interactive Exercises**: 53 auto-graded coding challenges
* **Reference Library**: 171 documented Python functions, keywords, and modules
* **Cheat Sheets**: 124 categorized syntax and concept cheat-sheet rows

---

## 2. Build-Time Content Compiler (`script/content.mjs`)

Rather than storing curriculum text and quiz questions in the database, all content is maintained in version-controlled JSON files under `content/`:

```
content/
├── m1.json ... m6.json       # Lessons, code snippets, theory, exercises
├── coding-practice.json      # Standalone coding challenges
├── cheatsheets.json          # Syntax reference tables
├── related-references.json   # Inter-topic linking graph
├── reference/                # Categorized standard library docs
└── quizzes/                  # Module and lesson quiz question banks
```

### 2.1 Compilation & Validation Workflow
When `node script/content.mjs` (or `pnpm content`) runs:
1. It validates all JSON files against schema expectations.
2. It aggregates modules, lessons, questions, and references into a single optimized payload: `src/content/bundle.json`.
3. It generates type-safe TypeScript accessors in `src/content/index.ts`.
4. It is wired into `package.json` as both `predev` and `prebuild` scripts, ensuring bundle freshness across local development and production builds.

---

## 3. Client-Side Python WebAssembly Engine (`src/lib/python.ts`)

PyLabs executes Python **entirely on the client** inside the learner's browser tab using **Pyodide** (CPython compiled to WebAssembly via Emscripten).

### 3.1 Interpreter Details
* **Pyodide Version**: `v314.0.5`
* **Python Interpreter**: CPython 3.14
* **Distribution CDN**: `https://cdn.jsdelivr.net/pyodide/v314.0.5/full/`
* **Zero Server Overhead**: Cloudflare Workers do not need container runners, Docker sandboxes, or remote code execution endpoints.

### 3.2 Runtime Lifecycle & State Machine
The Pyodide instance is managed as a singleton with reactive state broadcasting:

```mermaid
stateDiagram-v2
    [*] --> idle: Page Mount
    idle --> loading: User clicks 'Run Code' (first time)
    loading --> ready: pyodide.js & WASM bundle loaded
    ready --> running: Executing Python script
    running --> ready: Execution complete (stdout returned)
    running --> error: Execution error or syntax exception
    loading --> error: CDN network failure
```

### 3.3 Stream Interception & Execution Wrapper
`src/lib/python.ts` redirects CPython standard streams (`sys.stdout`, `sys.stderr`, `sys.stdin`) into React state:
* **`setStdout` / `setStderr`**: Captures printed output and error tracebacks.
* **`setStdin`**: Implements custom prompt modal hooks for Python `input()` calls.
* **Execution Isolation**: Runs inside an isolated global scope with standard library access.

---

## 4. Spaced-Repetition System (Leitner Interval Ladder)

To promote long-term retention of Python programming concepts, missed quiz questions are routed into an automated spaced-repetition review queue (`src/lib/review.ts`).

### 4.1 Leitner Box Schedule
Review intervals expand geometrically as learners successfully recall concepts:

| Box Level | Interval Duration | Mastery Status | Next Review Calculation |
|---|---|---|---|
| **Box 0** | Immediate (1 hour) | New / Lapsed | `now + 1 * HOUR` |
| **Box 1** | 1 day (24 hours) | Learning | `now + 1 * DAY` |
| **Box 2** | 3 days (72 hours) | Familiar | `now + 3 * DAYS` |
| **Box 3** | 7 days (1 week) | Proficient | `now + 7 * DAYS` |
| **Box 4** | 14 days (2 weeks) | Advanced | `now + 14 * DAYS` |
| **Box 5** | 30 days (1 month) | Mastered | `now + 30 * DAYS` |

### 4.2 Spaced Repetition Rules
* **Correct Recall**: Advances the item by 1 box (up to Box 5).
* **Lapse (Incorrect Recall)**: Immediately drops the item back to **Box 0**, increments `lapses`, and schedules an immediate re-test.
* **Mastery Criterion**: Items reaching Box 5 are considered mastered (`isMastered(item) === true`).

---

## 5. Gamification, Streaks & Progression (`src/lib/scoring.ts`)

PyLabs derives learner XP, levels, streaks, and ranks from raw historical event records.

### 5.1 Experience Point (XP) Matrix
```ts
export const XP = {
  LESSON_VIEW: 5,        // First time viewing a lesson
  LESSON_COMPLETE: 20,    // Completing reading and basic lab
  EXERCISE_PASS: 30,      // Successfully passing an interactive code challenge
  QUIZ_PER_CORRECT: 10,   // Per correct quiz answer
  PERFECT_QUIZ_BONUS: 25, // Bonus for 100% quiz score
  REVIEW_CORRECT: 15,     // Correct spaced-repetition recall
  DAILY_GOAL_BONUS: 50,   // Meeting daily target lessons
  STREAK_DAY_BONUS: 20,   // Per day of consecutive learning
} as const;
```

### 5.2 Streak Calculation
* Calculated dynamically by inspecting the user's timestamps in `activity` and `lesson_progress`.
* Activities are bucketed into UTC calendar days.
* A streak continues if activity occurred today or yesterday; a 48+ hour gap resets the streak counter to 0.

### 5.3 Badges & Achievements (`src/lib/achievements.ts`)
* Evaluated dynamically after significant learning events:
  * `'first_lesson'`, `'first_code'`, `'first_quiz'`
  * `'streak_3'`, `'streak_7'`, `'streak_30'`
  * `'module_1_complete'` ... `'module_6_complete'`
  * `'course_completed'`
* Earned achievements are recorded in the `achievements` table and showcased on `/achievements` and `/certificate`.

### 5.4 Practice Solutions & Course Certification
* **Solution Reveal Warning Guard**:
  * In practice exercises (`src/components/code.tsx`), viewing the official solution forfeits the 25 XP reward for that challenge.
  * A modal confirmation (`ConfirmModal`) warns the learner before revealing the code.
* **Course Completion & Certification Requirements (`/certificate`)**:
  * Complete all 29 core lessons across the 6 modules.
  * Pass the Comprehensive Final Exam with a score of $\ge 80\%$.
  * Earns the official verified certificate with a unique tamper-proof ID (e.g., `PQ-1Z-B...`), learner name, completion timestamp, and PDF/print export capabilities.

