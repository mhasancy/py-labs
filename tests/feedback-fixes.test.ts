import { describe, expect, it } from "vitest";
import { LESSONS } from "../src/content";
import { XP } from "../src/lib/scoring";
import { renderQuizOptionText } from "../src/components/quiz";
import fs from "node:fs";
import path from "node:path";

describe("feedback fixes regression test suite", () => {
  it("verifies header is fixed with layout spacer (#23, item 1)", () => {
    const file = fs.readFileSync(
      path.resolve(__dirname, "../src/components/nav.tsx"),
      "utf-8",
    );
    expect(file).toContain(
      '<header className="fixed top-0 left-0 right-0 z-50 w-full border-b border-border/80 nav-glass nav-gradient-line">',
    );
    expect(file).toContain(
      '<div className="h-14 w-full shrink-0" aria-hidden="true" />',
    );
    expect(file).not.toContain('<header className="sticky top-0');
  });

  it("verifies quiz start card and finish show XP earned (#33, item 2)", () => {
    expect(XP.quizCorrect).toBe(5);
    expect(XP.perfectQuizBonus).toBe(15);
    const quizFile = fs.readFileSync(
      path.resolve(__dirname, "../src/components/quiz.tsx"),
      "utf-8",
    );
    expect(quizFile).toContain("Your best so far:");
    expect(quizFile).toContain("XP.quizCorrect");
    expect(quizFile).toContain("XP.perfectQuizBonus");
    expect(quizFile).toContain("+{earnedXp} XP earned");
  });

  it("verifies exam answer defense protects answers when not signed in (#27, #28, item 3)", () => {
    const quizFile = fs.readFileSync(
      path.resolve(__dirname, "../src/components/quiz.tsx"),
      "utf-8",
    );
    expect(quizFile).toContain('{mode === "exam" && !signedIn ?');
    expect(quizFile).toContain("Exam answers and explanations are protected");
    expect(quizFile).toContain("Sign in to view answers");
  });

  it("verifies exercise solution defense prompts sign-in when not logged in (#item 3)", () => {
    const codeFile = fs.readFileSync(
      path.resolve(__dirname, "../src/components/code.tsx"),
      "utf-8",
    );
    expect(codeFile).toContain("if (!signedIn) {");
    expect(codeFile).toContain("setSignInRequiredOpen(true);");
    expect(codeFile).toContain("Sign In to Reveal Solution");
    expect(codeFile).toContain("{showSolution && signedIn && (");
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
    const q7 = lesson?.quiz.find((q) => q.id === "sets-dicts-q7");
    expect(q7).toBeDefined();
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

  it("verifies feedback button auto-dismisses after 3 seconds on first visit (#24, item 8)", () => {
    const fbFile = fs.readFileSync(
      path.resolve(__dirname, "../src/components/feedback-button.tsx"),
      "utf-8",
    );
    expect(fbFile).toContain("window.setTimeout");
    expect(fbFile).toContain("3000");
    expect(fbFile).toContain("setIsClosing(true)");
    expect(fbFile).toContain("setOverride(false)");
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

  it("verifies nav icons are distinct and course has an icon (#34)", () => {
    const file = fs.readFileSync(
      path.resolve(__dirname, "../src/components/nav.tsx"),
      "utf-8",
    );
    expect(file).toContain('LINK_COURSE: NavLinkItem = { href: "/course", label: "Course", icon: GraduationCap }');
    expect(file).toContain('LINK_ACHIEVEMENTS: NavLinkItem = { href: "/achievements", label: "Achievements", icon: Medal }');
    expect(file).toContain('LINK_LEADERBOARD: NavLinkItem = { href: "/leaderboard", label: "Leaderboard", icon: Trophy }');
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
});
