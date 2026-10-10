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
import lessonData from "../../../../content/lessons/first-program.json";
import { parseTierHeading } from "@/lib/level-tiers";

const focusRing =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-border";

function renderCodePills(text: string): React.ReactNode {
  const parts = text.split(/(`[^`]+`)/g);
  return parts.map((part, i) => {
    if (part.startsWith("`") && part.endsWith("`")) {
      const code = part.slice(1, -1);
      return (
        <code
          key={i}
          className="mx-0.5 inline-block rounded-md border border-border bg-muted px-1.5 py-0.5 font-mono text-xs font-semibold text-foreground shadow-2xs"
        >
          {code}
        </code>
      );
    }
    return <React.Fragment key={i}>{part}</React.Fragment>;
  });
}

export function FirstProgramView({ lesson }: { lesson: LessonSummary }) {
  const enriched = (lessonData as any).enriched_content || {};
  const workedExamples = enriched.worked_examples || [];
  const pitfalls = enriched.common_pitfalls || [];
  const realWorld = (lessonData as any).real_world_examples || enriched.real_world_examples || [];
  const practiceTasks = (lessonData as any).practice_tasks || enriched.practice_tasks || [];
  const caseStudy = enriched.industry_case_study;
  const guidedExercises = (lessonData as any).exercises || enriched.exercises || [];
  const quizBooster = (lessonData as any).additional_quiz_questions || enriched.additional_quiz_questions || [];
  const faqList = (lessonData as any).faq || enriched.faq || [];

  // --- Interactive UX State ---
  const [activeSection, setActiveSection] = useState<string>("foundations");
  const [activeToken, setActiveToken] = useState<"command" | "parens" | "string" | "sep" | "end">("command");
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

  const toggleSolution = (idx: number) => {
    setRevealedSolutions((prev) => ({ ...prev, [idx]: !prev[idx] }));
  };

  const toggleExerciseSolution = (idx: number) => {
    setRevealedExerciseSolutions((prev) => ({ ...prev, [idx]: !prev[idx] }));
  };

  const toggleHint = (idx: number) => {
    setRevealedHints((prev) => ({ ...prev, [idx]: !prev[idx] }));
  };

  const handleSelectQuizAnswer = (qIdx: number, optIdx: number) => {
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
    { id: "syntax-explorer", label: "First Program" },
    { id: "architecture", label: "Engine" },
    { id: "matrix", label: "Matrix" },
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

  // 4 Stages for CPython print() execution under the hood
  const printExecutionStages = [
    {
      step: 1,
      title: "Python Source Code",
      badge: "app.py",
      whatHappens: "You write print(\"Hello, World!\") in your source file and run it.",
      internals: "Tokenizer & AST Builder: Python's lexical analyzer scans characters, verifies quote boundaries, and compiles a syntax node: Call(func=Name('print'), args=[Constant('Hello, World!')]).",
      sampleInput: 'print("Hello, World!")',
      sampleOutput: 'AST: Call(print, "Hello, World!")',
      snippet: 'print("Hello, World!")',
      btnActive: "border-primary-border bg-primary-subtle ring-2 ring-primary-border shadow-xs text-primary-text",
      btnInactive: "border-primary-border bg-primary-subtle hover:bg-primary-subtle hover:border-primary-border text-foreground",
      numActive: "bg-primary text-primary-foreground font-bold",
      numInactive: "bg-primary-subtle text-primary-text border border-primary-border font-bold",
      badgeClass: "bg-primary-subtle text-primary-text border border-primary-border",
      cardStyle: "border-primary-border border-l-4 border-l-primary bg-primary-subtle",
      pillStyle: "border-primary-border bg-card text-primary-text",
      dotStyle: "bg-primary",
      accentText: "text-primary-text",
      boxBg: "border-primary-border bg-primary-subtle",
    },
    {
      step: 2,
      title: "Bytecode Instructions",
      badge: ".pyc / Code Object",
      whatHappens: "The compiler translates the AST into compact Python stack machine instructions.",
      internals: "Bytecode Emission: The compiler emits LOAD_NAME (print), LOAD_CONST ('Hello, World!'), and CALL 1 onto the runtime evaluation stack.",
      sampleInput: 'AST Call Node',
      sampleOutput: '1. LOAD_NAME ("print")  2. LOAD_CONST ("Hello, World!")  3. CALL 1',
      snippet: 'LOAD_NAME · CALL 1',
      btnActive: "border-highlight-border bg-highlight-subtle ring-2 ring-highlight-border shadow-xs text-highlight-text",
      btnInactive: "border-highlight-border bg-highlight-subtle hover:bg-highlight-subtle hover:border-highlight-border text-foreground",
      numActive: "bg-highlight text-highlight-foreground font-bold",
      numInactive: "bg-highlight-subtle text-highlight-text border border-highlight-border font-bold",
      badgeClass: "bg-highlight-subtle text-highlight-text border border-highlight-border",
      cardStyle: "border-highlight-border border-l-4 border-l-highlight bg-highlight-subtle",
      pillStyle: "border-highlight-border bg-card text-highlight-text",
      dotStyle: "bg-highlight",
      accentText: "text-highlight-text",
      boxBg: "border-highlight-border bg-highlight-subtle",
    },
    {
      step: 3,
      title: "CPython VM & Builtins",
      badge: "ceval.c & bltinmodule.c",
      whatHappens: "The Python Virtual Machine loop resolves 'print' and executes the underlying C function.",
      internals: "C Evaluation Loop: ceval.c resolves builtins.print to builtin_print in Python/bltinmodule.c. It converts each object to string (PyObject_Str) and formats separators.",
      sampleInput: 'Bytecode instruction stack',
      sampleOutput: 'PVM executes C routine builtin_print ➔ formats character stream',
      snippet: 'builtin_print() in C',
      btnActive: "border-warning-border bg-warning-subtle ring-2 ring-warning-border shadow-xs text-warning-text",
      btnInactive: "border-warning-border bg-warning-subtle hover:bg-warning-subtle hover:border-warning-border text-foreground",
      numActive: "bg-warning text-warning-foreground font-bold",
      numInactive: "bg-warning-subtle text-warning-text border border-warning-border font-bold",
      badgeClass: "bg-warning-subtle text-warning-text border border-warning-border",
      cardStyle: "border-warning-border border-l-4 border-l-warning bg-warning-subtle",
      pillStyle: "border-warning-border bg-card text-warning-text",
      dotStyle: "bg-warning",
      accentText: "text-warning-text",
      boxBg: "border-warning-border bg-warning-subtle",
    },
    {
      step: 4,
      title: "I/O Buffering & Screen Output",
      badge: "sys.stdout & Terminal",
      whatHappens: "The text buffer is pushed to stdout and the operating system displays the characters.",
      internals: "OS System Call: The stream buffer (TextIOWrapper) writes characters to file descriptor 1 (STDOUT_FILENO) via write() or WriteFile, rendering directly onto your terminal screen.",
      sampleInput: 'sys.stdout text buffer + end("\\n")',
      sampleOutput: 'Terminal Screen: Hello, World!',
      snippet: 'write(fd=1) ➔ Terminal',
      btnActive: "border-success-border bg-success-subtle ring-2 ring-success-border shadow-xs text-success-text",
      btnInactive: "border-success-border bg-success-subtle hover:bg-success-subtle hover:border-success-border text-foreground",
      numActive: "bg-success text-success-foreground font-bold",
      numInactive: "bg-success-subtle text-success-text border border-success-border font-bold",
      badgeClass: "bg-success-subtle text-success-text border border-success-border",
      cardStyle: "border-success-border border-l-4 border-l-success bg-success-subtle",
      pillStyle: "border-success-border bg-card text-success-text",
      dotStyle: "bg-success",
      accentText: "text-success-text",
      boxBg: "border-success-border bg-success-subtle",
    },
  ];

  // 5 Dimensions of Console Output Techniques
  const outputDimensions = [
    {
      title: "Multiple Comma Arguments",
      question: "How do comma-separated values behave?",
      description: "Passing multiple arguments like print(\"Score:\", 95, \"points\") automatically prints each item in sequence, separated by a single space.",
      highlight: "Automatic conversion: Python calls str() on every item automatically, so numbers, booleans, and strings can be mixed without errors.",
      example: 'print("Server:", "api-prod-01", "Port:", 8080)',
      tag: "Default Multi-Item",
      dotClass: "bg-primary",
      activeTabClass: "border-primary bg-primary text-primary-foreground shadow-xs font-bold",
      pillClass: "border-primary-border bg-primary-subtle text-primary-text",
      colorBorder: "border-primary-border",
      colorBg: "bg-primary-subtle",
    },
    {
      title: "Custom Delimiters (sep)",
      question: "How to replace the default space between items?",
      description: "The sep keyword parameter specifies the exact string placed between each argument (e.g. sep=\"-\" for dates, sep=\",\" for CSV rows, sep=\" | \" for logs).",
      highlight: "Clean formatting: Eliminates tedious string concatenation and prevents subtle missing-space bugs.",
      example: 'print("2026", "09", "27", sep="-")  # 2026-09-27',
      tag: "Delimiters",
      dotClass: "bg-primary",
      activeTabClass: "border-primary bg-primary text-primary-foreground shadow-xs font-bold",
      pillClass: "border-primary-border bg-primary-subtle text-primary-text",
      colorBorder: "border-primary-border",
      colorBg: "bg-primary-subtle",
    },
    {
      title: "Line Control (end)",
      question: "How to print without moving to a new line?",
      description: "By default, print() appends a newline (\\n). Setting end=\"\" or end=\"... \" keeps the cursor on the same line so subsequent output continues directly.",
      highlight: "Real-time updates: Essential for live progress bars, download counters, and chained execution steps.",
      example: 'print("Processing data", end="..."); print(" Done!")',
      tag: "Line Control",
      dotClass: "bg-highlight",
      activeTabClass: "border-highlight bg-highlight text-highlight-foreground shadow-xs font-bold",
      pillClass: "border-highlight-border bg-highlight-subtle text-highlight-text",
      colorBorder: "border-highlight-border",
      colorBg: "bg-highlight-subtle",
    },
    {
      title: "String Concatenation (+)",
      question: "When does the plus operator work and fail?",
      description: "Using + glues strings together with zero spaces in between. However, if any operand is an integer or float, Python raises a fatal TypeError.",
      highlight: "Strict typing: Always prefer comma separation or f-strings over manual '+' to prevent runtime crashes.",
      example: 'print("Total: $" + str(total_amount))  # Requires explicit str()',
      tag: "Strict Concat",
      dotClass: "bg-warning",
      activeTabClass: "border-warning bg-warning text-warning-foreground shadow-xs font-bold",
      pillClass: "border-warning-border bg-warning-subtle text-warning-text",
      colorBorder: "border-warning-border",
      colorBg: "bg-warning-subtle",
    },
    {
      title: "Formatted F-Strings (Python 3.6+)",
      question: "What is modern Pythonic template printing?",
      description: "Prefixing a string with 'f' allows you to embed variables and math directly inside curly braces {name}, complete with numeric formatting.",
      highlight: "Readable & Expressive: The industry standard for complex messages, logs, and financial tables.",
      example: 'print(f"Server {srv_name} latency: {latency:.2f}ms")',
      tag: "Modern Standard",
      dotClass: "bg-success",
      activeTabClass: "border-success bg-success text-success-foreground shadow-xs font-bold",
      pillClass: "border-success-border bg-success-subtle text-success-text",
      colorBorder: "border-success-border",
      colorBg: "bg-success-subtle",
    },
  ];

  return (
    <div className="space-y-12 sm:space-y-14">
      {/* -------------------------------------------------------------
          HERO & OVERVIEW SECTION
      ------------------------------------------------------------- */}
      <header className="relative overflow-hidden rounded-3xl border border-primary-border bg-gradient-to-b from-primary-subtle via-card to-card p-6 sm:p-10 space-y-6 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="inline-flex items-center gap-2 rounded-full border border-primary-border bg-primary-subtle px-3.5 py-1 text-xs font-bold text-primary-text">
              <BookOpen size={13} />
              MODULE 01 · LESSON 02
            </div>
          </div>
        </div>

        <div className="space-y-2">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
            {lesson.title}
          </h1>
          <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
            {lesson.summary ||
              "Master Python's foundational print() command, console stream formatting with sep and end, escape sequences, and under-the-hood CPython standard stream buffering."}
          </p>
        </div>

        {/* Core Learning Milestones Bar */}
        <div className="pt-2 border-t border-border-subtle">
          <span className="text-2xs font-bold uppercase tracking-wider text-muted-foreground block mb-2">
            Core Learning Milestones:
          </span>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {[
              { label: "Clean print() Syntax", sub: "1 line executable" },
              { label: "sep & end Control", sub: "Delimiters & newlines" },
              { label: "Escape Sequences", sub: "\\n, \\t, and quotes" },
              { label: "Stream Buffering", sub: "sys.stdout & flush" },
            ].map((milestone, idx) => (
              <div
                key={idx}
                className="rounded-xl border border-border bg-muted p-2.5 space-y-0.5"
              >
                <div className="text-xs font-bold text-foreground flex items-center gap-1.5">
                  <Check size={13} className="text-primary-text shrink-0" />
                  <span>{milestone.label}</span>
                </div>
                <div className="text-2xs text-muted-foreground pl-4">{milestone.sub}</div>
              </div>
            ))}
          </div>
        </div>

        {/* 3-Stat Metric Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 pt-1">
          <div className="rounded-xl border border-border bg-card p-4 shadow-xs">
            <div className="flex items-center gap-2 text-primary-text text-xs font-semibold uppercase tracking-wider">
              <Clock size={14} /> Estimated Time
            </div>
            <div className="mt-1.5 text-xl font-bold text-foreground tabular-nums">
              {lesson.minutes} Minutes
            </div>
            <div className="text-xs text-muted-foreground mt-0.5">Comprehensive deep dive</div>
          </div>
          <div className="rounded-xl border border-border bg-card p-4 shadow-xs">
            <div className="flex items-center gap-2 text-success-text text-xs font-semibold uppercase tracking-wider">
              <CheckCircle2 size={14} /> Difficulty Level
            </div>
            <div className="mt-1.5 text-xl font-bold text-foreground">Beginner Friendly</div>
            <div className="text-xs text-muted-foreground mt-0.5">Step-by-step guidance</div>
          </div>
          <div className="rounded-xl border border-border bg-card p-4 shadow-xs">
            <div className="flex items-center gap-2 text-warning-text text-xs font-semibold uppercase tracking-wider">
              <Zap size={14} /> Knowledge Check
            </div>
            <div className="mt-1.5 text-xl font-bold text-foreground tabular-nums">
              {lesson.quizCount} Questions
            </div>
            <div className="text-xs text-muted-foreground mt-0.5">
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
            className="hidden sm:flex absolute -left-2 z-10 h-7 w-7 items-center justify-center rounded-full border border-border bg-card text-muted-foreground shadow-xs backdrop-blur-md hover:bg-muted hover:text-foreground cursor-pointer transition-all"
          >
            <ChevronLeft size={14} />
          </button>

          {/* Scrollable Nav Track */}
          <div
            ref={navScrollRef}
            role="tablist"
            aria-label="Lesson sections"
            className="w-full rounded-2xl border border-border bg-card backdrop-blur-md p-1.5 shadow-xs flex items-center justify-start gap-1.5 overflow-x-auto [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden scroll-smooth"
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
                      ? "bg-primary text-primary-foreground border-primary shadow-xs font-semibold"
                      : "border-border-subtle bg-muted text-muted-foreground hover:text-foreground hover:bg-muted hover:border-border"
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
            className="hidden sm:flex absolute -right-2 z-10 h-7 w-7 items-center justify-center rounded-full border border-border bg-card text-muted-foreground shadow-xs backdrop-blur-md hover:bg-muted hover:text-foreground cursor-pointer transition-all"
          >
            <ChevronRight size={14} />
          </button>
        </div>
      </nav>

      {/* -------------------------------------------------------------
          01 / FOUNDATIONS: Origins & Mental Model
      ------------------------------------------------------------- */}
      <section id="foundations" className="space-y-6 scroll-mt-28">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-primary-text">
          <Compass size={14} />
          <span>01 / Foundations</span>
        </div>

        <div className="space-y-3">
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
            The Tradition of &ldquo;Hello, World!&rdquo; &amp; The Postal Dispatch Model
          </h2>
          <div className="text-sm sm:text-base text-foreground leading-relaxed space-y-3">
            <p>
              In computer programming, writing a program that displays <strong>&ldquo;Hello, World!&rdquo;</strong> is a universal tradition dating back to <strong>Brian Kernighan&apos;s 1972 tutorial</strong> at Bell Laboratories. When you write your first Python program, you are commanding the computer to perform its most fundamental task: converting your human-authored source code into digital signals and rendering human-readable text on a display terminal.
            </p>
            <p>
              In Python, this is accomplished through the built-in {renderCodePills("`print()`")} function. Think of a function like a <strong>postal dispatch service</strong>: you place content (your text or calculation) inside the parentheses, hand it to Python, and Python delivers it to the standard output stream of your terminal.
            </p>
            <p>
              Technically, computer scientists describe {renderCodePills("`print()`")} through three foundational pillars:
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 pt-2">
              <div className="rounded-2xl border border-border bg-card p-4 sm:p-5 space-y-2.5 shadow-xs hover:border-primary-border transition-all">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-primary-text flex items-center gap-1.5">
                    <Terminal size={14} />
                    1. Function Invocation
                  </span>
                  <span className="text-3xs font-mono font-semibold px-2 py-0.5 rounded-full bg-primary-subtle text-primary-text border border-primary-border">
                    Call Syntax
                  </span>
                </div>
                <p className="text-xs text-foreground leading-relaxed font-medium">
                  {renderCodePills("`print`")} is an active built-in action. The parentheses {renderCodePills("`()`")} instruct Python to execute the function and pass your data along.
                </p>
              </div>

              <div className="rounded-2xl border border-border bg-card p-4 sm:p-5 space-y-2.5 shadow-xs hover:border-highlight-border transition-all">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-highlight-text flex items-center gap-1.5">
                    <Layers size={14} />
                    2. Literals vs. Evaluated Math
                  </span>
                  <span className="text-3xs font-mono font-semibold px-2 py-0.5 rounded-full bg-highlight-subtle text-highlight-text border border-highlight-border">
                    Evaluation
                  </span>
                </div>
                <p className="text-xs text-foreground leading-relaxed font-medium">
                  Text wrapped in quotes ({renderCodePills("`\"Hello\"`")}) prints literally, while numbers and expressions ({renderCodePills("`10 + 5`")}) are calculated before display!
                </p>
              </div>

              <div className="rounded-2xl border border-border bg-card p-4 sm:p-5 space-y-2.5 shadow-xs hover:border-success-border transition-all">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-success-text flex items-center gap-1.5">
                    <Cpu size={14} />
                    3. Standard Stream (stdout)
                  </span>
                  <span className="text-3xs font-mono font-semibold px-2 py-0.5 rounded-full bg-success-subtle text-success-text border border-success-border">
                    I/O Stream
                  </span>
                </div>
                <p className="text-xs text-foreground leading-relaxed font-medium">
                  Python sends your characters to the operating system&apos;s standard output stream ({renderCodePills("`sys.stdout`")}), which displays them in the console window.
                </p>
              </div>
            </div>
            <p>
              Unlike traditional languages that require you to write boilerplate class definitions or compile complex binaries just to say hello, Python is expressive and immediate. A single line {renderCodePills("`print(\"Hello, World!\")`")} is a complete, valid, executable program.
            </p>
          </div>
        </div>

        {/* Analogy Callout Card */}
        <div className="rounded-2xl border border-primary-border bg-primary-subtle p-5 sm:p-6 space-y-2">
          <div className="flex items-center gap-2 text-primary-text font-bold text-sm">
            <Zap size={16} /> Think of it like this:
          </div>
          <p className="text-sm text-foreground leading-relaxed">
            Think of {renderCodePills("`print()`")} as a <strong>postal delivery system</strong>: the <strong>parentheses</strong> are the envelope, your <strong>string or calculation</strong> is the letter inside, and <strong>stdout</strong> is the delivery truck that safely drops the message onto your computer screen.
          </p>
        </div>

        {/* Side-by-Side Language Contrast */}
        <div className="rounded-3xl border border-border bg-card p-6 sm:p-8 space-y-6 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
            <div className="space-y-1">
              <span className="text-xs font-bold uppercase tracking-wider text-primary-text">
                Why Python Shines: Clarity &amp; Ergonomics
              </span>
              <h3 className="text-lg sm:text-xl font-bold text-foreground">
                Your First Python Program: The Power of Clean Syntax
              </h3>
            </div>
            <div className="inline-flex items-center gap-1.5 rounded-xl border border-success-border bg-success-subtle px-3 py-1.5 text-xs text-success-text font-semibold">
              <Zap size={13} />
              <span>1 Line vs 5 Lines</span>
            </div>
          </div>

          <p className="text-sm text-muted-foreground leading-relaxed">
            Compare how languages like C++ or Java demand 5 lines of class setup just to print a greeting—while Python accomplishes it in a single readable sentence:
          </p>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-stretch">
            {/* Traditional Languages */}
            <div className="rounded-2xl border border-border bg-muted p-5 space-y-3 flex flex-col justify-between">
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs font-bold">
                  <span className="text-muted-foreground">Traditional Languages (Java / C++)</span>
                  <span className="text-3xs font-mono px-2.5 py-0.5 rounded-full bg-card border border-border text-muted-foreground">5 Lines of Setup</span>
                </div>
                <div className="rounded-xl border border-border bg-card p-3.5 font-mono text-xs text-muted-foreground leading-relaxed overflow-x-auto">
                  <div className="text-muted-foreground">{"// Requires class, method & types"}</div>
                  <div><span className="text-highlight-text font-semibold">public class</span> Main &#123;</div>
                  <div className="pl-4"><span className="text-highlight-text font-semibold">public static void</span> main(String[] args) &#123;</div>
                  <div className="pl-8 text-foreground font-semibold">System.out.println(&quot;Hello, World!&quot;);</div>
                  <div className="pl-4">&#125;</div>
                  <div>&#125;</div>
                </div>
              </div>
              <p className="text-xs text-muted-foreground">
                Heavy punctuation, mandatory class declarations, and confusing boilerplate for day-one learners.
              </p>
            </div>

            {/* The Python Way */}
            <div className="rounded-2xl border border-success-border bg-success-subtle p-5 space-y-3 flex flex-col justify-between">
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs font-bold">
                  <span className="text-success-text">The Python Way</span>
                  <span className="text-3xs font-mono px-2.5 py-0.5 rounded-full bg-success-subtle border border-success-border text-success-text">1 Line · Pure Thought</span>
                </div>
                <div className="rounded-xl border border-success-border bg-card p-3.5 font-mono text-xs text-foreground leading-relaxed">
                  <div className="text-success-text">{"// Instant execution"}</div>
                  <div className="text-primary-text font-bold text-sm mt-1">print(&quot;Hello, World!&quot;)</div>
                </div>
              </div>
              <p className="text-xs text-foreground font-medium">
                Direct, clean, and reads just like conversational English.
              </p>
            </div>
          </div>

          {/* Interactive CodeCard Runner */}
          <CodeCard
            code={`print("Hello, World!")\nprint("Welcome to your first Python program!")`}
            caption="hello_world.py — Press 'Run Code' to execute in your browser"
            runnable={true}
            expectedOutput={`Hello, World!\nWelcome to your first Python program!\n`}
          />
        </div>

        {/* I/O & Streams Glossary */}
        <div className="rounded-2xl border border-primary-border bg-gradient-to-b from-primary-subtle to-transparent p-5 sm:p-6 space-y-4 shadow-xs">
          <div className="flex items-center gap-2 text-primary-text font-bold text-sm tracking-wide uppercase">
            <Zap size={16} /> I/O &amp; Streams Glossary: Core Terminal Architecture
          </div>
          <p className="text-sm text-muted-foreground leading-relaxed">
            Master the core architectural concepts governing standard I/O streams, terminal buffering, and runtime character formatting:
          </p>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 pt-1">
            {/* stdout */}
            <div className="rounded-xl border border-border bg-card p-4 space-y-1.5 shadow-xs hover:border-primary-border transition-all">
              <div className="flex items-center justify-between">
                <span className="font-bold text-sm text-foreground font-mono text-primary-text">sys.stdout</span>
                <Badge tone="primary" className="text-3xs">Display Stream</Badge>
              </div>
              <p className="text-sm text-foreground leading-relaxed">
                The standard output channel that Python connects to your terminal screen. When you call {renderCodePills("`print()`")}, your text travels along this stream directly to the user.
              </p>
            </div>

            {/* stderr */}
            <div className="rounded-xl border border-border bg-card p-4 space-y-1.5 shadow-xs hover:border-warning-border transition-all">
              <div className="flex items-center justify-between">
                <span className="font-bold text-sm text-foreground font-mono text-warning-text">sys.stderr</span>
                <Badge tone="warn" className="text-3xs">Error Stream</Badge>
              </div>
              <p className="text-sm text-foreground leading-relaxed">
                A separate channel dedicated to error messages, warnings, and diagnostic alerts. In production systems like Docker or Kubernetes, monitoring tools watch {renderCodePills("`stderr`")} to spot crashes immediately.
              </p>
            </div>

            {/* Stream Buffering */}
            <div className="rounded-xl border border-border bg-card p-4 space-y-1.5 shadow-xs hover:border-highlight-border transition-all">
              <div className="flex items-center justify-between">
                <span className="font-bold text-sm text-foreground font-mono text-highlight-text">Stream Buffering</span>
                <Badge tone="neutral" className="text-3xs">RAM Queue</Badge>
              </div>
              <p className="text-sm text-foreground leading-relaxed">
                Operating systems group characters in temporary memory (the buffer) and only push them to the screen once a newline ({renderCodePills("`\\n`")}) arrives. This makes terminal rendering fast and smooth.
              </p>
            </div>

            {/* Escape Sequence */}
            <div className="rounded-xl border border-border bg-card p-4 space-y-1.5 shadow-xs hover:border-success-border transition-all">
              <div className="flex items-center justify-between">
                <span className="font-bold text-sm text-foreground font-mono text-success-text">Escape Sequence</span>
                <Badge tone="good" className="text-3xs">Special Character</Badge>
              </div>
              <p className="text-sm text-foreground leading-relaxed">
                Special character combinations starting with a backslash ({renderCodePills("`\\`")}). For example, {renderCodePills("`\\n`")} starts a brand new line and {renderCodePills("`\\t`")} inserts a tab alignment space.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* -------------------------------------------------------------
          02 / INTERACTIVE SYNTAX ANATOMY EXPLORER
      ------------------------------------------------------------- */}
      <section id="syntax-explorer" className="space-y-6 scroll-mt-28">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-primary-text">
          <Sliders size={14} />
          <span>02 / Syntax Anatomy</span>
        </div>

        <div className="rounded-3xl border border-border bg-card p-6 sm:p-8 space-y-6 shadow-xs">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xl font-bold text-foreground">
                Interactive Syntax Inspector: Anatomy of a print() Statement
              </h3>
              <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-primary-subtle text-primary-text border border-primary-border">
                Click any token below to inspect!
              </span>
            </div>
            <p className="text-sm text-muted-foreground">
              Every token in a Python statement has a specific role. Click each part of the code below to see what it does, why it matters, and common pitfalls to avoid:
            </p>
          </div>

          {/* Interactive Code Banner */}
          <div
            role="group"
            aria-label="Parts of the print statement: select one to inspect"
            className="rounded-2xl border border-border bg-muted p-4 sm:p-6 flex flex-wrap items-center justify-center gap-2 sm:gap-3 text-sm sm:text-base font-mono"
          >
            <button
              type="button"
              aria-pressed={activeToken === "command"}
              onClick={() => setActiveToken("command")}
              className={`px-3 py-1.5 rounded-xl transition-all cursor-pointer ${focusRing} ${
                activeToken === "command"
                  ? "bg-primary text-primary-foreground ring-4 ring-primary-border scale-105 shadow-md font-bold"
                  : "bg-card text-primary-text hover:bg-card border border-border"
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
                  ? "bg-warning text-warning-foreground ring-4 ring-warning-border scale-105 shadow-md font-bold"
                  : "bg-card text-warning-text hover:bg-card border border-border"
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
                  ? "bg-success text-success-foreground ring-4 ring-success-border scale-105 shadow-md font-bold"
                  : "bg-card text-success-text hover:bg-card border border-border"
              }`}
            >
              &quot;Hello, World!&quot;
            </button>
            <span className="text-muted-foreground font-bold">,</span>
            <button
              type="button"
              aria-pressed={activeToken === "sep"}
              onClick={() => setActiveToken("sep")}
              className={`px-3 py-1.5 rounded-xl transition-all cursor-pointer ${focusRing} ${
                activeToken === "sep"
                  ? "bg-primary text-primary-foreground ring-4 ring-primary-border scale-105 shadow-md font-bold"
                  : "bg-card text-primary-text hover:bg-card border border-border"
              }`}
            >
              sep=&quot; &quot;
            </button>
            <span className="text-muted-foreground font-bold">,</span>
            <button
              type="button"
              aria-pressed={activeToken === "end"}
              onClick={() => setActiveToken("end")}
              className={`px-3 py-1.5 rounded-xl transition-all cursor-pointer ${focusRing} ${
                activeToken === "end"
                  ? "bg-highlight text-highlight-foreground ring-4 ring-highlight-border scale-105 shadow-md font-bold"
                  : "bg-card text-highlight-text hover:bg-card border border-border"
              }`}
            >
              end=&quot;\n&quot;
            </button>
            <button
              type="button"
              aria-pressed={activeToken === "parens"}
              onClick={() => setActiveToken("parens")}
              className={`px-2.5 py-1.5 rounded-xl transition-all cursor-pointer ${focusRing} ${
                activeToken === "parens"
                  ? "bg-warning text-warning-foreground ring-4 ring-warning-border scale-105 shadow-md font-bold"
                  : "bg-card text-warning-text hover:bg-card border border-border"
              }`}
            >
              )
            </button>
          </div>

          {/* Active Token Deep-Dive Card */}
          <div className="rounded-2xl border border-border bg-muted p-5 sm:p-6 space-y-4">
            {activeToken === "command" && (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border-subtle pb-3">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-sm font-bold text-primary-text bg-primary-subtle px-2 py-0.5 rounded border border-primary-border">print</span>
                    <span className="text-sm font-bold text-foreground">
                      is the <strong className="text-primary-text font-bold">built-in command</strong> (Built-in Function)
                    </span>
                  </div>
                  <Badge tone="primary" className="text-xs font-mono">Action / Function</Badge>
                </div>
                <p className="text-sm text-foreground leading-relaxed">
                  In Python 3, {renderCodePills("`print()`")} is a built-in callable function provided by the standard runtime. It serializes whatever arguments you pass and delivers them directly to the console standard output stream.
                </p>
                <div className="rounded-xl border border-danger-border bg-danger-subtle p-3 text-xs text-foreground flex items-start gap-2">
                  <AlertTriangle size={15} className="text-danger-text shrink-0 mt-0.5" />
                  <span>
                    <strong>Common Pitfall:</strong> Capitalizing {renderCodePills("`Print()`")} with an uppercase &ldquo;P&rdquo;. Python identifiers are strictly case-sensitive, so Python will report {renderCodePills("`NameError: name 'Print' is not defined`")}.
                  </span>
                </div>
              </div>
            )}

            {activeToken === "parens" && (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border-subtle pb-3">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-sm font-bold text-warning-text bg-warning-subtle px-2 py-0.5 rounded border border-warning-border">( ... )</span>
                    <span className="text-sm font-bold text-foreground">
                      is the <strong className="text-warning-text font-bold">parentheses</strong> (Invocation Envelope)
                    </span>
                  </div>
                  <Badge tone="warn" className="text-xs font-mono">Container / Call</Badge>
                </div>
                <p className="text-sm text-foreground leading-relaxed">
                  Parentheses tell Python to actually <strong>execute</strong> the function and hold all arguments you want Python to act upon. Without parentheses, Python simply refers to the function object itself without running it.
                </p>
                <div className="rounded-xl border border-danger-border bg-danger-subtle p-3 text-xs text-foreground flex items-start gap-2">
                  <AlertTriangle size={15} className="text-danger-text shrink-0 mt-0.5" />
                  <span>
                    <strong>Common Pitfall:</strong> Forgetting the closing parenthesis {renderCodePills("`print(\"Hello\"`")}, which triggers {renderCodePills("`SyntaxError: '(' was never closed`")}.
                  </span>
                </div>
              </div>
            )}

            {activeToken === "string" && (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border-subtle pb-3">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-sm font-bold text-success-text bg-success-subtle px-2 py-0.5 rounded border border-success-border">&quot;Hello, World!&quot;</span>
                    <span className="text-sm font-bold text-foreground">
                      is the <strong className="text-success-text font-bold">string literal</strong> (Text Data)
                    </span>
                  </div>
                  <Badge tone="good" className="text-xs font-mono">Data / Literal</Badge>
                </div>
                <p className="text-sm text-foreground leading-relaxed">
                  Text enclosed inside matching quotation marks (single or double). In Python, sequences of characters are called <strong>strings</strong> (type {renderCodePills("`str`")}). Anything inside quotes is treated as pure text data.
                </p>
                <div className="rounded-xl border border-danger-border bg-danger-subtle p-3 text-xs text-foreground flex items-start gap-2">
                  <AlertTriangle size={15} className="text-danger-text shrink-0 mt-0.5" />
                  <span>
                    <strong>Common Pitfall:</strong> Forgetting quotes like {renderCodePills("`print(Hello)`")}. Python treats {renderCodePills("`Hello`")} as an uninitialized variable name and throws {renderCodePills("`NameError: name 'Hello' is not defined`")}.
                  </span>
                </div>
              </div>
            )}

            {activeToken === "sep" && (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border-subtle pb-3">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-sm font-bold text-primary-text bg-primary-subtle px-2 py-0.5 rounded border border-primary-border">sep=&quot; &quot;</span>
                    <span className="text-sm font-bold text-foreground">
                      is the <strong className="text-primary-text font-bold">argument separator</strong> (Keyword Parameter)
                    </span>
                  </div>
                  <Badge tone="primary" className="text-xs font-mono">Format Parameter</Badge>
                </div>
                <p className="text-sm text-foreground leading-relaxed">
                  Controls the delimiter inserted between multiple comma-separated arguments. By default, it is a single space ({renderCodePills("`sep=\" \"`")}). You can set it to anything, such as {renderCodePills("`sep=\"-\"`")} for dates or {renderCodePills("`sep=\",\"`")} for CSV streams.
                </p>
                <div className="rounded-xl border border-danger-border bg-danger-subtle p-3 text-xs text-foreground flex items-start gap-2">
                  <AlertTriangle size={15} className="text-danger-text shrink-0 mt-0.5" />
                  <span>
                    <strong>Common Pitfall:</strong> Forgetting quotes around the separator string {renderCodePills("`sep=-`")}. You must always wrap separator characters in quotes like {renderCodePills("`sep=\"-\"`")}.
                  </span>
                </div>
              </div>
            )}

            {activeToken === "end" && (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border-subtle pb-3">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-sm font-bold text-highlight-text bg-highlight-subtle px-2 py-0.5 rounded border border-highlight-border">end=&quot;\n&quot;</span>
                    <span className="text-sm font-bold text-foreground">
                      is the <strong className="text-highlight-text font-bold">line terminator</strong> (Keyword Parameter)
                    </span>
                  </div>
                  <Badge tone="neutral" className="text-xs font-mono">Flow Parameter</Badge>
                </div>
                <p className="text-sm text-foreground leading-relaxed">
                  Specifies what character is appended after all items have been printed. By default, it appends a newline ({renderCodePills("`\"\\n\"`")}). Setting {renderCodePills("`end=\"\"`")} keeps the console cursor on the same line so subsequent output prints right beside it!
                </p>
                <div className="rounded-xl border border-danger-border bg-danger-subtle p-3 text-xs text-foreground flex items-start gap-2">
                  <AlertTriangle size={15} className="text-danger-text shrink-0 mt-0.5" />
                  <span>
                    <strong>Common Pitfall:</strong> Using {renderCodePills("`end=\"\"`")} inside real-time loops without {renderCodePills("`flush=True`")}. Standard output is line-buffered, so text may remain hidden until a newline occurs.
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* 5 Summary Action Chips */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 sm:gap-3">
            {[
              { id: "command", label: "print", desc: "Built-in command", color: "text-primary-text border-primary bg-primary-subtle" },
              { id: "parens", label: "( ... )", desc: "Call envelope", color: "text-warning-text border-warning bg-warning-subtle" },
              { id: "string", label: '"Hello"', desc: "Text string literal", color: "text-success-text border-success bg-success-subtle" },
              { id: "sep", label: 'sep=" "', desc: "Item separator", color: "text-primary-text border-primary bg-primary-subtle" },
              { id: "end", label: 'end="\\n"', desc: "Line terminator", color: "text-highlight-text border-highlight bg-highlight-subtle" },
            ].map((chip) => (
              <button
                key={chip.id}
                type="button"
                aria-pressed={activeToken === chip.id}
                onClick={() => setActiveToken(chip.id as any)}
                className={`text-left rounded-xl p-2.5 sm:p-3 border transition-all cursor-pointer ${focusRing} ${
                  activeToken === chip.id ? chip.color + " shadow-xs font-bold" : "border-border bg-card hover:bg-muted text-foreground"
                }`}
              >
                <div className="text-xs font-mono font-bold truncate">{chip.label}</div>
                <div className="text-2xs text-muted-foreground mt-0.5 truncate">{chip.desc}</div>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* -------------------------------------------------------------
          03 / EXECUTION ARCHITECTURE: How CPython Runs print()
      ------------------------------------------------------------- */}
      <section id="architecture" className="space-y-6 scroll-mt-28">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-primary-text">
          <Server size={14} />
          <span>03 / Execution Architecture</span>
        </div>

        <div className="space-y-3">
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
            How Python Actually Executes print() Under the Hood
          </h2>
          <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
            When you type {renderCodePills("`print(\"Hello, World!\")`")} and press run, CPython coordinates a clean 4-stage pipeline from your text file down to the terminal display:
          </p>
        </div>

        {/* Architecture Insight Note */}
        <div className="rounded-2xl border border-info-border bg-info-subtle p-4 sm:p-5 flex items-start gap-3.5 shadow-xs">
          <Lightbulb className="text-info-text shrink-0 mt-0.5" size={18} />
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-info-text">
                Architecture Insight · Looking Ahead
              </span>
              <span className="text-3xs font-mono px-2 py-0.5 rounded-full bg-info-subtle text-info-text border border-info-border">
                Under the Hood Mechanics
              </span>
            </div>
            <p className="text-xs sm:text-sm text-foreground leading-relaxed">
              <strong>No worries if you don&apos;t memorize this right now;</strong> you can write thousands of lines of Python without having to know C internals. This architecture breakdown is here to satisfy your curiosity and give you confidence about what happens behind the scenes!
            </p>
          </div>
        </div>

        {/* Interactive 4-Stage Stepper Pipeline Card */}
        <div className="rounded-3xl border border-border bg-card p-6 sm:p-8 space-y-6 shadow-xs">
          {/* Header & Mode Switcher */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
            <div className="flex items-center gap-2">
              <span className="inline-flex h-2 w-2 rounded-full bg-primary animate-pulse" />
              <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground font-mono">
                CPython I/O Execution Pipeline
              </span>
            </div>

            {/* Color-Coded 4-Stage Mini Flow in Header */}
            <div className="flex items-center gap-1.5 text-xs font-mono bg-muted px-3 py-1.5 rounded-xl border border-border overflow-x-auto">
              <span className="text-primary-text font-bold flex items-center gap-1">
                <span className="h-1.5 w-1.5 rounded-full bg-primary" /> Source (.py)
              </span>
              <span className="text-muted-foreground font-bold">➔</span>
              <span className="text-highlight-text font-bold flex items-center gap-1">
                <span className="h-1.5 w-1.5 rounded-full bg-highlight" /> Bytecode (.pyc)
              </span>
              <span className="text-muted-foreground font-bold">➔</span>
              <span className="text-warning-text font-bold flex items-center gap-1">
                <span className="h-1.5 w-1.5 rounded-full bg-warning" /> CPython VM
              </span>
              <span className="text-muted-foreground font-bold">➔</span>
              <span className="text-success-text font-bold flex items-center gap-1">
                <span className="h-1.5 w-1.5 rounded-full bg-success" /> stdout &amp; Screen
              </span>
            </div>

            <div className="flex items-center gap-1.5 bg-muted p-1 rounded-xl border border-border text-xs">
              <button
                type="button"
                aria-pressed={cpythonMode === "stepper"}
                onClick={() => setCpythonMode("stepper")}
                className={`px-3 py-1.5 rounded-lg font-semibold transition-all cursor-pointer border ${focusRing} ${
                  cpythonMode === "stepper"
                    ? "bg-primary text-primary-foreground border-transparent shadow-xs font-bold"
                    : "border-border bg-card text-muted-foreground shadow-xs hover:text-foreground"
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
                    ? "bg-primary text-primary-foreground border-transparent shadow-xs font-bold"
                    : "border-border bg-card text-muted-foreground shadow-xs hover:text-foreground"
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
                {printExecutionStages.map((st) => {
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
                        <div className="text-2xs font-semibold uppercase tracking-wider text-muted-foreground font-mono">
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
                const cur = printExecutionStages[activeStage - 1];
                return (
                  <div className={`rounded-2xl border ${cur.cardStyle} p-5 sm:p-6 space-y-4 shadow-xs`}>
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border-subtle pb-3">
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
                          <p className="text-xs sm:text-sm text-muted-foreground mt-0.5">{cur.whatHappens}</p>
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
                        <span className="text-xs font-bold uppercase tracking-wider text-foreground flex items-center gap-1.5">
                          <Cpu size={13} className="text-primary-text" />
                          Internal CPython Mechanism:
                        </span>
                        <div className="rounded-xl border border-border bg-card p-4 text-xs sm:text-sm text-foreground leading-relaxed font-medium shadow-2xs">
                          {cur.internals}
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <span className="text-xs font-bold uppercase tracking-wider text-foreground flex items-center gap-1.5">
                          <Code size={13} className="text-primary-text" />
                          Data Transformation:
                        </span>
                        <div className="rounded-xl border border-border bg-muted p-4 font-mono text-xs space-y-2 overflow-x-auto shadow-2xs">
                          <div className="flex items-center gap-2">
                            <span className="text-2xs font-bold uppercase tracking-wider text-muted-foreground bg-border px-1.5 py-0.5 rounded">Input</span>
                            <span className="text-foreground font-medium">{cur.sampleInput}</span>
                          </div>
                          <div className="flex items-center gap-2 border-t border-border-subtle pt-1.5">
                            <span className="text-2xs font-bold uppercase tracking-wider text-primary-text bg-primary-subtle px-1.5 py-0.5 rounded">Output</span>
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
              {printExecutionStages.map((st, sIdx) => (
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
                          <p className="text-sm font-medium text-foreground mt-1">
                            {st.whatHappens}
                          </p>
                          <p className="text-xs sm:text-sm text-muted-foreground mt-0.5">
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

                  {sIdx < printExecutionStages.length - 1 && (
                    <div className="flex flex-col items-center py-1">
                      <div className="h-3 w-0.5 bg-border" />
                      <div className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-3 py-0.5 text-xs text-muted-foreground font-medium shadow-2xs">
                        <ArrowDown size={12} className={st.accentText} />
                        <span>
                          {sIdx === 0 && "Tokenizer verifies string boundaries and emits AST"}
                          {sIdx === 1 && "CPython compiler emits stack machine bytecode instructions"}
                          {sIdx === 2 && "PVM dispatches builtin_print in C and streams to stdout buffer"}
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
          04 / OUTPUT MATRIX: 5 Core Output Techniques
      ------------------------------------------------------------- */}
      <section id="matrix" className="space-y-6 scroll-mt-28">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-primary-text">
            <Layers size={14} />
            <span>04 / Output Matrix</span>
          </div>

          <div className="flex items-center gap-1.5 bg-muted p-1 rounded-xl border border-border text-xs">
            <button
              type="button"
              aria-pressed={matrixMode === "cards"}
              onClick={() => setMatrixMode("cards")}
              className={`px-3 py-1.5 rounded-lg font-semibold transition-all cursor-pointer border ${focusRing} ${
                matrixMode === "cards"
                  ? "bg-primary text-primary-foreground border-transparent shadow-xs font-bold"
                  : "border-border bg-card text-muted-foreground shadow-xs hover:text-foreground"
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
                  ? "bg-primary text-primary-foreground border-transparent shadow-xs font-bold"
                  : "border-border bg-card text-muted-foreground shadow-xs hover:text-foreground"
              }`}
            >
              Full Comparison Table
            </button>
          </div>
        </div>

        <div className="space-y-3">
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
            Formatting Console Output: 5 Key Approaches
          </h2>
          <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
            Python gives you multiple ways to format data for terminal display. Explore the 5 essential output techniques:
          </p>
        </div>

        {matrixMode === "cards" ? (
          <div className="rounded-2xl border border-border bg-card p-6 sm:p-8 space-y-6 shadow-xs">
            {/* Dimension Selection Pills */}
            <div className="flex items-center gap-2 overflow-x-auto [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden pb-1">
              {outputDimensions.map((dim, idx) => (
                <button
                  key={idx}
                  type="button"
                  aria-pressed={activeDimension === idx}
                  onClick={() => setActiveDimension(idx)}
                  className={`shrink-0 px-3.5 py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer border flex items-center gap-1.5 ${focusRing} ${
                    activeDimension === idx
                      ? dim.activeTabClass
                      : "bg-muted text-muted-foreground hover:text-foreground hover:bg-accent border-border"
                  }`}
                >
                  <span className={`h-1.5 w-1.5 rounded-full ${dim.dotClass}`} />
                  <span>{dim.title}</span>
                </button>
              ))}
            </div>

            {/* Active Dimension Battle Card */}
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
                <div>
                  <h3 className="text-lg sm:text-xl font-bold text-foreground flex items-center gap-2">
                    <span className={`h-2.5 w-2.5 rounded-full ${outputDimensions[activeDimension].dotClass}`} />
                    <span>{outputDimensions[activeDimension].title}</span>
                  </h3>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    {outputDimensions[activeDimension].question}
                  </p>
                </div>
                <span className={`text-xs font-mono px-2.5 py-1 rounded-full border ${outputDimensions[activeDimension].pillClass}`}>
                  {outputDimensions[activeDimension].tag}
                </span>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="rounded-2xl border border-border bg-muted p-5 space-y-3 flex flex-col justify-between">
                  <div className="space-y-2">
                    <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Mechanism &amp; Behavior</span>
                    <p className="text-sm text-foreground leading-relaxed font-medium">
                      {outputDimensions[activeDimension].description}
                    </p>
                  </div>
                  <div className="rounded-xl border border-border bg-card p-3 font-mono text-xs text-foreground">
                    <code className="text-primary-text font-bold">{outputDimensions[activeDimension].example}</code>
                  </div>
                </div>

                <div className={`rounded-2xl border ${outputDimensions[activeDimension].colorBorder} ${outputDimensions[activeDimension].colorBg} p-5 space-y-3 flex flex-col justify-between`}>
                  <div className="space-y-2">
                    <span className="text-xs font-bold uppercase tracking-wider text-foreground">Why It Matters &amp; Best Practice</span>
                    <p className="text-sm text-foreground leading-relaxed font-medium">
                      {outputDimensions[activeDimension].highlight}
                    </p>
                  </div>
                  <div className="text-xs text-foreground font-medium border-t border-border-subtle pt-2.5 flex items-center gap-1.5">
                    <CheckCircle2 size={13} className="shrink-0 text-primary-text" />
                    <span>Standard enterprise convention for robust console diagnostics</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="border-t border-border bg-muted -mx-6 -mb-6 sm:-mx-8 sm:-mb-8 px-6 sm:px-8 py-3.5 text-xs sm:text-sm text-foreground leading-relaxed rounded-b-3xl flex items-center gap-2">
              <Lightbulb className="text-info-text shrink-0" size={16} />
              <span>
                <strong>Key Takeaway:</strong> Start with comma separation and {renderCodePills("`sep`")}; as you build larger applications in later lessons, you&apos;ll combine these with modern f-strings!
              </span>
            </div>
          </div>
        ) : (
          /* Full Comparison Table */
          <div className="relative rounded-2xl border border-border bg-card shadow-xs overflow-hidden">
            <div className="border-b border-border bg-muted px-5 sm:px-6 py-4">
              <h3 className="font-bold text-foreground text-base">Comparison of Console Output Techniques</h3>
              <p className="text-xs sm:text-sm text-muted-foreground">Direct side-by-side technical trade-offs</p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead>
                  <tr className="border-b border-border bg-muted text-muted-foreground text-xs uppercase font-mono">
                    <th className="p-4">Technique</th>
                    <th className="p-4">Delimiter Behavior</th>
                    <th className="p-4">Type Handling</th>
                    <th className="p-4">Primary Use Case</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  <tr className="hover:bg-muted">
                    <td className="p-4 font-mono font-bold text-primary-text">print(a, b)</td>
                    <td className="p-4">Default single space</td>
                    <td className="p-4 text-success-text font-medium">Automatic str() conversion</td>
                    <td className="p-4 text-muted-foreground">Quick variable logging &amp; debugging</td>
                  </tr>
                  <tr className="hover:bg-muted">
                    <td className="p-4 font-mono font-bold text-primary-text">sep=&quot;...&quot;</td>
                    <td className="p-4">Custom string between items</td>
                    <td className="p-4 text-success-text font-medium">Automatic str() conversion</td>
                    <td className="p-4 text-muted-foreground">CSV streams, dates, file paths</td>
                  </tr>
                  <tr className="hover:bg-muted">
                    <td className="p-4 font-mono font-bold text-highlight-text">end=&quot;&quot;</td>
                    <td className="p-4">Overrides trailing newline</td>
                    <td className="p-4 text-muted-foreground">Keeps output cursor on same line</td>
                    <td className="p-4 text-muted-foreground">Live progress bars, CLI prompts</td>
                  </tr>
                  <tr className="hover:bg-muted">
                    <td className="p-4 font-mono font-bold text-warning-text">a + b</td>
                    <td className="p-4">Zero space (exact join)</td>
                    <td className="p-4 text-danger-text font-medium">Raises TypeError on numbers!</td>
                    <td className="p-4 text-muted-foreground">Joining pure string variables</td>
                  </tr>
                  <tr className="hover:bg-muted">
                    <td className="p-4 font-mono font-bold text-success-text">f&quot;&#123;a&#125; &#123;b&#125;&quot;</td>
                    <td className="p-4">Template string interpolation</td>
                    <td className="p-4 text-success-text font-medium">Evaluates expressions in braces</td>
                    <td className="p-4 text-muted-foreground">Production logs, reports &amp; UI text</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>

      {/* -------------------------------------------------------------
          05 / SYNTAX REFERENCE: Essential print() Techniques
      ------------------------------------------------------------- */}
      <section id="syntax-reference" className="space-y-6 scroll-mt-28">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-primary-text">
          <Terminal size={14} />
          <span>05 / Syntax Reference</span>
        </div>

        <div className="space-y-3">
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
            Essential print() Techniques &amp; Output Recipes
          </h2>
          <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
            Six essential console output recipes you can run right now to format terminal messages, prevent unwanted newlines, and handle escape characters:
          </p>
        </div>

        <div className="space-y-6">
          {/* Card 1: Comma Separation */}
          <div className="rounded-3xl border border-primary-border bg-card p-6 sm:p-7 space-y-4 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
              <div className="flex items-center gap-2 font-bold text-foreground text-sm sm:text-base">
                <span className="h-2 w-2 rounded-full bg-primary shrink-0" />
                <span>1. Multi-Argument Output with Automatic Space Separation</span>
              </div>
              <Badge tone="primary" className="text-3xs font-mono">Positional Args</Badge>
            </div>
            <p className="text-xs sm:text-sm text-foreground leading-relaxed">
              Passing multiple items separated by commas automatically prints each item with a single space delimiter. Non-string items (like numbers) convert automatically:
            </p>
            <CodeCard
              code={`# Comma-separated arguments with mixed types\nserver = "web-node-04"\nport = 8080\nactive = True\n\nprint("Server:", server, "Port:", port, "Running:", active)`}
              caption="Multi-item console logging without type conversion"
              runnable={true}
              expectedOutput={`Server: web-node-04 Port: 8080 Running: True\n`}
            />
          </div>

          {/* Card 2: Custom sep */}
          <div className="rounded-3xl border border-primary-border bg-card p-6 sm:p-7 space-y-4 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
              <div className="flex items-center gap-2 font-bold text-foreground text-sm sm:text-base">
                <span className="h-2 w-2 rounded-full bg-primary shrink-0" />
                <span>2. Customizing Argument Delimiters with sep</span>
              </div>
              <Badge tone="primary" className="text-3xs font-mono">sep Parameter</Badge>
            </div>
            <p className="text-xs sm:text-sm text-foreground leading-relaxed">
              Use {renderCodePills("`sep`")} to format dates, email addresses, or CSV table rows without tedious string concatenation:
            </p>
            <CodeCard
              code={`# Custom separators for structured data\nprint("2026", "09", "27", sep="-")\nprint("user", "company", "org", sep="@")\nprint("ALERT", "CPU 94% Usage", "Cluster US-East", sep=" | ")`}
              caption="Formatting dates, tags, and pipe-delimited log rows"
              runnable={true}
              expectedOutput={`2026-09-27\nuser@company@org\nALERT | CPU 94% Usage | Cluster US-East\n`}
            />
          </div>

          {/* Card 3: end parameter */}
          <div className="rounded-3xl border border-highlight-border bg-card p-6 sm:p-7 space-y-4 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
              <div className="flex items-center gap-2 font-bold text-foreground text-sm sm:text-base">
                <span className="h-2 w-2 rounded-full bg-highlight shrink-0" />
                <span>3. Controlling Line Endings &amp; Inline Chaining with end</span>
              </div>
              <Badge tone="neutral" className="text-3xs font-mono">end Parameter</Badge>
            </div>
            <p className="text-xs sm:text-sm text-foreground leading-relaxed">
              Override the trailing newline character with {renderCodePills("`end=\"\"`")} to keep subsequent print calls on the exact same line:
            </p>
            <CodeCard
              code={`# Chaining progress steps on a single line\nprint("Step 1: Authenticating", end=" -> ")\nprint("Step 2: Syncing database", end=" -> ")\nprint("SUCCESS!")`}
              caption="Chained step monitoring on a single console line"
              runnable={true}
              expectedOutput={`Step 1: Authenticating -> Step 2: Syncing database -> SUCCESS!\n`}
            />
          </div>

          {/* Card 4: Escapes & Raw Strings */}
          <div className="rounded-3xl border border-warning-border bg-card p-6 sm:p-7 space-y-4 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
              <div className="flex items-center gap-2 font-bold text-foreground text-sm sm:text-base">
                <span className="h-2 w-2 rounded-full bg-warning shrink-0" />
                <span>4. Escape Sequences (\\n, \\t) &amp; Raw Strings (r&quot;...&quot;)</span>
              </div>
              <Badge tone="warn" className="text-3xs font-mono">Escapes &amp; Raw Strings</Badge>
            </div>
            <p className="text-xs sm:text-sm text-foreground leading-relaxed">
              Use {renderCodePills("`\\n`")} for newlines and {renderCodePills("`\\t`")} for tabs. Prefix strings with {renderCodePills("`r`")} to treat backslashes as literal characters (ideal for Windows file paths):
            </p>
            <CodeCard
              code={`# Multi-line formatting and raw file paths\nprint("SYSTEM METRICS:\\n\\tCPU:\\t14%\\n\\tRAM:\\t42%")\n\n# Raw string ignores backslash escape sequences\nprint(r"C:\\Users\\Mahadi\\Documents\\project\\data.txt")`}
              caption="Tabbed alignment and raw string path handling"
              runnable={true}
              expectedOutput={`SYSTEM METRICS:\n\tCPU:\t14%\n\tRAM:\t42%\nC:\\Users\\Mahadi\\Documents\\project\\data.txt\n`}
            />
          </div>

          {/* Card 5: Real-time flush */}
          <div className="rounded-3xl border border-success-border bg-card p-6 sm:p-7 space-y-4 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
              <div className="flex items-center gap-2 font-bold text-foreground text-sm sm:text-base">
                <span className="h-2 w-2 rounded-full bg-success shrink-0" />
                <span>5. Real-Time Stream Flushing with flush=True</span>
              </div>
              <Badge tone="good" className="text-3xs font-mono">flush Parameter</Badge>
            </div>
            <p className="text-xs sm:text-sm text-foreground leading-relaxed">
              Because terminals are line-buffered, printing without a newline may leave text stuck in memory. Passing {renderCodePills("`flush=True`")} forces immediate screen rendering:
            </p>
            <CodeCard
              code={`# Live stream progress indicator\nimport time\n\nprint("Downloading asset: [", end="", flush=True)\nfor _ in range(5):\n    time.sleep(0.05)\n    print("=", end="", flush=True)\nprint("] 100% Complete!", flush=True)`}
              caption="Immediate stream flush for animated console indicators"
              runnable={true}
              expectedOutput={`Downloading asset: [=====] 100% Complete!\n`}
            />
          </div>

          {/* Card 6: sys.stderr */}
          <div className="rounded-3xl border border-border bg-card p-6 sm:p-7 space-y-4 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
              <div className="flex items-center gap-2 font-bold text-foreground text-sm sm:text-base">
                <span className="h-2 w-2 rounded-full bg-danger shrink-0" />
                <span>6. Directing Error Output to Standard Error (file=sys.stderr)</span>
              </div>
              <Badge tone="neutral" className="text-3xs font-mono">sys.stderr</Badge>
            </div>
            <p className="text-xs sm:text-sm text-foreground leading-relaxed">
              In enterprise scripts, diagnostic errors are routed to {renderCodePills("`file=sys.stderr`")} so cloud monitors capture alerts without polluting regular program output:
            </p>
            <CodeCard
              code={`import sys\n\n# Standard data output to stdout\nprint("User authentication record processed successfully.")\n\n# Critical alert routed to stderr\nprint("CRITICAL: Redis cache replica timed out!", file=sys.stderr)`}
              caption="Isolating error telemetry to file=sys.stderr"
              runnable={true}
              expectedOutput={`User authentication record processed successfully.\nCRITICAL: Redis cache replica timed out!\n`}
            />
          </div>
        </div>
      </section>

      {/* -------------------------------------------------------------
          06 / WORKED EXAMPLES: 3 Sequential Walkthroughs
      ------------------------------------------------------------- */}
      <section id="examples" className="space-y-6 scroll-mt-28">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-primary-text">
          <BookOpen size={14} />
          <span>06 / Hands-on Examples</span>
        </div>

        <div className="space-y-3">
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
            Worked Hands-on Walkthroughs
          </h2>
          <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
            Progress step-by-step through all three hands-on implementations, from fundamental status banners to retail receipt generators and real-time CLI progress monitors:
          </p>
        </div>

        <div className="space-y-8">
          {workedExamples.map((ex: any, idx: number) => {
            const parsed = parseTierHeading(ex.title);
            const meta = [
              { label: "Walkthrough 01", sub: "Foundation", tag: "System Banner" },
              { label: "Walkthrough 02", sub: "Building Up", tag: "Receipt Generator" },
              { label: "Walkthrough 03", sub: "Mastery", tag: "CLI Progress" },
            ][idx] || { label: `Walkthrough 0${idx + 1}`, sub: "Practice", tag: "Practice" };

            return (
              <div
                key={idx}
                className="rounded-3xl border border-border bg-card p-6 sm:p-8 space-y-6 shadow-xs"
              >
                {/* Header */}
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-primary-subtle text-primary-text border border-primary-border">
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

                {/* Problem Statement Card */}
                {ex.problem ? (
                  <div className="rounded-2xl border border-border bg-muted p-4 sm:p-5 space-y-2">
                    <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                      <HelpCircle size={14} className="text-primary-text" /> Problem Scenario
                    </span>
                    <p className="text-sm text-foreground leading-relaxed">
                      {ex.problem}
                    </p>
                  </div>
                ) : null}

                {/* Code Solution with Copy Helper */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs text-muted-foreground">
                    <span className="font-bold uppercase tracking-wider flex items-center gap-1.5">
                      <Code2 size={14} className="text-success-text" /> Executable Solution
                    </span>
                    <button
                      type="button"
                      aria-label="Copy code to clipboard"
                      aria-live="polite"
                      onClick={() => handleCopy(ex.solution || ex.code, `ex-${idx}`)}
                      className={`inline-flex items-center gap-1 rounded-md border border-border bg-card px-2 py-1 text-2xs font-medium hover:bg-muted transition-colors ${focusRing}`}
                    >
                      {copiedSnippet === `ex-${idx}` ? (
                        <>
                          <Check size={12} className="text-success-text" />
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

                {/* Step-by-Step Explanation */}
                {ex.explanation ? (
                  <div className="rounded-2xl border border-border bg-card p-5 space-y-3">
                    <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                      <Zap size={14} className="text-primary-text" /> Step-by-Step Explanation
                    </span>
                    <div className="text-sm text-foreground leading-relaxed space-y-3">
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
          07 / TRAPS TO AVOID: 7 Common Pitfalls
      ------------------------------------------------------------- */}
      <section id="pitfalls" className="space-y-6 scroll-mt-28">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-primary-text">
          <Bug size={14} />
          <span>07 / Traps to Avoid</span>
        </div>

        <div className="space-y-3">
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
            Common Traps &amp; How to Avoid Them
          </h2>
          <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
            Every developer encounters these exact syntax pitfalls when learning print(). Study the mistakes and clean fixes below:
          </p>
        </div>

        <div className="space-y-6">
          {pitfalls.map((pit: any, idx: number) => {
            const parsed = parseTierHeading(pit.name);

            return (
              <div
                key={idx}
                className="rounded-3xl border border-border bg-card p-6 sm:p-8 space-y-6 shadow-xs"
              >
                {/* Pitfall Title */}
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
                  <div className="flex items-center gap-2">
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-danger-subtle text-danger-text text-xs font-bold font-mono">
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
                  <div className="rounded-2xl border border-danger-border bg-danger-subtle p-4 sm:p-5 space-y-3">
                    <div className="flex items-center justify-between text-danger-text text-xs font-bold uppercase tracking-wider">
                      <span className="flex items-center gap-1.5"><XCircle size={14} /> The Bug (Avoid)</span>
                      <span className="text-2xs font-mono">Buggy Code</span>
                    </div>
                    <div className="rounded-xl border border-danger-border bg-card p-3 font-mono text-xs text-danger-text leading-relaxed overflow-x-auto min-h-[52px]">
                      <code className="whitespace-pre-wrap break-words">{pit.buggy_code}</code>
                    </div>
                    {pit.error_behavior ? (
                      <div className="space-y-1">
                        <span className="text-2xs font-bold uppercase tracking-wider text-muted-foreground">What Happens:</span>
                        <div className="rounded-lg border border-border bg-muted px-3 py-2 font-mono text-xs text-foreground leading-relaxed overflow-x-auto">
                          <span className="break-words">{renderCodePills(pit.error_behavior)}</span>
                        </div>
                      </div>
                    ) : null}
                  </div>

                  {/* Right: The Solution */}
                  <div className="rounded-2xl border border-success-border bg-success-subtle p-4 sm:p-5 space-y-3">
                    <div className="flex items-center justify-between text-success-text text-xs font-bold uppercase tracking-wider">
                      <span className="flex items-center gap-1.5"><CheckCircle2 size={14} /> The Clean Fix</span>
                      <span className="text-2xs font-mono">Corrected Code</span>
                    </div>
                    <div className="rounded-xl border border-success-border bg-card p-3 font-mono text-xs text-success-text leading-relaxed overflow-x-auto min-h-[52px]">
                      <code className="whitespace-pre-wrap break-words">{pit.how_to_fix}</code>
                    </div>
                    <div className="space-y-1">
                      <span className="text-2xs font-bold uppercase tracking-wider text-muted-foreground">Recommended Practice:</span>
                      <div className="rounded-lg border border-border bg-muted px-3 py-2 text-xs text-foreground leading-relaxed">
                        <span>Follow Python 3 standards and prefer comma arguments or f-strings over raw concatenation.</span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Why it happens */}
                {pit.why_it_happens ? (
                  <div className="rounded-2xl border border-border bg-muted p-4 sm:p-5 space-y-1.5">
                    <span className="text-xs font-bold uppercase tracking-wider text-primary-text flex items-center gap-1.5">
                      <Zap size={13} /> Why It Happens
                    </span>
                    <p className="text-xs sm:text-sm text-foreground leading-relaxed">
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
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-primary-text">
            <Server size={14} />
            <span>08 / Real-World Systems</span>
          </div>

          <div className="flex items-center gap-1.5 bg-muted p-1 rounded-xl border border-border text-xs overflow-x-auto">
            <button
              type="button"
              aria-pressed={systemFilter === "all"}
              onClick={() => setSystemFilter("all")}
              className={`px-3 py-1.5 rounded-lg font-semibold transition-all cursor-pointer border ${focusRing} ${
                systemFilter === "all"
                  ? "bg-primary text-primary-foreground border-transparent shadow-xs font-bold"
                  : "border-border bg-card text-muted-foreground shadow-xs hover:text-foreground"
              }`}
            >
              All Systems ({realWorld.length})
            </button>
            {realWorld.map((rw: any, idx: number) => {
              const shortLabels = ["DevOps Probe", "API Logger", "ETL Batch", "FinTech Audit"];
              const isSelected = systemFilter === idx;
              return (
                <button
                  key={idx}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => setSystemFilter(idx)}
                  className={`px-3 py-1.5 rounded-lg font-semibold transition-all cursor-pointer border whitespace-nowrap ${focusRing} ${
                    isSelected
                      ? "bg-primary text-primary-foreground border-transparent shadow-xs font-bold"
                      : "border-border bg-card text-muted-foreground shadow-xs hover:text-foreground"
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
          <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
            See how enterprise DevOps probes, API microservice loggers, and ETL pipelines utilize standard stream formatting in production:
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
                  className="rounded-3xl border border-border bg-card p-6 sm:p-8 space-y-6 shadow-xs"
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
                    <div className="rounded-2xl border border-border bg-muted p-4 sm:p-5 space-y-2">
                      <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                        <Globe size={14} className="text-primary-text" /> Organization Context
                      </span>
                      <p className="text-xs sm:text-sm text-foreground leading-relaxed">
                        {rw.company_context}
                      </p>
                    </div>

                    <div className="rounded-2xl border border-primary-border bg-primary-subtle p-4 sm:p-5 space-y-2">
                      <span className="text-xs font-bold uppercase tracking-wider text-primary-text flex items-center gap-1.5">
                        <Zap size={14} /> Why Python Works Here
                      </span>
                      <p className="text-xs sm:text-sm text-foreground leading-relaxed">
                        {rw.explanation}
                      </p>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs text-muted-foreground">
                      <span className="font-bold uppercase tracking-wider flex items-center gap-1.5">
                        <Code2 size={14} className="text-success-text" /> Production Code Wrapper
                      </span>
                      <button
                        type="button"
                        aria-label="Copy code to clipboard"
                        aria-live="polite"
                        onClick={() => handleCopy(rw.code, `rw-${actualIdx}`)}
                        className={`inline-flex items-center gap-1 rounded-md border border-border bg-card px-2 py-1 text-2xs font-medium hover:bg-muted transition-colors ${focusRing}`}
                      >
                        {copiedSnippet === `rw-${actualIdx}` ? (
                          <>
                            <Check size={12} className="text-success-text" />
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
          09 / INDUSTRY CASE STUDY: Netflix
      ------------------------------------------------------------- */}
      {caseStudy ? (
        <section id="case-study" className="rounded-3xl border border-border bg-card p-6 sm:p-10 space-y-6 shadow-xs scroll-mt-28">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-2xl bg-primary-subtle flex items-center justify-center text-primary-text font-bold text-lg">
                N
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
                    Industry Case Study: How Netflix Uses Python Output Streams
                  </h2>
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-info-subtle text-info-text border border-info-border">
                    <Lightbulb size={12} className="text-info-text shrink-0" /> Good to Know · Production Preview
                  </span>
                </div>
                <p className="text-xs sm:text-muted-foreground mt-0.5">
                  Standard stream separation (stdout vs stderr) across tens of thousands of Titus containers
                </p>
              </div>
            </div>
            <Badge tone="neutral" className="text-xs font-mono">
              Netflix Titus Infrastructure
            </Badge>
          </div>

          <div className="rounded-2xl border border-primary-border bg-gradient-to-r from-primary-subtle via-card to-card p-5 sm:p-6 shadow-xs">
            <span className="text-xs font-bold uppercase tracking-widest text-primary-text">
              The Guiding Engineering Rule
            </span>
            <p className="mt-1 text-lg sm:text-xl font-bold text-foreground italic">
              &ldquo;Clean stdout for telemetry metrics, isolated stderr for automated alerts.&rdquo;
            </p>
            <p className="mt-2 text-xs sm:text-sm text-muted-foreground">
              During container bootstrapping, Titus parses stdout for health readiness while routing stderr directly to alerting gateways like PagerDuty.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="rounded-2xl border border-border bg-muted p-5 space-y-2">
              <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                Operational Scale
              </span>
              <p className="text-xs sm:text-sm text-foreground leading-relaxed font-medium">
                {caseStudy.scale}
              </p>
            </div>

            <div className="rounded-2xl border border-border bg-muted p-5 space-y-2">
              <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                Architecture Pattern
              </span>
              <p className="text-xs sm:text-sm text-foreground leading-relaxed">
                Consistent message prefixes (e.g. {renderCodePills("`TITUS_INIT`")}) allow centralized log processors to ingest structured metrics in real-time.
              </p>
            </div>
          </div>

          {caseStudy.code_pattern ? (
            <div className="space-y-2">
              <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                <Code2 size={14} className="text-success-text" /> High-Level Orchestration Pattern
              </span>
              <CodeCard
                code={caseStudy.code_pattern}
                caption="Netflix Titus bootstrap container wrapper"
                runnable={true}
                expectedOutput="TITUS_INIT: Bootstrapping application video-metadata-service-v3\nTITUS_NET: Binding to port: 8080\nTITUS_WARN: Debug mode is active in container environment!\nTITUS_READY: Container initialization complete.\n"
              />
            </div>
          ) : null}

          {caseStudy.key_takeaways?.length ? (
            <div className="space-y-3 pt-2">
              <span className="text-xs font-bold uppercase tracking-wider text-primary-text">
                Core Architectural Lessons from Netflix
              </span>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {caseStudy.key_takeaways.map((takeaway: string, idx: number) => (
                  <div
                    key={idx}
                    className="rounded-xl border border-border bg-card p-4 space-y-2 shadow-xs flex flex-col justify-between"
                  >
                    <div className="flex items-center gap-2">
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary-subtle text-primary-text text-xs font-bold">
                        {idx + 1}
                      </span>
                      <span className="text-xs sm:text-sm font-bold text-foreground">
                        {idx === 0 ? "Stream Separation" : idx === 1 ? "Immediate Flush" : "Structured Prefixes"}
                      </span>
                    </div>
                    <p className="text-xs sm:text-sm text-foreground leading-relaxed">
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
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-primary-text">
            <Code2 size={14} />
            <span>Guided Hands-on Labs</span>
          </div>

          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
                Step-by-Step Guided Coding Labs
              </h2>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-success-border bg-success-subtle px-3 py-1 text-xs font-semibold text-success-text">
                <Sparkles size={12} />
                3 Structured Challenges
              </span>
            </div>
            <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
              Work through these guided challenges to reinforce your formatting skills. Follow the instructions, use hints if you get stuck, and compare your solution with the reference code:
            </p>
          </div>

          <div className="space-y-8">
            {guidedExercises.map((ex: any, idx: number) => {
              const isSolutionRevealed = Boolean(revealedExerciseSolutions[idx]);
              const areHintsRevealed = Boolean(revealedHints[idx]);
              const tierBadge =
                idx === 0
                  ? { label: "Level 1 (Foundation)", dot: "bg-success", text: "text-success-text", border: "border-success-border", bg: "bg-success-subtle" }
                  : idx === 1
                  ? { label: "Level 2 (Building Up)", dot: "bg-warning", text: "text-warning-text", border: "border-warning-border", bg: "bg-warning-subtle" }
                  : { label: "Level 3 (Mastery Lab)", dot: "bg-danger", text: "text-danger-text", border: "border-danger-border", bg: "bg-danger-subtle" };

              return (
                <div
                  key={idx}
                  className="rounded-3xl border border-border bg-card p-6 sm:p-8 space-y-6 shadow-xs"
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
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-muted text-muted-foreground border border-border">
                            {ex.type}
                          </span>
                        ) : null}
                      </div>
                      <h3 className="text-lg sm:text-xl font-bold text-foreground">
                        {ex.title}
                      </h3>
                    </div>
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-primary-subtle text-primary-text border border-primary-border">
                      <Clock size={12} /> ~{ex.estimated_time_minutes || 10} min practice
                    </span>
                  </div>

                  {/* Instructions */}
                  <div className="rounded-2xl border border-border bg-muted p-4 sm:p-5 space-y-2">
                    <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                      <HelpCircle size={14} className="text-primary-text" /> Instructions &amp; Goal
                    </span>
                    <p className="text-sm text-foreground leading-relaxed font-medium">
                      {ex.instructions}
                    </p>
                  </div>

                  {/* Expandable Hints */}
                  {ex.hints?.length ? (
                    <div className="space-y-2">
                      <button
                        type="button"
                        aria-expanded={areHintsRevealed}
                        aria-controls={`fp-hints-${idx}`}
                        onClick={() => toggleHint(idx)}
                        className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border border-warning-border bg-warning-subtle text-xs font-semibold text-warning-text hover:bg-warning-subtle transition-all cursor-pointer ${focusRing}`}
                      >
                        <Lightbulb size={13} className="text-warning-text" />
                        <span>
                          {areHintsRevealed ? "Hide Hints" : `Need a hint? (${ex.hints.length} available)`}
                        </span>
                      </button>

                      {areHintsRevealed && (
                        <div
                          id={`fp-hints-${idx}`}
                          className="rounded-2xl border border-warning-border bg-warning-subtle p-4 space-y-2 text-xs sm:text-sm"
                        >
                          <span className="text-xs font-bold uppercase tracking-wider text-warning-text">
                            Helpful Clues:
                          </span>
                          <ul className="space-y-1.5 list-disc pl-5 text-foreground">
                            {ex.hints.map((hint: string, hIdx: number) => (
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
                    <div className="flex items-center justify-between text-xs text-muted-foreground">
                      <span className="font-bold uppercase tracking-wider flex items-center gap-1.5">
                        <Terminal size={14} className="text-primary-text" /> Interactive Workspace
                      </span>
                      <span className="text-2xs text-muted-foreground">Edit &amp; click &ldquo;Run Code&rdquo; to test</span>
                    </div>
                    <CodeCard
                      code={ex.starter_code}
                      caption={`${ex.title.toLowerCase().replace(/[^a-z0-9]+/g, "_")}.py`}
                      runnable={true}
                    />
                  </div>

                  {/* Model Solution Toggle */}
                  {ex.solution ? (
                    <div className="space-y-3 pt-1 border-t border-border-subtle">
                      <div className="flex items-center justify-between">
                        <button
                          type="button"
                          aria-expanded={isSolutionRevealed}
                          aria-controls={`fp-sol-${idx}`}
                          onClick={() => toggleExerciseSolution(idx)}
                          className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl border border-border bg-muted hover:bg-card text-xs font-semibold text-foreground transition-all cursor-pointer ${focusRing}`}
                        >
                          {isSolutionRevealed ? (
                            <>
                              <EyeOff size={13} className="text-muted-foreground" />
                              <span>Hide Reference Solution</span>
                            </>
                          ) : (
                            <>
                              <Eye size={13} className="text-primary-text" />
                              <span>Reveal Reference Solution</span>
                            </>
                          )}
                        </button>
                        {isSolutionRevealed && (
                          <span className="text-2xs text-muted-foreground">
                            Compare your approach with the verified solution
                          </span>
                        )}
                      </div>

                      {isSolutionRevealed && (
                        <div className="rounded-2xl border border-success-border bg-success-subtle p-4 sm:p-5 space-y-3">
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-bold text-success-text flex items-center gap-1.5">
                              <CheckCircle2 size={14} /> Verified Reference Solution
                            </span>
                            <button
                              type="button"
                              aria-label="Copy solution code"
                              onClick={() => handleCopy(ex.solution || "", `ex-sol-${idx}`)}
                              className={`inline-flex items-center gap-1 rounded-md border border-border bg-card px-2 py-1 text-2xs font-medium hover:bg-muted transition-colors ${focusRing}`}
                            >
                              {copiedSnippet === `ex-sol-${idx}` ? (
                                <>
                                  <Check size={12} className="text-success-text" />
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
                            caption={`${ex.title.toLowerCase().replace(/[^a-z0-9]+/g, "_")}_solution.py`}
                            runnable={true}
                          />
                        </div>
                      )}
                    </div>
                  ) : null}

                  {/* Common Mistakes */}
                  {ex.common_mistakes?.length ? (
                    <div className="rounded-2xl border border-danger-border bg-danger-subtle p-4 space-y-2">
                      <span className="text-xs font-bold uppercase tracking-wider text-danger-text flex items-center gap-1.5">
                        <AlertTriangle size={14} /> Common Pitfalls for This Lab:
                      </span>
                      <ul className="space-y-1 list-disc pl-5 text-xs text-foreground">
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
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-primary-text">
          <Terminal size={14} />
          <span>10 / Practice Tasks</span>
        </div>

        <div className="space-y-3">
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
            Open-Ended Practice Tasks
          </h2>
          <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
            Apply what you&apos;ve learned with these two open-ended challenges. Write your solution in the browser editor, meet the specifications, and verify your output:
          </p>
        </div>

        <div className="space-y-8">
          {practiceTasks.map((task: any, idx: number) => {
            const isSolutionRevealed = Boolean(revealedSolutions[idx]);

            return (
              <div
                key={idx}
                className="rounded-3xl border border-border bg-card p-6 sm:p-8 space-y-6 shadow-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-primary-subtle text-primary-text border border-primary-border">
                        Task 0{idx + 1} · Open-Ended Challenge
                      </span>
                      {task.estimated_time_minutes ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-muted text-muted-foreground border border-border">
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

                <div className="rounded-2xl border border-border bg-muted p-4 sm:p-5 space-y-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                    <HelpCircle size={14} className="text-primary-text" /> Challenge Scenario
                  </span>
                  <p className="text-sm text-foreground leading-relaxed">
                    {task.description}
                  </p>
                </div>

                {task.requirements?.length ? (
                  <div className="rounded-2xl border border-primary-border bg-primary-subtle p-4 sm:p-5 space-y-2.5">
                    <span className="text-xs font-bold uppercase tracking-wider text-primary-text flex items-center gap-1.5">
                      <ListChecks size={14} /> Requirements
                    </span>
                    <ul className="space-y-2 text-xs sm:text-sm text-foreground">
                      {task.requirements.map((req: string, rIdx: number) => (
                        <li key={rIdx} className="flex items-start gap-2.5">
                          <CheckCircle2 size={15} className="text-primary-text shrink-0 mt-0.5" />
                          <span className="leading-relaxed">{renderCodePills(req)}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}

                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs text-muted-foreground">
                    <span className="font-bold uppercase tracking-wider flex items-center gap-1.5">
                      <Code2 size={14} className="text-success-text" /> Your Code Solution
                    </span>
                    <span className="text-2xs text-muted-foreground">Edit &amp; click &ldquo;Run Code&rdquo;</span>
                  </div>
                  <CodeCard
                    code={task.starter_code}
                    caption={`${task.title.toLowerCase().replace(/[^a-z0-9]+/g, "_")}.py`}
                    runnable={true}
                  />
                </div>

                {task.solution ? (
                  <div className="space-y-3 pt-1 border-t border-border-subtle">
                    <div className="flex items-center justify-between">
                      <button
                        type="button"
                        aria-expanded={isSolutionRevealed}
                        aria-controls={`practice-solution-${idx}`}
                        onClick={() => toggleSolution(idx)}
                        className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl border border-border bg-muted hover:bg-card text-xs font-semibold text-foreground transition-all cursor-pointer ${focusRing}`}
                      >
                        {isSolutionRevealed ? (
                          <>
                            <EyeOff size={13} className="text-muted-foreground" />
                            <span>Hide Model Solution</span>
                          </>
                        ) : (
                          <>
                            <Eye size={13} className="text-primary-text" />
                            <span>Show Model Solution</span>
                          </>
                        )}
                      </button>
                      {isSolutionRevealed && (
                        <span className="text-2xs text-muted-foreground">
                          Compare your approach against the reference code
                        </span>
                      )}
                    </div>

                    {isSolutionRevealed && (
                      <div className="rounded-2xl border border-success-border bg-success-subtle p-4 sm:p-5 space-y-3">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-bold text-success-text flex items-center gap-1.5">
                            <CheckCircle2 size={14} /> Reference Model Solution
                          </span>
                          <button
                            type="button"
                            aria-label="Copy solution code"
                            aria-live="polite"
                            onClick={() => handleCopy(task.solution, `sol-${idx}`)}
                            className={`inline-flex items-center gap-1 rounded-md border border-border bg-card px-2 py-1 text-2xs font-medium hover:bg-muted transition-colors ${focusRing}`}
                          >
                            {copiedSnippet === `sol-${idx}` ? (
                              <>
                                <Check size={12} className="text-success-text" />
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
                          code={task.solution}
                          caption={`${task.title.toLowerCase().replace(/[^a-z0-9]+/g, "_")}_solution.py`}
                          runnable={true}
                        />
                      </div>
                    )}
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      </section>

      {/* -------------------------------------------------------------
          11 / KEY TAKEAWAYS: Checklist & Concept Review
      ------------------------------------------------------------- */}
      <section id="key-takeaways" className="space-y-6 scroll-mt-28">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-primary-text">
          <CheckCircle2 size={14} />
          <span>11 / Key Takeaways</span>
        </div>

        <div className="space-y-3">
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
            Key Points &amp; Concept Review
          </h2>
          <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
            Review these core architectural principles and mental models before moving to the practice challenge:
          </p>
        </div>

        <div className="rounded-3xl border border-primary-border bg-primary-subtle p-6 sm:p-8 space-y-4 shadow-xs">
          <ul className="grid grid-cols-1 md:grid-cols-2 gap-3.5 text-sm">
            {((lessonData as any).key_takeaways || (lessonData as any).enriched_content?.key_takeaways || []).map((point: string, pIdx: number) => (
              <li key={pIdx} className="flex items-start gap-2.5 rounded-xl border border-border bg-card p-3.5 shadow-2xs">
                <CheckCircle2 size={16} className="text-primary-text shrink-0 mt-0.5" />
                <span className="text-foreground leading-relaxed font-medium">{renderCodePills(point)}</span>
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
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-primary-text">
            <HelpCircle size={14} />
            <span>Interactive Knowledge Check</span>
          </div>

          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
                Self-Check Concept Booster
              </h2>
              <span className="text-xs font-mono px-3 py-1 rounded-full bg-primary-subtle border border-primary-border text-primary-text font-bold">
                {Object.keys(selectedQuizAnswers).length} / {quizBooster.length} Answered
              </span>
            </div>
            <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
              Test your understanding with these practice questions before moving to the scored exam. Select an answer to reveal instant feedback and detailed explanations:
            </p>
          </div>

          {/* Stepper Tabs Bar for Questions */}
          <div
            role="tablist"
            aria-label="Quiz booster questions"
            className="flex items-center gap-1.5 overflow-x-auto pb-1 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden"
          >
            {quizBooster.map((item: any, qIdx: number) => {
              const hasAnswered = selectedQuizAnswers[qIdx] !== undefined;
              const isCorrect = hasAnswered && selectedQuizAnswers[qIdx] === item.answer;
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
                      ? "border-primary bg-primary text-primary-foreground shadow-xs"
                      : hasAnswered
                      ? isCorrect
                        ? "border-success-border bg-success-subtle text-success-text"
                        : "border-danger-border bg-danger-subtle text-danger-text"
                      : "border-border bg-card text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <span>Q{qIdx + 1}</span>
                  {hasAnswered && (
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        isCorrect ? "bg-success" : "bg-danger"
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
            const isCorrect = hasAnswered && selectedOpt === currentQ.answer;

            // Split prompt by <pre> tag if present
            const preMatch = currentQ.q.match(/^(.*?)<pre>([\s\S]*?)<\/pre>$/);
            const promptText = preMatch ? preMatch[1] : currentQ.q;
            const promptCode = preMatch ? preMatch[2] : null;

            return (
              <div
                id={`quiz-panel-${activeQuizIndex}`}
                role="tabpanel"
                aria-labelledby={`quiz-tab-${activeQuizIndex}`}
                className="rounded-3xl border border-border bg-card p-6 sm:p-8 space-y-6 shadow-xs"
              >
                {/* Question Header */}
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
                  <div className="flex items-center gap-2">
                    <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-primary-subtle text-primary-text font-mono text-xs font-bold border border-primary-border">
                      {activeQuizIndex + 1}
                    </span>
                    <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                      Question {activeQuizIndex + 1} of {quizBooster.length}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    {currentQ.difficulty && (
                      <span className="text-3xs font-mono px-2 py-0.5 rounded-full bg-muted text-muted-foreground border border-border capitalize">
                        {currentQ.difficulty}
                      </span>
                    )}
                    {currentQ.kind && (
                      <span className="text-3xs font-mono px-2 py-0.5 rounded-full bg-primary-subtle text-primary-text border border-primary-border capitalize">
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
                    <div className="rounded-xl border border-border bg-muted p-3.5 font-mono text-xs text-foreground overflow-x-auto leading-relaxed">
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
                    const isTargetCorrect = optIdx === currentQ.answer;

                    let btnClass = "border-border bg-muted hover:bg-card hover:border-primary-border text-foreground";
                    if (hasAnswered) {
                      if (isSelected) {
                        btnClass = isCorrect
                          ? "border-success bg-success-subtle text-success-text font-bold ring-2 ring-success-border"
                          : "border-danger bg-danger-subtle text-danger-text font-bold ring-2 ring-danger-border";
                      } else if (isTargetCorrect) {
                        btnClass = "border-success-border bg-success-subtle text-success-text font-semibold";
                      } else {
                        btnClass = "border-border-subtle bg-muted text-muted-foreground opacity-60";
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
                        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border border-border bg-card font-mono text-xs font-bold">
                          {String.fromCharCode(65 + optIdx)}
                        </span>
                        <span className="pt-0.5 leading-relaxed flex-1">
                          {renderCodePills(opt)}
                        </span>
                        {hasAnswered && isSelected && (
                          <span className="shrink-0 mt-0.5">
                            {isCorrect ? (
                              <CheckCircle2 size={16} className="text-success-text" />
                            ) : (
                              <XCircle size={16} className="text-danger-text" />
                            )}
                          </span>
                        )}
                        {hasAnswered && !isSelected && isTargetCorrect && (
                          <span className="shrink-0 mt-0.5 text-2xs font-bold text-success-text">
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
                        ? "border-success-border bg-success-subtle text-success-text"
                        : "border-primary-border bg-primary-subtle text-foreground"
                    }`}
                  >
                    <div className="flex items-center gap-2 font-bold text-xs uppercase tracking-wider">
                      <Lightbulb size={14} className="text-primary-text" />
                      <span>{isCorrect ? "Correct! Explanation:" : "Concept Explanation:"}</span>
                    </div>
                    <p className="text-xs sm:text-sm leading-relaxed">
                      {renderCodePills(currentQ.explain)}
                    </p>
                  </div>
                )}

                {/* Navigation Footer */}
                <div className="flex items-center justify-between border-t border-border pt-4">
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
                    className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl border border-primary-border bg-primary-subtle text-xs font-bold text-primary-text hover:bg-primary-subtle transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${focusRing}`}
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
      <section id="study-guide" className="space-y-6 pt-8 border-t border-border scroll-mt-28">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-primary-text">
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
        <div className="rounded-3xl border border-info-border bg-gradient-to-r from-info-subtle via-card to-card p-6 sm:p-7 shadow-xs space-y-3">
          <div className="flex items-center gap-2.5 text-info-text font-bold text-sm sm:text-base">
            <Lightbulb size={20} className="text-info-text shrink-0" />
            <span>Growth Mindset: Intuition Builds in Layers</span>
          </div>
          <p className="text-sm sm:text-base text-foreground leading-relaxed">
            Every seasoned engineer began by typing {renderCodePills("`print(\"Hello, World!\")`")}. <strong>No worries if you don&apos;t memorize every parameter right now;</strong> you can revisit this lesson anytime as you practice coding. With each exercise you complete, these formatting idioms will feel completely natural!
          </p>
        </div>

        {/* Topic-Specific Frequently Asked Questions (FAQ) */}
        {faqList.length > 0 ? (
          <div className="space-y-4">
            <div className="flex items-center gap-2 font-bold text-foreground text-sm sm:text-base border-b border-border pb-3">
              <HelpCircle size={16} className="text-primary-text" />
              <span>Frequently Asked Questions &amp; Expert Insights</span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {faqList.map((item: any, fIdx: number) => (
                <div
                  key={fIdx}
                  className="rounded-2xl border border-border bg-card p-5 sm:p-6 space-y-3 shadow-xs hover:border-primary-border transition-all flex flex-col justify-between"
                >
                  <div className="flex items-start gap-3">
                    <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-primary-subtle text-primary-text border border-primary-border mt-0.5">
                      <HelpCircle size={15} />
                    </div>
                    <span className="text-xs sm:text-sm font-bold text-foreground leading-snug">
                      {item.question}
                    </span>
                  </div>
                  <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed pl-10">
                    {renderCodePills(item.answer)}
                  </p>
                </div>
              ))}
            </div>
          </div>
        ) : null}

        {/* Curated Google Search Cards */}
        <div className="rounded-3xl border border-border bg-card p-6 sm:p-7 space-y-4 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
            <div className="flex items-center gap-2 font-bold text-foreground text-sm sm:text-base">
              <Search size={16} className="text-primary-text" />
              <span>What Else You Can Search For &amp; Explore</span>
            </div>
            <span className="text-xs text-muted-foreground font-mono">Curated Deep-Dive Searches</span>
          </div>
          <p className="text-xs sm:text-sm text-foreground leading-relaxed">
            Curious to dive deeper into Python&apos;s console streams and formatting? Here are high-yield search terms with clear, practical explanations:
          </p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {[
              {
                query: "Python 3 print sep and end parameters tutorial",
                desc: "Discover how to format terminal output with custom commas, tabs, and line endings without extra code.",
              },
              {
                query: "Python sys.stdout line buffering flush explanation",
                desc: "Understand how operating systems buffer terminal output and why flush=True enables real-time progress bars.",
              },
              {
                query: "Brian Kernighan Hello World 1972 Bell Labs history",
                desc: "Explore the fascinating computing history behind the world's most famous introductory programming greeting.",
              },
              {
                query: "Python raw string backslash escape sequences",
                desc: "Learn why raw strings (r'...') are the preferred solution for Windows file paths and regular expressions.",
              },
              {
                query: "Python print vs logging module enterprise",
                desc: "Learn why production cloud backends transition from raw print statements to Python's structured logging framework.",
              },
              {
                query: "Python sys.stderr vs sys.stdout monitoring",
                desc: "How Docker containers and cloud monitoring services isolate standard errors from regular operational logs.",
              },
            ].map((item, idx) => (
              <a
                key={idx}
                href={`https://www.google.com/search?q=${encodeURIComponent(item.query)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="group flex flex-col justify-between rounded-2xl border border-border bg-muted hover:border-primary-border hover:bg-card hover:shadow-xs transition-all p-4 space-y-2"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs sm:text-sm font-bold text-primary-text group-hover:underline">
                      <Globe size={13} className="text-primary-text group-hover:text-primary-text shrink-0 transition-colors" />
                      <span>&ldquo;{item.query}&rdquo;</span>
                    </div>
                    <ExternalLink size={12} className="text-muted-foreground group-hover:text-primary-text shrink-0 transition-colors" />
                  </div>
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    {item.desc}
                  </p>
                </div>
                <div className="flex items-center gap-1 text-2xs font-semibold text-primary-text group-hover:text-primary-text pt-1">
                  <span>Search on Google</span>
                  <ExternalLink size={11} className="transition-transform group-hover:translate-x-0.5" />
                </div>
              </a>
            ))}
          </div>
        </div>

        {/* Built-in Reference Cards */}
        <div className="rounded-3xl border border-border bg-card p-6 sm:p-7 space-y-4 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
            <div className="flex items-center gap-2 font-bold text-foreground text-sm sm:text-base">
              <BookOpen size={16} className="text-primary-text" />
              <span>Related Built-in References Right Here</span>
            </div>
            <span className="text-xs text-muted-foreground font-mono">PyLabs Library Docs</span>
          </div>
          <p className="text-xs sm:text-sm text-foreground leading-relaxed">
            Explore comprehensive syntax breakdowns, parameter tables, and runnable examples right inside this platform:
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {[
              {
                name: "print()",
                href: "/reference/builtin/builtin-print",
                badge: "I/O Stream",
                desc: "Output text, format separators with sep, and control console line flushing.",
              },
              {
                name: "str()",
                href: "/reference/builtin/builtin-str",
                badge: "Data Types",
                desc: "Convert numbers, collections, and custom objects into human-readable string representations.",
              },
              {
                name: "type()",
                href: "/reference/builtin/builtin-type",
                badge: "Introspection",
                desc: "Inspect runtime data types and verify whether variables are strings or integers.",
              },
            ].map((ref, idx) => (
              <Link
                key={idx}
                href={ref.href}
                className="group flex flex-col justify-between rounded-2xl border border-border bg-muted hover:border-primary-border hover:bg-card p-4 space-y-2 transition-all shadow-2xs"
              >
                <div className="space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-sm font-bold text-primary-text group-hover:underline">
                      {ref.name}
                    </span>
                    <Badge tone="neutral" className="text-3xs font-mono">
                      {ref.badge}
                    </Badge>
                  </div>
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    {ref.desc}
                  </p>
                </div>
                <div className="flex items-center gap-1 text-2xs font-semibold text-primary-text group-hover:text-primary-text pt-1">
                  <span>View reference</span>
                  <ArrowRight size={12} className="transition-transform group-hover:translate-x-0.5" />
                </div>
              </Link>
            ))}
          </div>

          {/* External Authoritative Documentation Links */}
          <div className="flex flex-wrap items-center gap-3 pt-2">
            <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
              Official External Guides:
            </span>
            <a
              href="https://docs.python.org/3/tutorial/inputoutput.html"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-xs text-primary-text hover:underline font-medium"
            >
              <span>Python 3 Official Tutorial — Input and Output</span>
              <ExternalLink size={12} />
            </a>
            <span className="text-muted-foreground text-xs">·</span>
            <a
              href="https://peps.python.org/pep-3105/"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-xs text-primary-text hover:underline font-medium"
            >
              <span>PEP 3105 — Make print a Function</span>
              <ExternalLink size={12} />
            </a>
            <span className="text-muted-foreground text-xs">·</span>
            <a
              href="https://docs.python.org/3/library/functions.html#print"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-xs text-primary-text hover:underline font-medium"
            >
              <span>Python Documentation — builtins.print()</span>
              <ExternalLink size={12} />
            </a>
          </div>
        </div>
      </section>

      {/* -------------------------------------------------------------
          13 / READY FOR ACTION: Bridge to Practice & Quiz
      ------------------------------------------------------------- */}
      <section className="rounded-3xl border border-primary-border bg-gradient-to-b from-primary-subtle via-card to-card p-6 sm:p-10 shadow-sm space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border-subtle pb-6">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-primary-text">
              <Sparkles size={14} />
              <span>Ready for Action</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
              You&apos;ve Mastered Your First Program!
            </h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              You understand the syntax, the CPython execution pipeline, and how to format console streams like a professional engineer. Now lock in your knowledge with hands-on practice.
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
            className={`shrink-0 inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-5 py-3 text-sm font-bold text-primary-foreground shadow-sm hover:opacity-95 active:scale-[0.98] transition-all cursor-pointer ${focusRing}`}
          >
            <span>Start Practice &amp; Quiz</span>
            <ArrowRight size={16} />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="rounded-xl border border-border bg-muted p-3.5 space-y-1">
            <div className="flex items-center gap-1.5 text-xs font-bold text-foreground">
              <CheckCircle2 size={13} className="text-primary-text" />
              <span>Hands-on Code Challenge</span>
            </div>
            <p className="text-xs text-muted-foreground">Format a flight boarding pass using positional arguments and custom separators.</p>
          </div>
          <div className="rounded-xl border border-border bg-muted p-3.5 space-y-1">
            <div className="flex items-center gap-1.5 text-xs font-bold text-foreground">
              <Zap size={13} className="text-warning-text" />
              <span>+{lesson.quizCount * 2 + 10} XP Reward</span>
            </div>
            <p className="text-xs text-muted-foreground">Earn experience points toward your developer rank as soon as you pass.</p>
          </div>
          <div className="rounded-xl border border-border bg-muted p-3.5 space-y-1">
            <div className="flex items-center gap-1.5 text-xs font-bold text-foreground">
              <Clock size={13} className="text-success-text" />
              <span>~3 Minutes to Complete</span>
            </div>
            <p className="text-xs text-muted-foreground">Bite-sized knowledge check with instant explanations for every question.</p>
          </div>
        </div>
      </section>
    </div>
  );
}
