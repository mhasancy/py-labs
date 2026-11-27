"use client";

/* eslint-disable @typescript-eslint/no-explicit-any */
import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Clock,
  Terminal,
  Layers,
  CheckCircle2,
  AlertTriangle,
  Zap,
  Globe,
  Server,
  Code2,
  HelpCircle,
  Bug,
  Compass,
  BookOpen,
  Search,
  ExternalLink,
  Lightbulb,
  ArrowRight,
  Copy,
  Check,
  Sliders,
  ArrowDown,
  XCircle,
  Sparkles,
  ListChecks,
  Eye,
  EyeOff,
  ChevronLeft,
  ChevronRight,
  Cpu,
  Code,
} from "lucide-react";
import { Badge } from "@/components/ui";
import { CodeCard } from "@/components/code";
import type { LessonSummary } from "@/lib/assessment-contract";
import lessonData from "@/content/lessons-public/syntax-comments.json";
import { parseTierHeading } from "@/lib/level-tiers";
import { useLessonSecrets } from "./use-lesson-secrets";
import { renderCodePills, focusRing, RevealNotice } from "./shared";

export function SyntaxCommentsView({ lesson, signedIn = false }: { lesson: LessonSummary; signedIn?: boolean }) {
  const secrets = useLessonSecrets(lesson.id, signedIn);
  const enriched = (lessonData as any).enriched_content || {};
  const workedExamples = enriched.worked_examples || [];
  const pitfalls = enriched.common_pitfalls || [];
  const realWorld = (lessonData as any).real_world_examples || enriched.real_world_examples || [];
  const practiceTasks = (lessonData as any).practice_tasks || enriched.practice_tasks || [];
  const caseStudy = enriched.industry_case_study;
  const guidedExercises = (lessonData as any).exercises || enriched.exercises || [];
  const quizBooster = (lessonData as any).additional_quiz_questions || enriched.additional_quiz_questions || [];
  const faqList = (lessonData as any).faq || enriched.faq || [];
  // Secret paths mirror the arrays rendered above.
  const labsPath = (lessonData as any).exercises ? "exercises" : "enriched_content.exercises";
  const tasksPath = (lessonData as any).practice_tasks ? "practice_tasks" : "enriched_content.practice_tasks";
  const boosterPath = (lessonData as any).additional_quiz_questions ? "additional_quiz_questions" : "enriched_content.additional_quiz_questions";

  // --- Interactive UX State ---
  const [activeSection, setActiveSection] = useState<string>("foundations");
  const [activeToken, setActiveToken] = useState<"comment" | "header" | "indent" | "body" | "docstring">("comment");
  const [activeStage, setActiveStage] = useState<number>(1);
  const [cpythonMode, setCpythonMode] = useState<"stepper" | "flow">("stepper");
  const [matrixMode, setMatrixMode] = useState<"cards" | "table">("cards");
  const [activeDimension, setActiveDimension] = useState<number>(0);
  const [systemFilter, setSystemFilter] = useState<number | "all">("all");
  const [revealedSolutions, setRevealedSolutions] = useState<Record<number, boolean>>({});
  const [revealedExerciseSolutions, setRevealedExerciseSolutions] = useState<Record<number, boolean>>({});
  const [revealedHints, setRevealedHints] = useState<Record<number, boolean>>({});
  const [selectedQuizAnswers, setSelectedQuizAnswers] = useState<Record<number, number>>({});
  const [activeQuizIndex, setActiveQuizIndex] = useState<number>(0);
  const [copiedSnippet, setCopiedSnippet] = useState<string | null>(null);
  const [isNavHidden, setIsNavHidden] = useState<boolean>(false);

  const toggleSolution = async (idx: number) => {
    if (!revealedSolutions[idx] && !(await secrets.reveal(`${tasksPath}.${idx}.solution`, `${tasksPath}.${idx}.test_cases`))) return;
    setRevealedSolutions((prev) => ({ ...prev, [idx]: !prev[idx] }));
  };

  const toggleExerciseSolution = async (idx: number) => {
    if (!revealedExerciseSolutions[idx] && !(await secrets.reveal(`${labsPath}.${idx}.solution`, `${labsPath}.${idx}.expected_output`, `${labsPath}.${idx}.test_cases`))) return;
    setRevealedExerciseSolutions((prev) => ({ ...prev, [idx]: !prev[idx] }));
  };

  const toggleHint = async (idx: number) => {
    if (!revealedHints[idx] && !(await secrets.reveal(`${labsPath}.${idx}.hints`))) return;
    setRevealedHints((prev) => ({ ...prev, [idx]: !prev[idx] }));
  };

  const handleSelectQuizAnswer = async (qIdx: number, optIdx: number) => {
    if (!(await secrets.reveal(`${boosterPath}.${qIdx}.answer`, `${boosterPath}.${qIdx}.explain`))) return;
    setSelectedQuizAnswers((prev) => ({ ...prev, [qIdx]: optIdx }));
  };

  const copyTimerRef = useRef<number | null>(null);
  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
    };
  }, []);

  // Active Section ScrollSpy & Site Navbar Hide Tracking
  useEffect(() => {
    const sections = [
      "foundations",
      "syntax-explorer",
      "architecture",
      "matrix",
      "syntax-reference",
      "examples",
      "pitfalls",
      "real-world",
      "case-study",
      ...(guidedExercises.length ? ["guided-exercises"] : []),
      "practice-tasks",
      "key-takeaways",
      ...(quizBooster.length ? ["quiz-booster"] : []),
      "study-guide",
    ];

    const header = document.getElementById("navigation");
    const checkNavHidden = () => {
      if (header) {
        setIsNavHidden(header.getAttribute("data-nav-hidden") === "true");
      }
    };

    let observer: MutationObserver | null = null;
    if (header && typeof MutationObserver !== "undefined") {
      observer = new MutationObserver(() => checkNavHidden());
      observer.observe(header, { attributes: true, attributeFilter: ["data-nav-hidden"] });
    }

    let raf = 0;
    const handleScroll = () => {
      if (raf) return;
      raf = window.requestAnimationFrame(() => {
        raf = 0;
        checkNavHidden();
        const scrollPos = window.scrollY + 120;
        for (let i = sections.length - 1; i >= 0; i--) {
          const el = document.getElementById(sections[i]);
          if (el && el.offsetTop <= scrollPos) {
            setActiveSection(sections[i]);
            break;
          }
        }
      });
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => {
      if (raf) window.cancelAnimationFrame(raf);
      window.removeEventListener("scroll", handleScroll);
      observer?.disconnect();
    };
  }, [guidedExercises.length, quizBooster.length]);

  const handleCopy = (text: string, id: string) => {
    navigator.clipboard
      .writeText(text)
      .then(() => {
        setCopiedSnippet(id);
        if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
        copyTimerRef.current = window.setTimeout(() => {
          copyTimerRef.current = null;
          setCopiedSnippet(null);
        }, 2000);
      })
      .catch(() => {});
  };

  const scrollToSection = useCallback(
    (sectionId: string) => {
      const el = document.getElementById(sectionId);
      if (!el) return;
      const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const offset = isNavHidden ? 60 : 110;
      const y = el.getBoundingClientRect().top + window.scrollY - offset;
      window.scrollTo({ top: y, behavior: reduceMotion ? "auto" : "smooth" });
    },
    [isNavHidden],
  );

  const navScrollRef = useRef<HTMLDivElement | null>(null);

  const scrollNav = (direction: "left" | "right") => {
    if (navScrollRef.current) {
      const scrollAmount = direction === "left" ? -240 : 240;
      navScrollRef.current.scrollBy({ left: scrollAmount, behavior: "smooth" });
    }
  };

  useEffect(() => {
    if (!activeSection) return;
    const activeBtn = document.getElementById(`nav-tab-${activeSection}`);
    if (activeBtn) {
      activeBtn.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "center" });
    }
  }, [activeSection]);

  const quickNavItems = [
    { id: "foundations", label: "Foundations" },
    { id: "syntax-explorer", label: "Anatomy" },
    { id: "architecture", label: "Indentation" },
    { id: "matrix", label: "Layout" },
    { id: "syntax-reference", label: "Reference" },
    { id: "examples", label: "Walkthroughs" },
    { id: "pitfalls", label: "Pitfalls" },
    { id: "real-world", label: "Real-World" },
    { id: "case-study", label: "Case Study" },
    ...(guidedExercises.length ? [{ id: "guided-exercises", label: "Labs" }] : []),
    { id: "practice-tasks", label: "Tasks" },
    { id: "key-takeaways", label: "Takeaways" },
    ...(quizBooster.length ? [{ id: "quiz-booster", label: "Self-Check" }] : []),
    { id: "study-guide", label: "Guide" },
  ];

  // 4 Stages for CPython Indentation & Token Parsing Under the Hood
  const indentationStages = [
    {
      step: 1,
      title: "Source Input & Comment Stripping",
      badge: "Lexical Scan",
      whatHappens: "Python reads characters and strips out comments before tokenization.",
      internals: "Comment Scanner: When the tokenizer encounters '#' outside of string quotes, it discards all characters up to the newline. Comments produce zero tokens and occupy zero bytes in compiled bytecode.",
      sampleInput: '# Calculate discount\\nif is_member:',
      sampleOutput: 'Comment discarded ➔ Tokenizer receives "if is_member:"',
      snippet: '# Comment ➔ Discarded',
      btnActive: "border-cyan-500/60 bg-cyan-500/15 ring-2 ring-cyan-500/25 shadow-xs text-cyan-600 dark:text-cyan-300",
      btnInactive: "border-cyan-500/25 bg-cyan-500/[0.03] hover:bg-cyan-500/10 hover:border-cyan-500/50 text-foreground",
      numActive: "bg-cyan-500 text-white dark:bg-cyan-400 dark:text-gray-950 font-bold",
      numInactive: "bg-cyan-500/15 text-cyan-600 dark:text-cyan-300 border border-cyan-500/25 font-bold",
      badgeClass: "bg-cyan-500/15 text-cyan-600 dark:text-cyan-300 border border-cyan-500/30",
      cardStyle: "border-cyan-500/30 border-l-4 border-l-cyan-400 bg-cyan-500/[0.04] dark:bg-cyan-500/[0.08]",
      pillStyle: "border-cyan-500/30 bg-card/90 text-cyan-600 dark:text-cyan-300",
      dotStyle: "bg-cyan-400",
      accentText: "text-cyan-600 dark:text-cyan-300",
      boxBg: "border-cyan-500/20 bg-cyan-500/5",
    },
    {
      step: 2,
      title: "Column Counting & Indentation Stack",
      badge: "PyTokenizer",
      whatHappens: "Leading whitespace at line start is counted and matched against the stack.",
      internals: "Indentation Stack Array: PyTokenizer tracks column offsets initialized to [0]. When a line starts, it counts spaces (e.g. 4) and compares that number against the integer at the top of the stack.",
      sampleInput: 'Leading whitespace: "    " (4 spaces)',
      sampleOutput: 'Current Stack: [0] ➔ New Column: 4 (4 > 0: Push)',
      snippet: 'Stack: [0] ➔ Push(4)',
      btnActive: "border-violet-500/60 bg-violet-500/15 ring-2 ring-violet-500/25 shadow-xs text-violet-600 dark:text-violet-300",
      btnInactive: "border-violet-500/25 bg-violet-500/[0.03] hover:bg-violet-500/10 hover:border-violet-500/50 text-foreground",
      numActive: "bg-violet-600 text-white dark:bg-violet-500 dark:text-white font-bold",
      numInactive: "bg-violet-500/15 text-violet-600 dark:text-violet-300 border border-violet-500/25 font-bold",
      badgeClass: "bg-violet-500/15 text-violet-600 dark:text-violet-300 border border-violet-500/30",
      cardStyle: "border-violet-500/30 border-l-4 border-l-violet-500 bg-violet-500/[0.04] dark:bg-violet-500/[0.08]",
      pillStyle: "border-violet-500/30 bg-card/90 text-violet-600 dark:text-violet-300",
      dotStyle: "bg-violet-400",
      accentText: "text-violet-600 dark:text-violet-300",
      boxBg: "border-violet-500/20 bg-violet-500/5",
    },
    {
      step: 3,
      title: "Emitting INDENT & DEDENT Tokens",
      badge: "Parser Stream",
      whatHappens: "Python generates synthetic tokens that replace traditional curly braces.",
      internals: "Token Emission: If column count increases, an INDENT token is emitted. When an indented block finishes and indentation drops back to 0, Python pops the stack and emits DEDENT tokens.",
      sampleInput: 'Block opens and then block closes',
      sampleOutput: 'Parser Stream: >>> [INDENT] ... statements ... <<< [DEDENT]',
      snippet: 'INDENT ➔ DEDENT',
      btnActive: "border-amber-500/60 bg-amber-500/15 ring-2 ring-amber-500/25 shadow-xs text-amber-600 dark:text-amber-300",
      btnInactive: "border-amber-500/25 bg-amber-500/[0.03] hover:bg-amber-500/10 hover:border-amber-500/50 text-foreground",
      numActive: "bg-amber-500 text-white dark:bg-amber-400 dark:text-gray-950 font-bold",
      numInactive: "bg-amber-500/15 text-amber-600 dark:text-amber-300 border border-amber-500/25 font-bold",
      badgeClass: "bg-amber-500/15 text-amber-600 dark:text-amber-300 border border-amber-500/30",
      cardStyle: "border-amber-500/30 border-l-4 border-l-amber-500 bg-amber-500/[0.04] dark:bg-amber-500/[0.08]",
      pillStyle: "border-amber-500/30 bg-card/90 text-amber-600 dark:text-amber-300",
      dotStyle: "bg-amber-400",
      accentText: "text-amber-600 dark:text-amber-300",
      boxBg: "border-amber-500/20 bg-amber-500/5",
    },
    {
      step: 4,
      title: "AST Hierarchy & Docstring Binding",
      badge: "AST & __doc__",
      whatHappens: "The parser structures subordinate blocks and binds docstrings to __doc__.",
      internals: "Tree Generation: INDENT/DEDENT boundaries group statements into AST Block suites. If a string literal is the first statement in a body, Python binds it to obj.__doc__ for runtime inspection.",
      sampleInput: 'def calc(): """Help text""" return 42',
      sampleOutput: 'AST FunctionDef(body=[Return(42)]) + calc.__doc__ = "Help text"',
      snippet: 'AST Suite + __doc__',
      btnActive: "border-emerald-500/60 bg-emerald-500/15 ring-2 ring-emerald-500/25 shadow-xs text-emerald-600 dark:text-emerald-300",
      btnInactive: "border-emerald-500/25 bg-emerald-500/[0.03] hover:bg-emerald-500/10 hover:border-emerald-500/50 text-foreground",
      numActive: "bg-emerald-600 text-white dark:bg-emerald-500 dark:text-white font-bold",
      numInactive: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 border border-emerald-500/25 font-bold",
      badgeClass: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 border border-emerald-500/30",
      cardStyle: "border-emerald-500/30 border-l-4 border-l-emerald-500 bg-emerald-500/[0.04] dark:bg-emerald-500/[0.08]",
      pillStyle: "border-emerald-500/30 bg-card/90 text-emerald-600 dark:text-emerald-300",
      dotStyle: "bg-emerald-400",
      accentText: "text-emerald-600 dark:text-emerald-300",
      boxBg: "border-emerald-500/20 bg-emerald-500/5",
    },
  ];

  // 5 Dimensions of Code Formatting & Layout
  const layoutDimensions = [
    {
      title: "4-Space Block Indentation",
      question: "How does Python define subordinate code blocks?",
      description: "Python uses exactly 4 spaces of leading whitespace per level after a colon (:) statement. It replaces the curly braces { } used in C++ and JavaScript.",
      highlight: "PEP 8 Mandate: Eliminates the 'dangling else' ambiguity bug completely and guarantees universal visual consistency across global engineering teams.",
      example: "if status == 200:\n    print('Success')  # Exactly 4 spaces",
      tag: "Block Structure",
      dotClass: "bg-primary",
      activeTabClass: "border-primary bg-primary text-primary-fg shadow-xs font-bold",
      pillClass: "border-primary/20 bg-primary/5 text-primary",
      colorBorder: "border-primary/30",
      colorBg: "bg-primary/5",
    },
    {
      title: "Single-Line Comments (#)",
      question: "When and why should you write comments?",
      description: "Prefixed with a hash symbol (#). Comments are completely stripped by the tokenizer at compile-time and never enter the compiled bytecode.",
      highlight: "Explain 'Why', Not 'What': Write comments to document non-obvious business rules, hardware quirks, and regex logic—never narrate obvious syntax.",
      example: "# Rate limit: max 5 requests/sec to prevent provider ban\nMAX_RPS = 5",
      tag: "Prose Notes",
      dotClass: "bg-cyan-500",
      activeTabClass: "border-cyan-500 bg-cyan-600 text-white shadow-xs font-bold",
      pillClass: "border-cyan-500/20 bg-cyan-500/10 text-cyan-600 dark:text-cyan-300",
      colorBorder: "border-cyan-500/30",
      colorBg: "bg-cyan-500/5",
    },
    {
      title: "Docstrings (\"\"\"...\"\"\")",
      question: "How do docstrings differ from comments?",
      description: "Triple-quoted strings placed as the very first statement inside a module, class, or function body. Unlike comments, docstrings are preserved at runtime.",
      highlight: "Runtime Introspection: Python assigns docstrings to obj.__doc__, powering help() and automated documentation generators like Sphinx.",
      example: 'def verify():\n    """Check signature."""\n    return True',
      tag: "Documentation",
      dotClass: "bg-violet-500",
      activeTabClass: "border-violet-500 bg-violet-600 text-white shadow-xs font-bold",
      pillClass: "border-violet-500/20 bg-violet-500/10 text-violet-600 dark:text-violet-300",
      colorBorder: "border-violet-500/30",
      colorBg: "bg-violet-500/5",
    },
    {
      title: "Parenthetical Continuation",
      question: "How to split long lines without backslashes?",
      description: "Wrapping long expressions in parentheses (...) activates implicit line continuation. Python lets you add newlines and inline comments between sub-expressions.",
      highlight: "Clean & Safe: PEP 8 strongly prefers parentheses over backslashes (\\) because accidental trailing spaces after a backslash trigger SyntaxError.",
      example: "total = (\n    price * 1.08 +  # With tax\n    shipping_fee    # Flat freight\n)",
      tag: "Line Splitting",
      dotClass: "bg-amber-500",
      activeTabClass: "border-amber-500 bg-amber-500 text-white shadow-xs font-bold",
      pillClass: "border-amber-500/20 bg-amber-500/10 text-amber-600 dark:text-amber-300",
      colorBorder: "border-amber-500/30",
      colorBg: "bg-amber-500/5",
    },
    {
      title: "Case-Sensitive Identifiers",
      question: "How does Python handle identifier capitalization?",
      description: "Python variable names are strictly case-sensitive. 'token', 'Token', and 'TOKEN' represent three completely independent memory addresses.",
      highlight: "Naming Conventions: PEP 8 reserves snake_case for variables/functions, PascalCase for classes, and UPPER_SNAKE_CASE for constants.",
      example: "MAX_RETRIES = 3   # Constant\nretry_count = 0   # Variable",
      tag: "Naming Style",
      dotClass: "bg-emerald-500",
      activeTabClass: "border-emerald-500 bg-emerald-600 text-white shadow-xs font-bold",
      pillClass: "border-emerald-500/20 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
      colorBorder: "border-emerald-500/30",
      colorBg: "bg-emerald-500/5",
    },
  ];

  return (
    <div className="space-y-12 sm:space-y-14">
      {/* -------------------------------------------------------------
          HERO & OVERVIEW SECTION
      ------------------------------------------------------------- */}
      <header className="relative overflow-hidden rounded-3xl border border-primary/20 bg-gradient-to-b from-primary/10 via-card to-card p-6 sm:p-10 space-y-6 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="inline-flex items-center gap-2 rounded-full border border-primary/30 bg-primary/15 px-3.5 py-1 text-xs font-bold text-primary">
              <BookOpen size={13} />
              MODULE 01 · LESSON 03
            </div>
          </div>
        </div>

        <div className="space-y-2">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
            {lesson.title}
          </h1>
          <p className="text-sm sm:text-base text-muted-fg leading-relaxed">
            {lesson.summary ||
              "Master Python's indentation rules, PEP 8 code structure standards, purposeful comments, runtime docstrings (__doc__), and the under-the-hood CPython indentation stack."}
          </p>
        </div>

        {/* Core Learning Milestones Bar */}
        <div className="pt-2 border-t border-border/50">
          <span className="text-2xs font-bold uppercase tracking-wider text-muted-fg/80 block mb-2">
            Core Learning Milestones:
          </span>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {[
              { label: "4-Space Indentation", sub: "PEP 8 block structure" },
              { label: "INDENT / DEDENT", sub: "Tokenizer stack" },
              { label: "Comments (#)", sub: "Explaining the 'why'" },
              { label: "Docstrings & __doc__", sub: "PEP 257 metadata" },
            ].map((milestone, idx) => (
              <div
                key={idx}
                className="rounded-xl border border-border/70 bg-bg-subtle/40 p-2.5 space-y-0.5"
              >
                <div className="text-xs font-bold text-foreground flex items-center gap-1.5">
                  <Check size={13} className="text-primary shrink-0" />
                  <span>{milestone.label}</span>
                </div>
                <div className="text-2xs text-muted-fg pl-4">{milestone.sub}</div>
              </div>
            ))}
          </div>
        </div>

        {/* 3-Stat Metric Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 pt-1">
          <div className="rounded-xl border border-border/80 bg-card/90 p-4 shadow-xs">
            <div className="flex items-center gap-2 text-primary text-xs font-semibold uppercase tracking-wider">
              <Clock size={14} /> Estimated Time
            </div>
            <div className="mt-1.5 text-xl font-bold text-foreground tabular-nums">
              {lesson.minutes} Minutes
            </div>
            <div className="text-xs text-muted-fg mt-0.5">Comprehensive deep dive</div>
          </div>
          <div className="rounded-xl border border-border/80 bg-card/90 p-4 shadow-xs">
            <div className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400 text-xs font-semibold uppercase tracking-wider">
              <CheckCircle2 size={14} /> Difficulty Level
            </div>
            <div className="mt-1.5 text-xl font-bold text-foreground">Beginner Friendly</div>
            <div className="text-xs text-muted-fg mt-0.5">Step-by-step guidance</div>
          </div>
          <div className="rounded-xl border border-border/80 bg-card/90 p-4 shadow-xs">
            <div className="flex items-center gap-2 text-amber-600 dark:text-amber-400 text-xs font-semibold uppercase tracking-wider">
              <Zap size={14} /> Knowledge Check
            </div>
            <div className="mt-1.5 text-xl font-bold text-foreground tabular-nums">
              {lesson.quizCount} Questions
            </div>
            <div className="text-xs text-muted-fg mt-0.5">
              +{lesson.quizCount * 2 + 5} XP Potential
            </div>
          </div>
        </div>
      </header>

      {/* -------------------------------------------------------------
          STICKY SUB-NAV BAR (Clean Pill Buttons, Matched Shell Border, Smooth Scroll)
      ------------------------------------------------------------- */}
      <nav
        aria-label="Lesson Sections Navigation"
        className={`sticky z-30 py-2 pointer-events-none transition-[top] duration-300 ${
          isNavHidden ? "top-0" : "top-14"
        }`}
      >
        <div className="relative flex items-center group pointer-events-auto">
          {/* Scroll Left Button */}
          <button
            type="button"
            aria-label="Scroll navigation left"
            onClick={() => scrollNav("left")}
            className="hidden sm:flex absolute -left-2 z-10 h-7 w-7 items-center justify-center rounded-full border border-border/80 bg-card/90 text-muted-fg shadow-xs backdrop-blur-md hover:bg-bg-subtle hover:text-foreground cursor-pointer transition-all"
          >
            <ChevronLeft size={14} />
          </button>

          {/* Scrollable Nav Track */}
          <div
            ref={navScrollRef}
            role="tablist"
            aria-label="Lesson sections"
            className="w-full rounded-2xl border border-border/80 bg-card/90 dark:bg-card/80 backdrop-blur-md p-1.5 shadow-xs flex items-center justify-start gap-1.5 overflow-x-auto [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden scroll-smooth"
          >
            {quickNavItems.map((item) => {
              const isActive = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  id={`nav-tab-${item.id}`}
                  aria-controls={item.id}
                  aria-selected={isActive}
                  onClick={() => {
                    setActiveSection(item.id);
                    scrollToSection(item.id);
                  }}
                  className={`shrink-0 px-3 py-1.5 rounded-xl text-xs font-medium transition-all cursor-pointer whitespace-nowrap border ${focusRing} ${
                    isActive
                      ? "bg-primary text-primary-fg border-primary shadow-xs font-semibold"
                      : "border-border/60 bg-bg-subtle/50 text-muted-fg hover:text-foreground hover:bg-bg-subtle hover:border-border"
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>

          {/* Scroll Right Button */}
          <button
            type="button"
            aria-label="Scroll navigation right"
            onClick={() => scrollNav("right")}
            className="hidden sm:flex absolute -right-2 z-10 h-7 w-7 items-center justify-center rounded-full border border-border/80 bg-card/90 text-muted-fg shadow-xs backdrop-blur-md hover:bg-bg-subtle hover:text-foreground cursor-pointer transition-all"
          >
            <ChevronRight size={14} />
          </button>
        </div>
      </nav>

      {/* -------------------------------------------------------------
          01 / FOUNDATIONS: Philosophy & Origins of Indentation
      ------------------------------------------------------------- */}
      <section id="foundations" className="space-y-6 scroll-mt-28">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-primary">
          <Compass size={14} />
          <span>01 / Foundations</span>
        </div>

        <div className="space-y-3">
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
            The Philosophy of Python Syntax: Significant Whitespace &amp; Readability
          </h2>
          <div className="text-sm sm:text-base text-foreground/85 leading-relaxed space-y-3">
            <p>
              In December 1989, when Dutch programmer <strong>Guido van Rossum</strong> conceived Python, he made a radical design decision: <strong>eliminate semicolons (;) and curly braces (&#123;&#125;) entirely</strong>, and instead use <strong>indentation</strong> (leading whitespace) to determine which statements belong inside a block.
            </p>
            <p>
              In traditional languages like C, Java, or JavaScript, developers must write curly braces to group code, but are free to indent inconsistently. This disconnect leads to notorious software bugs—such as the infamous <em>&ldquo;dangling else&rdquo;</em> vulnerability—where what the human reads looks completely different from what the machine executes. In Python, <strong>what you see is exactly what runs</strong>.
            </p>
            <p>
              Alongside executable code, Python provides two distinct forms of human documentation:
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 pt-2">
              <div className="rounded-2xl border border-border bg-card p-4 sm:p-5 space-y-2.5 shadow-xs hover:border-primary/40 transition-all">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-primary flex items-center gap-1.5">
                    <Layers size={14} />
                    1. Significant Whitespace
                  </span>
                  <span className="text-3xs font-mono font-semibold px-2 py-0.5 rounded-full bg-primary/10 text-primary border border-primary/20">
                    4 Spaces
                  </span>
                </div>
                <p className="text-xs text-foreground/90 leading-relaxed font-medium">
                  Exactly 4 spaces of indentation subordinate a line of code to the header statement above it. No mismatched closing braces required!
                </p>
              </div>

              <div className="rounded-2xl border border-border bg-card p-4 sm:p-5 space-y-2.5 shadow-xs hover:border-violet-500/40 transition-all">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-violet-600 dark:text-violet-400 flex items-center gap-1.5">
                    <Terminal size={14} />
                    2. Comments (#)
                  </span>
                  <span className="text-3xs font-mono font-semibold px-2 py-0.5 rounded-full bg-violet-500/10 text-violet-600 dark:text-violet-300 border border-violet-500/20">
                    Tokenizer Stripped
                  </span>
                </div>
                <p className="text-xs text-foreground/90 leading-relaxed font-medium">
                  Prefixed by {renderCodePills("`#`")}. Stripped completely during tokenization; comments communicate <em>why</em> code was written rather than repeating what it does.
                </p>
              </div>

              <div className="rounded-2xl border border-border bg-card p-4 sm:p-5 space-y-2.5 shadow-xs hover:border-emerald-500/40 transition-all">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5">
                    <Cpu size={14} />
                    3. Docstrings (&quot;&quot;&quot;...&quot;&quot;&quot;)
                  </span>
                  <span className="text-3xs font-mono font-semibold px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-300 border border-emerald-500/20">
                    Runtime Metadata
                  </span>
                </div>
                <p className="text-xs text-foreground/90 leading-relaxed font-medium">
                  Multi-line documentation strings that Python preserves at runtime and stores in the {renderCodePills("`__doc__`")} attribute for {renderCodePills("`help()`")}.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Analogy Callout Card */}
        <div className="rounded-2xl border border-primary/20 bg-primary/5 p-5 sm:p-6 space-y-2">
          <div className="flex items-center gap-2 text-primary font-bold text-sm">
            <Zap size={16} /> Think of it like this:
          </div>
          <p className="text-sm text-foreground/90 leading-relaxed">
            Think of Python code like an <strong>outline in a word processor</strong>: every time you press Tab or add 4 spaces, you are creating a subordinate bullet point under the main heading. You don&apos;t need curly braces to see which ideas belong together!
          </p>
        </div>

        {/* Side-by-Side Language Contrast */}
        <div className="rounded-3xl border border-border/80 bg-card p-6 sm:p-8 space-y-6 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
            <div className="space-y-1">
              <span className="text-xs font-bold uppercase tracking-wider text-primary">
                Why Clean Syntax Matters
              </span>
              <h3 className="text-lg sm:text-xl font-bold text-foreground">
                Block Structure: Curly Braces vs. Clean Indentation
              </h3>
            </div>
            <div className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 text-xs text-emerald-600 dark:text-emerald-400 font-semibold">
              <Zap size={13} />
              <span>Zero Braces Syntax</span>
            </div>
          </div>

          <p className="text-sm text-muted-fg leading-relaxed">
            See how traditional languages demand punctuation clutter and closing braces—while Python expresses hierarchy naturally through clean visual indentation:
          </p>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-stretch">
            {/* Traditional Languages */}
            <div className="rounded-2xl border border-border bg-bg-subtle/60 p-5 space-y-3 flex flex-col justify-between">
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs font-bold">
                  <span className="text-muted-fg">Traditional Languages (C++ / Java / JS)</span>
                  <span className="text-3xs font-mono px-2.5 py-0.5 rounded-full bg-card border border-border text-muted-fg">Braces &amp; Semicolons</span>
                </div>
                <div className="rounded-xl border border-border bg-card p-3.5 font-mono text-xs text-muted-fg leading-relaxed overflow-x-auto">
                  <div>if (isAuthorized) &#123;</div>
                  <div className="pl-4 text-foreground font-semibold">grantAccess();</div>
                  <div className="pl-4 text-foreground font-semibold">logAccess();</div>
                  <div>&#125; <span className="text-muted-fg/60">{"// Closing brace mandatory"}</span></div>
                </div>
              </div>
              <p className="text-xs text-muted-fg">
                Braces can be misplaced, leading to subtle logic errors when visual indentation doesn&apos;t match brace placement.
              </p>
            </div>

            {/* The Python Way */}
            <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/5 p-5 space-y-3 flex flex-col justify-between">
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs font-bold">
                  <span className="text-emerald-600 dark:text-emerald-400">The Python Way</span>
                  <span className="text-3xs font-mono px-2.5 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/25 text-emerald-600 dark:text-emerald-400">Pure 4-Space Indentation</span>
                </div>
                <div className="rounded-xl border border-emerald-500/20 bg-card p-3.5 font-mono text-xs text-foreground leading-relaxed">
                  <div>if is_authorized:</div>
                  <div className="pl-4 text-primary font-bold">grant_access()</div>
                  <div className="pl-4 text-primary font-bold">log_access()</div>
                </div>
              </div>
              <p className="text-xs text-foreground/90 font-medium">
                The visual structure IS the code structure. No closing braces, no trailing semicolons.
              </p>
            </div>
          </div>

          <CodeCard
            code={`is_member = True\n\n# 4 spaces of indentation define the subordinate block\nif is_member:\n    discount = 0.10\n    print("Member discount applied:", discount * 100, "%")\nprint("Transaction complete.")`}
            caption="clean_syntax.py — Run code to observe indented execution"
            runnable={true}
            expectedOutput={`Member discount applied: 10.0 %\nTransaction complete.\n`}
          />
        </div>

        {/* Code Structure Lexicon */}
        <div className="rounded-2xl border border-primary/20 bg-gradient-to-b from-primary/5 to-transparent p-5 sm:p-6 space-y-4 shadow-xs">
          <div className="flex items-center gap-2 text-primary font-bold text-sm tracking-wide uppercase">
            <Zap size={16} /> Code Structure Lexicon: PEP Standards &amp; Lexer Mechanics
          </div>
          <p className="text-sm text-muted-fg leading-relaxed">
            Master the essential industry standards and tokenizer mechanics governing Python indentation and documentation:
          </p>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 pt-1">
            {/* PEP 8 */}
            <div className="rounded-xl border border-border bg-card p-4 space-y-1.5 shadow-xs hover:border-primary/40 transition-all">
              <div className="flex items-center justify-between">
                <span className="font-bold text-sm text-foreground font-mono text-cyan-500 dark:text-cyan-400">PEP 8</span>
                <Badge tone="primary" className="text-3xs">Style Guide</Badge>
              </div>
              <p className="text-sm text-foreground/85 leading-relaxed">
                Python Enhancement Proposal #8: The official style guide written by Guido van Rossum. It establishes industry standards like 4 spaces per indent and snake_case variable names.
              </p>
            </div>

            {/* PEP 257 */}
            <div className="rounded-xl border border-border bg-card p-4 space-y-1.5 shadow-xs hover:border-amber-500/40 transition-all">
              <div className="flex items-center justify-between">
                <span className="font-bold text-sm text-foreground font-mono text-amber-500 dark:text-amber-400">PEP 257</span>
                <Badge tone="warn" className="text-3xs">Docstrings</Badge>
              </div>
              <p className="text-sm text-foreground/85 leading-relaxed">
                The official standard for documentation strings. It explains how to structure multi-line docstrings with descriptions, arguments, and return types for tools like Sphinx.
              </p>
            </div>

            {/* Indentation Stack */}
            <div className="rounded-xl border border-border bg-card p-4 space-y-1.5 shadow-xs hover:border-violet-500/40 transition-all">
              <div className="flex items-center justify-between">
                <span className="font-bold text-sm text-foreground font-mono text-violet-500 dark:text-violet-400">Indentation Stack</span>
                <Badge tone="neutral" className="text-3xs">Internal Memory</Badge>
              </div>
              <p className="text-sm text-foreground/85 leading-relaxed">
                CPython&apos;s internal list of column numbers. It starts at [0]. When you indent, it pushes the new number (4). When you unindent, it pops back to match the parent level.
              </p>
            </div>

            {/* INDENT & DEDENT */}
            <div className="rounded-xl border border-border bg-card p-4 space-y-1.5 shadow-xs hover:border-emerald-500/40 transition-all">
              <div className="flex items-center justify-between">
                <span className="font-bold text-sm text-foreground font-mono text-emerald-500 dark:text-emerald-400">INDENT / DEDENT</span>
                <Badge tone="good" className="text-3xs">Virtual Tokens</Badge>
              </div>
              <p className="text-sm text-foreground/85 leading-relaxed">
                Synthetic tokens emitted by Python&apos;s tokenizer. When you add 4 spaces, Python emits an INDENT token; when you return to column 0, it emits a DEDENT token.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* -------------------------------------------------------------
          02 / INTERACTIVE SYNTAX ANATOMY EXPLORER
      ------------------------------------------------------------- */}
      <section id="syntax-explorer" className="space-y-6 scroll-mt-28">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-primary">
          <Sliders size={14} />
          <span>02 / Syntax Anatomy</span>
        </div>

        <div className="rounded-3xl border border-border bg-card p-6 sm:p-8 space-y-6 shadow-xs">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xl font-bold text-foreground">
                Interactive Syntax Inspector: Anatomy of a Python Block
              </h3>
              <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-primary/10 text-primary border border-primary/20">
                Click any part below to inspect!
              </span>
            </div>
            <p className="text-sm text-muted-fg">
              A clean Python script combines comments, header statements, indentation, and docstrings. Click each token below to inspect its role:
            </p>
          </div>

          {/* Interactive Code Banner */}
          <div
            role="group"
            aria-label="Code components: select one to inspect"
            className="rounded-2xl border border-border bg-bg-subtle/80 p-4 sm:p-6 space-y-2 font-mono text-sm sm:text-base"
          >
            {/* Line 1: Comment */}
            <div>
              <button
                type="button"
                aria-pressed={activeToken === "comment"}
                onClick={() => setActiveToken("comment")}
                className={`px-3 py-1 rounded-xl transition-all cursor-pointer ${focusRing} ${
                  activeToken === "comment"
                    ? "bg-cyan-600 text-white ring-4 ring-cyan-500/20 shadow-md font-bold"
                    : "bg-card text-muted-fg hover:text-foreground border border-border"
                }`}
              >
                # Check user authorization status
              </button>
            </div>

            {/* Line 2: Header with Colon */}
            <div>
              <button
                type="button"
                aria-pressed={activeToken === "header"}
                onClick={() => setActiveToken("header")}
                className={`px-3 py-1 rounded-xl transition-all cursor-pointer ${focusRing} ${
                  activeToken === "header"
                    ? "bg-primary text-primary-fg ring-4 ring-primary/20 shadow-md font-bold"
                    : "bg-card text-primary hover:bg-card/80 border border-border"
                }`}
              >
                if is_authorized:
              </button>
            </div>

            {/* Line 3: Indented Body */}
            <div className="flex items-center gap-2 pl-6 sm:pl-8">
              <button
                type="button"
                aria-pressed={activeToken === "indent"}
                onClick={() => setActiveToken("indent")}
                className={`px-2.5 py-1 rounded-xl transition-all cursor-pointer ${focusRing} ${
                  activeToken === "indent"
                    ? "bg-amber-500 text-white ring-4 ring-amber-500/20 shadow-md font-bold"
                    : "bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/25"
                }`}
              >
                · · · · (4 spaces)
              </button>
              <button
                type="button"
                aria-pressed={activeToken === "body"}
                onClick={() => setActiveToken("body")}
                className={`px-3 py-1 rounded-xl transition-all cursor-pointer ${focusRing} ${
                  activeToken === "body"
                    ? "bg-emerald-600 text-white ring-4 ring-emerald-500/20 shadow-md font-bold"
                    : "bg-card text-emerald-600 dark:text-emerald-400 hover:bg-card/80 border border-border"
                }`}
              >
                grant_access()
              </button>
            </div>

            {/* Line 4: Docstring */}
            <div className="pl-6 sm:pl-8">
              <button
                type="button"
                aria-pressed={activeToken === "docstring"}
                onClick={() => setActiveToken("docstring")}
                className={`px-3 py-1 rounded-xl transition-all cursor-pointer ${focusRing} ${
                  activeToken === "docstring"
                    ? "bg-violet-600 text-white ring-4 ring-violet-500/20 shadow-md font-bold"
                    : "bg-card text-violet-600 dark:text-violet-400 hover:bg-card/80 border border-border"
                }`}
              >
                &quot;&quot;&quot;Audit log record generated.&quot;&quot;&quot;
              </button>
            </div>
          </div>

          {/* Active Token Deep-Dive Card */}
          <div className="rounded-2xl border border-border bg-bg-subtle/40 p-5 sm:p-6 space-y-4">
            {activeToken === "comment" && (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/60 pb-3">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-sm font-bold text-cyan-600 dark:text-cyan-400 bg-cyan-500/10 px-2 py-0.5 rounded border border-cyan-500/20"># Comment</span>
                    <span className="text-sm font-bold text-foreground">
                      is a <strong className="text-cyan-600 dark:text-cyan-400 font-bold">prose explanation</strong> (Stripped at Tokenization)
                    </span>
                  </div>
                  <Badge tone="primary" className="text-xs font-mono">Documentation</Badge>
                </div>
                <p className="text-sm text-foreground/90 leading-relaxed">
                  Comments prefixed with {renderCodePills("`#`")} are completely ignored by the Python runtime. They exist for human colleagues and your future self to explain <em>why</em> a decision was made.
                </p>
                <div className="rounded-xl border border-bad/20 bg-bad/5 p-3 text-xs text-foreground/80 flex items-start gap-2">
                  <AlertTriangle size={15} className="text-bad shrink-0 mt-0.5" />
                  <span>
                    <strong>Common Pitfall:</strong> Over-commenting obvious code like {renderCodePills("`x = x + 1  # add 1 to x`")}. Only write comments that add business context or explain tricky logic.
                  </span>
                </div>
              </div>
            )}

            {activeToken === "header" && (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/60 pb-3">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-sm font-bold text-primary bg-primary/10 px-2 py-0.5 rounded border border-primary/20">if is_authorized:</span>
                    <span className="text-sm font-bold text-foreground">
                      is the <strong className="text-primary font-bold">header statement</strong> (Requires Colon &apos;:&apos;)
                    </span>
                  </div>
                  <Badge tone="primary" className="text-xs font-mono">Control Flow</Badge>
                </div>
                <p className="text-sm text-foreground/90 leading-relaxed">
                  Header statements like {renderCodePills("`if`")}, {renderCodePills("`for`")}, {renderCodePills("`while`")}, and {renderCodePills("`def`")} always terminate with a colon ({renderCodePills("`:`")}). The colon signals to Python that an indented block suite will follow immediately on the next line.
                </p>
                <div className="rounded-xl border border-bad/20 bg-bad/5 p-3 text-xs text-foreground/80 flex items-start gap-2">
                  <AlertTriangle size={15} className="text-bad shrink-0 mt-0.5" />
                  <span>
                    <strong>Common Pitfall:</strong> Forgetting the colon like {renderCodePills("`if is_authorized`")}. Python halts with {renderCodePills("`SyntaxError: expected ':'`")}.
                  </span>
                </div>
              </div>
            )}

            {activeToken === "indent" && (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/60 pb-3">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-sm font-bold text-amber-500 bg-amber-500/10 px-2 py-0.5 rounded border border-amber-500/20">4 Spaces</span>
                    <span className="text-sm font-bold text-foreground">
                      is the <strong className="text-amber-500 font-bold">block indentation</strong> (PEP 8 Standard)
                    </span>
                  </div>
                  <Badge tone="warn" className="text-xs font-mono">Whitespace Rule</Badge>
                </div>
                <p className="text-sm text-foreground/90 leading-relaxed">
                  Four consecutive spaces indent the subordinate statements under a header. In Python, all statements inside the same block must have the exact same indentation column.
                </p>
                <div className="rounded-xl border border-bad/20 bg-bad/5 p-3 text-xs text-foreground/80 flex items-start gap-2">
                  <AlertTriangle size={15} className="text-bad shrink-0 mt-0.5" />
                  <span>
                    <strong>Common Pitfall:</strong> Mixing tabs and spaces in the same block. Python 3 forbids this and halts with a fatal {renderCodePills("`TabError: inconsistent use of tabs and spaces`")}.
                  </span>
                </div>
              </div>
            )}

            {activeToken === "body" && (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/60 pb-3">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-sm font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/20">grant_access()</span>
                    <span className="text-sm font-bold text-foreground">
                      is the <strong className="text-emerald-600 dark:text-emerald-400 font-bold">subordinate block statement</strong>
                    </span>
                  </div>
                  <Badge tone="good" className="text-xs font-mono">Executable</Badge>
                </div>
                <p className="text-sm text-foreground/90 leading-relaxed">
                  Because this line is indented 4 spaces, Python only executes it when the {renderCodePills("`if is_authorized:`")} condition evaluates to {renderCodePills("`True`")}.
                </p>
                <div className="rounded-xl border border-bad/20 bg-bad/5 p-3 text-xs text-foreground/80 flex items-start gap-2">
                  <AlertTriangle size={15} className="text-bad shrink-0 mt-0.5" />
                  <span>
                    <strong>Common Pitfall:</strong> Forgetting to indent subordinate statements, causing Python to throw {renderCodePills("`IndentationError: expected an indented block after 'if' statement`")}.
                  </span>
                </div>
              </div>
            )}

            {activeToken === "docstring" && (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/60 pb-3">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-sm font-bold text-violet-600 dark:text-violet-400 bg-violet-500/10 px-2 py-0.5 rounded border border-violet-500/20">&quot;&quot;&quot;Docstring&quot;&quot;&quot;</span>
                    <span className="text-sm font-bold text-foreground">
                      is a <strong className="text-violet-600 dark:text-violet-400 font-bold">runtime docstring</strong> (Bound to __doc__)
                    </span>
                  </div>
                  <Badge tone="neutral" className="text-xs font-mono">Metadata</Badge>
                </div>
                <p className="text-sm text-foreground/90 leading-relaxed">
                  When a triple-quoted string appears as the first statement in a function, class, or module, Python preserves it at runtime and assigns it to {renderCodePills("`obj.__doc__`")}.
                </p>
                <div className="rounded-xl border border-bad/20 bg-bad/5 p-3 text-xs text-foreground/80 flex items-start gap-2">
                  <AlertTriangle size={15} className="text-bad shrink-0 mt-0.5" />
                  <span>
                    <strong>Common Pitfall:</strong> Placing executable code before the docstring. If any code runs first, Python discards the string and {renderCodePills("`__doc__`")} returns {renderCodePills("`None`")}!
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* 5 Summary Action Chips */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 sm:gap-3">
            {[
              { id: "comment", label: "# comment", desc: "Prose note", color: "text-cyan-600 dark:text-cyan-400 border-cyan-500 bg-cyan-500/10" },
              { id: "header", label: "if cond:", desc: "Header statement", color: "text-primary border-primary bg-primary/10" },
              { id: "indent", label: "4 spaces", desc: "Block indent", color: "text-amber-500 border-amber-500 bg-amber-500/10" },
              { id: "body", label: "action()", desc: "Block body", color: "text-emerald-600 dark:text-emerald-400 border-emerald-500 bg-emerald-500/10" },
              { id: "docstring", label: '"""doc"""', desc: "Runtime __doc__", color: "text-violet-600 dark:text-violet-400 border-violet-500 bg-violet-500/10" },
            ].map((chip) => (
              <button
                key={chip.id}
                type="button"
                aria-pressed={activeToken === chip.id}
                onClick={() => setActiveToken(chip.id as any)}
                className={`text-left rounded-xl p-2.5 sm:p-3 border transition-all cursor-pointer ${focusRing} ${
                  activeToken === chip.id ? chip.color + " shadow-xs font-bold" : "border-border bg-card hover:bg-bg-subtle text-foreground"
                }`}
              >
                <div className="text-xs font-mono font-bold truncate">{chip.label}</div>
                <div className="text-2xs text-muted-fg mt-0.5 truncate">{chip.desc}</div>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* -------------------------------------------------------------
          03 / EXECUTION ARCHITECTURE: The Indentation Stack
      ------------------------------------------------------------- */}
      <section id="architecture" className="space-y-6 scroll-mt-28">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-primary">
          <Server size={14} />
          <span>03 / Indentation Stack Architecture</span>
        </div>

        <div className="space-y-3">
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
            How CPython Parses Indentation &amp; Comments Under the Hood
          </h2>
          <p className="text-sm sm:text-base text-muted-fg leading-relaxed">
            CPython does not require curly braces because its lexical analyzer maintains an internal <strong>Indentation Stack</strong> that tracks column numbers:
          </p>
        </div>

        {/* Architecture Insight Note */}
        <div className="rounded-2xl border border-sky-500/25 bg-sky-500/5 p-4 sm:p-5 flex items-start gap-3.5 shadow-xs">
          <Lightbulb className="text-sky-500 shrink-0 mt-0.5" size={18} />
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-sky-600 dark:text-sky-400">
                Architecture Insight · Looking Ahead
              </span>
              <span className="text-3xs font-mono px-2 py-0.5 rounded-full bg-sky-500/10 text-sky-600 dark:text-sky-300 border border-sky-500/20">
                Lexer Stack Mechanics
              </span>
            </div>
            <p className="text-xs sm:text-sm text-foreground/90 leading-relaxed">
              <strong>No worries if compiler tokens feel abstract right now;</strong> your code editor automatically inserts 4 spaces whenever you press Enter after a colon. This section is here so you know exactly why Python never gets confused by nested blocks!
            </p>
          </div>
        </div>

        {/* Interactive 4-Stage Stepper Pipeline Card */}
        <div className="rounded-3xl border border-border bg-card p-6 sm:p-8 space-y-6 shadow-xs">
          {/* Header & Mode Switcher */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
            <div className="flex items-center gap-2">
              <span className="inline-flex h-2 w-2 rounded-full bg-primary animate-pulse" />
              <span className="text-xs font-bold uppercase tracking-wider text-muted-fg font-mono">
                Lexical Indentation Pipeline
              </span>
            </div>

            {/* Color-Coded 4-Stage Mini Flow in Header */}
            <div className="flex items-center gap-1.5 text-xs font-mono bg-bg-subtle/80 px-3 py-1.5 rounded-xl border border-border overflow-x-auto">
              <span className="text-cyan-600 dark:text-cyan-300 font-bold flex items-center gap-1">
                <span className="h-1.5 w-1.5 rounded-full bg-cyan-400" /> Strip Comments
              </span>
              <span className="text-muted-fg font-bold">➔</span>
              <span className="text-violet-600 dark:text-violet-300 font-bold flex items-center gap-1">
                <span className="h-1.5 w-1.5 rounded-full bg-violet-400" /> Count Columns
              </span>
              <span className="text-muted-fg font-bold">➔</span>
              <span className="text-amber-600 dark:text-amber-300 font-bold flex items-center gap-1">
                <span className="h-1.5 w-1.5 rounded-full bg-amber-400" /> INDENT/DEDENT
              </span>
              <span className="text-muted-fg font-bold">➔</span>
              <span className="text-emerald-600 dark:text-emerald-400 font-bold flex items-center gap-1">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" /> AST &amp; __doc__
              </span>
            </div>

            <div className="flex items-center gap-1.5 bg-bg-subtle/80 p-1 rounded-xl border border-border text-xs">
              <button
                type="button"
                aria-pressed={cpythonMode === "stepper"}
                onClick={() => setCpythonMode("stepper")}
                className={`px-3 py-1.5 rounded-lg font-semibold transition-all cursor-pointer border ${focusRing} ${
                  cpythonMode === "stepper"
                    ? "bg-primary text-primary-fg border-transparent shadow-xs font-bold"
                    : "border-border bg-card text-muted-fg shadow-xs hover:text-foreground"
                }`}
              >
                Interactive Stepper
              </button>
              <button
                type="button"
                aria-pressed={cpythonMode === "flow"}
                onClick={() => setCpythonMode("flow")}
                className={`px-3 py-1.5 rounded-lg font-semibold transition-all cursor-pointer border ${focusRing} ${
                  cpythonMode === "flow"
                    ? "bg-primary text-primary-fg border-transparent shadow-xs font-bold"
                    : "border-border bg-card text-muted-fg shadow-xs hover:text-foreground"
                }`}
              >
                Complete 4-Stage Flow
              </button>
            </div>
          </div>

          {cpythonMode === "stepper" ? (
            <div className="space-y-6">
              {/* Stepper Buttons with Responsive Grid Layout */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3">
                {indentationStages.map((st) => {
                  const isActive = activeStage === st.step;
                  return (
                    <button
                      key={st.step}
                      type="button"
                      aria-pressed={isActive}
                      onClick={() => setActiveStage(st.step)}
                      className={`p-3 sm:p-3.5 rounded-2xl border text-left transition-all cursor-pointer flex flex-col justify-between gap-2.5 ${focusRing} ${
                        isActive ? st.btnActive : st.btnInactive
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1.5 w-full">
                        <span
                          className={`flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold font-mono shrink-0 ${
                            isActive ? st.numActive : st.numInactive
                          }`}
                        >
                          {st.step}
                        </span>
                        <span className={`text-3xs font-mono px-2 py-0.5 rounded-full truncate max-w-[130px] ${st.badgeClass}`}>
                          {st.badge}
                        </span>
                      </div>
                      <div>
                        <div className="text-2xs font-semibold uppercase tracking-wider text-muted-fg font-mono">
                          Stage {st.step}
                        </div>
                        <div className="mt-0.5 text-xs sm:text-sm font-bold text-foreground leading-snug line-clamp-2">
                          {st.title}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Active Stage Detailed Breakdown */}
              {(() => {
                const cur = indentationStages[activeStage - 1];
                return (
                  <div className={`rounded-2xl border ${cur.cardStyle} p-5 sm:p-6 space-y-4 shadow-xs`}>
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border/60 pb-3">
                      <div className="flex items-start sm:items-center gap-3.5">
                        <span
                          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl font-mono font-bold text-base shadow-xs ${cur.numActive}`}
                        >
                          {cur.step}
                        </span>
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <h4 className="text-base sm:text-lg font-bold text-foreground">
                              Stage {cur.step}: {cur.title}
                            </h4>
                            <span className={`text-3xs font-mono px-2 py-0.5 rounded-full ${cur.badgeClass}`}>
                              {cur.badge}
                            </span>
                          </div>
                          <p className="text-xs sm:text-sm text-muted-fg mt-0.5">{cur.whatHappens}</p>
                        </div>
                      </div>

                      <div className="shrink-0 self-start sm:self-center">
                        <div
                          className={`rounded-xl border ${cur.pillStyle} px-3.5 py-2 font-mono text-xs shadow-2xs flex items-center gap-2`}
                        >
                          <span className={`h-2 w-2 rounded-full ${cur.dotStyle}`} />
                          <span>{cur.snippet}</span>
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <span className="text-xs font-bold uppercase tracking-wider text-foreground/80 flex items-center gap-1.5">
                          <Cpu size={13} className="text-primary" />
                          Internal CPython Mechanism:
                        </span>
                        <div className="rounded-xl border border-border/80 bg-card p-4 text-xs sm:text-sm text-foreground leading-relaxed font-medium shadow-2xs">
                          {cur.internals}
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <span className="text-xs font-bold uppercase tracking-wider text-foreground/80 flex items-center gap-1.5">
                          <Code size={13} className="text-primary" />
                          Lexer Stream Transformation:
                        </span>
                        <div className="rounded-xl border border-border/80 bg-bg-subtle/80 dark:bg-card p-4 font-mono text-xs space-y-2 overflow-x-auto shadow-2xs">
                          <div className="flex items-center gap-2">
                            <span className="text-2xs font-bold uppercase tracking-wider text-muted-fg bg-border/60 px-1.5 py-0.5 rounded">Input</span>
                            <span className="text-foreground/90 font-medium">{cur.sampleInput}</span>
                          </div>
                          <div className="flex items-center gap-2 border-t border-border/40 pt-1.5">
                            <span className="text-2xs font-bold uppercase tracking-wider text-primary bg-primary/10 px-1.5 py-0.5 rounded">Output</span>
                            <span className="font-semibold text-foreground">{cur.sampleOutput}</span>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })()}
            </div>
          ) : (
            /* Full Connected 4-Stage Pipeline */
            <div className="space-y-2">
              {indentationStages.map((st, sIdx) => (
                <React.Fragment key={st.step}>
                  <div className={`rounded-2xl border ${st.cardStyle} p-4 sm:p-5 shadow-xs`}>
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex items-start sm:items-center gap-3.5">
                        <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl font-mono font-bold text-sm shadow-xs ${st.numActive}`}>
                          {st.step}
                        </span>
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <h4 className="font-bold text-foreground text-sm sm:text-base">
                              Stage {st.step}: {st.title}
                            </h4>
                            <span className={`text-3xs font-mono px-2 py-0.5 rounded-full ${st.badgeClass}`}>
                              {st.badge}
                            </span>
                          </div>
                          <p className="text-sm font-medium text-foreground/90 mt-1">
                            {st.whatHappens}
                          </p>
                          <p className="text-xs sm:text-sm text-muted-fg mt-0.5">
                            {st.internals}
                          </p>
                        </div>
                      </div>
                      <div className="shrink-0 self-start sm:self-center">
                        <div className={`rounded-xl border ${st.pillStyle} px-3.5 py-2 font-mono text-xs shadow-2xs flex items-center gap-2`}>
                          <span className={`h-1.5 w-1.5 rounded-full ${st.dotStyle}`} />
                          <span>{st.snippet}</span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {sIdx < indentationStages.length - 1 && (
                    <div className="flex flex-col items-center py-1">
                      <div className="h-3 w-0.5 bg-border" />
                      <div className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-3 py-0.5 text-xs text-muted-fg font-medium shadow-2xs">
                        <ArrowDown size={12} className={st.accentText} />
                        <span>
                          {sIdx === 0 && "Comments discarded; leading line indentation measured in spaces"}
                          {sIdx === 1 && "Column compared against Indentation Stack; INDENT emitted on increase"}
                          {sIdx === 2 && "Block terminates; stack pops back to parent level and emits DEDENT"}
                        </span>
                      </div>
                      <div className="h-3 w-0.5 bg-border" />
                    </div>
                  )}
                </React.Fragment>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* -------------------------------------------------------------
          04 / LAYOUT MATRIX: 5 Core Formatting Dimensions
      ------------------------------------------------------------- */}
      <section id="matrix" className="space-y-6 scroll-mt-28">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-primary">
            <Layers size={14} />
            <span>04 / Layout Matrix</span>
          </div>

          <div className="flex items-center gap-1.5 bg-bg-subtle/80 p-1 rounded-xl border border-border text-xs">
            <button
              type="button"
              aria-pressed={matrixMode === "cards"}
              onClick={() => setMatrixMode("cards")}
              className={`px-3 py-1.5 rounded-lg font-semibold transition-all cursor-pointer border ${focusRing} ${
                matrixMode === "cards"
                  ? "bg-primary text-primary-fg border-transparent shadow-xs font-bold"
                  : "border-border bg-card text-muted-fg shadow-xs hover:text-foreground"
              }`}
            >
              Interactive Focus
            </button>
            <button
              type="button"
              aria-pressed={matrixMode === "table"}
              onClick={() => setMatrixMode("table")}
              className={`px-3 py-1.5 rounded-lg font-semibold transition-all cursor-pointer border ${focusRing} ${
                matrixMode === "table"
                  ? "bg-primary text-primary-fg border-transparent shadow-xs font-bold"
                  : "border-border bg-card text-muted-fg shadow-xs hover:text-foreground"
              }`}
            >
              Full Comparison Table
            </button>
          </div>
        </div>

        <div className="space-y-3">
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
            Python Code Structure: 5 Key Layout Conventions
          </h2>
          <p className="text-sm sm:text-base text-muted-fg leading-relaxed">
            Explore the 5 core dimensions of clean Python code structure, from 4-space blocks to docstring metadata:
          </p>
        </div>

        {matrixMode === "cards" ? (
          <div className="rounded-2xl border border-border bg-card p-6 sm:p-8 space-y-6 shadow-xs">
            <div className="flex items-center gap-2 overflow-x-auto [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden pb-1">
              {layoutDimensions.map((dim, idx) => (
                <button
                  key={idx}
                  type="button"
                  aria-pressed={activeDimension === idx}
                  onClick={() => setActiveDimension(idx)}
                  className={`shrink-0 px-3.5 py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer border flex items-center gap-1.5 ${focusRing} ${
                    activeDimension === idx
                      ? dim.activeTabClass
                      : "bg-bg-subtle text-muted-fg hover:text-foreground hover:bg-accent border-border"
                  }`}
                >
                  <span className={`h-1.5 w-1.5 rounded-full ${dim.dotClass}`} />
                  <span>{dim.title}</span>
                </button>
              ))}
            </div>

            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
                <div>
                  <h3 className="text-lg sm:text-xl font-bold text-foreground flex items-center gap-2">
                    <span className={`h-2.5 w-2.5 rounded-full ${layoutDimensions[activeDimension].dotClass}`} />
                    <span>{layoutDimensions[activeDimension].title}</span>
                  </h3>
                  <p className="text-xs text-muted-fg mt-0.5">
                    {layoutDimensions[activeDimension].question}
                  </p>
                </div>
                <span className={`text-xs font-mono px-2.5 py-1 rounded-full border ${layoutDimensions[activeDimension].pillClass}`}>
                  {layoutDimensions[activeDimension].tag}
                </span>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="rounded-2xl border border-border bg-bg-subtle/60 p-5 space-y-3 flex flex-col justify-between">
                  <div className="space-y-2">
                    <span className="text-xs font-bold uppercase tracking-wider text-muted-fg">Convention &amp; Purpose</span>
                    <p className="text-sm text-foreground/90 leading-relaxed font-medium">
                      {layoutDimensions[activeDimension].description}
                    </p>
                  </div>
                  <div className="rounded-xl border border-border bg-card p-3 font-mono text-xs text-foreground/90 overflow-x-auto whitespace-pre">
                    <code className="text-primary font-bold">{layoutDimensions[activeDimension].example}</code>
                  </div>
                </div>

                <div className={`rounded-2xl border ${layoutDimensions[activeDimension].colorBorder} ${layoutDimensions[activeDimension].colorBg} p-5 space-y-3 flex flex-col justify-between`}>
                  <div className="space-y-2">
                    <span className="text-xs font-bold uppercase tracking-wider text-foreground">Standard &amp; Best Practice</span>
                    <p className="text-sm text-foreground/90 leading-relaxed font-medium">
                      {layoutDimensions[activeDimension].highlight}
                    </p>
                  </div>
                  <div className="text-xs text-foreground/90 font-medium border-t border-border/60 pt-2.5 flex items-center gap-1.5">
                    <CheckCircle2 size={13} className="shrink-0 text-primary" />
                    <span>Required standard across Dropbox, Google, Meta, and Netflix</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="border-t border-border bg-bg-subtle/40 -mx-6 -mb-6 sm:-mx-8 sm:-mb-8 px-6 sm:px-8 py-3.5 text-xs sm:text-sm text-foreground/85 leading-relaxed rounded-b-3xl flex items-center gap-2">
              <Lightbulb className="text-sky-500 shrink-0" size={16} />
              <span>
                <strong>Key Takeaway:</strong> Configure your code editor to insert 4 spaces automatically when you hit Tab. Consistent 4-space indentation is the #1 mark of professional Python code!
              </span>
            </div>
          </div>
        ) : (
          <div className="relative rounded-2xl border border-border bg-card shadow-xs overflow-hidden">
            <div className="border-b border-border bg-bg-subtle/40 px-5 sm:px-6 py-4">
              <h3 className="font-bold text-foreground text-base">Comparison of Python Formatting Elements</h3>
              <p className="text-xs sm:text-sm text-muted-fg">Direct side-by-side syntactic conventions</p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead>
                  <tr className="border-b border-border bg-bg-subtle/60 text-muted-fg text-xs uppercase font-mono">
                    <th className="p-4">Element</th>
                    <th className="p-4">Syntax Pattern</th>
                    <th className="p-4">Runtime Footprint</th>
                    <th className="p-4">Industry Best Practice</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  <tr className="hover:bg-bg-subtle/30">
                    <td className="p-4 font-mono font-bold text-primary">Indentation</td>
                    <td className="p-4">4 spaces per level</td>
                    <td className="p-4 text-emerald-600 dark:text-emerald-400 font-medium">INDENT / DEDENT tokens</td>
                    <td className="p-4 text-muted-fg">Mandatory for all blocks; never mix tabs</td>
                  </tr>
                  <tr className="hover:bg-bg-subtle/30">
                    <td className="p-4 font-mono font-bold text-cyan-600 dark:text-cyan-400">Comments</td>
                    <td className="p-4"># ...</td>
                    <td className="p-4 text-muted-fg">Stripped at tokenization (0 bytes)</td>
                    <td className="p-4 text-muted-fg">Explain business rationale and constraints</td>
                  </tr>
                  <tr className="hover:bg-bg-subtle/30">
                    <td className="p-4 font-mono font-bold text-violet-600 dark:text-violet-400">Docstrings</td>
                    <td className="p-4">&quot;&quot;&quot;...&quot;&quot;&quot; as first statement</td>
                    <td className="p-4 text-emerald-600 dark:text-emerald-400 font-medium">Assigned to obj.__doc__</td>
                    <td className="p-4 text-muted-fg">Required on all public modules and functions</td>
                  </tr>
                  <tr className="hover:bg-bg-subtle/30">
                    <td className="p-4 font-mono font-bold text-amber-600 dark:text-amber-400">Parentheses</td>
                    <td className="p-4">(expr1 + expr2)</td>
                    <td className="p-4 text-muted-fg">Implicit continuation</td>
                    <td className="p-4 text-muted-fg">Preferred way to split long lines over \</td>
                  </tr>
                  <tr className="hover:bg-bg-subtle/30">
                    <td className="p-4 font-mono font-bold text-emerald-600 dark:text-emerald-400">Constants</td>
                    <td className="p-4">UPPER_SNAKE_CASE</td>
                    <td className="p-4 text-muted-fg">Standard variable binding</td>
                    <td className="p-4 text-muted-fg">Placed at top of module for easy config</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>

      {/* -------------------------------------------------------------
          05 / SYNTAX REFERENCE: Essential Formatting Recipes
      ------------------------------------------------------------- */}
      <section id="syntax-reference" className="space-y-6 scroll-mt-28">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-primary">
          <Terminal size={14} />
          <span>05 / Syntax Reference</span>
        </div>

        <div className="space-y-3">
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
            Essential Syntax &amp; Clean Code Recipes
          </h2>
          <p className="text-sm sm:text-base text-muted-fg leading-relaxed">
            Six runnable reference patterns demonstrating proper comment spacing, nested indentation, runtime docstring access, and line continuation:
          </p>
        </div>

        <div className="space-y-6">
          {/* Recipe 1: Comments */}
          <div className="rounded-3xl border border-primary/30 bg-card p-6 sm:p-7 space-y-4 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
              <div className="flex items-center gap-2 font-bold text-foreground text-sm sm:text-base">
                <span className="h-2 w-2 rounded-full bg-primary shrink-0" />
                <span>1. Single-Line &amp; Inline Comments (PEP 8 Two-Space Rule)</span>
              </div>
              <Badge tone="primary" className="text-3xs font-mono"># Comments</Badge>
            </div>
            <p className="text-xs sm:text-sm text-foreground/85 leading-relaxed">
              Block comments sit on their own line with a space after `#`. Inline comments must be separated from code by at least two spaces:
            </p>
            <CodeCard
              code={`# Block comment explaining rate limit strategy\nMAX_REQUESTS_PER_MINUTE = 60\n\nport = 5432  # PostgreSQL default port (separated by 2 spaces)`}
              caption="PEP 8 comment placement rules"
              runnable={true}
              expectedOutput={``}
            />
          </div>

          {/* Recipe 2: 4-Space Indentation */}
          <div className="rounded-3xl border border-cyan-500/30 bg-card p-6 sm:p-7 space-y-4 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
              <div className="flex items-center gap-2 font-bold text-foreground text-sm sm:text-base">
                <span className="h-2 w-2 rounded-full bg-cyan-400 shrink-0" />
                <span>2. Multi-Tier Nested Indentation</span>
              </div>
              <Badge tone="primary" className="text-3xs font-mono">4-Space Hierarchy</Badge>
            </div>
            <p className="text-xs sm:text-sm text-foreground/85 leading-relaxed">
              Every nested block increases indentation by exactly 4 spaces. When the block ends, return to the outer indentation column:
            </p>
            <CodeCard
              code={`is_admin = True\nhas_2fa = True\n\nif is_admin:\n    print("Level 1: Admin verified (4 spaces)")\n    if has_2fa:\n        print("Level 2: 2FA verified (8 spaces)")\nprint("Level 0: Outer scope (0 spaces)")`}
              caption="Nested indentation levels tracking control flow"
              runnable={true}
              expectedOutput={`Level 1: Admin verified (4 spaces)\nLevel 2: 2FA verified (8 spaces)\nLevel 0: Outer scope (0 spaces)\n`}
            />
          </div>

          {/* Recipe 3: Function Docstrings */}
          <div className="rounded-3xl border border-violet-500/30 bg-card p-6 sm:p-7 space-y-4 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
              <div className="flex items-center gap-2 font-bold text-foreground text-sm sm:text-base">
                <span className="h-2 w-2 rounded-full bg-violet-500 shrink-0" />
                <span>3. PEP 257 Docstrings &amp; Runtime Metadata Inspection</span>
              </div>
              <Badge tone="neutral" className="text-3xs font-mono">__doc__ Attribute</Badge>
            </div>
            <p className="text-xs sm:text-sm text-foreground/85 leading-relaxed">
              Place triple quotes immediately inside functions. Access the metadata using the built-in {renderCodePills("`.__doc__`")} property:
            </p>
            <CodeCard
              code={`def calculate_tax(subtotal: float, tax_rate: float = 0.08) -> float:\n    """\n    Compute sales tax for an order subtotal.\n    \n    Args:\n        subtotal: Order dollar amount.\n        tax_rate: Tax percentage (default 8%).\n    """\n    return subtotal * tax_rate\n\n# Accessing the docstring programmatically at runtime\nprint("Docstring Metadata:\\n", calculate_tax.__doc__.strip())`}
              caption="Inspecting runtime function docstring metadata"
              runnable={true}
              expectedOutput={`Docstring Metadata:\n Compute sales tax for an order subtotal.\n    \n    Args:\n        subtotal: Order dollar amount.\n        tax_rate: Tax percentage (default 8%).\n`}
            />
          </div>

          {/* Recipe 4: Parenthetical Continuation */}
          <div className="rounded-3xl border border-amber-500/30 bg-card p-6 sm:p-7 space-y-4 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
              <div className="flex items-center gap-2 font-bold text-foreground text-sm sm:text-base">
                <span className="h-2 w-2 rounded-full bg-amber-400 shrink-0" />
                <span>4. Parenthetical Implicit Line Continuation</span>
              </div>
              <Badge tone="warn" className="text-3xs font-mono">Parentheses (...) </Badge>
            </div>
            <p className="text-xs sm:text-sm text-foreground/85 leading-relaxed">
              Wrap long calculations in parentheses to split lines cleanly and include inline comments beside each component:
            </p>
            <CodeCard
              code={`total_cloud_cost = (\n    1200.00 +  # Virtual machine compute\n    450.50 +   # Managed database storage\n    125.25     # Network egress bandwidth\n)\n\nprint("Monthly Infrastructure Cost: $", total_cloud_cost, sep="")`}
              caption="Clean multi-line parenthetical math with inline notes"
              runnable={true}
              expectedOutput={`Monthly Infrastructure Cost: $1775.75\n`}
            />
          </div>

          {/* Recipe 5: Multi-line Booleans */}
          <div className="rounded-3xl border border-emerald-500/30 bg-card p-6 sm:p-7 space-y-4 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
              <div className="flex items-center gap-2 font-bold text-foreground text-sm sm:text-base">
                <span className="h-2 w-2 rounded-full bg-emerald-500 shrink-0" />
                <span>5. Multi-Line Boolean Conditions in if Statements</span>
              </div>
              <Badge tone="good" className="text-3xs font-mono">Compound Logic</Badge>
            </div>
            <p className="text-xs sm:text-sm text-foreground/85 leading-relaxed">
              Wrap compound conditions in parentheses so long checks fit comfortably within the 88-character line limit:
            </p>
            <CodeCard
              code={`user_age = 25\nhas_license = True\ninsurance_active = True\n\nis_eligible = (\n    user_age >= 21 and\n    has_license is True and\n    insurance_active is True\n)\n\nif is_eligible:\n    print("Rental approval granted.")`}
              caption="Multi-line boolean condition inside parentheses"
              runnable={true}
              expectedOutput={`Rental approval granted.\n`}
            />
          </div>

          {/* Recipe 6: Case Sensitivity */}
          <div className="rounded-3xl border border-border/80 bg-card p-6 sm:p-7 space-y-4 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
              <div className="flex items-center gap-2 font-bold text-foreground text-sm sm:text-base">
                <span className="h-2 w-2 rounded-full bg-rose-500 shrink-0" />
                <span>6. Strict Case-Sensitivity in Symbol Tables</span>
              </div>
              <Badge tone="neutral" className="text-3xs font-mono">Case Sensitivity</Badge>
            </div>
            <p className="text-xs sm:text-sm text-foreground/85 leading-relaxed">
              Python treats uppercase and lowercase variables as distinct symbols. Notice how each variable retains its own value:
            </p>
            <CodeCard
              code={`counter = 10\nCounter = 20\nCOUNTER = 30\n\nprint("counter:", counter, "| Counter:", Counter, "| COUNTER:", COUNTER)`}
              caption="Verifying independent symbol table bindings"
              runnable={true}
              expectedOutput={`counter: 10 | Counter: 20 | COUNTER: 30\n`}
            />
          </div>
        </div>
      </section>

      {/* -------------------------------------------------------------
          06 / WORKED EXAMPLES: 3 Sequential Walkthroughs
      ------------------------------------------------------------- */}
      <section id="examples" className="space-y-6 scroll-mt-28">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-primary">
          <BookOpen size={14} />
          <span>06 / Hands-on Examples</span>
        </div>

        <div className="space-y-3">
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
            Worked Hands-on Walkthroughs
          </h2>
          <p className="text-sm sm:text-base text-muted-fg leading-relaxed">
            Progress step-by-step through three practical implementations, from sensor calibration to financial risk engines and infrastructure latency monitors:
          </p>
        </div>

        <div className="space-y-8">
          {workedExamples.map((ex: any, idx: number) => {
            const parsed = parseTierHeading(ex.title);
            const meta = [
              { label: "Walkthrough 01", sub: "Foundation", tag: "Sensor Calibration" },
              { label: "Walkthrough 02", sub: "Building Up", tag: "Risk Engine & Docstrings" },
              { label: "Walkthrough 03", sub: "Mastery", tag: "Latency Monitor" },
            ][idx] || { label: `Walkthrough 0${idx + 1}`, sub: "Practice", tag: "Practice" };

            return (
              <div
                key={idx}
                className="rounded-3xl border border-border/80 bg-card p-6 sm:p-8 space-y-6 shadow-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-primary/10 text-primary border border-primary/25">
                        {meta.label} · {meta.sub}
                      </span>
                      {parsed.tier ? (
                        <span className={parsed.tier.className}>
                          {parsed.tier.label}
                        </span>
                      ) : null}
                    </div>
                    <h3 className="text-lg sm:text-xl font-bold text-foreground">
                      {parsed.cleanTitle}
                    </h3>
                  </div>
                  <Badge tone="neutral" className="text-xs font-mono">{meta.tag}</Badge>
                </div>

                {ex.problem ? (
                  <div className="rounded-2xl border border-border bg-bg-subtle/50 p-4 sm:p-5 space-y-2">
                    <span className="text-xs font-bold uppercase tracking-wider text-muted-fg flex items-center gap-1.5">
                      <HelpCircle size={14} className="text-primary" /> Problem Scenario
                    </span>
                    <p className="text-sm text-foreground/90 leading-relaxed">
                      {ex.problem}
                    </p>
                  </div>
                ) : null}

                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs text-muted-fg">
                    <span className="font-bold uppercase tracking-wider flex items-center gap-1.5">
                      <Code2 size={14} className="text-good" /> Executable Solution
                    </span>
                    <button
                      type="button"
                      aria-label="Copy code to clipboard"
                      aria-live="polite"
                      onClick={() => handleCopy(ex.solution || ex.code, `ex-${idx}`)}
                      className={`inline-flex items-center gap-1 rounded-md border border-border bg-card px-2 py-1 text-2xs font-medium hover:bg-bg-subtle transition-colors ${focusRing}`}
                    >
                      {copiedSnippet === `ex-${idx}` ? (
                        <>
                          <Check size={12} className="text-good" />
                          <span>Copied!</span>
                        </>
                      ) : (
                        <>
                          <Copy size={12} />
                          <span>Copy code</span>
                        </>
                      )}
                    </button>
                  </div>
                  <CodeCard
                    code={ex.solution || ex.code}
                    caption={parsed.cleanTitle}
                    runnable={true}
                    expectedOutput={ex.output}
                  />
                </div>

                {ex.explanation ? (
                  <div className="rounded-2xl border border-border bg-card p-5 space-y-3">
                    <span className="text-xs font-bold uppercase tracking-wider text-muted-fg flex items-center gap-1.5">
                      <Zap size={14} className="text-primary" /> Step-by-Step Explanation
                    </span>
                    <div className="text-sm text-foreground/90 leading-relaxed space-y-3">
                      {ex.explanation.split("\n\n").map((para: string, pIdx: number) => (
                        <p key={pIdx}>{renderCodePills(para)}</p>
                      ))}
                    </div>
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      </section>

      {/* -------------------------------------------------------------
          07 / TRAPS TO AVOID: 6 Common Pitfalls
      ------------------------------------------------------------- */}
      <section id="pitfalls" className="space-y-6 scroll-mt-28">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-primary">
          <Bug size={14} />
          <span>07 / Traps to Avoid</span>
        </div>

        <div className="space-y-3">
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
            Common Traps &amp; How to Avoid Them
          </h2>
          <p className="text-sm sm:text-base text-muted-fg leading-relaxed">
            Avoid the 6 most common syntax and indentation mistakes developers make when writing Python:
          </p>
        </div>

        <div className="space-y-6">
          {pitfalls.map((pit: any, idx: number) => {
            const parsed = parseTierHeading(pit.name);

            return (
              <div
                key={idx}
                className="rounded-3xl border border-border/80 bg-card p-6 sm:p-8 space-y-6 shadow-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
                  <div className="flex items-center gap-2">
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-bad/10 text-bad text-xs font-bold font-mono">
                      !
                    </span>
                    <span className="text-sm sm:text-base font-bold text-foreground">
                      Trap {idx + 1}: {parsed.cleanTitle}
                    </span>
                  </div>
                  {parsed.tier ? (
                    <span className={parsed.tier.className}>
                      {parsed.tier.label}
                    </span>
                  ) : null}
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  {/* Left: Buggy Code */}
                  <div className="rounded-2xl border border-bad/25 bg-bad/[0.03] p-4 sm:p-5 space-y-3">
                    <div className="flex items-center justify-between text-bad text-xs font-bold uppercase tracking-wider">
                      <span className="flex items-center gap-1.5"><XCircle size={14} /> The Bug (Avoid)</span>
                      <span className="text-2xs font-mono">Buggy Code</span>
                    </div>
                    <div className="rounded-xl border border-bad/20 bg-card p-3 font-mono text-xs text-bad leading-relaxed overflow-x-auto min-h-[52px]">
                      <code className="whitespace-pre-wrap break-words">{pit.buggy_code}</code>
                    </div>
                    {pit.error_behavior ? (
                      <div className="space-y-1">
                        <span className="text-2xs font-bold uppercase tracking-wider text-muted-fg">What Happens:</span>
                        <div className="rounded-lg border border-border/80 bg-bg-subtle/60 px-3 py-2 font-mono text-xs text-foreground/85 leading-relaxed overflow-x-auto">
                          <span className="break-words">{renderCodePills(pit.error_behavior)}</span>
                        </div>
                      </div>
                    ) : null}
                  </div>

                  {/* Right: The Solution */}
                  <div className="rounded-2xl border border-good/25 bg-good/[0.03] p-4 sm:p-5 space-y-3">
                    <div className="flex items-center justify-between text-good text-xs font-bold uppercase tracking-wider">
                      <span className="flex items-center gap-1.5"><CheckCircle2 size={14} /> The Clean Fix</span>
                      <span className="text-2xs font-mono">Corrected Code</span>
                    </div>
                    <div className="rounded-xl border border-good/20 bg-card p-3 font-mono text-xs text-good leading-relaxed overflow-x-auto min-h-[52px]">
                      <code className="whitespace-pre-wrap break-words">{pit.how_to_fix}</code>
                    </div>
                    <div className="space-y-1">
                      <span className="text-2xs font-bold uppercase tracking-wider text-muted-fg">Recommended Practice:</span>
                      <div className="rounded-lg border border-border/80 bg-bg-subtle/60 px-3 py-2 text-xs text-foreground/85 leading-relaxed">
                        <span>Strictly adhere to PEP 8 standards and use automated formatters like Black or Ruff.</span>
                      </div>
                    </div>
                  </div>
                </div>

                {pit.why_it_happens ? (
                  <div className="rounded-2xl border border-border bg-bg-subtle/40 p-4 sm:p-5 space-y-1.5">
                    <span className="text-xs font-bold uppercase tracking-wider text-primary flex items-center gap-1.5">
                      <Zap size={13} /> Why It Happens
                    </span>
                    <p className="text-xs sm:text-sm text-foreground/90 leading-relaxed">
                      {renderCodePills(pit.why_it_happens)}
                    </p>
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      </section>

      {/* -------------------------------------------------------------
          08 / REAL-WORLD SYSTEMS IN ACTION
      ------------------------------------------------------------- */}
      <section id="real-world" className="space-y-6 scroll-mt-28">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-primary">
            <Server size={14} />
            <span>08 / Real-World Systems</span>
          </div>

          <div className="flex items-center gap-1.5 bg-bg-subtle/80 p-1 rounded-xl border border-border text-xs overflow-x-auto">
            <button
              type="button"
              aria-pressed={systemFilter === "all"}
              onClick={() => setSystemFilter("all")}
              className={`px-3 py-1.5 rounded-lg font-semibold transition-all cursor-pointer border ${focusRing} ${
                systemFilter === "all"
                  ? "bg-primary text-primary-fg border-transparent shadow-xs font-bold"
                  : "border-border bg-card text-muted-fg shadow-xs hover:text-foreground"
              }`}
            >
              All Systems ({realWorld.length})
            </button>
            {realWorld.map((rw: any, idx: number) => {
              const shortLabels = ["Stripe API", "NASA DSN", "Spotify Recs", "Healthcare EHR"];
              const isSelected = systemFilter === idx;
              return (
                <button
                  key={idx}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => setSystemFilter(idx)}
                  className={`px-3 py-1.5 rounded-lg font-semibold transition-all cursor-pointer border whitespace-nowrap ${focusRing} ${
                    isSelected
                      ? "bg-primary text-primary-fg border-transparent shadow-xs font-bold"
                      : "border-border bg-card text-muted-fg shadow-xs hover:text-foreground"
                  }`}
                >
                  {shortLabels[idx] || `System #${idx + 1}`}
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-3">
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
            Real-World Systems in Action
          </h2>
          <p className="text-sm sm:text-base text-muted-fg leading-relaxed">
            See how Stripe, NASA, Spotify, and Healthcare systems enforce syntax discipline and documentation in production:
          </p>
        </div>

        <div className="space-y-8">
          {realWorld
            .filter((_: any, idx: number) => systemFilter === "all" || systemFilter === idx)
            .map((rw: any, idx: number) => {
              const actualIdx = systemFilter === "all" ? idx : systemFilter;
              const parsed = parseTierHeading(rw.title);
              const cleanTitle = parsed.cleanTitle || rw.title;

              return (
                <div
                  key={actualIdx}
                  className="rounded-3xl border border-border/80 bg-card p-6 sm:p-8 space-y-6 shadow-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge tone="primary" className="text-3xs font-mono tracking-wider uppercase">
                          {rw.industry}
                        </Badge>
                        {parsed.tier ? (
                          <span className={parsed.tier.className}>
                            {parsed.tier.label}
                          </span>
                        ) : null}
                      </div>
                      <h3 className="text-lg sm:text-xl font-bold text-foreground">
                        {cleanTitle}
                      </h3>
                    </div>
                    <Badge tone="neutral" className="text-xs font-mono">
                      SYSTEM #{actualIdx + 1}
                    </Badge>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="rounded-2xl border border-border bg-bg-subtle/50 p-4 sm:p-5 space-y-2">
                      <span className="text-xs font-bold uppercase tracking-wider text-muted-fg flex items-center gap-1.5">
                        <Globe size={14} className="text-primary" /> Organization Context
                      </span>
                      <p className="text-xs sm:text-sm text-foreground/90 leading-relaxed">
                        {rw.company_context}
                      </p>
                    </div>

                    <div className="rounded-2xl border border-primary/25 bg-primary/5 p-4 sm:p-5 space-y-2">
                      <span className="text-xs font-bold uppercase tracking-wider text-primary flex items-center gap-1.5">
                        <Zap size={14} /> Why Python Works Here
                      </span>
                      <p className="text-xs sm:text-sm text-foreground/90 leading-relaxed">
                        {rw.explanation}
                      </p>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs text-muted-fg">
                      <span className="font-bold uppercase tracking-wider flex items-center gap-1.5">
                        <Code2 size={14} className="text-good" /> Production Code Wrapper
                      </span>
                      <button
                        type="button"
                        aria-label="Copy code to clipboard"
                        aria-live="polite"
                        onClick={() => handleCopy(rw.code, `rw-${actualIdx}`)}
                        className={`inline-flex items-center gap-1 rounded-md border border-border bg-card px-2 py-1 text-2xs font-medium hover:bg-bg-subtle transition-colors ${focusRing}`}
                      >
                        {copiedSnippet === `rw-${actualIdx}` ? (
                          <>
                            <Check size={12} className="text-good" />
                            <span>Copied!</span>
                          </>
                        ) : (
                          <>
                            <Copy size={12} />
                            <span>Copy code</span>
                          </>
                        )}
                      </button>
                    </div>
                    <CodeCard
                      code={rw.code}
                      caption={cleanTitle}
                      runnable={true}
                      expectedOutput={rw.output}
                    />
                  </div>
                </div>
              );
            })}
        </div>
      </section>

      {/* -------------------------------------------------------------
          09 / INDUSTRY CASE STUDY: Dropbox
      ------------------------------------------------------------- */}
      {caseStudy ? (
        <section id="case-study" className="rounded-3xl border border-border/80 bg-card p-6 sm:p-10 space-y-6 shadow-xs scroll-mt-28">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-2xl bg-primary/10 flex items-center justify-center text-primary font-bold text-lg">
                D
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
                    Industry Case Study: How Dropbox Manages 4 Million Lines of Python
                  </h2>
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-sky-500/10 text-sky-700 dark:text-sky-300 border border-sky-500/25">
                    <Lightbulb size={12} className="text-sky-500 shrink-0" /> Good to Know · Scale Architecture
                  </span>
                </div>
                <p className="text-xs sm:text-muted-fg mt-0.5">
                  Automated formatting pipelines (Flake8 and Black) across 700+ million active accounts
                </p>
              </div>
            </div>
            <Badge tone="neutral" className="text-xs font-mono">
              Dropbox Architecture
            </Badge>
          </div>

          <div className="rounded-2xl border border-primary/30 bg-gradient-to-r from-primary/10 via-card to-card p-5 sm:p-6 shadow-xs">
            <span className="text-xs font-bold uppercase tracking-widest text-primary">
              The Guiding Engineering Rule
            </span>
            <p className="mt-1 text-lg sm:text-xl font-bold text-foreground italic">
              &ldquo;Automated formatting tools eliminate code review arguments so teams focus purely on business logic.&rdquo;
            </p>
            <p className="mt-2 text-xs sm:text-sm text-muted-fg">
              Dropbox employed Python creator Guido van Rossum for over six years to lead their desktop client and cloud architecture, enforcing strict PEP 8 compliance across all repositories.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="rounded-2xl border border-border bg-bg-subtle/50 p-5 space-y-2">
              <span className="text-xs font-bold uppercase tracking-wider text-muted-fg">
                Operational Scale
              </span>
              <p className="text-xs sm:text-sm text-foreground/90 leading-relaxed font-medium">
                {caseStudy.scale}
              </p>
            </div>

            <div className="rounded-2xl border border-border bg-bg-subtle/50 p-5 space-y-2">
              <span className="text-xs font-bold uppercase tracking-wider text-muted-fg">
                Formatting Pipeline Pattern
              </span>
              <p className="text-xs sm:text-sm text-foreground/90 leading-relaxed">
                Pre-commit hooks reject pull requests with mixed tabs, missing docstrings, or lines exceeding the agreed limit.
              </p>
            </div>
          </div>

          {caseStudy.code_pattern ? (
            <div className="space-y-2">
              <span className="text-xs font-bold uppercase tracking-wider text-muted-fg flex items-center gap-1.5">
                <Code2 size={14} className="text-good" /> High-Level Production Pattern
              </span>
              <CodeCard
                code={caseStudy.code_pattern}
                caption="Dropbox cloud chunk sync validation pattern"
                runnable={true}
                expectedOutput="Sync Status: CHUNK_ACCEPTED\n"
              />
            </div>
          ) : null}

          {caseStudy.key_takeaways?.length ? (
            <div className="space-y-3 pt-2">
              <span className="text-xs font-bold uppercase tracking-wider text-primary">
                Core Architectural Lessons from Dropbox
              </span>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {caseStudy.key_takeaways.map((takeaway: string, idx: number) => (
                  <div
                    key={idx}
                    className="rounded-xl border border-border bg-card p-4 space-y-2 shadow-xs flex flex-col justify-between"
                  >
                    <div className="flex items-center gap-2">
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary text-xs font-bold">
                        {idx + 1}
                      </span>
                      <span className="text-xs sm:text-sm font-bold text-foreground">
                        {idx === 0 ? "Automated Linting" : idx === 1 ? "Mandatory Docstrings" : "Meaningful Comments"}
                      </span>
                    </div>
                    <p className="text-xs sm:text-sm text-foreground/85 leading-relaxed">
                      {takeaway}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          ) : null}
        </section>
      ) : null}

      {/* -------------------------------------------------------------
          10 / GUIDED HANDS-ON LABS (3 Mini-Exercises from JSON)
      ------------------------------------------------------------- */}
      {guidedExercises.length > 0 ? (
        <section id="guided-exercises" className="space-y-6 scroll-mt-28">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-primary">
            <Code2 size={14} />
            <span>Guided Hands-on Labs</span>
          </div>

          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
                Step-by-Step Guided Coding Labs
              </h2>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                <Sparkles size={12} />
                3 Structured Challenges
              </span>
            </div>
            <p className="text-sm sm:text-base text-muted-fg leading-relaxed">
              Work through these guided challenges to reinforce your indentation and comment discipline. Follow the instructions, use hints if you get stuck, and compare your solution with the reference code:
            </p>
          </div>

          <RevealNotice message={secrets.noticeFor(labsPath)} />
          <div className="space-y-8">
            {guidedExercises.map((ex: any, idx: number) => {
              const isSolutionRevealed = Boolean(revealedExerciseSolutions[idx]);
              const areHintsRevealed = Boolean(revealedHints[idx]);
              const labSolution = secrets.get<string>(`${labsPath}.${idx}.solution`);
                const labHints = secrets.get<string[]>(`${labsPath}.${idx}.hints`) ?? [];
              const tierBadge =
                idx === 0
                  ? { label: "Level 1 (Foundation)", dot: "bg-emerald-500", text: "text-emerald-700 dark:text-emerald-400", border: "border-emerald-500/25", bg: "bg-emerald-500/10" }
                  : idx === 1
                  ? { label: "Level 2 (Building Up)", dot: "bg-amber-500", text: "text-amber-700 dark:text-amber-400", border: "border-amber-500/25", bg: "bg-amber-500/10" }
                  : { label: "Level 3 (Mastery Lab)", dot: "bg-rose-500", text: "text-rose-700 dark:text-rose-400", border: "border-rose-500/25", bg: "bg-rose-500/10" };

              return (
                <div
                  key={idx}
                  className="rounded-3xl border border-border/80 bg-card p-6 sm:p-8 space-y-6 shadow-xs"
                >
                  {/* Lab Header */}
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold ${tierBadge.bg} ${tierBadge.text} border ${tierBadge.border}`}>
                          <span className={`h-2 w-2 rounded-full ${tierBadge.dot} shrink-0`} aria-hidden="true" />
                          <span>{tierBadge.label}</span>
                        </span>
                        {ex.type ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-bg-subtle text-muted-fg border border-border">
                            {ex.type}
                          </span>
                        ) : null}
                      </div>
                      <h3 className="text-lg sm:text-xl font-bold text-foreground">
                        {ex.title}
                      </h3>
                    </div>
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-primary/10 text-primary border border-primary/20">
                      <Clock size={12} /> ~{ex.estimated_time_minutes || 10} min practice
                    </span>
                  </div>

                  {/* Instructions */}
                  <div className="rounded-2xl border border-border bg-bg-subtle/50 p-4 sm:p-5 space-y-2">
                    <span className="text-xs font-bold uppercase tracking-wider text-muted-fg flex items-center gap-1.5">
                      <HelpCircle size={14} className="text-primary" /> Instructions &amp; Goal
                    </span>
                    <p className="text-sm text-foreground/90 leading-relaxed font-medium">
                      {ex.instructions}
                    </p>
                  </div>

                  {/* Expandable Hints */}
                  {ex.hintCount ? (
                    <div className="space-y-2">
                      <button
                        type="button"
                        aria-expanded={areHintsRevealed}
                        aria-controls={`sc-hints-${idx}`}
                        onClick={() => toggleHint(idx)}
                        className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border border-amber-500/30 bg-amber-500/10 text-xs font-semibold text-amber-700 dark:text-amber-300 hover:bg-amber-500/15 transition-all cursor-pointer ${focusRing}`}
                      >
                        <Lightbulb size={13} className="text-amber-500" />
                        <span>
                          {areHintsRevealed ? "Hide Hints" : `Need a hint? (${ex.hintCount} available)`}
                        </span>
                      </button>

                      {areHintsRevealed && (
                        <div
                          id={`sc-hints-${idx}`}
                          className="rounded-2xl border border-amber-500/25 bg-amber-500/5 p-4 space-y-2 text-xs sm:text-sm"
                        >
                          <span className="text-xs font-bold uppercase tracking-wider text-amber-700 dark:text-amber-400">
                            Helpful Clues:
                          </span>
                          <ul className="space-y-1.5 list-disc pl-5 text-foreground/85">
                            {labHints.map((hint: string, hIdx: number) => (
                              <li key={hIdx} className="leading-relaxed">
                                {renderCodePills(hint)}
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>
                  ) : null}

                  {/* Runnable Starter Code */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs text-muted-fg">
                      <span className="font-bold uppercase tracking-wider flex items-center gap-1.5">
                        <Terminal size={14} className="text-primary" /> Interactive Workspace
                      </span>
                      <span className="text-2xs text-muted-fg">Edit &amp; click &ldquo;Run Code&rdquo; to test</span>
                    </div>
                    <CodeCard
                      code={ex.starter_code}
                      caption={`${ex.title.toLowerCase().replace(/[^a-z0-9]+/g, "_")}.py`}
                      runnable={true}
                    />
                  </div>

                  {/* Model Solution Toggle */}
                  {(
                    <div className="space-y-3 pt-1 border-t border-border/60">
                      <div className="flex items-center justify-between">
                        <button
                          type="button"
                          aria-expanded={isSolutionRevealed}
                          aria-controls={`sc-sol-${idx}`}
                          onClick={() => toggleExerciseSolution(idx)}
                          className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl border border-border bg-bg-subtle/80 hover:bg-card text-xs font-semibold text-foreground transition-all cursor-pointer ${focusRing}`}
                        >
                          {isSolutionRevealed ? (
                            <>
                              <EyeOff size={13} className="text-muted-fg" />
                              <span>Hide Reference Solution</span>
                            </>
                          ) : (
                            <>
                              <Eye size={13} className="text-primary" />
                              <span>Reveal Reference Solution</span>
                            </>
                          )}
                        </button>
                        {isSolutionRevealed && (
                          <span className="text-2xs text-muted-fg">
                            Compare your approach with the verified solution
                          </span>
                        )}
                      </div>

                      {isSolutionRevealed && (
                        <div className="rounded-2xl border border-emerald-500/25 bg-emerald-500/5 p-4 sm:p-5 space-y-3">
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-bold text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5">
                              <CheckCircle2 size={14} /> Verified Reference Solution
                            </span>
                            <button
                              type="button"
                              aria-label="Copy solution code"
                              onClick={() => handleCopy(labSolution ?? "", `ex-sol-${idx}`)}
                              className={`inline-flex items-center gap-1 rounded-md border border-border bg-card px-2 py-1 text-2xs font-medium hover:bg-bg-subtle transition-colors ${focusRing}`}
                            >
                              {copiedSnippet === `ex-sol-${idx}` ? (
                                <>
                                  <Check size={12} className="text-good" />
                                  <span>Copied!</span>
                                </>
                              ) : (
                                <>
                                  <Copy size={12} />
                                  <span>Copy code</span>
                                </>
                              )}
                            </button>
                          </div>
                          <CodeCard
                            code={(labSolution ?? "")}
                            caption={`${ex.title.toLowerCase().replace(/[^a-z0-9]+/g, "_")}_solution.py`}
                            runnable={true}
                          />
                        </div>
                      )}
                    </div>
                  )}

                  {/* Common Mistakes */}
                  {ex.common_mistakes?.length ? (
                    <div className="rounded-2xl border border-rose-500/20 bg-rose-500/5 p-4 space-y-2">
                      <span className="text-xs font-bold uppercase tracking-wider text-rose-600 dark:text-rose-400 flex items-center gap-1.5">
                        <AlertTriangle size={14} /> Common Pitfalls for This Lab:
                      </span>
                      <ul className="space-y-1 list-disc pl-5 text-xs text-foreground/85">
                        {ex.common_mistakes.map((mistake: string, mIdx: number) => (
                          <li key={mIdx} className="leading-relaxed">
                            {renderCodePills(mistake)}
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
        </section>
      ) : null}

      {/* -------------------------------------------------------------
          11 / PRACTICE TASKS: 2 Open-Ended Challenges
      ------------------------------------------------------------- */}
      <section id="practice-tasks" className="space-y-6 scroll-mt-28">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-primary">
          <Terminal size={14} />
          <span>10 / Practice Tasks</span>
        </div>

        <div className="space-y-3">
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
            Open-Ended Practice Tasks
          </h2>
          <p className="text-sm sm:text-base text-muted-fg leading-relaxed">
            Apply what you&apos;ve learned with these two open-ended challenges. Write your solution in the browser editor, meet the specifications, and verify your output:
          </p>
        </div>

        <RevealNotice message={secrets.noticeFor(tasksPath)} />
        <div className="space-y-8">
          {practiceTasks.map((task: any, idx: number) => {
            const isSolutionRevealed = Boolean(revealedSolutions[idx]);
            const taskSolution = secrets.get<string>(`${tasksPath}.${idx}.solution`);

            return (
              <div
                key={idx}
                className="rounded-3xl border border-border/80 bg-card p-6 sm:p-8 space-y-6 shadow-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-primary/10 text-primary border border-primary/25">
                        Task 0{idx + 1} · Open-Ended Challenge
                      </span>
                      {task.estimated_time_minutes ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-bg-subtle text-muted-fg border border-border">
                          <Clock size={12} /> ~{task.estimated_time_minutes} mins
                        </span>
                      ) : null}
                    </div>
                    <h3 className="text-lg sm:text-xl font-bold text-foreground">
                      {task.title}
                    </h3>
                  </div>
                  <Badge tone="primary" className="text-xs font-mono">
                    CHALLENGE #{idx + 1}
                  </Badge>
                </div>

                <div className="rounded-2xl border border-border bg-bg-subtle/50 p-4 sm:p-5 space-y-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-muted-fg flex items-center gap-1.5">
                    <HelpCircle size={14} className="text-primary" /> Challenge Scenario
                  </span>
                  <p className="text-sm text-foreground/90 leading-relaxed">
                    {task.description}
                  </p>
                </div>

                {task.requirements?.length ? (
                  <div className="rounded-2xl border border-primary/20 bg-primary/5 p-4 sm:p-5 space-y-2.5">
                    <span className="text-xs font-bold uppercase tracking-wider text-primary flex items-center gap-1.5">
                      <ListChecks size={14} /> Requirements
                    </span>
                    <ul className="space-y-2 text-xs sm:text-sm text-foreground/90">
                      {task.requirements.map((req: string, rIdx: number) => (
                        <li key={rIdx} className="flex items-start gap-2.5">
                          <CheckCircle2 size={15} className="text-primary shrink-0 mt-0.5" />
                          <span className="leading-relaxed">{renderCodePills(req)}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}

                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs text-muted-fg">
                    <span className="font-bold uppercase tracking-wider flex items-center gap-1.5">
                      <Code2 size={14} className="text-good" /> Your Code Solution
                    </span>
                    <span className="text-2xs text-muted-fg">Edit &amp; click &ldquo;Run Code&rdquo;</span>
                  </div>
                  <CodeCard
                    code={task.starter_code}
                    caption={`${task.title.toLowerCase().replace(/[^a-z0-9]+/g, "_")}.py`}
                    runnable={true}
                  />
                </div>

                {(
                  <div className="space-y-3 pt-1 border-t border-border/60">
                    <div className="flex items-center justify-between">
                      <button
                        type="button"
                        aria-expanded={isSolutionRevealed}
                        aria-controls={`practice-solution-${idx}`}
                        onClick={() => toggleSolution(idx)}
                        className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl border border-border bg-bg-subtle/80 hover:bg-card text-xs font-semibold text-foreground transition-all cursor-pointer ${focusRing}`}
                      >
                        {isSolutionRevealed ? (
                          <>
                            <EyeOff size={13} className="text-muted-fg" />
                            <span>Hide Model Solution</span>
                          </>
                        ) : (
                          <>
                            <Eye size={13} className="text-primary" />
                            <span>Show Model Solution</span>
                          </>
                        )}
                      </button>
                      {isSolutionRevealed && (
                        <span className="text-2xs text-muted-fg">
                          Compare your approach against the reference code
                        </span>
                      )}
                    </div>

                    {isSolutionRevealed && (
                      <div className="rounded-2xl border border-emerald-500/25 bg-emerald-500/5 p-4 sm:p-5 space-y-3">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-bold text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5">
                            <CheckCircle2 size={14} /> Reference Model Solution
                          </span>
                          <button
                            type="button"
                            aria-label="Copy solution code"
                            aria-live="polite"
                            onClick={() => handleCopy((taskSolution ?? ""), `sol-${idx}`)}
                            className={`inline-flex items-center gap-1 rounded-md border border-border bg-card px-2 py-1 text-2xs font-medium hover:bg-bg-subtle transition-colors ${focusRing}`}
                          >
                            {copiedSnippet === `sol-${idx}` ? (
                              <>
                                <Check size={12} className="text-good" />
                                <span>Copied!</span>
                              </>
                            ) : (
                              <>
                                <Copy size={12} />
                                <span>Copy code</span>
                              </>
                            )}
                          </button>
                        </div>
                        <CodeCard
                          code={(taskSolution ?? "")}
                          caption={`${task.title.toLowerCase().replace(/[^a-z0-9]+/g, "_")}_solution.py`}
                          runnable={true}
                        />
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* -------------------------------------------------------------
          11 / KEY TAKEAWAYS: Concept Review Checklist
      ------------------------------------------------------------- */}
      <section id="key-takeaways" className="space-y-6 scroll-mt-28">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-primary">
          <CheckCircle2 size={14} />
          <span>11 / Key Takeaways</span>
        </div>

        <div className="space-y-3">
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
            Key Points &amp; Concept Review
          </h2>
          <p className="text-sm sm:text-base text-muted-fg leading-relaxed">
            Review these core architectural rules and standards before advancing to the practice exercises:
          </p>
        </div>

        <div className="rounded-3xl border border-primary/20 bg-primary/5 p-6 sm:p-8 space-y-4 shadow-xs">
          <ul className="grid grid-cols-1 md:grid-cols-2 gap-3.5 text-sm">
            {((lessonData as any).key_takeaways || (lessonData as any).enriched_content?.key_takeaways || []).map((point: string, pIdx: number) => (
              <li key={pIdx} className="flex items-start gap-2.5 rounded-xl border border-border bg-card p-3.5 shadow-2xs">
                <CheckCircle2 size={16} className="text-primary shrink-0 mt-0.5" />
                <span className="text-foreground/90 leading-relaxed font-medium">{renderCodePills(point)}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* -------------------------------------------------------------
          13 / SELF-CHECK KNOWLEDGE QUIZ BOOSTER (7 Questions from JSON)
      ------------------------------------------------------------- */}
      {quizBooster.length > 0 ? (
        <section id="quiz-booster" className="space-y-6 scroll-mt-28">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-primary">
            <HelpCircle size={14} />
            <span>Interactive Knowledge Check</span>
          </div>

          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
                Self-Check Concept Booster
              </h2>
              <span className="text-xs font-mono px-3 py-1 rounded-full bg-primary/10 border border-primary/25 text-primary font-bold">
                {Object.keys(selectedQuizAnswers).length} / {quizBooster.length} Answered
              </span>
            </div>
            <p className="text-sm sm:text-base text-muted-fg leading-relaxed">
              Test your understanding with these practice questions before moving to the scored exam. Select an answer to reveal instant feedback and detailed explanations:
            </p>
          </div>

          {/* Stepper Tabs Bar for Questions */}
          <RevealNotice message={secrets.noticeFor(boosterPath)} />
          <div
            role="tablist"
            aria-label="Quiz booster questions"
            className="flex items-center gap-1.5 overflow-x-auto pb-1 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden"
          >
            {quizBooster.map((item: any, qIdx: number) => {
              const hasAnswered = selectedQuizAnswers[qIdx] !== undefined;
              const isCorrect = hasAnswered && selectedQuizAnswers[qIdx] === secrets.get<number>(`${boosterPath}.${qIdx}.answer`);
              const isActive = activeQuizIndex === qIdx;

              return (
                <button
                  key={qIdx}
                  type="button"
                  role="tab"
                  id={`quiz-tab-${qIdx}`}
                  aria-controls={`quiz-panel-${qIdx}`}
                  aria-selected={isActive}
                  aria-label={`Question ${qIdx + 1}${
                    hasAnswered
                      ? isCorrect
                        ? ", answered correctly"
                        : ", answered incorrectly"
                      : ", unanswered"
                  }`}
                  onClick={() => setActiveQuizIndex(qIdx)}
                  className={`shrink-0 inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl border text-xs font-bold transition-all cursor-pointer ${focusRing} ${
                    isActive
                      ? "border-primary bg-primary text-primary-fg shadow-xs"
                      : hasAnswered
                      ? isCorrect
                        ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                        : "border-rose-500/40 bg-rose-500/10 text-rose-600 dark:text-rose-400"
                      : "border-border bg-card text-muted-fg hover:text-foreground"
                  }`}
                >
                  <span>Q{qIdx + 1}</span>
                  {hasAnswered && (
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        isCorrect ? "bg-emerald-500" : "bg-rose-500"
                      }`}
                      aria-hidden="true"
                    />
                  )}
                </button>
              );
            })}
          </div>

          {/* Active Question Card */}
          {(() => {
            const currentQ = quizBooster[activeQuizIndex];
            if (!currentQ) return null;
            const selectedOpt = selectedQuizAnswers[activeQuizIndex];
            const hasAnswered = selectedOpt !== undefined;
            const quizAnswer = secrets.get<number>(`${boosterPath}.${activeQuizIndex}.answer`);
            const quizExplain = secrets.get<string>(`${boosterPath}.${activeQuizIndex}.explain`);
            const isCorrect = hasAnswered && selectedOpt === quizAnswer;

            // Split prompt by <pre> tag if present
            const preMatch = currentQ.q.match(/^(.*?)<pre>([\s\S]*?)<\/pre>$/);
            const promptText = preMatch ? preMatch[1] : currentQ.q;
            const promptCode = preMatch ? preMatch[2] : null;

            return (
              <div
                id={`quiz-panel-${activeQuizIndex}`}
                role="tabpanel"
                aria-labelledby={`quiz-tab-${activeQuizIndex}`}
                className="rounded-3xl border border-border/80 bg-card p-6 sm:p-8 space-y-6 shadow-xs"
              >
                {/* Question Header */}
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/70 pb-4">
                  <div className="flex items-center gap-2">
                    <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-primary/10 text-primary font-mono text-xs font-bold border border-primary/25">
                      {activeQuizIndex + 1}
                    </span>
                    <span className="text-xs font-bold uppercase tracking-wider text-muted-fg">
                      Question {activeQuizIndex + 1} of {quizBooster.length}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    {currentQ.difficulty && (
                      <span className="text-3xs font-mono px-2 py-0.5 rounded-full bg-bg-subtle text-muted-fg border border-border capitalize">
                        {currentQ.difficulty}
                      </span>
                    )}
                    {currentQ.kind && (
                      <span className="text-3xs font-mono px-2 py-0.5 rounded-full bg-primary/10 text-primary border border-primary/20 capitalize">
                        {currentQ.kind.replace(/-/g, " ")}
                      </span>
                    )}
                  </div>
                </div>

                {/* Prompt */}
                <div className="space-y-3">
                  <h3 className="text-base sm:text-lg font-bold text-foreground leading-snug">
                    {promptText}
                  </h3>
                  {promptCode ? (
                    <div className="rounded-xl border border-border bg-bg-subtle p-3.5 font-mono text-xs text-foreground overflow-x-auto leading-relaxed">
                      {promptCode}
                    </div>
                  ) : null}
                </div>

                {/* Options List */}
                <div
                  role="radiogroup"
                  aria-label="Answer options"
                  className="grid grid-cols-1 gap-2.5"
                >
                  {currentQ.options.map((opt: string, optIdx: number) => {
                    const isSelected = selectedOpt === optIdx;
                    const isTargetCorrect = optIdx === quizAnswer;

                    let btnClass = "border-border bg-bg-subtle/50 hover:bg-card hover:border-primary/40 text-foreground";
                    if (hasAnswered) {
                      if (isSelected) {
                        btnClass = isCorrect
                          ? "border-emerald-500 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 font-bold ring-2 ring-emerald-500/30"
                          : "border-rose-500 bg-rose-500/10 text-rose-700 dark:text-rose-300 font-bold ring-2 ring-rose-500/30";
                      } else if (isTargetCorrect) {
                        btnClass = "border-emerald-500/70 bg-emerald-500/5 text-emerald-700 dark:text-emerald-300 font-semibold";
                      } else {
                        btnClass = "border-border/50 bg-bg-subtle/20 text-muted-fg opacity-60";
                      }
                    }

                    return (
                      <button
                        key={optIdx}
                        type="button"
                        role="radio"
                        aria-checked={isSelected}
                        onClick={() => handleSelectQuizAnswer(activeQuizIndex, optIdx)}
                        className={`flex items-start gap-3 p-3.5 sm:p-4 rounded-2xl border text-left text-xs sm:text-sm transition-all cursor-pointer ${focusRing} ${btnClass}`}
                      >
                        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border border-border/80 bg-card font-mono text-xs font-bold">
                          {String.fromCharCode(65 + optIdx)}
                        </span>
                        <span className="pt-0.5 leading-relaxed flex-1">
                          {renderCodePills(opt)}
                        </span>
                        {hasAnswered && isSelected && (
                          <span className="shrink-0 mt-0.5">
                            {isCorrect ? (
                              <CheckCircle2 size={16} className="text-emerald-500" />
                            ) : (
                              <XCircle size={16} className="text-rose-500" />
                            )}
                          </span>
                        )}
                        {hasAnswered && !isSelected && isTargetCorrect && (
                          <span className="shrink-0 mt-0.5 text-2xs font-bold text-emerald-600 dark:text-emerald-400">
                            (Correct Answer)
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>

                {/* Explanation Callout */}
                {hasAnswered && (
                  <div
                    aria-live="polite"
                    className={`rounded-2xl border p-4 sm:p-5 space-y-2 transition-all ${
                      isCorrect
                        ? "border-emerald-500/30 bg-emerald-500/5 text-emerald-800 dark:text-emerald-200"
                        : "border-primary/25 bg-primary/5 text-foreground"
                    }`}
                  >
                    <div className="flex items-center gap-2 font-bold text-xs uppercase tracking-wider">
                      <Lightbulb size={14} className="text-primary" />
                      <span>{isCorrect ? "Correct! Explanation:" : "Concept Explanation:"}</span>
                    </div>
                    <p className="text-xs sm:text-sm leading-relaxed">
                      {renderCodePills(quizExplain ?? "")}
                    </p>
                  </div>
                )}

                {/* Navigation Footer */}
                <div className="flex items-center justify-between border-t border-border/70 pt-4">
                  <button
                    type="button"
                    disabled={activeQuizIndex === 0}
                    onClick={() => setActiveQuizIndex((prev) => Math.max(0, prev - 1))}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl border border-border bg-card text-xs font-semibold text-foreground transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${focusRing}`}
                  >
                    ← Previous
                  </button>

                  <button
                    type="button"
                    disabled={activeQuizIndex === quizBooster.length - 1}
                    onClick={() => setActiveQuizIndex((prev) => Math.min(quizBooster.length - 1, prev + 1))}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl border border-primary/30 bg-primary/10 text-xs font-bold text-primary hover:bg-primary/15 transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${focusRing}`}
                  >
                    Next Question →
                  </button>
                </div>
              </div>
            );
          })()}
        </section>
      ) : null}

      {/* -------------------------------------------------------------
          14 / STUDY GUIDE & REFERENCES HUB
      ------------------------------------------------------------- */}
      <section id="study-guide" className="space-y-6 pt-8 border-t border-border/80 scroll-mt-28">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-primary">
              <Compass size={14} />
              <span>14 / Study Guide &amp; References</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
              Frequently Asked Questions &amp; Reference Hub
            </h2>
          </div>
          <Badge tone="primary" className="text-xs font-mono">
            FAQ &amp; References
          </Badge>
        </div>

        {/* Growth Mindset Banner */}
        <div className="rounded-3xl border border-sky-500/30 bg-gradient-to-r from-sky-500/10 via-card to-card p-6 sm:p-7 shadow-xs space-y-3">
          <div className="flex items-center gap-2.5 text-sky-600 dark:text-sky-400 font-bold text-sm sm:text-base">
            <Lightbulb size={20} className="text-sky-500 shrink-0" />
            <span>Growth Mindset: Intuition Builds in Layers</span>
          </div>
          <p className="text-sm sm:text-base text-foreground/90 leading-relaxed">
            Every seasoned engineer once encountered an unexpected {renderCodePills("`IndentationError`")}. <strong>No worries if you don&apos;t memorize every formatting nuance today;</strong> modern IDEs format automatically as you code. With each script you write, clean indentation will become second nature!
          </p>
        </div>

        {/* Topic-Specific Frequently Asked Questions (FAQ) */}
        {faqList.length > 0 ? (
          <div className="space-y-4">
            <div className="flex items-center gap-2 font-bold text-foreground text-sm sm:text-base border-b border-border pb-3">
              <HelpCircle size={16} className="text-primary" />
              <span>Frequently Asked Questions &amp; Expert Insights</span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {faqList.map((item: any, fIdx: number) => (
                <div
                  key={fIdx}
                  className="rounded-2xl border border-border/80 bg-card p-5 sm:p-6 space-y-3 shadow-xs hover:border-primary/40 transition-all flex flex-col justify-between"
                >
                  <div className="flex items-start gap-3">
                    <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary border border-primary/25 mt-0.5">
                      <HelpCircle size={15} />
                    </div>
                    <span className="text-xs sm:text-sm font-bold text-foreground leading-snug">
                      {item.question}
                    </span>
                  </div>
                  <p className="text-xs sm:text-sm text-muted-fg leading-relaxed pl-10">
                    {renderCodePills(item.answer)}
                  </p>
                </div>
              ))}
            </div>
          </div>
        ) : null}

        {/* Curated Google Search Cards */}
        <div className="rounded-3xl border border-border/80 bg-card p-6 sm:p-7 space-y-4 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
            <div className="flex items-center gap-2 font-bold text-foreground text-sm sm:text-base">
              <Search size={16} className="text-primary" />
              <span>What Else You Can Search For &amp; Explore</span>
            </div>
            <span className="text-xs text-muted-fg font-mono">Curated Deep-Dive Searches</span>
          </div>
          <p className="text-xs sm:text-sm text-foreground/85 leading-relaxed">
            Curious to dive deeper into Python style rules and compiler tokens? Here are high-yield search terms with clear, practical explanations:
          </p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {[
              {
                query: "PEP 8 Style Guide for Python Code official summary",
                desc: "Explore the founding style document written by Guido van Rossum on indentation, whitespace, and variable naming.",
              },
              {
                query: "PEP 257 Docstring Conventions tutorial",
                desc: "Learn how professional software teams write structured multi-line docstrings for classes, modules, and functions.",
              },
              {
                query: "Python indentation stack PyTokenizer explained",
                desc: "An accessible deep dive into how CPython calculates column offsets and emits INDENT/DEDENT tokens.",
              },
              {
                query: "Python implicit line continuation inside parentheses",
                desc: "Why parentheses are safer and more maintainable than backslashes for multi-line expressions.",
              },
              {
                query: "Flake8 and Black Python automated formatters guide",
                desc: "Discover how continuous integration pipelines automate PEP 8 compliance across large engineering teams.",
              },
              {
                query: "Why Python uses indentation instead of curly braces",
                desc: "The history of the 'dangling else' problem and why significant whitespace eliminates entire categories of syntax bugs.",
              },
            ].map((item, idx) => (
              <a
                key={idx}
                href={`https://www.google.com/search?q=${encodeURIComponent(item.query)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="group flex flex-col justify-between rounded-2xl border border-border bg-bg-subtle/40 hover:border-primary/50 hover:bg-card hover:shadow-xs transition-all p-4 space-y-2"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs sm:text-sm font-bold text-primary group-hover:underline">
                      <Globe size={13} className="text-primary/70 group-hover:text-primary shrink-0 transition-colors" />
                      <span>&ldquo;{item.query}&rdquo;</span>
                    </div>
                    <ExternalLink size={12} className="text-muted-fg group-hover:text-primary shrink-0 transition-colors" />
                  </div>
                  <p className="text-xs text-muted-fg leading-relaxed">
                    {item.desc}
                  </p>
                </div>
                <div className="flex items-center gap-1 text-2xs font-semibold text-primary/80 group-hover:text-primary pt-1">
                  <span>Search on Google</span>
                  <ExternalLink size={11} className="transition-transform group-hover:translate-x-0.5" />
                </div>
              </a>
            ))}
          </div>
        </div>

        {/* Built-in Reference Cards */}
        <div className="rounded-3xl border border-border/80 bg-card p-6 sm:p-7 space-y-4 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
            <div className="flex items-center gap-2 font-bold text-foreground text-sm sm:text-base">
              <BookOpen size={16} className="text-primary" />
              <span>Related Built-in References Right Here</span>
            </div>
            <span className="text-xs text-muted-fg font-mono">PyLabs Library Docs</span>
          </div>
          <p className="text-xs sm:text-sm text-foreground/85 leading-relaxed">
            Explore syntax references and runnable examples right inside this platform:
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {[
              {
                name: "help()",
                href: "/reference/builtin/builtin-help",
                badge: "Inspection",
                desc: "Invoke interactive documentation and display any object's __doc__ string.",
              },
              {
                name: "dir()",
                href: "/reference/builtin/builtin-dir",
                badge: "Reflection",
                desc: "List all attributes, methods, and dunder properties (like __doc__) on any object.",
              },
              {
                name: "print()",
                href: "/reference/builtin/builtin-print",
                badge: "I/O Stream",
                desc: "Output text, format multi-line expressions, and inspect statements in the terminal.",
              },
            ].map((ref, idx) => (
              <Link
                key={idx}
                href={ref.href}
                className="group flex flex-col justify-between rounded-2xl border border-border bg-bg-subtle/30 hover:border-primary/50 hover:bg-card p-4 space-y-2 transition-all shadow-2xs"
              >
                <div className="space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-sm font-bold text-primary group-hover:underline">
                      {ref.name}
                    </span>
                    <Badge tone="neutral" className="text-3xs font-mono">
                      {ref.badge}
                    </Badge>
                  </div>
                  <p className="text-xs text-muted-fg leading-relaxed">
                    {ref.desc}
                  </p>
                </div>
                <div className="flex items-center gap-1 text-2xs font-semibold text-primary/80 group-hover:text-primary pt-1">
                  <span>View reference</span>
                  <ArrowRight size={12} className="transition-transform group-hover:translate-x-0.5" />
                </div>
              </Link>
            ))}
          </div>

          {/* External Authoritative Documentation Links */}
          <div className="flex flex-wrap items-center gap-3 pt-2">
            <span className="text-xs font-bold uppercase tracking-wider text-muted-fg">
              Official External Guides:
            </span>
            <a
              href="https://peps.python.org/pep-0008/"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-xs text-primary hover:underline font-medium"
            >
              <span>PEP 8 — Style Guide for Python Code</span>
              <ExternalLink size={12} />
            </a>
            <span className="text-muted-fg/40 text-xs">·</span>
            <a
              href="https://peps.python.org/pep-0257/"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-xs text-primary hover:underline font-medium"
            >
              <span>PEP 257 — Docstring Conventions</span>
              <ExternalLink size={12} />
            </a>
            <span className="text-muted-fg/40 text-xs">·</span>
            <a
              href="https://docs.python.org/3/reference/lexical_analysis.html#indentation"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-xs text-primary hover:underline font-medium"
            >
              <span>Python Lexical Analysis — Indentation Reference</span>
              <ExternalLink size={12} />
            </a>
          </div>
        </div>
      </section>

      {/* -------------------------------------------------------------
          13 / READY FOR ACTION: Bridge to Practice & Quiz
      ------------------------------------------------------------- */}
      <section className="rounded-3xl border border-primary/30 bg-gradient-to-b from-primary/10 via-card to-card p-6 sm:p-10 shadow-sm space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border/60 pb-6">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-primary">
              <Sparkles size={14} />
              <span>Ready for Action</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
              You&apos;ve Mastered Python Syntax &amp; Comments!
            </h2>
            <p className="text-sm text-muted-fg leading-relaxed">
              You understand significant whitespace, the CPython indentation stack, and how to write clean, PEP 8 compliant code. Now test your skills with hands-on practice.
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              const el =
                document.getElementById("practice-section") ||
                document.getElementById("exercise") ||
                document.getElementById("quiz") ||
                document.querySelector("aside");
              if (el) {
                el.scrollIntoView({ behavior: "smooth" });
              } else {
                window.scrollTo({ top: document.body.scrollHeight, behavior: "smooth" });
              }
            }}
            className={`shrink-0 inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-5 py-3 text-sm font-bold text-primary-fg shadow-sm hover:opacity-95 active:scale-[0.98] transition-all cursor-pointer ${focusRing}`}
          >
            <span>Start Practice &amp; Quiz</span>
            <ArrowRight size={16} />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="rounded-xl border border-border/70 bg-bg-subtle/40 p-3.5 space-y-1">
            <div className="flex items-center gap-1.5 text-xs font-bold text-foreground">
              <CheckCircle2 size={13} className="text-primary" />
              <span>Hands-on Code Challenge</span>
            </div>
            <p className="text-xs text-muted-fg">Fix broken indentation blocks and format multi-line parenthetical calculations.</p>
          </div>
          <div className="rounded-xl border border-border/70 bg-bg-subtle/40 p-3.5 space-y-1">
            <div className="flex items-center gap-1.5 text-xs font-bold text-foreground">
              <Zap size={13} className="text-amber-500" />
              <span>+{lesson.quizCount * 2 + 10} XP Reward</span>
            </div>
            <p className="text-xs text-muted-fg">Earn experience points toward your developer rank as soon as you pass.</p>
          </div>
          <div className="rounded-xl border border-border/70 bg-bg-subtle/40 p-3.5 space-y-1">
            <div className="flex items-center gap-1.5 text-xs font-bold text-foreground">
              <Clock size={13} className="text-emerald-500" />
              <span>~3 Minutes to Complete</span>
            </div>
            <p className="text-xs text-muted-fg">Bite-sized knowledge check with instant explanations for every question.</p>
          </div>
        </div>
      </section>
    </div>
  );
}
