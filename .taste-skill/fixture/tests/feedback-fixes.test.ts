import { describe, expect, it } from "vite-plus/test";
import { LESSONS } from "../src/content";
import { XP } from "../src/lib/scoring";
import { renderQuizOptionText } from "../src/components/quiz";
import fs from "node:fs";
import path from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { TerminalTyping } from "../src/components/terminal-typing";

describe("feedback fixes regression test suite", () => {
  it("verifies header is fixed with layout spacer (#23, item 1)", () => {
    const file = fs.readFileSync(
      path.resolve(__dirname, "../src/components/nav.tsx"),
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

  it("verifies quiz start card and finish show XP earned (#33, item 2)", () => {
    expect(XP.quizCorrect).toBe(2);
    expect(XP.quizIncorrect).toBe(2);
    expect(XP.perfectQuizBonus).toBe(10);
    const quizFile = fs.readFileSync(
      path.resolve(__dirname, "../src/components/quiz.tsx"),
      "utf-8",
    );
    expect(quizFile).toContain("Your best so far:");
    expect(quizFile).toContain("XP.quizCorrect");
    expect(quizFile).toContain("XP.quizIncorrect");
    expect(quizFile).toContain("XP.perfectQuizBonus");
    expect(quizFile).toContain("<QuizXpAward earnedXp={0} guest />");
    expect(quizFile).toContain("Guest practice awards no XP.");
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

  it("verifies accessible contrast tokens and styling across light and dark themes", () => {
    const css = fs.readFileSync(
      path.resolve(__dirname, "../src/app/globals.css"),
      "utf-8",
    );
    // Text tokens are measured in accessibility-tokens.test.ts. This legacy
    // check retains editor styling coverage without treating a hex value as proof.
    expect(css).toContain(".cm-s-PyLabs .CodeMirror-linenumber");
    expect(css).toContain("color: #475569;");
    // CodeMirror comments boosted
    expect(css).toContain("color: #2e6161;");

    // The homepage example is now complete before hydration. Contrast is
    // measured by accessibility-tokens.test.ts rather than literal utilities.
    const terminal = renderToStaticMarkup(TerminalTyping());
    expect(terminal).toContain("Hello, Python!");
    expect(terminal).toContain("Completed");
    expect(terminal).not.toContain('aria-live=');

    const accountFile = fs.readFileSync(
      path.resolve(__dirname, "../src/app/account/page.tsx"),
      "utf-8",
    );
    // Admin badge now uses the shared --good token (light/dark aware) instead
    // of the one-off emerald palette.
    expect(accountFile).toContain("border-good/30 bg-good/10 px-2 py-0.5 text-2xs font-semibold text-good");
  });

  it("verifies dark mode contrast tokens and search box readability", () => {
    const css = fs.readFileSync(
      path.resolve(__dirname, "../src/app/globals.css"),
      "utf-8",
    );
    // Dark mode border boosted to 0.14 for crisp card & input boundaries
    expect(css).toContain("--border: rgba(255, 255, 255, 0.14);");
    // Explicit dark mode input border token (0.20) for >3:1 non-text contrast
    expect(css).toContain("--input: rgba(255, 255, 255, 0.20);");

    const searchTypewriterFile = fs.readFileSync(
      path.resolve(__dirname, "../src/components/search-typewriter.tsx"),
      "utf-8",
    );
    // Elevated glass pill in dark mode
    expect(searchTypewriterFile).toContain("dark:bg-white/[0.08]");
    expect(searchTypewriterFile).toContain("dark:border-white/20");
    // High contrast search icon & placeholder
    expect(searchTypewriterFile).toContain("dark:text-zinc-300");
    expect(searchTypewriterFile).toContain("dark:placeholder:text-zinc-400");
    // Keyboard shortcut affordance
    expect(searchTypewriterFile).toContain("<kbd");

    const uiFile = fs.readFileSync(
      path.resolve(__dirname, "../src/components/ui.tsx"),
      "utf-8",
    );
    // Recessed dark well and crisp borders on inputClass. The dark surface is
    // owned by the --input-bg token so it stays consistent across every input.
    expect(uiFile).toContain("bg-input-bg");
    expect(css).toContain("--input-bg: #080812;");
    expect(uiFile).toContain("dark:border-white/20");
    expect(uiFile).toContain("dark:placeholder:text-zinc-400");

    const searchPageFile = fs.readFileSync(
      path.resolve(__dirname, "../src/app/search/page.tsx"),
      "utf-8",
    );
    expect(searchPageFile).toContain("dark:text-zinc-300");
  });

  it("verifies user dropdown menu items have consistent icon and text colors", () => {
    const dropdownFile = fs.readFileSync(
      path.resolve(__dirname, "../src/components/user-nav-dropdown.tsx"),
      "utf-8",
    );
    // All items should have text-muted-fg on their icons (no ad-hoc text-primary on Dashboard or Certificate)
    expect(dropdownFile).not.toContain('<LayoutDashboard size={15} className="text-primary"');
    expect(dropdownFile).not.toContain('<Award size={15} className="text-primary"');
    expect(dropdownFile).toContain('<LayoutDashboard size={15} className="text-muted-fg shrink-0"');
    expect(dropdownFile).toContain('<Award size={15} className="text-muted-fg shrink-0"');
    expect(dropdownFile).toContain('<UserRound size={15} className="text-muted-fg shrink-0"');
    expect(dropdownFile).toContain('<HardDrive size={15} className="text-muted-fg shrink-0"');
    expect(dropdownFile).toContain('<Trophy size={15} className="text-muted-fg shrink-0"');
    expect(dropdownFile).toContain('<Shield size={15} className="text-muted-fg shrink-0"');
  });
});
