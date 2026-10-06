"use client";

/* eslint-disable @typescript-eslint/no-explicit-any */
import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Clock,
  Terminal,
  Cpu,
  Layers,
  CheckCircle2,
  AlertTriangle,
  Quote,
  Zap,
  Globe,
  Server,
  Code2,
  HelpCircle,
  Bug,
  Compass,
  BookOpen,
  Activity,
  Layers3,
  Search,
  ExternalLink,
  Lightbulb,
  ArrowRight,
  Stethoscope,
  Play,
  Copy,
  Check,
  Sliders,
  ArrowDown,
  XCircle,
  Sparkles,
  ShieldAlert,
  ListChecks,
  Eye,
  EyeOff,
  ChevronLeft,
  ChevronRight,
  Code,
} from "lucide-react";
import { Badge } from "@/components/ui";
import { CodeCard } from "@/components/code";
import type { LessonSummary } from "@/lib/assessment-contract";
import lessonData from "@/content/lessons-public/what-is-python.json";
import { parseTierHeading } from "@/lib/level-tiers";
import { useLessonSecrets } from "./use-lesson-secrets";
import { renderCodePills, focusRing, RevealNotice } from "./shared";

// Shared keyboard-focus affordance for every hand-rolled control on this page
// (mirrors the focus-visible treatment of the ui.tsx primitives).
/**
 * Parses a string with `code` references and renders them as distinct background pill boxes
 * matching the user's high-contrast technical explanation style.
 */
