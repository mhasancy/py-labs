import { describe, expect, it } from "vite-plus/test";
import { FULL_LESSONS as LESSONS } from "./helpers/lessons";
import { XP_RULES, assessmentXpRule } from "../src/lib/xp/rules";
import { renderQuizOptionText } from "../src/components/quiz";
import { choice } from "./helpers/quiz";
import fs from "node:fs";
import path from "node:path";

describe("feedback fixes regression test suite", () => {
  it("verifies header is fixed with layout spacer (#23, item 1)", () => {
    const file = fs.readFileSync(
      path.resolve(__dirname, "../src/components/shell/site-header.tsx"),
      "utf-8",
    );
    // Accessibility targets/labels may be added without changing fixed positioning.
    const header = file.match(/<header\b[^>]*>/)?.[0];
    expect(header).toContain('className="fixed top-0 left-0 right-0');
    expect(header).toContain('id="navigation"');
    expect(header).toContain('tabIndex={-1}');
    // nav-spacer keeps the spacer at the header's fixed 56px at every font size.
    expect(file).toContain(
      '<div className="h-14 w-full shrink-0 nav-spacer" aria-hidden="true" />',
    );
    expect(file).not.toContain('<header className="sticky top-0');
  });

  it("verifies quiz start card and finish show XP earned (#33, item 2; X2 rules)", () => {
    expect(XP_RULES.quizPerCorrect).toBe(2);
    expect(XP_RULES.quizPerfectBonus).toBe(6);
    expect(assessmentXpRule("lesson")).toContain("improvement over your previous best");
    const runner = fs.readFileSync(path.resolve(__dirname, "../src/components/quiz-runner.tsx"), "utf-8");
    expect(runner).toContain("assessmentXpRule(scope");
    expect(runner).not.toContain("-2 XP");
    const quizFile = fs.readFileSync(path.resolve(__dirname, "../src/components/quiz.tsx"), "utf-8");
    expect(quizFile).toContain("Guest practice awards no XP.");
    expect(quizFile).not.toContain("XP deducted");
  });

  it("verifies exam answer defense protects answers when not signed in (#27, #28, item 3)", () => {
    // Since R4 the assessment runner renders no question at all for a guest:
    // the exam is replaced by a sign-in card, so no answer or explanation can leak.
    const runner = fs.readFileSync(
      path.resolve(__dirname, "../src/components/quiz-runner.tsx"),
      "utf-8",
    );
    expect(runner).toContain("if (!signedIn) {");
    expect(runner).toContain('data-testid="quiz-locked"');
    expect(runner).toContain('Sign in to start {mode === "exam" ? "exam" : "quiz"}');
  });

  it("verifies exercise solution defense prompts sign-in when not logged in (#item 3)", () => {
    const codeFile = fs.readFileSync(
      path.resolve(__dirname, "../src/components/code.tsx"),
      "utf-8",
    );
    expect(codeFile).toContain("if (!signedIn) {");
    expect(codeFile).toContain("setSignInRequiredOpen(true);");
    expect(codeFile).toContain("Sign In to Reveal Solution");
    expect(codeFile).toContain("{showSolution && signedIn && solution !== null && (");
  });

  it("verifies achievements are partitioned into earned (top), in progress, and locked (#item 4)", () => {
    const achievementsFile = fs.readFileSync(
      path.resolve(__dirname, "../src/app/achievements/page.tsx"),
      "utf-8",
    );
    expect(achievementsFile).toContain("const earnedList: Achievement[] = [];");
    expect(achievementsFile).toContain("const inProgressList: Achievement[] = [];");
    expect(achievementsFile).toContain("const lockedList: Achievement[] = [];");
    expect(achievementsFile).toContain("Unlocked milestones");
    expect(achievementsFile).toContain("In progress");
    expect(achievementsFile).toContain("Still ahead");
  });

  it("verifies sets-dicts-q7 has valid Python options with colors |= {'green'} (#31, item 5)", () => {
    const lesson = LESSONS.find((l) => l.id === "sets-dicts");
    expect(lesson).toBeDefined();
    const found = lesson?.quiz.find((q) => q.id === "sets-dicts-q7");
    expect(found).toBeDefined();
    const q7 = found && choice(found);
    expect(q7?.options).toContain("colors |= {'green'}");
    expect(q7?.options).not.toContain("colors = {'green'}");
    expect(q7?.answer).toBe(0); // colors.append('green')
  });

  it("verifies variables-constants exercise tests accept both newline and space separated output (#30, item 6)", () => {
    const lesson = LESSONS.find((l) => l.id === "variables-constants");
    expect(lesson).toBeDefined();
    const tests = lesson?.exercise?.tests ?? "";
    expect(tests).toContain('OUTPUT.strip().split() == ["moon", "sun"]');
  });

  it("verifies renderQuizOptionText makes whitespace visible with ␣ symbol (#29, item 7)", () => {
    expect(renderQuizOptionText("hi")).toBe("hi");
    expect(renderQuizOptionText("colors.add('green')")).toBe("colors.add('green')");
    const leadingSpace = renderQuizOptionText("  hi");
    expect(typeof leadingSpace).toBe("object");
    const trailingSpace = renderQuizOptionText("hi  ");
    expect(typeof trailingSpace).toBe("object");
    const bothSpaces = renderQuizOptionText("  hi  ");
    expect(typeof bothSpaces).toBe("object");
  });

  it("verifies /forgot form uses standard anchor tags for resetting recovery state (#36)", () => {
    const file = fs.readFileSync(
      path.resolve(__dirname, "../src/components/forgot-form.tsx"),
      "utf-8",
    );
    expect(file).toContain('<a\n          href="/forgot"');
    expect(file).toContain('<a\n        href="/forgot"');
    expect(file).not.toContain('<Link\n          href="/forgot"');
    expect(file).not.toContain('<Link\n        href="/forgot"');
  });

  it("verifies nav icons are distinct and courses have an icon (#34)", async () => {
    const items = await import("../src/components/shell/nav-items");
    const all = [...items.PRIMARY_NAV, ...items.MORE_NAV, ...items.PROFILE_NAV, ...items.PROFILE_EXTRA_NAV, items.ADMIN_NAV, items.DOCS_NAV];
    expect(new Set(all.map((item) => item.icon)).size).toBe(all.length);
    expect(items.PRIMARY_NAV[0]).toMatchObject({ href: "/courses", label: "Courses", icon: "courses" });
    const icons = fs.readFileSync(path.resolve(__dirname, "../src/components/shell/nav-icon.tsx"), "utf-8");
    expect(icons).toContain("courses: GraduationCap,");
    expect(icons).toContain("achievements: Medal,");
    expect(icons).toContain("leaderboard: Trophy,");
  });

  it("verifies globals.css does not use background-attachment: fixed or SVG feTurbulence (#21)", () => {
    const css = fs.readFileSync(
      path.resolve(__dirname, "../src/app/globals.css"),
      "utf-8",
    );
    expect(css).not.toContain("background-attachment: fixed");
    expect(css).not.toContain("feTurbulence");
    expect(css).toContain(".quiz-prompt pre");
    expect(css).toContain(".quiz-prompt code");
  });

  it("verifies accessible contrast tokens and styling across light and dark themes", () => {
    const css = fs.readFileSync(
      path.resolve(__dirname, "../src/app/globals.css"),
      "utf-8",
    );
    // Text tokens are measured in accessibility-tokens.test.ts. This legacy
    // check retains editor styling coverage without treating a hex value as proof.
    expect(css).toContain(".cm-s-PyLabs .CodeMirror-linenumber");
    // Editor colours are --syn-* tokens declared with the palette.
    expect(css).toContain("color: var(--syn-line-number);");
    expect(css).toContain("--syn-comment: #7c7f93;");

    const codeWindowFile = fs.readFileSync(
      path.resolve(__dirname, "../src/components/run-it/code-window.tsx"),
      "utf-8",
    );
    // The Home code window colours code with the editor's token classes
    // (the R4 replacement for the retired Home terminal).
    expect(codeWindowFile).toContain("cm-s-PyLabs");
    expect(codeWindowFile).toContain("text-syn-fg");

    const accountFile = fs.readFileSync(
      path.resolve(__dirname, "../src/app/account/page.tsx"),
      "utf-8",
    );
    // Admin badge now uses the shared --good token (light/dark aware) instead
    // of the one-off emerald palette.
    expect(accountFile).toContain("border-success-border bg-success-subtle px-2 py-0.5 text-2xs font-semibold text-success-text");
  });

  it("verifies dark mode contrast tokens and search box readability", () => {
    const css = fs.readFileSync(
      path.resolve(__dirname, "../src/app/globals.css"),
      "utf-8",
    );
    // Borders are palette surfaces in both flavours; inputs get the stronger one.
    expect(css).toContain("--border: #0f1f101f;");
    expect(css).toContain("--input: var(--border);");
    expect(css).toContain("--border: #ffffff24;");

    const searchTypewriterFile = fs.readFileSync(
      path.resolve(__dirname, "../src/components/search-typewriter.tsx"),
      "utf-8",
    );
    // Keyboard shortcut affordance
    expect(searchTypewriterFile).toContain("<kbd");

    const uiFile = fs.readFileSync(
      path.resolve(__dirname, "../src/components/ui.tsx"),
      "utf-8",
    );
    // Recessed dark well and crisp borders on inputClass. The dark surface is
    // owned by the --input-bg token so it stays consistent across every input.
    expect(uiFile).toContain("bg-popover");
    expect(css).toContain("--popover: #122413;");

    const searchPageFile = fs.readFileSync(
      path.resolve(__dirname, "../src/app/search/page.tsx"),
      "utf-8",
    );
    expect(searchPageFile).not.toContain("dark:text-zinc");
  });

  it("verifies profile menu items share one icon colour rule", () => {
    const menus = fs.readFileSync(
      path.resolve(__dirname, "../src/components/shell/menus.tsx"),
      "utf-8",
    );
    // Every menu row renders its icon through MenuLink: the current page's icon
    // is primary, every other one muted. No per-item ad-hoc colours.
    expect(menus).toContain('active ? "text-primary-text" : "text-muted-foreground"');
    expect(menus).not.toMatch(/<(LayoutDashboard|Award|UserRound|HardDrive|Trophy|Shield)/);
  });
});