export function WhatIsPythonView({ lesson, signedIn = false }: { lesson: LessonSummary; signedIn?: boolean }) {
  const secrets = useLessonSecrets(lesson.id, signedIn);
  const enriched = (lessonData as any).enriched_content || {};
  const workedExamples = enriched.worked_examples || [];
  const pitfalls = enriched.common_pitfalls || [];
  const realWorld = (lessonData as any).real_world_examples || enriched.real_world_examples || [];
  const practiceTasks = (lessonData as any).practice_tasks || enriched.practice_tasks || [];
  const caseStudy = enriched.industry_case_study;
  const guidedExercises = enriched.exercises || [];
  const quizBooster = (lessonData as any).additional_quiz_questions || enriched.additional_quiz_questions || [];
  const faqList = (lessonData as any).faq || enriched.faq || [];
  // Secret paths mirror the arrays rendered above.
  const labsPath = "enriched_content.exercises";
  const tasksPath = (lessonData as any).practice_tasks ? "practice_tasks" : "enriched_content.practice_tasks";
  const boosterPath = (lessonData as any).additional_quiz_questions ? "additional_quiz_questions" : "enriched_content.additional_quiz_questions";

  // --- Interactive UX State ---
  const [activeSection, setActiveSection] = useState<string>("foundations");
  const [activeToken, setActiveToken] = useState<"command" | "string" | "parens">("command");
  const [activeStage, setActiveStage] = useState<number>(1);
  const [cpythonMode, setCpythonMode] = useState<"stepper" | "flow">("stepper");
  const [tableMode, setTableMode] = useState<"cards" | "table">("cards");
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

  // Pending "Copied!" confirmation timer; cleared on unmount so a settled
  // timeout can never touch unmounted state.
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
      "matrix",
      "under-the-hood",
      "ecosystem",
      "tradeoffs",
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

    // Observe data-nav-hidden changes on the main site header
    let observer: MutationObserver | null = null;
    if (header && typeof MutationObserver !== "undefined") {
      observer = new MutationObserver(() => {
        checkNavHidden();
      });
      observer.observe(header, { attributes: true, attributeFilter: ["data-nav-hidden"] });
    }

    // Batch scroll work into animation frames so fast scrolling never queues
    // a storm of layout reads and state updates.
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

  // Only confirm "Copied!" after the clipboard write actually resolves, so the
  // control never announces a false success.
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
      .catch(() => {
        // Clipboard unavailable (permission/insecure context): keep the
        // control in its neutral state instead of faking a success.
      });
  };

  // Honor prefers-reduced-motion: jump instantly instead of animating the
  // scroll (the global CSS reduced-motion block cannot override JS scrolling).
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
    { id: "syntax-explorer", label: "First Script" },
    { id: "matrix", label: "Matrix" },
    { id: "under-the-hood", label: "CPython" },
    { id: "ecosystem", label: "Ecosystem" },
    { id: "tradeoffs", label: "Trade-offs" },
    { id: "syntax-reference", label: "Reference" },
    { id: "examples", label: "Examples" },
    { id: "pitfalls", label: "Pitfalls" },
    { id: "real-world", label: "Real-World" },
    { id: "case-study", label: "Case Study" },
    ...(guidedExercises.length ? [{ id: "guided-exercises", label: "Labs" }] : []),
    { id: "practice-tasks", label: "Tasks" },
    { id: "key-takeaways", label: "Takeaways" },
    ...(quizBooster.length ? [{ id: "quiz-booster", label: "Quiz Booster" }] : []),
    { id: "study-guide", label: "Guide" },
  ];

  const dimensions = [
    {
      title: "Memory Management",
      question: "Who manages computer RAM?",
      lowLevel: "Manual Allocation: You must request RAM with malloc() and delete it with free(), or the app crashes and leaks memory.",
      python: "100% Automatic: Python automatically allocates memory and reclaims it behind the scenes using garbage collection.",
      highlight: "Python saves you from the #1 cause of software security bugs: buffer overflows and dangling pointers.",
      tag: "Safety & Ease",
      dotClass: "bg-primary",
      activeTabClass: "border-primary bg-primary text-primary-fg shadow-xs font-bold",
      pillClass: "border-primary/20 bg-primary/5 text-primary",
      colorBorder: "border-primary/30",
      colorBg: "bg-primary/5",
    },
    {
      title: "How Code Runs",
      question: "From human words to machine silicon",
      lowLevel: "Compiled to Binary: Source code is compiled ahead of time directly into machine 0s and 1s for one CPU architecture.",
      python: "Bytecode + Virtual Machine: Python translates to portable bytecode instructions (.pyc) that run anywhere instantly.",
      highlight: "Run the exact same Python file on Windows, macOS, Linux, or Raspberry Pi without recompiling.",
      tag: "Portability",
      dotClass: "bg-violet-500",
      activeTabClass: "border-violet-500 bg-violet-600 text-white shadow-xs font-bold",
      pillClass: "border-violet-500/20 bg-violet-500/10 text-violet-600 dark:text-violet-300",
      colorBorder: "border-violet-500/30",
      colorBg: "bg-violet-500/5",
    },
    {
      title: "Simplicity of Syntax",
      question: "How easy is it to write and read?",
      lowLevel: "Strict & Verbose: Requires declaring variable types, memory pointers, header includes, and mandatory class boilerplate.",
      python: "Simple & Expressive: Reads like plain conversational English. Twenty lines of C can fit into two lines of Python!",
      highlight: "Focus 100% of your mental energy on solving the problem, rather than fighting compiler syntax rules.",
      tag: "Readability",
      dotClass: "bg-amber-500",
      activeTabClass: "border-amber-500 bg-amber-500 text-white shadow-xs font-bold",
      pillClass: "border-amber-500/20 bg-amber-500/10 text-amber-600 dark:text-amber-300",
      colorBorder: "border-amber-500/30",
      colorBg: "bg-amber-500/5",
    },
    {
      title: "Development Speed",
      question: "From raw idea to working software",
      lowLevel: "Slower Iteration: Writing, debugging memory pointers, and waiting for compiles slows down day-to-day iteration.",
      python: "Rapid Prototyping: Test ideas interactively, experiment in seconds, and ship functional software 5x-10x faster.",
      highlight: "Startups and Fortune 500 teams build MVPs and AI prototypes in Python before rivals finish boilerplate.",
      tag: "Velocity",
      dotClass: "bg-emerald-500",
      activeTabClass: "border-emerald-500 bg-emerald-600 text-white shadow-xs font-bold",
      pillClass: "border-emerald-500/20 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
      colorBorder: "border-emerald-500/30",
      colorBg: "bg-emerald-500/5",
    },
    {
      title: "Primary Domains",
      question: "Where each tool shines in the real world",
      lowLevel: "Low-Level Systems: Operating systems (Linux, Windows kernel), 3D game engines, device drivers, and microcontrollers.",
      python: "Modern Applications: Artificial Intelligence, Data Science, Web APIs, automation scripts, and cloud infrastructure.",
      highlight: "The modern paradigm: Engineers use Python as the intuitive steering wheel over high-speed C++ engine code.",
      tag: "Best Suited",
      dotClass: "bg-cyan-500",
      activeTabClass: "border-cyan-500 bg-cyan-600 text-white shadow-xs font-bold",
      pillClass: "border-cyan-500/20 bg-cyan-500/10 text-cyan-600 dark:text-cyan-300",
      colorBorder: "border-cyan-500/30",
      colorBg: "bg-cyan-500/5",
    },
  ];

  // Colors accurately preserved from Python 2: Stage 1 = Cyan, Stage 2 = Violet, Stage 3 = Amber, Stage 4 = Emerald
  const cpythonStages = [
    {
      step: 1,
      title: "Python Source Code",
      badge: "your_script.py",
      whatHappens: "You write clean, readable Python code and save it as a text file.",
      internals: "Grammar Check (Lexer & Parser): Python reads your text character-by-character, verifies valid syntax, and diagrams the structure into a syntax tree (AST).",
      sampleInput: 'print("Hello, CPython!")',
      sampleOutput: 'Syntax Tree: Call(print, "Hello, CPython!")',
      snippet: 'print("Hello, CPython!")',
      // Python 2 Theme: Cyan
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
      title: "Bytecode Instructions",
      badge: ".pyc",
      whatHappens: "Python translates your code into compact virtual instructions (bytecode).",
      internals: "Bytecode Translation: Python converts your grammar tree into compact intermediate steps (bytecode), saved in __pycache__ so repeat runs start instantly.",
      sampleInput: 'Syntax Tree Structure',
      sampleOutput: '1. LOAD_NAME ("print")  2. LOAD_CONST ("Hello, CPython!")  3. CALL',
      snippet: 'LOAD_NAME · CALL',
      // Python 2 Theme: Violet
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
      title: "CPython Virtual Machine",
      badge: "PVM",
      whatHappens: "The core CPython engine executes each bytecode instruction step-by-step.",
      internals: "Virtual Engine (PVM): Python's C evaluation loop reads each instruction from its temporary workspace (stack), manages memory, and executes fast native C routines.",
      sampleInput: 'Bytecode instructions (LOAD_NAME, CALL)',
      sampleOutput: 'PVM executes C routine PyObject_Call ➔ generates text',
      snippet: 'Stack Pop ➔ C Call',
      // Python 2 Theme: Amber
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
      title: "Hardware & Screen Output",
      badge: "CPU & Screen",
      whatHappens: "Your computer's physical processor executes machine calculations and the OS displays output.",
      internals: "Operating System & Display: Python requests your OS (Windows, Mac, or Linux) to print the output characters directly to your terminal screen.",
      sampleInput: 'Text string ("Hello, CPython!")',
      sampleOutput: 'Terminal Screen: Hello, CPython!',
      snippet: 'Stdout: Hello, CPython!',
      // Python 2 Theme: Emerald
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

  return (
    <div className="space-y-12 sm:space-y-14">
      {/* -------------------------------------------------------------
          Hero Header & Interactive Features Tag Bar
      ------------------------------------------------------------- */}
      <header className="relative overflow-hidden rounded-3xl border border-primary/20 bg-gradient-to-b from-primary/10 via-card to-card p-6 sm:p-10 space-y-6 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="inline-flex items-center gap-2 rounded-full border border-primary/30 bg-primary/15 px-3.5 py-1 text-xs font-bold text-primary">
              <BookOpen size={13} />
              MODULE 01 · LESSON 01
            </div>
          </div>
        </div>

        <div className="space-y-2">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
            {lesson.title}
          </h1>
          <p className="text-sm sm:text-base text-muted-fg leading-relaxed">
            {lesson.summary}
          </p>
        </div>

        {/* Core Learning Milestones Bar */}
        <div className="pt-2 border-t border-border/50">
          <span className="text-2xs font-bold uppercase tracking-wider text-muted-fg/80 block mb-2">
            Core Learning Milestones:
          </span>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {[
              { label: "Clean Syntax", sub: "1 line vs 5 lines" },
              { label: "Automatic RAM", sub: "Garbage collection" },
              { label: "CPython Flow", sub: "Source to Bytecode" },
              { label: "Global Scale", sub: "AI, Web, & Cloud" },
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
            <div className="text-xs text-muted-fg mt-0.5">No prior coding needed</div>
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
          Sticky Sub-Nav Bar (Clean Pill Buttons, Matched Shell Border, Smooth Scroll)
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
          01 / FOUNDATIONS: Philosophy & Origins
      ------------------------------------------------------------- */}
      <section id="foundations" className="space-y-6 scroll-mt-28">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-primary">
          <Compass size={14} />
          <span>01 / Foundations</span>
        </div>

        <div className="space-y-3">
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
            The Philosophy &amp; Origins of Python
          </h2>
          <div className="text-sm sm:text-base text-foreground/85 leading-relaxed space-y-3">
            <p>
              <strong>Python</strong> is an open-source, high-level, general-purpose programming language created by Dutch programmer <strong>Guido van Rossum</strong> in December 1989 and first released in February 1991.
            </p>
            <p>
              Named not after the snake, but after the classic British comedy show <em>Monty Python&apos;s Flying Circus</em>, Python was designed with an uncompromising aesthetic philosophy: <strong>code should feel as natural, clear, and readable as plain English</strong>.
            </p>
            <p>
              Technically, computer scientists describe Python as a <strong>dynamically typed, bytecode-compiled interpreted language</strong>. Here is what those three concepts actually mean in plain English:
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 pt-2">
              <div className="rounded-2xl border border-border bg-card p-4 sm:p-5 space-y-2.5 shadow-xs hover:border-primary/40 transition-all">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-primary flex items-center gap-1.5">
                    <Layers size={14} />
                    1. Dynamically Typed
                  </span>
                  <span className="text-3xs font-mono font-semibold px-2 py-0.5 rounded-full bg-primary/10 text-primary border border-primary/20">
                    Runtime Types
                  </span>
                </div>
                <p className="text-xs text-foreground/90 leading-relaxed font-medium">
                  You don&apos;t need to label data upfront (like telling the computer &ldquo;this is a whole number&rdquo; or &ldquo;this is text&rdquo;)—Python infers types automatically as your code executes.
                </p>
              </div>

              <div className="rounded-2xl border border-border bg-card p-4 sm:p-5 space-y-2.5 shadow-xs hover:border-violet-500/40 transition-all">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-violet-600 dark:text-violet-400 flex items-center gap-1.5">
                    <Cpu size={14} />
                    2. Bytecode-Compiled
                  </span>
                  <span className="text-3xs font-mono font-semibold px-2 py-0.5 rounded-full bg-violet-500/10 text-violet-600 dark:text-violet-300 border border-violet-500/20">
                    Portable .pyc
                  </span>
                </div>
                <p className="text-xs text-foreground/90 leading-relaxed font-medium">
                  Python compiles human-readable source into compact, platform-independent virtual instructions (<em>bytecode</em>) cached in <code className="font-mono text-2xs bg-bg-subtle px-1 py-0.5 rounded border border-border">__pycache__</code> for instant subsequent runs.
                </p>
              </div>

              <div className="rounded-2xl border border-border bg-card p-4 sm:p-5 space-y-2.5 shadow-xs hover:border-emerald-500/40 transition-all">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5">
                    <Terminal size={14} />
                    3. Interpreted
                  </span>
                  <span className="text-3xs font-mono font-semibold px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-300 border border-emerald-500/20">
                    Virtual Machine
                  </span>
                </div>
                <p className="text-xs text-foreground/90 leading-relaxed font-medium">
                  The CPython virtual machine evaluates instructions line by line, enabling instant execution and rapid interactive prototyping without manual ahead-of-time compilation steps.
                </p>
              </div>
            </div>
            <p>
              Unlike traditional languages that require you to declare data types upfront or build separate executable files for each operating system, Python lets you write clean code once and run it effortlessly on Windows, macOS, or Linux.
            </p>
          </div>
        </div>

        {/* Analogy Callout Card */}
        <div className="rounded-2xl border border-primary/20 bg-primary/5 p-5 sm:p-6 space-y-2">
          <div className="flex items-center gap-2 text-primary font-bold text-sm">
            <Zap size={16} /> Think of it like this:
          </div>
          <p className="text-sm text-foreground/90 leading-relaxed">
            Think of Python as the <strong>universal translator</strong> of programming: easy to read and understand like conversational English, yet powerful enough to train cutting-edge Artificial Intelligence and run planetary-scale web services.
          </p>
        </div>

        {/* -----------------------------------------------------------
            Your First Python Script — Side-by-Side Language Contrast & Anatomy
        ----------------------------------------------------------- */}
        <div className="rounded-3xl border border-border/80 bg-card p-6 sm:p-8 space-y-6 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
            <div className="space-y-1">
              <span className="text-xs font-bold uppercase tracking-wider text-primary">
                Why Everyone Loves Python
              </span>
              <h3 className="text-lg sm:text-xl font-bold text-foreground">
                Your First Python Script: The Power of Clean Syntax
              </h3>
            </div>
            <div className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 text-xs text-emerald-600 dark:text-emerald-400 font-semibold">
              <Zap size={13} />
              <span>1 Line vs 5 Lines</span>
            </div>
          </div>

          <p className="text-sm text-muted-fg leading-relaxed">
            See how traditional programming languages force you to write 5 lines of setup code just to say &ldquo;Hello&rdquo;—while Python accomplishes it in a single readable sentence:
          </p>

          {/* Side-by-Side Contrast */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-stretch">
            {/* Traditional Languages */}
            <div className="rounded-2xl border border-border bg-bg-subtle/60 p-5 space-y-3 flex flex-col justify-between">
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs font-bold">
                  <span className="text-muted-fg">Traditional Languages (Java / C++)</span>
                  <span className="text-3xs font-mono px-2.5 py-0.5 rounded-full bg-card border border-border text-muted-fg">5 Lines of Setup</span>
                </div>
                <div className="rounded-xl border border-border bg-card p-3.5 font-mono text-xs text-muted-fg leading-relaxed overflow-x-auto">
                  <div className="text-muted-fg/60">{"// Requires class, method & types"}</div>
                  <div><span className="text-violet-500 font-semibold">public class</span> Main &#123;</div>
                  <div className="pl-4"><span className="text-violet-500 font-semibold">public static void</span> main(String[] args) &#123;</div>
                  <div className="pl-8 text-foreground font-semibold">System.out.println(&quot;Hello, World!&quot;);</div>
                  <div className="pl-4">&#125;</div>
                  <div>&#125;</div>
                </div>
              </div>
              <p className="text-xs text-muted-fg">
                Heavy punctuation, mandatory classes, and confusing boilerplate for day-one learners.
              </p>
            </div>

            {/* The Python Way */}
            <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/5 p-5 space-y-3 flex flex-col justify-between">
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs font-bold">
                  <span className="text-emerald-600 dark:text-emerald-400">The Python Way</span>
                  <span className="text-3xs font-mono px-2.5 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/25 text-emerald-600 dark:text-emerald-400">1 Line · Pure Thought</span>
                </div>
                <div className="rounded-xl border border-emerald-500/20 bg-card p-3.5 font-mono text-xs text-foreground leading-relaxed">
                  <div className="text-emerald-600 dark:text-emerald-400">{"// Instant execution"}</div>
                  <div className="text-primary font-bold text-sm mt-1">print(&quot;Hello, World!&quot;)</div>
                </div>
              </div>
              <p className="text-xs text-foreground/90 font-medium">
                Direct, clean, and reads just like conversational English.
              </p>
            </div>
          </div>

          {/* Interactive CodeCard Runner */}
          <CodeCard
            code={`print("Hello, World!")\nprint("Welcome to Python!")`}
            caption="hello_world.py — Press 'Run Code' to execute in your browser"
            runnable={true}
            expectedOutput={`Hello, World!\nWelcome to Python!\n`}
          />
        </div>
      </section>

      {/* -------------------------------------------------------------
          02 / INTERACTIVE SYNTAX ANATOMY EXPLORER (Major UX Upgrade!)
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
                Interactive Syntax Inspector: How a Python Line is Built
              </h3>
              <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-primary/10 text-primary border border-primary/20">
                Click any token below to inspect!
              </span>
            </div>
            <p className="text-sm text-muted-fg">
              Every instruction in Python has precise roles. Click each part of the code below to see what it does, why it matters, and common pitfalls to avoid:
            </p>
          </div>

          {/* Interactive Code Banner */}
          <div
            role="group"
            aria-label="Parts of the print statement: select one to inspect"
            className="rounded-2xl border border-border bg-bg-subtle/80 p-4 sm:p-6 flex flex-wrap items-center justify-center gap-2 sm:gap-3 text-sm sm:text-base font-mono"
          >
            <button
              type="button"
              aria-pressed={activeToken === "command"}
              onClick={() => setActiveToken("command")}
              className={`px-3 py-1.5 rounded-xl transition-all cursor-pointer ${focusRing} ${
                activeToken === "command"
                  ? "bg-primary text-primary-fg ring-4 ring-primary/20 scale-105 shadow-md font-bold"
                  : "bg-card text-primary hover:bg-card/80 border border-border"
              }`}
            >
              print
            </button>
            <button
              type="button"
              aria-pressed={activeToken === "parens"}
              onClick={() => setActiveToken("parens")}
              className={`px-2.5 py-1.5 rounded-xl transition-all cursor-pointer ${focusRing} ${
                activeToken === "parens"
                  ? "bg-amber-500 text-white ring-4 ring-amber-500/20 scale-105 shadow-md font-bold"
                  : "bg-card text-amber-500 hover:bg-card/80 border border-border"
              }`}
            >
              (
            </button>
            <button
              type="button"
              aria-pressed={activeToken === "string"}
              onClick={() => setActiveToken("string")}
              className={`px-3 py-1.5 rounded-xl transition-all cursor-pointer ${focusRing} ${
                activeToken === "string"
                  ? "bg-emerald-600 text-white ring-4 ring-emerald-500/20 scale-105 shadow-md font-bold"
                  : "bg-card text-emerald-600 dark:text-emerald-400 hover:bg-card/80 border border-border"
              }`}
            >
              &quot;Hello, World!&quot;
            </button>
            <button
              type="button"
              aria-pressed={activeToken === "parens"}
              onClick={() => setActiveToken("parens")}
              className={`px-2.5 py-1.5 rounded-xl transition-all cursor-pointer ${focusRing} ${
                activeToken === "parens"
                  ? "bg-amber-500 text-white ring-4 ring-amber-500/20 scale-105 shadow-md font-bold"
                  : "bg-card text-amber-500 hover:bg-card/80 border border-border"
              }`}
            >
              )
            </button>
          </div>

          {/* Active Token Deep-Dive Card */}
          <div className="rounded-2xl border border-border bg-bg-subtle/40 p-5 sm:p-6 space-y-4">
            {activeToken === "command" && (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/60 pb-3">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-sm font-bold text-primary bg-primary/10 px-2 py-0.5 rounded border border-primary/20">print</span>
                    <span className="text-sm font-bold text-foreground">
                       is the <strong className="text-primary font-bold">command</strong> (Built-in Function)
                    </span>
                  </div>
                  <Badge tone="primary" className="text-xs font-mono">Action / Verb</Badge>
                </div>
                <p className="text-sm text-foreground/90 leading-relaxed">
                  It tells Python what action to take: send text output directly to the screen or console. In Python, actions you perform are called <strong>functions</strong>.
                </p>
                <div className="rounded-xl border border-bad/20 bg-bad/5 p-3 text-xs text-foreground/80 flex items-start gap-2">
                  <AlertTriangle size={15} className="text-bad shrink-0 mt-0.5" />
                  <span>
                    <strong>Common Pitfall:</strong> Typing <code className="font-mono text-bad">Print()</code> with a capital &ldquo;P&rdquo;. Python is strictly case-sensitive and will show <code className="font-mono">NameError: name &apos;Print&apos; is not defined</code>.
                  </span>
                </div>
              </div>
            )}

            {activeToken === "string" && (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/60 pb-3">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-sm font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/20">&quot;Hello, World!&quot;</span>
                    <span className="text-sm font-bold text-foreground">
                      is the <strong className="text-emerald-600 dark:text-emerald-400 font-bold">string</strong> (Text Data)
                    </span>
                  </div>
                  <Badge tone="good" className="text-xs font-mono">Data / Literal</Badge>
                </div>
                <p className="text-sm text-foreground/90 leading-relaxed">
                  The message you write inside quotation marks. In computer programming, sequences of characters and sentences are called <strong>strings</strong> (type <code className="font-mono text-xs">str</code>).
                </p>
                <div className="rounded-xl border border-bad/20 bg-bad/5 p-3 text-xs text-foreground/80 flex items-start gap-2">
                  <AlertTriangle size={15} className="text-bad shrink-0 mt-0.5" />
                  <span>
                    <strong>Common Pitfall:</strong> Forgetting quotes like <code className="font-mono text-bad">print(Hello)</code>. Python thinks <code className="font-mono">Hello</code> is a variable name and throws <code className="font-mono">NameError</code>.
                  </span>
                </div>
              </div>
            )}

            {activeToken === "parens" && (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/60 pb-3">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-sm font-bold text-amber-500 bg-amber-500/10 px-2 py-0.5 rounded border border-amber-500/20">( ... )</span>
                    <span className="text-sm font-bold text-foreground">
                      is the <strong className="text-amber-500 font-bold">parentheses</strong> (Invocation Envelope)
                    </span>
                  </div>
                  <Badge tone="warn" className="text-xs font-mono">Container / Call</Badge>
                </div>
                <p className="text-sm text-foreground/90 leading-relaxed">
                  The parentheses tell Python to actually <strong>execute</strong> the function and hold the input parameters (arguments) that you want Python to act upon.
                </p>
                <div className="rounded-xl border border-bad/20 bg-bad/5 p-3 text-xs text-foreground/80 flex items-start gap-2">
                  <AlertTriangle size={15} className="text-bad shrink-0 mt-0.5" />
                  <span>
                    <strong>Common Pitfall:</strong> Forgetting the closing parenthesis <code className="font-mono text-bad">print(&quot;Hello&quot;</code>. Python reports <code className="font-mono">SyntaxError: &apos;(&apos; was never closed</code>.
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* 3 Summary Chips */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <button
              type="button"
              aria-pressed={activeToken === "command"}
              onClick={() => setActiveToken("command")}
              className={`text-left rounded-xl p-3 border transition-all ${focusRing} ${
                activeToken === "command" ? "border-primary bg-primary/10 shadow-xs" : "border-border bg-card hover:bg-bg-subtle"
              }`}
            >
              <div className="text-xs font-bold text-primary flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-primary" />
                print
              </div>
              <p className="text-xs text-muted-fg mt-1">is the <strong>command</strong> that sends text to screen.</p>
            </button>

            <button
              type="button"
              aria-pressed={activeToken === "string"}
              onClick={() => setActiveToken("string")}
              className={`text-left rounded-xl p-3 border transition-all ${focusRing} ${
                activeToken === "string" ? "border-emerald-500 bg-emerald-500/10 shadow-xs" : "border-border bg-card hover:bg-bg-subtle"
              }`}
            >
              <div className="text-xs font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-emerald-500" />
                &quot;Hello, World!&quot;
              </div>
              <p className="text-xs text-muted-fg mt-1">is the <strong>string</strong> holding your text message.</p>
            </button>

            <button
              type="button"
              aria-pressed={activeToken === "parens"}
              onClick={() => setActiveToken("parens")}
              className={`text-left rounded-xl p-3 border transition-all ${focusRing} ${
                activeToken === "parens" ? "border-amber-500 bg-amber-500/10 shadow-xs" : "border-border bg-card hover:bg-bg-subtle"
              }`}
            >
              <div className="text-xs font-bold text-amber-500 flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-amber-500" />
                ( ... )
              </div>
              <p className="text-xs text-muted-fg mt-1">is the <strong>parentheses</strong> executing the command.</p>
            </button>
          </div>
        </div>

        {/* PEP 20 Quote Card */}
        <div className="rounded-2xl border border-border/80 bg-gradient-to-br from-card to-bg-subtle/50 p-5 sm:p-6 shadow-xs">
          <div className="flex items-start gap-3.5">
            <div className="rounded-xl bg-primary/10 p-2.5 text-primary shrink-0">
              <Quote size={18} />
            </div>
            <div className="space-y-2 flex-1">
              <p className="text-sm sm:text-base font-medium italic text-foreground/90 leading-relaxed">
                &ldquo;Beautiful is better than ugly. Explicit is better than implicit. Simple is better than complex. Readability counts.&rdquo;
              </p>
              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-border/40 text-xs text-muted-fg">
                <span>— <strong>The Zen of Python</strong> (PEP 20) by Tim Peters</span>
                <span className="font-mono bg-bg-subtle px-2.5 py-0.5 rounded-full border border-border text-2xs">
                  Run <code className="text-primary font-semibold">import this</code> in Python
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* -----------------------------------------------------------
            Core Architecture Glossary: Key Concepts Demystified
        ----------------------------------------------------------- */}
        <div className="rounded-2xl border border-primary/20 bg-gradient-to-b from-primary/5 to-transparent p-5 sm:p-6 space-y-4 shadow-xs">
          <div className="flex items-center gap-2 text-primary font-bold text-sm tracking-wide uppercase">
            <Zap size={16} /> Core Architecture Glossary: Key Concepts Demystified
          </div>
          <p className="text-sm text-muted-fg leading-relaxed">
            Master the essential engineering terminology behind Python&apos;s runtime execution, memory model, and compilation pipeline:
          </p>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 pt-1">
            {/* CPython */}
            <div className="rounded-xl border border-border bg-card p-4 space-y-1.5 shadow-xs hover:border-primary/40 transition-all">
              <div className="flex items-center justify-between">
                <span className="font-bold text-sm text-foreground font-mono text-cyan-500 dark:text-cyan-400">CPython</span>
                <Badge tone="primary" className="text-3xs hover:scale-105 hover:bg-primary/20 transition-all cursor-default">The Official Engine</Badge>
              </div>
              <p className="text-sm text-foreground/85 leading-relaxed">
                The standard, default program that actually runs Python code (written in the <strong>C programming language</strong>). When people say &ldquo;I installed Python&rdquo;, they almost always mean CPython. It reads your code, translates it, and executes it.
              </p>
            </div>

            {/* PyObject */}
            <div className="rounded-xl border border-border bg-card p-4 space-y-1.5 shadow-xs hover:border-amber-500/40 transition-all">
              <div className="flex items-center justify-between">
                <span className="font-bold text-sm text-foreground font-mono text-amber-500 dark:text-amber-400">PyObject</span>
                <Badge tone="warn" className="text-3xs hover:scale-105 hover:bg-warn/25 transition-all cursor-default">Universal Memory Box</Badge>
              </div>
              <p className="text-sm text-foreground/85 leading-relaxed">
                In Python, <em>everything</em>—numbers, text, lists, and functions—is stored neatly inside a memory container called a <strong>PyObject</strong>. It remembers what type of data it holds and automatically frees up memory when you are done with it.
              </p>
            </div>

            {/* Bytecode */}
            <div className="rounded-xl border border-border bg-card p-4 space-y-1.5 shadow-xs hover:border-violet-500/40 transition-all">
              <div className="flex items-center justify-between">
                <span className="font-bold text-sm text-foreground font-mono text-violet-500 dark:text-violet-400">Bytecode (.pyc)</span>
                <Badge tone="neutral" className="text-3xs hover:scale-105 hover:bg-bg-subtle transition-all cursor-default">The Fast Step</Badge>
              </div>
              <p className="text-sm text-foreground/85 leading-relaxed">
                Computers cannot read English directly. Before running, Python translates your code into compact, super-fast instructions called <strong>bytecode</strong>. Python saves this in a <code className="font-mono text-xs bg-bg-subtle px-1.5 py-0.5 rounded border border-border hover:border-violet-500/40 hover:scale-105 transition-all cursor-default inline-block">__pycache__</code> folder so your code opens faster next time!
              </p>
            </div>

            {/* PVM */}
            <div className="rounded-xl border border-border bg-card p-4 space-y-1.5 shadow-xs hover:border-emerald-500/40 transition-all">
              <div className="flex items-center justify-between">
                <span className="font-bold text-sm text-foreground font-mono text-emerald-500 dark:text-emerald-400">PVM (Python Virtual Machine)</span>
                <Badge tone="good" className="text-3xs hover:scale-105 hover:bg-good/25 transition-all cursor-default">The Runner</Badge>
              </div>
              <p className="text-sm text-foreground/85 leading-relaxed">
                The software engine inside Python that reads the bytecode instructions one-by-one and directs your computer hardware to execute each calculation and print your results.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* -------------------------------------------------------------
          03 / LANGUAGE SPECTRUM: Machine vs. Human Convenience
          (Interactive Tabbed Matrix + Full Table Toggle)
      ------------------------------------------------------------- */}
      <section id="matrix" className="space-y-6 scroll-mt-28">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-primary">
            <Layers size={14} />
            <span>03 / Language Spectrum</span>
          </div>

          {/* View Mode Toggle Button */}
          <div className="flex items-center gap-1.5 bg-bg-subtle/80 p-1 rounded-xl border border-border text-xs">
            <button
              type="button"
              aria-pressed={tableMode === "cards"}
              onClick={() => setTableMode("cards")}
              className={`px-3 py-1.5 rounded-lg font-semibold transition-all cursor-pointer border ${focusRing} ${
                tableMode === "cards"
                  ? "bg-primary text-primary-fg border-transparent shadow-xs font-bold"
                  : "border-border bg-card text-muted-fg shadow-xs hover:text-foreground"
              }`}
            >
              Interactive Focus
            </button>
            <button
              type="button"
              aria-pressed={tableMode === "table"}
              onClick={() => setTableMode("table")}
              className={`px-3 py-1.5 rounded-lg font-semibold transition-all cursor-pointer border ${focusRing} ${
                tableMode === "table"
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
            How Python Compares to Low-Level Languages
          </h2>
          <p className="text-sm sm:text-base text-muted-fg leading-relaxed">
            Some languages (C, C++, Rust) prioritize raw hardware control, while Python prioritizes human productivity. Explore the 5 core dimensions below:
          </p>
        </div>

        {/* View 1: Interactive Dimension Cards */}
        {tableMode === "cards" ? (
          <div className="rounded-2xl border border-border bg-card p-6 sm:p-8 space-y-6 shadow-xs">
            {/* Dimension Selection Pills */}
            <div className="flex items-center gap-2 overflow-x-auto [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden pb-1">
              {dimensions.map((dim, idx) => (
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

            {/* Active Dimension Showcase Battle Card */}
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
                <div>
                  <h3 className="text-lg sm:text-xl font-bold text-foreground flex items-center gap-2">
                    <span className={`h-2.5 w-2.5 rounded-full ${dimensions[activeDimension].dotClass}`} />
                    <span>{dimensions[activeDimension].title}</span>
                  </h3>
                  <p className="text-xs text-muted-fg mt-0.5">
                    {dimensions[activeDimension].question}
                  </p>
                </div>
                <span className={`text-xs font-mono px-2.5 py-1 rounded-full border ${dimensions[activeDimension].pillClass}`}>
                  {dimensions[activeDimension].tag}
                </span>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {/* Low-Level Card */}
                <div className="rounded-2xl border border-border bg-bg-subtle/60 p-5 space-y-3 flex flex-col justify-between">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs font-bold text-muted-fg">
                      <span>Low-Level Languages (C, C++, Rust)</span>
                      <span className="font-mono text-3xs px-2 py-0.5 rounded bg-card border border-border">Manual Control</span>
                    </div>
                    <p className="text-sm text-foreground/90 leading-relaxed font-medium">
                      {dimensions[activeDimension].lowLevel}
                    </p>
                  </div>
                  <div className="text-xs text-muted-fg border-t border-border/60 pt-2.5">
                    High setup complexity · Requires managing system hardware directly.
                  </div>
                </div>

                {/* High-Level Python Card with Custom Color Accent */}
                <div className={`rounded-2xl border ${dimensions[activeDimension].colorBorder} ${dimensions[activeDimension].colorBg} p-5 space-y-3 flex flex-col justify-between`}>
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs font-bold text-foreground">
                      <span className="flex items-center gap-1.5">
                        <span className={`h-2 w-2 rounded-full ${dimensions[activeDimension].dotClass}`} />
                        <span>High-Level Language (Python)</span>
                      </span>
                      <span className={`font-mono text-3xs px-2 py-0.5 rounded-full border ${dimensions[activeDimension].pillClass}`}>
                        Automated &amp; Ergonomic
                      </span>
                    </div>
                    <p className="text-sm text-foreground/90 leading-relaxed font-medium">
                      {dimensions[activeDimension].python}
                    </p>
                  </div>
                  <div className="text-xs text-foreground/90 font-medium border-t border-border/60 pt-2.5 flex items-center gap-1.5">
                    <CheckCircle2 size={13} className="shrink-0 text-primary" />
                    <span>{dimensions[activeDimension].highlight}</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="border-t border-border bg-bg-subtle/40 -mx-6 -mb-6 sm:-mx-8 sm:-mb-8 px-6 sm:px-8 py-3.5 text-xs sm:text-sm text-foreground/85 leading-relaxed rounded-b-3xl flex items-center gap-2">
              <Lightbulb className="text-sky-500 shrink-0" size={16} />
              <span>
                <strong>Key Architectural Takeaway:</strong> Modern software combines both! In Python, you write clean, expressive code, while high-performance libraries (like NumPy and PyTorch) run lightning-fast C code underneath for heavy calculations.
              </span>
            </div>
          </div>
        ) : (
          /* View 2: Complete Comparison Table (Equal Heights & 200px fixed column) */
          <div className="relative rounded-2xl border border-border bg-card shadow-xs">
            {/* Static Table Title Row */}
            <div className="rounded-t-2xl border-b border-border bg-bg-subtle/40 px-5 sm:px-6 py-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-bold text-foreground text-base">
                    Dimension-by-Dimension Comparison
                  </h3>
                  <p className="text-xs sm:text-sm text-muted-fg">
                    Understanding what Python does for you compared to languages like C or Rust
                  </p>
                </div>
                <Badge tone="neutral" className="text-xs font-mono">5 Core Differences</Badge>
              </div>
            </div>

            {/* Sticky Column Headers Row */}
            <div
              className={`sticky z-20 border-b border-border bg-bg-subtle/95 dark:bg-card/95 backdrop-blur-md px-5 sm:px-6 py-3 shadow-xs transition-[top] duration-300 ${
                isNavHidden ? "top-[60px]" : "top-[116px]"
              }`}
            >
              {/* Desktop Column Headers */}
              <div className="hidden lg:grid grid-cols-[200px_1fr_1fr] gap-4 sm:gap-5 text-xs font-bold uppercase tracking-wider items-center">
                <div className="text-muted-fg">Comparison Dimension</div>
                <div className="text-muted-fg flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-muted-fg/40 shrink-0" />
                  Low-Level (C, C++, Rust)
                </div>
                <div className="text-primary flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-primary shrink-0" />
                  High-Level (Python)
                </div>
              </div>

              {/* Mobile Column Legend */}
              <div className="flex lg:hidden items-center justify-between text-xs font-bold uppercase tracking-wider">
                <span className="text-muted-fg flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-muted-fg/40 shrink-0" />
                  Low-Level (C, C++, Rust)
                </span>
                <span className="text-primary flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-primary shrink-0" />
                  High-Level (Python)
                </span>
              </div>
            </div>

            <div className="divide-y divide-border text-sm">
              {dimensions.map((dim, idx) => (
                <div
                  key={idx}
                  className="p-4 sm:p-5 grid grid-cols-1 lg:grid-cols-[200px_1fr_1fr] gap-4 sm:gap-5 items-stretch hover:bg-bg-subtle/20 transition-colors"
                >
                  <div className="space-y-0.5 flex flex-col justify-center">
                    <span className="text-sm font-bold text-foreground flex items-center gap-2">
                      <span className={`h-2 w-2 rounded-full ${dim.dotClass} shrink-0`} />
                      {dim.title}
                    </span>
                    <p className="text-xs text-muted-fg">{dim.question}</p>
                  </div>
                  <div className="rounded-xl border border-border/80 bg-bg-subtle/40 p-3.5 h-full flex flex-col justify-center">
                    <p className="text-sm text-foreground/90 leading-relaxed">
                      {dim.lowLevel}
                    </p>
                  </div>
                  <div className={`rounded-xl border ${dim.colorBorder} ${dim.colorBg} p-3.5 h-full flex flex-col justify-center`}>
                    <p className="text-sm text-foreground/90 leading-relaxed">
                      {dim.python}
                    </p>
                  </div>
                </div>
              ))}
            </div>

            <div className="border-t border-border bg-bg-subtle/40 px-5 sm:px-6 py-3 text-xs sm:text-sm text-foreground/85 leading-relaxed rounded-b-2xl flex items-center gap-2">
              <Lightbulb className="text-sky-500 shrink-0" size={16} />
              <span>
                <strong>Key Architectural Takeaway:</strong> You don&apos;t have to choose between &ldquo;fast&rdquo; or &ldquo;ergonomic&rdquo;—modern software combines both! Python handles high-level orchestration, while C libraries execute heavy numerical calculations underneath.
              </span>
            </div>
          </div>
        )}
      </section>

      {/* -------------------------------------------------------------
          04 / UNDER THE HOOD: CPython Architecture & Interactive Pipeline
      ------------------------------------------------------------- */}
      <section id="under-the-hood" className="space-y-6 scroll-mt-28">
        <div className="flex flex-wrap items-center gap-2 text-xs font-bold uppercase tracking-widest text-primary">
          <Cpu size={14} />
          <span>04 / Under the Hood</span>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-sky-500/10 text-sky-700 dark:text-sky-300 border border-sky-500/25 ml-2 normal-case tracking-normal">
            <Lightbulb size={12} className="text-sky-500 shrink-0" />
            <span>Good to Know · Behind the Scenes</span>
          </span>
        </div>

        <div className="space-y-3">
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
            How Python Actually Runs Your Code (The CPython Model)
          </h2>
          <div className="text-sm sm:text-base text-foreground/85 leading-relaxed space-y-3">
            <p>
              A common misconception is that Python is a purely &ldquo;interpreted&rdquo; language that reads plain text line-by-line in real time. In reality, modern Python (<strong>CPython</strong>, the official C-based reference implementation) is a <strong>bytecode-compiled language</strong> with a three-tier runtime model:
            </p>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-1">
              <div className="rounded-xl border border-border bg-bg-subtle/40 p-3.5 space-y-1.5">
                <span className="text-xs font-bold font-mono text-cyan-600 dark:text-cyan-400">1. Compilation to Bytecode (.pyc)</span>
                <p className="text-xs text-foreground/90 leading-relaxed font-medium">
                  Python parses your code into a structural diagram (an <strong>AST</strong>) and converts it into compact internal instructions called <strong>bytecode</strong> (<code className="font-mono text-2xs bg-bg-subtle px-1 rounded">LOAD_NAME</code>, <code className="font-mono text-2xs bg-bg-subtle px-1 rounded">CALL</code>).
                </p>
                <p className="text-2xs text-muted-fg leading-relaxed">
                  These instructions are saved in <code className="font-mono text-2xs bg-bg-subtle px-1 rounded">__pycache__</code> so your program starts faster the next time you run it.
                </p>
              </div>
              <div className="rounded-xl border border-border bg-bg-subtle/40 p-3.5 space-y-1.5">
                <span className="text-xs font-bold font-mono text-violet-600 dark:text-violet-400">2. CPython Virtual Machine (PVM)</span>
                <p className="text-xs text-foreground/90 leading-relaxed font-medium">
                  The PVM is Python&apos;s internal execution engine (a loop written in C inside <code className="font-mono text-2xs bg-bg-subtle px-1 rounded">ceval.c</code>) that reads bytecode instructions one by one.
                </p>
                <p className="text-2xs text-muted-fg leading-relaxed">
                  Like a chef following recipe steps, it pulls values from an internal workspace (the stack), runs fast native C routines, and delivers the result.
                </p>
              </div>
              <div className="rounded-xl border border-border bg-bg-subtle/40 p-3.5 space-y-1.5">
                <span className="text-xs font-bold font-mono text-amber-600 dark:text-amber-400">3. Dynamic Memory &amp; PyObject</span>
                <p className="text-xs text-foreground/90 leading-relaxed font-medium">
                  Every number, word, and function in Python is stored in computer memory (RAM) as a packaged box called a <code className="font-mono text-2xs bg-bg-subtle px-1 rounded">PyObject</code>.
                </p>
                <p className="text-2xs text-muted-fg leading-relaxed">
                  Python counts how many parts of your code are using each item (<strong>reference counting</strong>). As soon as an item is no longer used, Python instantly frees up that RAM.
                </p>
              </div>
            </div>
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
                  Upcoming Concepts Preview
                </span>
              </div>
              <p className="text-xs sm:text-sm text-foreground/90 leading-relaxed">
                <strong>No worries if you don&apos;t memorize this today;</strong> you will revisit these execution mechanics naturally as you build larger applications. You don&apos;t need to master bytecode or virtual machines to write your first programs—this section provides the mental model for what Python does under the hood as your skills expand!
              </p>
            </div>
          </div>
        </div>

        {/* Interactive 4-Stage Stepper Pipeline Card */}
        <div className="rounded-3xl border border-border bg-card p-6 sm:p-8 space-y-6 shadow-xs">
          {/* Header & Mode Switcher */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
            <div className="flex items-center gap-2">
              <span className="inline-flex h-2 w-2 rounded-full bg-primary animate-pulse" />
              <span className="text-xs font-bold uppercase tracking-wider text-muted-fg font-mono">
                CPython Execution Architecture
              </span>
            </div>

            {/* Color-Coded 4-Stage Mini Flow in Header (Matching Python 2 Identity) */}
            <div className="flex items-center gap-1.5 text-xs font-mono bg-bg-subtle/80 px-3 py-1.5 rounded-xl border border-border overflow-x-auto">
              <span className="text-cyan-600 dark:text-cyan-300 font-bold flex items-center gap-1">
                <span className="h-1.5 w-1.5 rounded-full bg-cyan-400" /> Source Code (.py)
              </span>
              <span className="text-muted-fg font-bold">➔</span>
              <span className="text-violet-600 dark:text-violet-300 font-bold flex items-center gap-1">
                <span className="h-1.5 w-1.5 rounded-full bg-violet-400" /> Bytecode (.pyc)
              </span>
              <span className="text-muted-fg font-bold">➔</span>
              <span className="text-amber-600 dark:text-amber-300 font-bold flex items-center gap-1">
                <span className="h-1.5 w-1.5 rounded-full bg-amber-400" /> Virtual Machine (PVM)
              </span>
              <span className="text-muted-fg font-bold">➔</span>
              <span className="text-emerald-600 dark:text-emerald-400 font-bold flex items-center gap-1">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" /> Screen Output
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
                {cpythonStages.map((st) => {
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

              {/* Active Stage Detailed Breakdown (Matching Python 2 Signature Colors) */}
              {(() => {
                const cur = cpythonStages[activeStage - 1];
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

                      {/* Code Pill on the Right */}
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
                          Data Transformation:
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
            /* Full Connected 4-Stage Pipeline (Python 2 Layout with Interconnected Arrows) */
            <div className="space-y-2">
              {cpythonStages.map((st, sIdx) => (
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

                  {sIdx < cpythonStages.length - 1 && (
                    <div className="flex flex-col items-center py-1">
                      <div className="h-3 w-0.5 bg-border" />
                      <div className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-3 py-0.5 text-xs text-muted-fg font-medium shadow-2xs">
                        <ArrowDown size={12} className={st.accentText} />
                        <span>
                          {sIdx === 0 && "Compiler checks syntax & translates to Bytecode"}
                          {sIdx === 1 && "PVM reads and evaluates bytecode instructions"}
                          {sIdx === 2 && "OS displays final output on CPU hardware & terminal screen"}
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
          05 / ECOSYSTEM DOMINANCE
      ------------------------------------------------------------- */}
      <section id="ecosystem" className="space-y-6 scroll-mt-28">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-primary">
          <Globe size={14} />
          <span>05 / Ecosystem Dominance</span>
        </div>

        <div className="space-y-3">
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
            Where Python Rules the Industry
          </h2>
          <p className="text-sm sm:text-base text-muted-fg leading-relaxed">
            Python has become the world&apos;s most popular programming language across modern, high-growth technology fields:
          </p>
        </div>

        {/* 5 Domain Cards (Version 2 Signature Themed Title Colors) */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          <div className="rounded-2xl border border-border/80 bg-card p-5 space-y-2.5 shadow-xs hover:border-primary/50 transition-all">
            <div className="flex items-center gap-2 text-primary font-bold text-sm sm:text-base">
              <Zap size={17} className="text-primary shrink-0" />
              <h3 className="font-bold text-primary">AI &amp; Machine Learning</h3>
            </div>
            <p className="text-xs sm:text-sm text-foreground/85 leading-relaxed">
              Teaching computers to understand images, text, and data using leading AI libraries like <strong>PyTorch</strong>, <strong>TensorFlow</strong>, and <strong>Hugging Face</strong>.
            </p>
          </div>

          <div className="rounded-2xl border border-border/80 bg-card p-5 space-y-2.5 shadow-xs hover:border-good/50 transition-all">
            <div className="flex items-center gap-2 text-good font-bold text-sm sm:text-base">
              <Activity size={17} className="text-good shrink-0" />
              <h3 className="font-bold text-good">Data Science &amp; Analytics</h3>
            </div>
            <p className="text-xs sm:text-sm text-foreground/85 leading-relaxed">
              Cleaning numbers, exploring patterns, and turning large datasets into interactive charts using <strong>Pandas</strong>, <strong>NumPy</strong>, and <strong>Polars</strong>.
            </p>
          </div>

          <div className="rounded-2xl border border-border/80 bg-card p-5 space-y-2.5 shadow-xs hover:border-violet-500/50 transition-all">
            <div className="flex items-center gap-2 text-violet-600 dark:text-violet-400 font-bold text-sm sm:text-base">
              <Server size={17} className="text-violet-600 dark:text-violet-400 shrink-0" />
              <h3 className="font-bold text-violet-600 dark:text-violet-400">Web Applications &amp; APIs</h3>
            </div>
            <p className="text-xs sm:text-sm text-foreground/85 leading-relaxed">
              Powering the websites and mobile backends you use every day with fast, modern web frameworks like <strong>FastAPI</strong> and <strong>Django</strong>.
            </p>
          </div>

          <div className="rounded-2xl border border-border/80 bg-card p-5 space-y-2.5 shadow-xs hover:border-warn/50 transition-all">
            <div className="flex items-center gap-2 text-warn font-bold text-sm sm:text-base">
              <Terminal size={17} className="text-warn shrink-0" />
              <h3 className="font-bold text-warn">Cloud Automation &amp; DevOps</h3>
            </div>
            <p className="text-xs sm:text-sm text-foreground/85 leading-relaxed">
              Writing quick scripts to automate repetitive daily tasks, organize files, manage cloud servers, and schedule backups.
            </p>
          </div>

          <div className="rounded-2xl border border-border/80 bg-card p-5 space-y-2.5 shadow-xs md:col-span-2 lg:col-span-2 hover:border-cyan-500/50 transition-all">
            <div className="flex items-center gap-2 text-cyan-600 dark:text-cyan-400 font-bold text-sm sm:text-base">
              <Layers3 size={17} className="text-cyan-600 dark:text-cyan-400 shrink-0" />
              <h3 className="font-bold text-cyan-600 dark:text-cyan-400">Rapid Prototyping</h3>
            </div>
            <p className="text-xs sm:text-sm text-foreground/85 leading-relaxed">
              Testing new ideas and turning concepts into working software in an afternoon, without fighting complicated setup code.
            </p>
          </div>
        </div>

        {/* Netflix Callout */}
        <div className="rounded-2xl border border-primary/20 bg-gradient-to-r from-primary/5 via-card to-card p-5 sm:p-6 space-y-2 shadow-xs">
          <div className="flex items-center gap-2 text-primary font-bold text-sm">
            <Server size={16} /> Real-World Scale: How Netflix Uses Python
          </div>
          <p className="text-xs sm:text-sm text-foreground/90 leading-relaxed">
            At <strong>Netflix</strong>, Python automates regional cloud infrastructure and powers recommendation pipelines for over <strong>260 million subscribers</strong>. It demonstrates that clean, expressive Python architecture scales to power mission-critical services globally!
          </p>
        </div>
      </section>

      {/* -------------------------------------------------------------
          06 / ENGINEERING TRADE-OFFS: When NOT to Use Python
      ------------------------------------------------------------- */}
      <section id="tradeoffs" className="space-y-6 scroll-mt-28">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-bad">
          <AlertTriangle size={14} />
          <span>06 / Engineering Trade-offs</span>
        </div>

        <div className="space-y-3">
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
            When NOT to Use Python: Practical Engineering Trade-offs
          </h2>
          <p className="text-sm sm:text-base text-muted-fg leading-relaxed">
            No single programming language is ideal for every task. Senior software architects choose the right tool for the job by understanding where Python is intentionally not designed to compete:
          </p>
        </div>

        {/* 4 Trade-off Constraint Cards (Version 2 Reddish Warning Styling) */}
        <div className="rounded-3xl border border-bad/30 bg-bad/5 dark:bg-bad/[0.08] p-6 sm:p-8 space-y-6 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-bad/20 pb-4">
            <div className="flex items-center gap-3">
              <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-bad/15 text-bad shrink-0 border border-bad/25">
                <ShieldAlert size={18} />
              </div>
              <div>
                <h3 className="text-base sm:text-lg font-bold text-foreground">
                  Architectural Constraints &amp; Alternative Languages
                </h3>
                <p className="text-xs text-muted-fg mt-0.5">
                  Production scenarios where compiled languages like C++, Rust, Swift, or Kotlin take precedence
                </p>
              </div>
            </div>
            <Badge tone="warn" className="text-xs font-mono">Defensive Engineering</Badge>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Real-time systems */}
            <div className="rounded-2xl border border-bad/20 bg-card p-5 space-y-2.5 shadow-xs hover:border-bad/40 transition-all">
              <div className="flex items-center justify-between">
                <span className="font-bold text-sm text-foreground">Hard Real-Time Systems</span>
                <span className="text-3xs font-mono px-2 py-0.5 rounded bg-bad/10 text-bad border border-bad/20">Use C / Rust</span>
              </div>
              <p className="text-xs sm:text-sm text-foreground/85 leading-relaxed">
                Pacemakers, automotive anti-lock brakes (ABS), or missile telemetry where garbage collection memory pauses cannot be tolerated for even a single millisecond.
              </p>
            </div>

            {/* Mobile native */}
            <div className="rounded-2xl border border-bad/20 bg-card p-5 space-y-2.5 shadow-xs hover:border-bad/40 transition-all">
              <div className="flex items-center justify-between">
                <span className="font-bold text-sm text-foreground">Native Mobile Applications</span>
                <span className="text-3xs font-mono px-2 py-0.5 rounded bg-bad/10 text-bad border border-bad/20">Use Swift / Kotlin</span>
              </div>
              <p className="text-xs sm:text-sm text-foreground/85 leading-relaxed">
                Developing native iOS and Android smartphone interfaces. Swift and Kotlin offer dramatically superior battery efficiency, UI framework integration, and app-store bundle sizing.
              </p>
            </div>

            {/* Microcontrollers */}
            <div className="rounded-2xl border border-bad/20 bg-card p-5 space-y-2.5 shadow-xs hover:border-bad/40 transition-all">
              <div className="flex items-center justify-between">
                <span className="font-bold text-sm text-foreground">Extreme Memory Constraints</span>
                <span className="text-3xs font-mono px-2 py-0.5 rounded bg-bad/10 text-bad border border-bad/20">Use C / Assembly</span>
              </div>
              <p className="text-xs sm:text-sm text-foreground/85 leading-relaxed">
                Microchips with mere kilobytes of RAM where CPython&apos;s runtime engine footprint (a few megabytes) physically cannot fit into device memory.
              </p>
            </div>

            {/* AAA Game engines */}
            <div className="rounded-2xl border border-bad/20 bg-card p-5 space-y-2.5 shadow-xs hover:border-bad/40 transition-all">
              <div className="flex items-center justify-between">
                <span className="font-bold text-sm text-foreground">AAA 3D Game Engines</span>
                <span className="text-3xs font-mono px-2 py-0.5 rounded bg-bad/10 text-bad border border-bad/20">Use C++</span>
              </div>
              <p className="text-xs sm:text-sm text-foreground/85 leading-relaxed">
                High-end 3D graphics rendering engines (like Unreal Engine) requiring frame-by-frame direct control over GPU hardware pipelines at 144+ frames per second.
              </p>
            </div>
          </div>

          <div className="rounded-2xl border border-bad/20 bg-card/90 p-4 text-xs sm:text-sm text-foreground/90 leading-relaxed flex items-start gap-2.5 shadow-2xs">
            <Lightbulb className="text-primary shrink-0 mt-0.5" size={16} />
            <span>
              <strong>Engineering Conclusion:</strong> Python excels at developer velocity, business logic, orchestration, and data science. When maximum bare-metal throughput is demanded, engineers pair Python APIs with high-speed C++/Rust computational engines under the hood.
            </span>
          </div>
        </div>
      </section>

      {/* -------------------------------------------------------------
          07 / SYNTAX REFERENCE: Essential Python Tools & Runtime Syntax
      ------------------------------------------------------------- */}
      <section id="syntax-reference" className="space-y-6 scroll-mt-28">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-primary">
          <Terminal size={14} />
          <span>07 / Syntax Reference</span>
        </div>

        <div className="space-y-3">
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
            Essential Python Tools &amp; Runtime Syntax
          </h2>
          <p className="text-sm sm:text-base text-muted-fg leading-relaxed">
            Five built-in standard library utilities and syntax patterns you can run right now to inspect Python&apos;s mental model, query system parameters, and explore variables interactively:
          </p>
        </div>

        <div className="space-y-6">
          {/* Tool 1: The Zen */}
          <div className="rounded-3xl border border-primary/30 bg-card p-6 sm:p-7 space-y-4 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
              <div className="flex items-center gap-2 font-bold text-foreground text-sm sm:text-base">
                <span className="h-2 w-2 rounded-full bg-primary shrink-0" />
                <span>1. Python&apos;s Guiding Design Philosophy (PEP 20)</span>
              </div>
              <Badge tone="primary" className="text-3xs">import this</Badge>
            </div>
            <p className="text-xs sm:text-sm text-foreground/85 leading-relaxed">
              Whenever you need guidance on writing clean, idiomatic code, run {renderCodePills("`import this`")}. It prints the 19 founding design aphorisms written by Tim Peters:
            </p>
            <CodeCard
              code={`# 1. Reading the foundational design philosophy\nimport this`}
              caption="PEP 20 Easter egg inside Python"
              runnable={true}
              expectedOutput={`The Zen of Python, by Tim Peters\n\nBeautiful is better than ugly.\nExplicit is better than implicit.\nSimple is better than complex.\nReadability counts.\n`}
            />
          </div>

          {/* Tool 2: Environment Diagnostics */}
          <div className="rounded-3xl border border-cyan-500/30 bg-card p-6 sm:p-7 space-y-4 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
              <div className="flex items-center gap-2 font-bold text-foreground text-sm sm:text-base">
                <span className="h-2 w-2 rounded-full bg-cyan-400 shrink-0" />
                <span>2. Computer Platform &amp; CPython Runtime Diagnostics</span>
              </div>
              <Badge tone="primary" className="text-3xs">sys &amp; platform</Badge>
            </div>
            <p className="text-xs sm:text-sm text-foreground/85 leading-relaxed">
              Standard modules {renderCodePills("`sys`")} and {renderCodePills("`platform`")} let scripts query their host environment, active Python version, and machine architecture:
            </p>
            <CodeCard
              code={`import sys\nimport platform\n\nprint("Python Version:", sys.version.split()[0])\nprint("System Platform:", platform.platform())\nprint("Architecture:", platform.machine())\nprint("Implementation:", platform.python_implementation())  # Usually 'CPython'`}
              caption="Runtime diagnostic utilities from the standard library"
              runnable={true}
              expectedOutput={`Python Version: 3.12.0\nSystem Platform: Windows-10\nArchitecture: AMD64\nImplementation: CPython\n`}
            />
          </div>

          {/* Tool 3: Introspection & dir() */}
          <div className="rounded-3xl border border-violet-500/30 bg-card p-6 sm:p-7 space-y-4 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
              <div className="flex items-center gap-2 font-bold text-foreground text-sm sm:text-base">
                <span className="h-2 w-2 rounded-full bg-violet-500 shrink-0" />
                <span>3. Runtime Introspection &amp; Discovery</span>
              </div>
              <Badge tone="neutral" className="text-3xs">dir() &amp; help()</Badge>
            </div>
            <p className="text-xs sm:text-sm text-foreground/85 leading-relaxed">
              Python is fully introspective. The built-in {renderCodePills("`dir()`")} function lists all available methods and attributes on any object, while {renderCodePills("`help()`")} shows inline docstrings:
            </p>
            <CodeCard
              code={`import math\n\n# Query the first 5 mathematical functions provided by the math module\nprint("Math functions sample:", [fn for fn in dir(math) if not fn.startswith("_")][:5])`}
              caption="Inspecting module contents at runtime with dir()"
              runnable={true}
              expectedOutput={`Math functions sample: ['acos', 'acosh', 'asin', 'asinh', 'atan']\n`}
            />
          </div>

          {/* Tool 4: Dynamic Typing & Object ID */}
          <div className="rounded-3xl border border-amber-500/30 bg-card p-6 sm:p-7 space-y-4 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
              <div className="flex items-center gap-2 font-bold text-foreground text-sm sm:text-base">
                <span className="h-2 w-2 rounded-full bg-amber-400 shrink-0" />
                <span>4. Dynamic Typing &amp; Object Heap Identity</span>
              </div>
              <Badge tone="warn" className="text-3xs">type() &amp; id()</Badge>
            </div>
            <p className="text-xs sm:text-sm text-foreground/85 leading-relaxed">
              In Python, variables are labels bound to {renderCodePills("`PyObject`")} structures in memory. {renderCodePills("`type()`")} reveals the object class and {renderCodePills("`id()`")} returns its unique heap memory address:
            </p>
            <CodeCard
              code={`x = 100\nprint("Type of x (integer):", type(x).__name__)\n\nx = "Python"\nprint("Type of x (re-bound to string):", type(x).__name__)\nprint("Memory address assigned to 'Python':", id(x) > 0)`}
              caption="Verifying dynamic rebinding and memory identity"
              runnable={true}
              expectedOutput={`Type of x (integer): int\nType of x (re-bound to string): str\nMemory address assigned to 'Python': True\n`}
            />
          </div>

          {/* Tool 5: Expressive String & Math Syntax */}
          <div className="rounded-3xl border border-emerald-500/30 bg-card p-6 sm:p-7 space-y-4 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
              <div className="flex items-center gap-2 font-bold text-foreground text-sm sm:text-base">
                <span className="h-2 w-2 rounded-full bg-emerald-500 shrink-0" />
                <span>5. Expressive Expressions &amp; String Operations</span>
              </div>
              <Badge tone="good" className="text-3xs">Operators</Badge>
            </div>
            <p className="text-xs sm:text-sm text-foreground/85 leading-relaxed">
              Python syntax avoids unnecessary syntax ceremonies: multiplying a string repeats it ({renderCodePills("`'=' * 30`")}), and math expressions compute without manual casting:
            </p>
            <CodeCard
              code={`banner = "=" * 35\nprint(banner)\nprint("Seconds in a 24-hour day:", 60 * 60 * 24)\nprint(banner)`}
              caption="Clean string multiplication and arithmetic"
              runnable={true}
              expectedOutput={`===================================\nSeconds in a 24-hour day: 86400\n===================================\n`}
            />
          </div>
        </div>
      </section>

      {/* -------------------------------------------------------------
          08 / WORKED EXAMPLES (All Walkthroughs Visible Sequentially)
      ------------------------------------------------------------- */}
      <section id="examples" className="space-y-6 scroll-mt-28">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-primary">
          <BookOpen size={14} />
          <span>08 / Hands-on Examples</span>
        </div>

        <div className="space-y-3">
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
            Worked Hands-on Walkthroughs
          </h2>
          <p className="text-sm sm:text-base text-muted-fg leading-relaxed">
            Progress step-by-step through all three hands-on walkthroughs, from fundamental environment diagnostics to real-world data pipelines and internal bytecode disassembling:
          </p>
        </div>

        {/* Sequentially Displayed Examples List (All 3 Directly Visible) */}
        <div className="space-y-8">
          {workedExamples.map((ex: any, idx: number) => {
            const actualIdx = idx;
            const meta = [
              { label: "Walkthrough 01", sub: "System Setup", tag: "System Setup" },
              { label: "Walkthrough 02", sub: "Practical Data Pipeline", tag: "ETL Simulation" },
              { label: "Walkthrough 03", sub: "Under the Hood", tag: "dis Module" },
            ][actualIdx] || { label: `Walkthrough 0${actualIdx + 1}`, sub: "Core Practice", tag: "Core Practice" };

            const cleanTitle = actualIdx === 0
              ? "Checking Your Python Environment with sys & platform"
              : actualIdx === 1
              ? "Simulating an End-to-End Data Pipeline with Filter & Transform"
              : "Disassembling Python Bytecode with the dis Module";

              return (
                <div
                  key={actualIdx}
                  className="rounded-3xl border border-border/80 bg-card p-6 sm:p-8 space-y-6 shadow-xs"
                >
                  {/* Header */}
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-primary/10 text-primary border border-primary/25">
                          {meta.label} · {meta.sub}
                        </span>
                        {actualIdx > 0 ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-sky-500/10 text-sky-700 dark:text-sky-300 border border-sky-500/25">
                            <Lightbulb size={12} className="text-sky-500 shrink-0" /> Good to Know · {actualIdx === 1 ? "Pipeline Preview" : "Advanced Preview"}
                          </span>
                        ) : null}
                      </div>
                      <h3 className="text-lg sm:text-xl font-bold text-foreground">
                        {cleanTitle}
                      </h3>
                    </div>
                    <Badge tone="neutral" className="text-xs font-mono">{meta.tag}</Badge>
                  </div>

                  {/* Problem Statement Card */}
                  <div className="rounded-2xl border border-border bg-bg-subtle/50 p-4 sm:p-5 space-y-2">
                    <span className="text-xs font-bold uppercase tracking-wider text-muted-fg flex items-center gap-1.5">
                      <HelpCircle size={14} className="text-primary" /> Problem Scenario
                    </span>
                    <p className="text-sm text-foreground/90 leading-relaxed">
                      {ex.problem}
                    </p>
                  </div>

                  {/* Code Solution with Copy Helper */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs text-muted-fg">
                      <span className="font-bold uppercase tracking-wider flex items-center gap-1.5">
                        <Code2 size={14} className="text-good" /> Executable Solution
                      </span>
                      <button
                        type="button"
                        aria-label="Copy code to clipboard"
                        aria-live="polite"
                        onClick={() => handleCopy(ex.solution, `ex-${actualIdx}`)}
                        className="inline-flex items-center gap-1 rounded-md border border-border bg-card px-2 py-1 text-2xs font-medium hover:bg-bg-subtle transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
                      >
                        {copiedSnippet === `ex-${actualIdx}` ? (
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
                      code={ex.solution}
                      caption={cleanTitle}
                      runnable={true}
                      expectedOutput={ex.output}
                    />
                  </div>

                  {/* Step-by-Step Explanation */}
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
                </div>
              );
            })}
        </div>
      </section>

      {/* -------------------------------------------------------------
          09 / TRAPS TO AVOID (Interactive Error Simulator!)
      ------------------------------------------------------------- */}
      <section id="pitfalls" className="space-y-6 scroll-mt-28">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-primary">
          <Bug size={14} />
          <span>09 / Traps to Avoid</span>
        </div>

        <div className="space-y-3">
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
            Common Traps &amp; How to Avoid Them
          </h2>
          <p className="text-sm sm:text-base text-muted-fg leading-relaxed">
            Every developer hits these exact stumbling blocks when starting out. Study the mistakes and clean fixes below to master defensive Python coding:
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
                {/* Pitfall Title */}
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

                {/* Bad vs Good Code Comparison */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  {/* Left: Buggy Code & Error */}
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
                        <span>Follow Python 3 standards and handle exceptions defensively.</span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Why it happens */}
                <div className="rounded-2xl border border-border bg-bg-subtle/40 p-4 sm:p-5 space-y-1.5">
                  <span className="text-xs font-bold uppercase tracking-wider text-primary flex items-center gap-1.5">
                    <Zap size={13} /> Why It Happens
                  </span>
                  <p className="text-xs sm:text-sm text-foreground/90 leading-relaxed">
                    {renderCodePills(pit.why_it_happens)}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* -------------------------------------------------------------
          10 / PRODUCTION IMPLEMENTATIONS IN THE WILD (NASA, Instagram, AWS, Wall Street)
      ------------------------------------------------------------- */}
      <section id="real-world" className="space-y-6 scroll-mt-28">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-primary">
            <Server size={14} />
            <span>10 / Real-World Systems</span>
          </div>

          {/* System Filter / View Switcher */}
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
              const shortLabels = ["NASA JPL", "Instagram", "AWS Cloud", "Wall Street"];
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
            See how world-class engineering teams at NASA, Instagram, AWS, and Wall Street deploy Python to solve mission-critical challenges at planetary scale:
          </p>
        </div>

        {/* Engineering context note */}
        <div className="rounded-2xl border border-sky-500/20 bg-sky-500/5 p-4 flex items-start gap-3 shadow-2xs">
          <Lightbulb size={16} className="text-sky-500 shrink-0 mt-0.5" />
          <p className="text-xs sm:text-sm text-foreground/85 leading-relaxed">
            <strong>Engineering Context:</strong> Don&apos;t worry about memorizing every line of production code here. These systems show how the exact concepts you&apos;re learning scale up to Mars rovers and financial markets.
          </p>
        </div>

        {/* System Cards */}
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
                  {/* Header: Industry & Title */}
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

                  {/* Row 1: Side-by-Side: Organization Context | Why Python Works Here */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {/* Organization Context */}
                    <div className="rounded-2xl border border-border bg-bg-subtle/50 p-4 sm:p-5 space-y-2">
                      <span className="text-xs font-bold uppercase tracking-wider text-muted-fg flex items-center gap-1.5">
                        <Globe size={14} className="text-primary" /> Organization Context
                      </span>
                      <p className="text-xs sm:text-sm text-foreground/90 leading-relaxed">
                        {rw.company_context}
                      </p>
                    </div>

                    {/* Why Python Works Here */}
                    <div className="rounded-2xl border border-primary/25 bg-primary/5 p-4 sm:p-5 space-y-2">
                      <span className="text-xs font-bold uppercase tracking-wider text-primary flex items-center gap-1.5">
                        <Zap size={14} /> Why Python Works Here
                      </span>
                      <p className="text-xs sm:text-sm text-foreground/90 leading-relaxed">
                        {rw.explanation}
                      </p>
                    </div>
                  </div>

                  {/* Row 2: Full-Width Production Code Wrapper */}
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
          11 / INDUSTRY CASE STUDY: Google
      ------------------------------------------------------------- */}
      {caseStudy ? (
        <section id="case-study" className="rounded-3xl border border-border/80 bg-card p-6 sm:p-10 space-y-6 shadow-xs scroll-mt-28">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-2xl bg-primary/10 flex items-center justify-center text-primary font-bold text-lg">
                G
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
                    Industry Case Study: How Google Uses Python
                  </h2>
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-sky-500/10 text-sky-700 dark:text-sky-300 border border-sky-500/25">
                    <Lightbulb size={12} className="text-sky-500 shrink-0" /> Good to Know · Architecture Preview
                  </span>
                </div>
                <p className="text-xs sm:text-muted-fg mt-0.5">
                  How Google combines Python&apos;s developer speed with C++ performance for billions of users
                </p>
              </div>
            </div>
            <Badge tone="neutral" className="text-xs font-mono">
              Enterprise Scale
            </Badge>
          </div>

          {/* Engineering Context Banner */}
          <div className="rounded-2xl border border-sky-500/20 bg-sky-500/5 p-4 flex items-start gap-3 shadow-2xs">
            <Lightbulb size={16} className="text-sky-500 shrink-0 mt-0.5" />
            <p className="text-xs sm:text-sm text-foreground/85 leading-relaxed">
              <strong>Engineering Context:</strong> You don&apos;t need to write enterprise C++ or complex machine learning algorithms today! This case study demonstrates how Python scales into large distributed systems across high-performance engineering teams.
            </p>
          </div>

          {/* Highlighted Core Philosophy Callout */}
          <div className="rounded-2xl border border-primary/30 bg-gradient-to-r from-primary/10 via-card to-card p-5 sm:p-6 shadow-xs">
            <span className="text-xs font-bold uppercase tracking-widest text-primary">
              The Guiding Engineering Rule
            </span>
            <p className="mt-1 text-lg sm:text-xl font-bold text-foreground italic">
              &ldquo;Python where we can, C++ where we must.&rdquo;
            </p>
            <p className="mt-2 text-xs sm:text-sm text-muted-fg">
              From early web search indexing to YouTube and artificial intelligence (TensorFlow), Google engineers orchestrate complex systems using intuitive Python interfaces over high-speed native code.
            </p>
          </div>

          {/* Scale & Mechanics */}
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
                TensorFlow Architecture Pattern
              </span>
              <p className="text-xs sm:text-sm text-foreground/90 leading-relaxed">
                Tensor math executes on GPUs compiled in <strong>C++ and CUDA</strong>, while AI researchers interact exclusively via intuitive <strong>Python APIs</strong>.
              </p>
            </div>
          </div>

          {/* Case Study Code Pattern */}
          <div className="space-y-2">
            <span className="text-xs font-bold uppercase tracking-wider text-muted-fg flex items-center gap-1.5">
              <Code2 size={14} className="text-good" /> High-Level Orchestration Pattern
            </span>
            <CodeCard
              code={caseStudy.code_pattern}
              caption="Python wrapper coordinating computational backend"
              runnable={true}
              expectedOutput="Tensor [1024x2048] initialized with 2,097,152 parameters.\n"
            />
          </div>

          {/* 3 Key Takeaways as formatted visual chips */}
          <div className="space-y-3 pt-2">
            <span className="text-xs font-bold uppercase tracking-wider text-primary">
              Core Architectural Lessons from Google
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
                      {idx === 0 ? "Orchestration Layer" : idx === 1 ? "Developer Velocity" : "Team Collaboration"}
                    </span>
                  </div>
                  <p className="text-xs sm:text-sm text-foreground/85 leading-relaxed">
                    {takeaway}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>
      ) : null}

      {/* -------------------------------------------------------------
          12 / GUIDED MINI-EXERCISES (3 Hands-On Labs from JSON)
      ------------------------------------------------------------- */}
      {guidedExercises.length > 0 ? (
        <section id="guided-exercises" className="space-y-6 scroll-mt-28">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-primary">
            <Sparkles size={14} />
            <span>12 / Guided Hands-on Labs</span>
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
              Work through these guided challenges to reinforce your foundational Python skills. Follow the instructions, use hints if you get stuck, and compare your solution with the reference code:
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
                        aria-controls={`lab-hints-${idx}`}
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
                          id={`lab-hints-${idx}`}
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
                          aria-controls={`lab-solution-${idx}`}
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
          13 / PRACTICE TASKS: 2 Open-Ended Coding Challenges
      ------------------------------------------------------------- */}
      <section id="practice-tasks" className="space-y-6 scroll-mt-28">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-primary">
          <Terminal size={14} />
          <span>13 / Practice Tasks</span>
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
                {/* Header */}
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

                {/* Scenario Description */}
                <div className="rounded-2xl border border-border bg-bg-subtle/50 p-4 sm:p-5 space-y-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-muted-fg flex items-center gap-1.5">
                    <HelpCircle size={14} className="text-primary" /> Challenge Scenario
                  </span>
                  <p className="text-sm text-foreground/90 leading-relaxed">
                    {task.description}
                  </p>
                </div>

                {/* Requirements Checklist */}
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

                {/* Interactive Editor / Starter Code */}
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

                {/* Model Solution Toggle & Drawer */}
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
          14 / KEY TAKEAWAYS (Concept Review Checklist)
      ------------------------------------------------------------- */}
      <section id="key-takeaways" className="space-y-6 scroll-mt-28">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-primary">
          <CheckCircle2 size={14} />
          <span>14 / Key Takeaways</span>
        </div>

        <div className="space-y-3">
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
            Key Points &amp; Concept Review
          </h2>
          <p className="text-sm sm:text-base text-muted-fg leading-relaxed">
            Review these core architectural principles and mental models before moving to the practice challenges:
          </p>
        </div>

        <div className="rounded-3xl border border-primary/20 bg-primary/5 p-6 sm:p-8 space-y-4 shadow-xs">
          <ul className="grid grid-cols-1 md:grid-cols-2 gap-3.5 text-sm">
            {((lessonData as any).key_takeaways || []).map((point: string, pIdx: number) => (
              <li key={pIdx} className="flex items-start gap-2.5 rounded-xl border border-border bg-card p-3.5 shadow-2xs">
                <CheckCircle2 size={16} className="text-primary shrink-0 mt-0.5" />
                <span className="text-foreground/90 leading-relaxed font-medium">{renderCodePills(point)}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* -------------------------------------------------------------
          15 / SELF-CHECK KNOWLEDGE QUIZ BOOSTER (7 Questions from JSON)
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
          16 / LESSON FOOTNOTE, TIPS & REFERENCE HUB
      ------------------------------------------------------------- */}
      <section id="study-guide" className="space-y-6 pt-8 border-t border-border/80 scroll-mt-28">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-primary">
              <Compass size={14} />
              <span>16 / Study Guide &amp; References</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
              How to Excel in This Lesson &amp; Beyond
            </h2>
          </div>
          <Badge tone="primary" className="text-xs font-mono">
            Pro Tips &amp; References
          </Badge>
        </div>

        {/* Growth Mindset Banner */}
        <div className="rounded-3xl border border-sky-500/30 bg-gradient-to-r from-sky-500/10 via-card to-card p-6 sm:p-7 shadow-xs space-y-3">
          <div className="flex items-center gap-2.5 text-sky-600 dark:text-sky-400 font-bold text-sm sm:text-base">
            <Lightbulb size={20} className="text-sky-500 shrink-0" />
            <span>Growth Mindset: Intuition Builds in Layers</span>
          </div>
          <p className="text-sm sm:text-base text-foreground/90 leading-relaxed">
            Every seasoned engineer once started by staring at unfamiliar syntax. <strong>No worries if you don&apos;t memorize every nuance right away; you will reinforce these concepts naturally throughout the course.</strong> Programming intuition builds in layers—each time you run a script or build an exercise, the architectural pieces will click firmly into place.
          </p>
        </div>

        {/* Pro Tips Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="rounded-2xl border border-border/80 bg-card p-5 sm:p-6 space-y-3 shadow-xs hover:border-primary/40 transition-all">
            <div className="flex items-center gap-2 text-sm font-bold text-foreground">
              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary border border-primary/25">
                <BookOpen size={16} />
              </div>
              <span>1. Read Each Section Carefully First</span>
            </div>
            <p className="text-xs sm:text-sm text-foreground/85 leading-relaxed">
              Don&apos;t rush straight to the code. Reading each explanation gives you the &ldquo;why&rdquo; behind the syntax. When you understand the idea first, the code makes complete sense instead of feeling like random commands.
            </p>
          </div>

          <div className="rounded-2xl border border-border/80 bg-card p-5 sm:p-6 space-y-3 shadow-xs hover:border-primary/40 transition-all">
            <div className="flex items-center gap-2 text-sm font-bold text-foreground">
              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/25">
                <Play size={16} />
              </div>
              <span>2. Type the Code &amp; Click the &ldquo;Run&rdquo; Button</span>
            </div>
            <p className="text-xs sm:text-sm text-foreground/85 leading-relaxed">
              Every code card has an interactive editor and a green <strong>Run</strong> button. Type statements by hand to build muscle memory, then hit <strong>Run</strong>: your code executes right in your browser and displays real-time output underneath!
            </p>
          </div>

          <div className="rounded-2xl border border-border/80 bg-card p-5 sm:p-6 space-y-3 shadow-xs hover:border-primary/40 transition-all">
            <div className="flex items-center gap-2 text-sm font-bold text-foreground">
              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-amber-500/10 text-amber-700 dark:text-amber-400 border border-amber-500/25">
                <Stethoscope size={16} />
              </div>
              <span>3. Tracebacks Are Friendly Guides</span>
            </div>
            <p className="text-xs sm:text-sm text-foreground/85 leading-relaxed">
              When an error pops up in red, don&apos;t panic! A traceback is Python diagnosing what happened: it points directly to the line number and names the exact issue (like <code className="font-mono text-xs">SyntaxError</code>). Treat it like an assistant telling you what to fix.
            </p>
          </div>

          <div className="rounded-2xl border border-border/80 bg-card p-5 sm:p-6 space-y-3 shadow-xs hover:border-primary/40 transition-all">
            <div className="flex items-center gap-2 text-sm font-bold text-foreground">
              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-violet-500/15 text-violet-700 dark:text-violet-300 border border-violet-500/30">
                <Layers size={16} />
              </div>
              <span>4. Check References &amp; Take It Step-by-Step</span>
            </div>
            <p className="text-xs sm:text-sm text-foreground/85 leading-relaxed">
              Use the built-in reference cards below anytime you forget a function name or parameter. Level 1 basics are all you need today; intermediate and advanced concepts are labeled &ldquo;Good to know&rdquo; previews for when you are ready.
            </p>
          </div>
        </div>

        {/* Topic-Specific Frequently Asked Questions (from Lesson JSON) */}
        {faqList.length > 0 ? (
          <div className="rounded-3xl border border-border/80 bg-card p-6 sm:p-7 space-y-4 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
              <div className="flex items-center gap-2 font-bold text-foreground text-sm sm:text-base">
                <HelpCircle size={16} className="text-primary" />
                <span>Frequently Asked Questions &amp; Concept Deep Dive</span>
              </div>
              <span className="text-xs text-muted-fg font-mono">Expert Answers</span>
            </div>
            <p className="text-xs sm:text-sm text-foreground/85 leading-relaxed">
              Common architectural questions and nuances learners encounter when exploring this topic:
            </p>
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
            Curious to dive deeper? Here are high-yield search terms that explain these exact concepts with clear visual diagrams and interactive tutorials:
          </p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {[
              {
                query: "Python 3 print sep and end parameters",
                desc: "Discover how to format terminal output with custom commas, tabs, and line endings without extra code.",
              },
              {
                query: "The Zen of Python PEP 20 practical guide",
                desc: "Read the 19 core design aphorisms that shaped Python into the world's most readable language.",
              },
              {
                query: "CPython vs PyPy architectural comparison",
                desc: "Learn why standard Python is built in C and how Just-In-Time (JIT) compilers optimize loop execution.",
              },
              {
                query: "Python memory model variables as name tags",
                desc: "A crystal-clear visual mental model explaining how variables point to objects rather than storing raw values.",
              },
              {
                query: "Python official tutorial docs.python.org 3",
                desc: "The timeless tutorial crafted by Python's creator Guido van Rossum and the core development team.",
              },
              {
                query: "Understanding Python Traceback step by step",
                desc: "How to read stack traces from bottom to top to identify typos and logic bugs in seconds.",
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
            Explore comprehensive syntax breakdowns, parameter tables, and runnable examples right inside this platform:
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {[
              {
                name: "print()",
                href: "/reference/builtin/builtin-print",
                badge: "I/O Stream",
                desc: "Output text, format separators, and control console flushing.",
              },
              {
                name: "type()",
                href: "/reference/builtin/builtin-type",
                badge: "Introspection",
                desc: "Inspect runtime data types and object class hierarchies.",
              },
              {
                name: "dir()",
                href: "/reference/builtin/builtin-dir",
                badge: "Reflection",
                desc: "List all attributes, methods, and functions in any module.",
              },
              {
                name: "id()",
                href: "/reference/builtin/builtin-id",
                badge: "Memory",
                desc: "Inspect unique integer memory addresses assigned to PyObjects.",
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
              href="https://docs.python.org/3/tutorial/index.html"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-xs text-primary hover:underline font-medium"
            >
              <span>Python 3 Official Tutorial</span>
              <ExternalLink size={12} />
            </a>
            <span className="text-muted-fg/40 text-xs">·</span>
            <a
              href="https://peps.python.org/pep-0020/"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-xs text-primary hover:underline font-medium"
            >
              <span>PEP 20 – The Zen of Python</span>
              <ExternalLink size={12} />
            </a>
            <span className="text-muted-fg/40 text-xs">·</span>
            <a
              href="https://devguide.python.org/internals/"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-xs text-primary hover:underline font-medium"
            >
              <span>CPython Internals Guide</span>
              <ExternalLink size={12} />
            </a>
          </div>
        </div>
      </section>

      {/* -------------------------------------------------------------
          10 / MASTERY COMPLETION & CONVERSION ANCHOR
          (Direct bridge to Practice & Quiz)
      ------------------------------------------------------------- */}
      <section className="rounded-3xl border border-primary/30 bg-gradient-to-b from-primary/10 via-card to-card p-6 sm:p-10 shadow-sm space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border/60 pb-6">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-primary">
              <Sparkles size={14} />
              <span>Ready for Action</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
              You&apos;ve Mastered the Foundations!
            </h2>
            <p className="text-sm text-muted-fg leading-relaxed">
              You understand the syntax, the CPython execution lifecycle, and why Python powers modern technology. Now lock in your knowledge with hands-on practice.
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
            <p className="text-xs text-muted-fg">Write and execute your first real Python statement in the live terminal.</p>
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
