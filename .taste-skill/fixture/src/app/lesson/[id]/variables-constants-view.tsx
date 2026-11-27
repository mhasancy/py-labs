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
import lessonData from "@/content/lessons-public/variables-constants.json";
import { parseTierHeading } from "@/lib/level-tiers";
import { useLessonSecrets } from "./use-lesson-secrets";
import { renderCodePills, focusRing, RevealNotice } from "./shared";

function stripCodeFences(code?: string): string {
  if (!code) return "";
  let c = code.trim();
  if (c.startsWith("```python")) c = c.slice(9);
  else if (c.startsWith("```py")) c = c.slice(5);
  else if (c.startsWith("```")) c = c.slice(3);
  if (c.endsWith("```")) c = c.slice(0, -3);
  return c.trim();
}

export function VariablesConstantsView({ lesson, signedIn = false }: { lesson: LessonSummary; signedIn?: boolean }) {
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
  const keyTakeaways = (lessonData as any).key_takeaways || enriched.key_takeaways || [];

  // --- Interactive UX State ---
  const [activeSection, setActiveSection] = useState<string>("foundations");
  const [activeToken, setActiveToken] = useState<"identifier" | "annotation" | "assign" | "literal" | "reassign">("identifier");
  const [activeStage, setActiveStage] = useState<number>(1);
  const [engineMode, setEngineMode] = useState<"stepper" | "flow">("stepper");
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
      ...(caseStudy ? ["case-study"] : []),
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
  }, [caseStudy, guidedExercises.length, quizBooster.length]);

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
    { id: "architecture", label: "Lifecycle" },
    { id: "matrix", label: "Matrix" },
    { id: "syntax-reference", label: "Reference" },
    { id: "examples", label: "Walkthroughs" },
    { id: "pitfalls", label: "Pitfalls" },
    { id: "real-world", label: "Real-World" },
    ...(caseStudy ? [{ id: "case-study", label: "Case Study" }] : []),
    ...(guidedExercises.length ? [{ id: "guided-exercises", label: "Labs" }] : []),
    { id: "practice-tasks", label: "Tasks" },
    { id: "key-takeaways", label: "Takeaways" },
    ...(quizBooster.length ? [{ id: "quiz-booster", label: "Self-Check" }] : []),
    { id: "study-guide", label: "Guide" },
  ];

  // 4 Stages for CPython Variable Lifecycle Under the Hood
  const variableStages = [
    {
      step: 1,
      title: "Symbol Table & Name Tag Registration",
      badge: "co_varnames Slot",
      whatHappens: "Python parses the identifier name and registers it in the local frame's variable table.",
      internals: "Symbol Registration: In local function frames, CPython compiles variable identifiers into an array called co_varnames. Writing 'score = 100' maps 'score' to local slot 0, eliminating expensive hash table lookups during bytecode execution.",
      sampleInput: "score = 100",
      sampleOutput: "co_varnames: [0: 'score']",
      snippet: "score = 100",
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
      title: "Right-Hand Side Heap PyObject Creation",
      badge: "PyLongObject Heap",
      whatHappens: "CPython constructs the integer object on the heap and prepares its standard C header.",
      internals: "PyObject Allocation: CPython allocates a PyLongObject on the heap. Its header contains ob_refcnt = 1 (active pointer counter) and ob_type = &PyLong_Type (type descriptor). For numbers between -5 and 256, CPython reuses pre-allocated singletons.",
      sampleInput: "LOAD_CONST 100",
      sampleOutput: "PyObject at 0x10A4B820 (ob_refcnt=1, ob_type=int, val=100)",
      snippet: "LOAD_CONST 100 (PyObject on heap)",
      btnActive: "border-violet-500/60 bg-violet-500/15 ring-2 ring-violet-500/25 shadow-xs text-violet-600 dark:text-violet-300",
      btnInactive: "border-violet-500/25 bg-violet-500/[0.03] hover:bg-violet-500/10 hover:border-violet-500/50 text-foreground",
      numActive: "bg-violet-500 text-white dark:bg-violet-400 dark:text-gray-950 font-bold",
      numInactive: "bg-violet-500/15 text-violet-600 dark:text-violet-300 border border-violet-500/25 font-bold",
      badgeClass: "bg-violet-500/15 text-violet-600 dark:text-violet-300 border border-violet-500/30",
      cardStyle: "border-violet-500/30 border-l-4 border-l-violet-400 bg-violet-500/[0.04] dark:bg-violet-500/[0.08]",
      pillStyle: "border-violet-500/30 bg-card/90 text-violet-600 dark:text-violet-300",
      dotStyle: "bg-violet-400",
      accentText: "text-violet-600 dark:text-violet-300",
      boxBg: "border-violet-500/20 bg-violet-500/5",
    },
    {
      step: 3,
      title: "Pointer Binding & Reference Aliasing",
      badge: "STORE_FAST 0",
      whatHappens: "The compiler ties the variable name tag to the heap object's memory address.",
      internals: "Pointer Assignment: STORE_FAST 0 binds slot 0 ('score') to memory address 0x10A4B820. When you execute 'backup = score', Python copies the 64-bit memory address, NOT the data. ob_refcnt increments to 2, and id(score) == id(backup).",
      sampleInput: "backup = score",
      sampleOutput: "id(score) == id(backup) ➔ 0x10A4B820 (ob_refcnt=2)",
      snippet: "STORE_FAST 0 (score points to 0x10A4B820)",
      btnActive: "border-amber-500/60 bg-amber-500/15 ring-2 ring-amber-500/25 shadow-xs text-amber-700 dark:text-amber-300",
      btnInactive: "border-amber-500/25 bg-amber-500/[0.03] hover:bg-amber-500/10 hover:border-amber-500/50 text-foreground",
      numActive: "bg-amber-500 text-white dark:bg-amber-400 dark:text-gray-950 font-bold",
      numInactive: "bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/25 font-bold",
      badgeClass: "bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30",
      cardStyle: "border-amber-500/30 border-l-4 border-l-amber-400 bg-amber-500/[0.04] dark:bg-amber-500/[0.08]",
      pillStyle: "border-amber-500/30 bg-card/90 text-amber-700 dark:text-amber-300",
      dotStyle: "bg-amber-400",
      accentText: "text-amber-700 dark:text-amber-300",
      boxBg: "border-amber-500/20 bg-amber-500/5",
    },
    {
      step: 4,
      title: "Reassignment & Immediate Garbage Collection",
      badge: "pymalloc Reclaim",
      whatHappens: "Rebinding the name tag decrements the old object's refcount; zero triggers instant cleanup.",
      internals: "Deterministic Destruction: Writing 'score = 200' rebinds the label. The old integer's ob_refcnt decrements. When ob_refcnt hits 0, CPython's memory allocator immediately frees the PyObject back to the memory pool without runtime pause.",
      sampleInput: "score = 200; del backup",
      sampleOutput: "ob_refcnt(100) == 0 ➔ Immediate heap memory deallocation",
      snippet: "score = 200 ➔ 100 dereferenced & reclaimed",
      btnActive: "border-emerald-500/60 bg-emerald-500/15 ring-2 ring-emerald-500/25 shadow-xs text-emerald-700 dark:text-emerald-400",
      btnInactive: "border-emerald-500/25 bg-emerald-500/[0.03] hover:bg-emerald-500/10 hover:border-emerald-500/50 text-foreground",
      numActive: "bg-emerald-500 text-white dark:bg-emerald-400 dark:text-gray-950 font-bold",
      numInactive: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border border-emerald-500/25 font-bold",
      badgeClass: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30",
      cardStyle: "border-emerald-500/30 border-l-4 border-l-emerald-400 bg-emerald-500/[0.04] dark:bg-emerald-500/[0.08]",
      pillStyle: "border-emerald-500/30 bg-card/90 text-emerald-700 dark:text-emerald-400",
      dotStyle: "bg-emerald-400",
      accentText: "text-emerald-700 dark:text-emerald-400",
      boxBg: "border-emerald-500/20 bg-emerald-500/5",
    },
  ];

  // 4 Dimensions for Variables Comparison Matrix
  const matrixDimensions = [
    {
      title: "Memory Box vs Name Tag Reference",
      question: "How does Python store variable data in memory?",
      optionA: "C/Pascal: Variables are fixed memory addresses. Changing the value overwrites bytes directly inside that physical slot.",
      optionB: "Python: Variables are lightweight reference pointers. Data lives in heap-allocated PyObjects; assigning a variable moves the pointer.",
      highlight: "Python's reference model allows multiple variables to share the same immutable object safely with zero duplicate RAM overhead.",
      tag: "Memory Model",
      dotClass: "bg-primary",
      activeTabClass: "border-primary bg-primary text-primary-fg shadow-xs font-bold",
      pillClass: "border-primary/20 bg-primary/5 text-primary",
      colorBorder: "border-primary/30",
      colorBg: "bg-primary/5",
    },
    {
      title: "Value Equality (==) vs Object Identity (is)",
      question: "What is the difference between comparing with == versus is?",
      optionA: "Equality (==): Compares object contents and values by invoking __eq__(). If two strings have identical text, == is True.",
      optionB: "Identity (is): Compares physical memory addresses by checking id(a) == id(b). Evaluates True only if both point to the exact same PyObject.",
      highlight: "Always use == for comparing data values; reserve 'is' for singleton sentinel checks like 'if val is None:' or 'is True'.",
      tag: "Comparison Semantics",
      dotClass: "bg-cyan-500",
      activeTabClass: "border-cyan-500/60 bg-cyan-500/15 ring-2 ring-cyan-500/25 shadow-xs text-cyan-600 dark:text-cyan-300 font-bold",
      pillClass: "border-cyan-500/20 bg-cyan-500/5 text-cyan-600 dark:text-cyan-300",
      colorBorder: "border-cyan-500/30",
      colorBg: "bg-cyan-500/5",
    },
    {
      title: "PEP 8 Conventions vs typing.Final Constants",
      question: "How do production teams enforce constant values in Python?",
      optionA: "PEP 8 Convention: Naming variables in UPPER_SNAKE_CASE (e.g. MAX_RETRIES = 5) signals to developers that value is read-only.",
      optionB: "typing.Final: Adding ': Final[int] = 5' enables static linters (MyPy, Pyright) to reject accidental reassignments at build time.",
      highlight: "Combining UPPERCASE naming with typing.Final creates enforceable immutable architecture contracts across enterprise codebases.",
      tag: "Constant Contracts",
      dotClass: "bg-violet-500",
      activeTabClass: "border-violet-500/60 bg-violet-500/15 ring-2 ring-violet-500/25 shadow-xs text-violet-600 dark:text-violet-300 font-bold",
      pillClass: "border-violet-500/20 bg-violet-500/5 text-violet-600 dark:text-violet-300",
      colorBorder: "border-violet-500/30",
      colorBg: "bg-violet-500/5",
    },
    {
      title: "Sequential vs Simultaneous Multiple Assignment",
      question: "Why does Python allow swapping variables without a temporary variable?",
      optionA: "Traditional Languages: Swapping requires a third variable: temp = a; a = b; b = temp to avoid overwriting state prematurely.",
      optionB: "Python Multiple Assignment: 'a, b = b, a' evaluates the right-hand side first into a temporary tuple, then unpacks it atomically.",
      highlight: "Simultaneous assignment eliminates intermediate temporary variables and prevents accidental overwrites in financial or game algorithms.",
      tag: "Syntax Idioms",
      dotClass: "bg-amber-500",
      activeTabClass: "border-amber-500/60 bg-amber-500/15 ring-2 ring-amber-500/25 shadow-xs text-amber-700 dark:text-amber-300 font-bold",
      pillClass: "border-amber-500/20 bg-amber-500/5 text-amber-700 dark:text-amber-300",
      colorBorder: "border-amber-500/30",
      colorBg: "bg-amber-500/5",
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
              MODULE 01 · LESSON 04
            </div>
            <span className="text-muted-fg text-xs font-mono">Python Basics</span>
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

        {/* Quick Topic Milestones Grid */}
        <div className="pt-2 border-t border-border/50">
          <span className="text-2xs font-bold uppercase tracking-wider text-muted-fg/80 block mb-2">
            Core Learning Milestones:
          </span>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div className="rounded-xl border border-border/70 bg-bg-subtle/40 p-2.5 space-y-0.5">
              <div className="text-xs font-bold text-foreground flex items-center gap-1.5">
                <Check size={13} className="text-primary shrink-0" />
                <span>Object References</span>
              </div>
              <div className="text-2xs text-muted-fg pl-4">Heap PyObjects</div>
            </div>
            <div className="rounded-xl border border-border/70 bg-bg-subtle/40 p-2.5 space-y-0.5">
              <div className="text-xs font-bold text-foreground flex items-center gap-1.5">
                <Check size={13} className="text-primary shrink-0" />
                <span>Dynamic Binding</span>
              </div>
              <div className="text-2xs text-muted-fg pl-4">Right-to-left eval</div>
            </div>
            <div className="rounded-xl border border-border/70 bg-bg-subtle/40 p-2.5 space-y-0.5">
              <div className="text-xs font-bold text-foreground flex items-center gap-1.5">
                <Check size={13} className="text-primary shrink-0" />
                <span>Multiple Swap</span>
              </div>
              <div className="text-2xs text-muted-fg pl-4">Atomic tuple unpack</div>
            </div>
            <div className="rounded-xl border border-border/70 bg-bg-subtle/40 p-2.5 space-y-0.5">
              <div className="text-xs font-bold text-foreground flex items-center gap-1.5">
                <Check size={13} className="text-primary shrink-0" />
                <span>typing.Final</span>
              </div>
              <div className="text-2xs text-muted-fg pl-4">Constant contracts</div>
            </div>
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
          STICKY SUB-NAV BAR (ScrollSpy)
      ------------------------------------------------------------- */}
      <nav
        aria-label="Lesson Sections Navigation"
        className={`sticky z-30 py-2 pointer-events-none transition-[top] duration-300 ${
          isNavHidden ? "top-0" : "top-14"
        }`}
      >
        <div className="relative flex items-center group pointer-events-auto">
          <button
            type="button"
            aria-label="Scroll navigation left"
            onClick={() => scrollNav("left")}
            className="hidden sm:flex absolute -left-2 z-10 h-7 w-7 items-center justify-center rounded-full border border-border/80 bg-card/90 text-muted-fg shadow-xs backdrop-blur-md hover:bg-bg-subtle hover:text-foreground cursor-pointer transition-all"
          >
            <ChevronLeft size={14} />
          </button>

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
          01 / FOUNDATIONS: Origins & Mental Model
      ------------------------------------------------------------- */}
      <section id="foundations" className="space-y-6 scroll-mt-28">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-primary">
          <Compass size={14} />
          <span>01 / Foundations</span>
        </div>

        <div className="space-y-3">
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
            The Philosophy of Dynamic Binding &amp; The Name Tag Model
          </h2>
          <div className="text-sm sm:text-base text-foreground/85 leading-relaxed space-y-3">
            <p>
              In traditional programming languages like C, C++, or Java, declaring a variable reserves a <strong>fixed, physical memory locker</strong> of a specific byte size (such as 4 bytes for an integer). You cannot fit a string into an integer locker, and the variable name permanently identifies that physical slot in RAM.
            </p>
            <p>
              In Python, conceived by <strong>Guido van Rossum</strong>, variables work on a fundamentally different paradigm known as <strong>dynamic object reference binding</strong>. Objects—whether numbers, strings, or complex data structures—live independently on the heap as self-contained {renderCodePills("`PyObject`")} records. Variables in Python are merely <strong>lightweight name tags</strong> (pointers) bound to those objects.
            </p>
            <p>
              Technically, computer scientists describe Python variable architecture through three foundational pillars:
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 pt-2">
              <div className="rounded-2xl border border-border bg-card p-4 sm:p-5 space-y-2.5 shadow-xs hover:border-primary/40 transition-all">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-primary flex items-center gap-1.5">
                    <Terminal size={14} />
                    1. Name Tags on Heap Objects
                  </span>
                  <span className="text-3xs font-mono font-semibold px-2 py-0.5 rounded-full bg-primary/10 text-primary border border-primary/20">
                    PyObject
                  </span>
                </div>
                <p className="text-xs text-foreground/90 leading-relaxed font-medium">
                  Variables are not containers with physical capacities; they are reference pointers bound to heap-allocated objects that track their own type and memory.
                </p>
              </div>

              <div className="rounded-2xl border border-border bg-card p-4 sm:p-5 space-y-2.5 shadow-xs hover:border-violet-500/40 transition-all">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-violet-600 dark:text-violet-400 flex items-center gap-1.5">
                    <Layers size={14} />
                    2. Right-to-Left Dynamic Binding
                  </span>
                  <span className="text-3xs font-mono font-semibold px-2 py-0.5 rounded-full bg-violet-500/10 text-violet-600 dark:text-violet-300 border border-violet-500/20">
                    Binding
                  </span>
                </div>
                <p className="text-xs text-foreground/90 leading-relaxed font-medium">
                  The assignment operator {renderCodePills("`=`")} evaluates the right-hand expression completely before binding the identifier on the left. Multiple assignment allows atomic state swapping.
                </p>
              </div>

              <div className="rounded-2xl border border-border bg-card p-4 sm:p-5 space-y-2.5 shadow-xs hover:border-emerald-500/40 transition-all">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5">
                    <Cpu size={14} />
                    3. Constants &amp; typing.Final
                  </span>
                  <span className="text-3xs font-mono font-semibold px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-300 border border-emerald-500/20">
                    Contracts
                  </span>
                </div>
                <p className="text-xs text-foreground/90 leading-relaxed font-medium">
                  While Python has no native {renderCodePills("`const`")} keyword, PEP 8 uppercase naming signals constant intent, and {renderCodePills("`typing.Final`")} enforces immutability via static analysis.
                </p>
              </div>
            </div>
            <p>
              Because variables are just pointers, a single variable name can point to an integer at one moment and a string the next, giving Python its signature rapid development speed and expressive elegance.
            </p>
          </div>
        </div>

        {/* Analogy Callout Card */}
        <div className="rounded-2xl border border-primary/20 bg-primary/5 p-5 sm:p-6 space-y-2">
          <div className="flex items-center gap-2 text-primary font-bold text-sm">
            <Zap size={16} /> Think of it like this:
          </div>
          <p className="text-sm text-foreground/90 leading-relaxed">
            Think of Python variables like <strong>adhesive luggage tags</strong> at an airport: the piece of luggage (the string, integer, or list) exists independently in the baggage terminal (the heap). You simply write a name on a sticker (the variable name) and slap it onto the bag. When you reassign a variable, you peel the sticker off and slap it onto a different bag!
          </p>
        </div>

        {/* Side-by-Side Language Contrast */}
        <div className="rounded-3xl border border-border/80 bg-card p-6 sm:p-8 space-y-6 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
            <div className="space-y-1">
              <span className="text-xs font-bold uppercase tracking-wider text-primary">
                Why Python Shines: Clarity &amp; Ergonomics
              </span>
              <h3 className="text-lg sm:text-xl font-bold text-foreground">
                Variable Assignment: Static Memory Safes vs. Dynamic Object References
              </h3>
            </div>
            <div className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 text-xs text-emerald-600 dark:text-emerald-400 font-semibold">
              <Zap size={13} />
              <span>1-Line Atomic Swap</span>
            </div>
          </div>

          <p className="text-sm text-muted-fg leading-relaxed">
            Compare how statically typed languages demand explicit type declarations and clunky temporary variables just to swap values—while Python accomplishes dynamic binding and swaps in a single expressive line:
          </p>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-stretch">
            {/* Traditional Languages */}
            <div className="rounded-2xl border border-border bg-bg-subtle/60 p-5 space-y-3 flex flex-col justify-between">
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs font-bold">
                  <span className="text-muted-fg">Traditional Languages (Java / C++)</span>
                  <span className="text-3xs font-mono px-2.5 py-0.5 rounded-full bg-card border border-border text-muted-fg">3-Step Temp Swap</span>
                </div>
                <div className="rounded-xl border border-border bg-card p-3.5 font-mono text-xs text-muted-fg leading-relaxed overflow-x-auto">
                  <div className="text-muted-fg/60">{"// Requires temp variable & strict types"}</div>
                  <div><span className="text-violet-500 font-semibold">int</span> a = 10;</div>
                  <div><span className="text-violet-500 font-semibold">int</span> b = 20;</div>
                  <div><span className="text-violet-500 font-semibold">int</span> temp = a;</div>
                  <div className="text-foreground font-semibold">a = b;</div>
                  <div className="text-foreground font-semibold">b = temp;</div>
                </div>
              </div>
              <p className="text-xs text-muted-fg">
                Fixed memory types, mandatory temporary variables, and rigid storage lockers.
              </p>
            </div>

            {/* The Python Way */}
            <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/5 p-5 space-y-3 flex flex-col justify-between">
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs font-bold">
                  <span className="text-emerald-600 dark:text-emerald-400">The Python Way</span>
                  <span className="text-3xs font-mono px-2.5 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/25 text-emerald-600 dark:text-emerald-400">1 Line · Atomic Unpack</span>
                </div>
                <div className="rounded-xl border border-emerald-500/20 bg-card p-3.5 font-mono text-xs text-foreground leading-relaxed">
                  <div className="text-emerald-600 dark:text-emerald-400">{"// Instant pointer swap"}</div>
                  <div>a, b = 10, 20</div>
                  <div className="text-primary font-bold text-sm mt-1">a, b = b, a</div>
                </div>
              </div>
              <p className="text-xs text-foreground/90 font-medium">
                Dynamic reference swapping via implicit tuple packing—no temp variable needed!
              </p>
            </div>
          </div>

          {/* Interactive CodeCard Runner */}
          <CodeCard
            code={`# Python simultaneous assignment and reference swap\nx, y = 100, 200\nprint(f"Before swap: x={x}, y={y}")\n\nx, y = y, x  # Swaps pointers atomically!\nprint(f"After swap:  x={x}, y={y}")`}
            caption="variable_swap.py — Press 'Run Code' to execute in your browser"
            runnable={true}
            expectedOutput={`Before swap: x=100, y=200\nAfter swap:  x=200, y=100\n`}
          />
        </div>

        {/* Memory & Variables Glossary */}
        <div className="rounded-2xl border border-primary/20 bg-gradient-to-b from-primary/5 to-transparent p-5 sm:p-6 space-y-4 shadow-xs">
          <div className="flex items-center gap-2 text-primary font-bold text-sm tracking-wide uppercase">
            <Zap size={16} /> Memory &amp; Variables Glossary: Core Object Architecture
          </div>
          <p className="text-sm text-muted-fg leading-relaxed">
            Master the core architectural concepts governing Python memory management, reference counting, and constant contracts:
          </p>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 pt-1">
            {/* PyObject */}
            <div className="rounded-xl border border-border bg-card p-4 space-y-1.5 shadow-xs hover:border-primary/40 transition-all">
              <div className="flex items-center justify-between">
                <span className="font-bold text-sm text-foreground font-mono text-cyan-500 dark:text-cyan-400">PyObject</span>
                <Badge tone="primary" className="text-3xs">Base Struct</Badge>
              </div>
              <p className="text-sm text-foreground/85 leading-relaxed">
                The foundational C struct that every Python value inherits. It contains an internal reference counter ({renderCodePills("`ob_refcnt`")}) and a pointer to the object type descriptor ({renderCodePills("`ob_type`")}).
              </p>
            </div>

            {/* Reference Counting */}
            <div className="rounded-xl border border-border bg-card p-4 space-y-1.5 shadow-xs hover:border-amber-500/40 transition-all">
              <div className="flex items-center justify-between">
                <span className="font-bold text-sm text-foreground font-mono text-amber-500 dark:text-amber-400">Reference Count</span>
                <Badge tone="warn" className="text-3xs">Memory GC</Badge>
              </div>
              <p className="text-sm text-foreground/85 leading-relaxed">
                CPython&apos;s automatic memory mechanism: every time a variable is bound to an object, its reference count increments. When variables go out of scope or are reassigned, it decrements; at 0, memory is instantly reclaimed.
              </p>
            </div>

            {/* typing.Final */}
            <div className="rounded-xl border border-border bg-card p-4 space-y-1.5 shadow-xs hover:border-violet-500/40 transition-all">
              <div className="flex items-center justify-between">
                <span className="font-bold text-sm text-foreground font-mono text-violet-500 dark:text-violet-400">typing.Final</span>
                <Badge tone="neutral" className="text-3xs">Constant Contract</Badge>
              </div>
              <p className="text-sm text-foreground/85 leading-relaxed">
                A PEP 591 typing qualifier that declares a name cannot be reassigned or overridden. While Python won&apos;t halt runtime assignment, static type checkers (MyPy, Pyright) flag violations as fatal build errors.
              </p>
            </div>

            {/* Variable Shadowing */}
            <div className="rounded-xl border border-border bg-card p-4 space-y-1.5 shadow-xs hover:border-emerald-500/40 transition-all">
              <div className="flex items-center justify-between">
                <span className="font-bold text-sm text-foreground font-mono text-emerald-500 dark:text-emerald-400">LEGB Scope</span>
                <Badge tone="good" className="text-3xs">Name Resolution</Badge>
              </div>
              <p className="text-sm text-foreground/85 leading-relaxed">
                The order Python searches for variable names: Local, Enclosing, Global, Built-in. Naming a local variable {renderCodePills("`print`")} shadows the built-in function, hiding it from subsequent calls in that scope.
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
                Interactive Syntax Inspector: Anatomy of a Variable Statement
              </h3>
              <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-primary/10 text-primary border border-primary/20">
                Click any token below to inspect!
              </span>
            </div>
            <p className="text-sm text-muted-fg">
              Every token in a Python variable assignment has a specific role. Click each part of the code below to see what it does, why it matters, and common pitfalls to avoid:
            </p>
          </div>

          {/* Interactive Token Selector Ribbon */}
          <div
            role="group"
            aria-label="Parts of the variable statement: select one to inspect"
            className="rounded-2xl border border-border bg-bg-subtle/80 p-4 sm:p-6 flex flex-wrap items-center justify-center gap-2 sm:gap-3 text-sm sm:text-base font-mono"
          >
            <button
              type="button"
              aria-pressed={activeToken === "identifier"}
              onClick={() => setActiveToken("identifier")}
              className={`px-3 py-1.5 rounded-xl transition-all cursor-pointer ${focusRing} ${
                activeToken === "identifier"
                  ? "bg-primary text-primary-fg ring-4 ring-primary/20 scale-105 shadow-md font-bold"
                  : "bg-card text-primary hover:bg-card/80 border border-border"
              }`}
            >
              user_score
            </button>

            <button
              type="button"
              aria-pressed={activeToken === "annotation"}
              onClick={() => setActiveToken("annotation")}
              className={`px-2.5 py-1.5 rounded-xl transition-all cursor-pointer ${focusRing} ${
                activeToken === "annotation"
                  ? "bg-violet-600 text-white ring-4 ring-violet-500/20 scale-105 shadow-md font-bold"
                  : "bg-card text-violet-600 dark:text-violet-400 hover:bg-card/80 border border-border"
              }`}
            >
              : Final[int]
            </button>

            <button
              type="button"
              aria-pressed={activeToken === "assign"}
              onClick={() => setActiveToken("assign")}
              className={`px-3 py-1.5 rounded-xl transition-all cursor-pointer ${focusRing} ${
                activeToken === "assign"
                  ? "bg-amber-500 text-white ring-4 ring-amber-500/20 scale-105 shadow-md font-bold"
                  : "bg-card text-amber-500 hover:bg-card/80 border border-border"
              }`}
            >
              =
            </button>

            <button
              type="button"
              aria-pressed={activeToken === "literal"}
              onClick={() => setActiveToken("literal")}
              className={`px-3 py-1.5 rounded-xl transition-all cursor-pointer ${focusRing} ${
                activeToken === "literal"
                  ? "bg-emerald-600 text-white ring-4 ring-emerald-500/20 scale-105 shadow-md font-bold"
                  : "bg-card text-emerald-600 dark:text-emerald-400 hover:bg-card/80 border border-border"
              }`}
            >
              100
            </button>

            <span className="text-muted-fg font-bold">➔</span>

            <button
              type="button"
              aria-pressed={activeToken === "reassign"}
              onClick={() => setActiveToken("reassign")}
              className={`px-3 py-1.5 rounded-xl transition-all cursor-pointer ${focusRing} ${
                activeToken === "reassign"
                  ? "bg-rose-600 text-white ring-4 ring-rose-500/20 scale-105 shadow-md font-bold"
                  : "bg-card text-rose-600 dark:text-rose-400 hover:bg-card/80 border border-border"
              }`}
            >
              user_score += 25
            </button>
          </div>

          {/* Token Breakdown Detail Card */}
          <div className="rounded-2xl border border-border bg-bg-subtle/40 p-5 sm:p-6 space-y-4">
            {activeToken === "identifier" && (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/60 pb-3">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-sm font-bold text-primary bg-primary/10 px-2 py-0.5 rounded border border-primary/20">user_score</span>
                    <span className="text-sm font-bold text-foreground">
                      is the <strong className="text-primary font-bold">variable identifier</strong> (Symbol Name Tag)
                    </span>
                  </div>
                  <Badge tone="primary" className="text-xs font-mono">co_varnames Slot</Badge>
                </div>
                <p className="text-sm text-foreground/90 leading-relaxed">
                  An <strong>identifier</strong> is a label bound to a Python object in a symbol table. It must follow PEP 8 snake_case standards: starting with an alphabetical letter or underscore, containing alphanumeric characters, and avoiding collisions with Python reserved keywords like {renderCodePills("`class`")}, {renderCodePills("`def`")}, or {renderCodePills("`if`")}.
                </p>
                <div className="rounded-xl border border-bad/20 bg-bad/5 p-3 text-xs text-foreground/80 flex items-start gap-2">
                  <AlertTriangle size={15} className="text-bad shrink-0 mt-0.5" />
                  <span>
                    <strong>Common Pitfall:</strong> Starting a variable name with a digit like {renderCodePills("`2nd_score = 100`")} or using reserved keywords like {renderCodePills("`class = \"Bio\"`")}, which immediately raises {renderCodePills("`SyntaxError: invalid syntax`")}.
                  </span>
                </div>
              </div>
            )}

            {activeToken === "annotation" && (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/60 pb-3">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-sm font-bold text-violet-600 dark:text-violet-400 bg-violet-500/10 px-2 py-0.5 rounded border border-violet-500/20">: Final[int]</span>
                    <span className="text-sm font-bold text-foreground">
                      is the <strong className="text-violet-600 dark:text-violet-400 font-bold">type annotation</strong> (Contract Metadata)
                    </span>
                  </div>
                  <Badge tone="neutral" className="text-xs font-mono">PEP 591 Static Check</Badge>
                </div>
                <p className="text-sm text-foreground/90 leading-relaxed">
                  <strong>Type annotations</strong> provide metadata for static type checkers like MyPy and Pyright. Annotating a variable with {renderCodePills("`Final[int]`")} signals to your IDE and CI pipeline that this binding must never be reassigned, effectively establishing compile-time constant immutability.
                </p>
                <div className="rounded-xl border border-bad/20 bg-bad/5 p-3 text-xs text-foreground/80 flex items-start gap-2">
                  <AlertTriangle size={15} className="text-bad shrink-0 mt-0.5" />
                  <span>
                    <strong>Common Pitfall:</strong> Assuming type hints enforce runtime protection. Python itself never validates annotations at execution time; writing {renderCodePills("`score: int = \"high\"`")} runs without crashing unless static analysis is run.
                  </span>
                </div>
              </div>
            )}

            {activeToken === "assign" && (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/60 pb-3">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-sm font-bold text-amber-500 bg-amber-500/10 px-2 py-0.5 rounded border border-amber-500/20">=</span>
                    <span className="text-sm font-bold text-foreground">
                      is the <strong className="text-amber-500 font-bold">assignment operator</strong> (Reference Binding)
                    </span>
                  </div>
                  <Badge tone="warn" className="text-xs font-mono">STORE_FAST Bytecode</Badge>
                </div>
                <p className="text-sm text-foreground/90 leading-relaxed">
                  The assignment operator {renderCodePills("`=`")} creates a reference binding. Python always evaluates the right-hand side first. Once the object exists on the heap, Python stores its memory pointer into the local variable slot corresponding to the left-hand name. It does <em>not</em> copy or duplicate the object.
                </p>
                <div className="rounded-xl border border-bad/20 bg-bad/5 p-3 text-xs text-foreground/80 flex items-start gap-2">
                  <AlertTriangle size={15} className="text-bad shrink-0 mt-0.5" />
                  <span>
                    <strong>Common Pitfall:</strong> Confusing single equals {renderCodePills("`=`")} (assignment) with double equals {renderCodePills("`==`")} (equality test). Writing {renderCodePills("`if score = 100:`")} triggers a syntax error.
                  </span>
                </div>
              </div>
            )}

            {activeToken === "literal" && (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/60 pb-3">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-sm font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/20">100</span>
                    <span className="text-sm font-bold text-foreground">
                      is the <strong className="text-emerald-600 dark:text-emerald-400 font-bold">value literal</strong> (Heap PyObject)
                    </span>
                  </div>
                  <Badge tone="good" className="text-xs font-mono">PyLongObject Heap</Badge>
                </div>
                <p className="text-sm text-foreground/90 leading-relaxed">
                  The number <strong>100</strong> is an integer object on the heap. Because 100 falls within Python&apos;s small integer caching range (-5 to 256), CPython reuses a pre-allocated singleton rather than allocating new memory. Any variable assigned to 100 points to this exact same heap address!
                </p>
                <div className="rounded-xl border border-bad/20 bg-bad/5 p-3 text-xs text-foreground/80 flex items-start gap-2">
                  <AlertTriangle size={15} className="text-bad shrink-0 mt-0.5" />
                  <span>
                    <strong>Common Pitfall:</strong> Writing large numeric literals with commas like {renderCodePills("`1,000,000`")}. Python interprets commas as tuple delimiters, creating {renderCodePills("`(1, 0, 0)`")}. Always use underscores: {renderCodePills("`1_000_000`")}.
                  </span>
                </div>
              </div>
            )}

            {activeToken === "reassign" && (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/60 pb-3">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-sm font-bold text-rose-600 dark:text-rose-400 bg-rose-500/10 px-2 py-0.5 rounded border border-rose-500/20">user_score += 25</span>
                    <span className="text-sm font-bold text-foreground">
                      is the <strong className="text-rose-600 dark:text-rose-400 font-bold">augmented reassignment</strong> (Pointer Shift)
                    </span>
                  </div>
                  <Badge tone="bad" className="text-xs font-mono">INPLACE_ADD</Badge>
                </div>
                <p className="text-sm text-foreground/90 leading-relaxed">
                  Because integers are immutable in Python, {renderCodePills("`user_score += 25`")} does <strong>not</strong> modify the number 100 in place. Instead, CPython computes {renderCodePills("`100 + 25 = 125`")}, allocates or retrieves the integer object 125, and moves the {renderCodePills("`user_score`")} pointer tag to the new object.
                </p>
                <div className="rounded-xl border border-bad/20 bg-bad/5 p-3 text-xs text-foreground/80 flex items-start gap-2">
                  <AlertTriangle size={15} className="text-bad shrink-0 mt-0.5" />
                  <span>
                    <strong>Common Pitfall:</strong> Assuming {renderCodePills("`user_score++`")} exists in Python. Python does not support post-increment or pre-increment operators; use {renderCodePills("`user_score += 1`")}.
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* 5 Summary Action Chips */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 sm:gap-3">
            {[
              { id: "identifier", label: "user_score", desc: "Variable name tag", color: "text-primary border-primary bg-primary/10" },
              { id: "annotation", label: ": Final[int]", desc: "Type contract", color: "text-violet-600 dark:text-violet-400 border-violet-500 bg-violet-500/10" },
              { id: "assign", label: "=", desc: "Binding operator", color: "text-amber-500 border-amber-500 bg-amber-500/10" },
              { id: "literal", label: "100", desc: "Heap PyObject", color: "text-emerald-600 dark:text-emerald-400 border-emerald-500 bg-emerald-500/10" },
              { id: "reassign", label: "+= 25", desc: "Augmented pointer shift", color: "text-rose-600 dark:text-rose-400 border-rose-500 bg-rose-500/10" },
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
          03 / EXECUTION ARCHITECTURE: CPYTHON VARIABLE LIFECYCLE
      ------------------------------------------------------------- */}
      <section id="architecture" className="space-y-6 scroll-mt-28">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-primary">
            <Server size={14} />
            <span>03 / Execution Architecture</span>
          </div>

          <div className="flex items-center gap-1.5 bg-bg-subtle/80 p-1 rounded-xl border border-border text-xs">
            <button
              type="button"
              aria-pressed={engineMode === "stepper"}
              onClick={() => setEngineMode("stepper")}
              className={`px-3 py-1.5 rounded-lg font-semibold transition-all cursor-pointer border ${focusRing} ${
                engineMode === "stepper"
                  ? "bg-primary text-primary-fg border-transparent shadow-xs font-bold"
                  : "border-border bg-card text-muted-fg shadow-xs hover:text-foreground"
              }`}
            >
              Interactive Stepper
            </button>
            <button
              type="button"
              aria-pressed={engineMode === "flow"}
              onClick={() => setEngineMode("flow")}
              className={`px-3 py-1.5 rounded-lg font-semibold transition-all cursor-pointer border ${focusRing} ${
                engineMode === "flow"
                  ? "bg-primary text-primary-fg border-transparent shadow-xs font-bold"
                  : "border-border bg-card text-muted-fg shadow-xs hover:text-foreground"
              }`}
            >
              Full Pipeline Flow
            </button>
          </div>
        </div>

        <div className="space-y-3">
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
            How CPython Binds Variables in Memory
          </h2>
          <p className="text-sm sm:text-base text-muted-fg leading-relaxed">
            Follow the 4-stage journey from symbol registration to bytecode emission, heap allocation, and reference counting garbage collection:
          </p>
        </div>

        {engineMode === "stepper" ? (
          <div className="rounded-3xl border border-border bg-card p-6 sm:p-8 space-y-6 shadow-xs">
            {/* 4-Stage Responsive Grid Stepper */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3">
              {variableStages.map((stage) => {
                const isSelected = activeStage === stage.step;
                return (
                  <button
                    key={stage.step}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => setActiveStage(stage.step)}
                    className={`p-3.5 sm:p-4 rounded-2xl border text-left transition-all cursor-pointer flex flex-col justify-between gap-2.5 min-h-[105px] w-full ${focusRing} ${
                      isSelected
                        ? stage.btnActive
                        : stage.btnInactive
                    }`}
                  >
                    <div className="flex items-center justify-between w-full">
                      <span className={`flex h-6 w-6 items-center justify-center rounded-lg text-xs font-mono ${
                        isSelected ? stage.numActive : stage.numInactive
                      }`}>
                        0{stage.step}
                      </span>
                      <span className={`text-3xs font-mono font-bold uppercase tracking-wider px-2 py-0.5 rounded-full border ${stage.badgeClass}`}>
                        {stage.badge}
                      </span>
                    </div>
                    <div className="space-y-0.5">
                      <div className="text-xs font-mono font-bold uppercase text-muted-fg">
                        Stage 0{stage.step}
                      </div>
                      <div className="text-xs sm:text-sm font-bold text-foreground leading-snug line-clamp-2">
                        {stage.title}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Active Stage Card */}
            {(() => {
              const stage = variableStages[activeStage - 1];
              return (
                <div className={`rounded-2xl p-5 sm:p-6 space-y-4 shadow-xs ${stage.cardStyle}`}>
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/50 pb-3">
                    <div className="flex items-center gap-2">
                      <span className={`h-2.5 w-2.5 rounded-full ${stage.dotStyle}`} />
                      <span className="text-xs font-mono font-bold uppercase tracking-wider text-muted-fg">
                        STAGE 0{stage.step} OF 04
                      </span>
                    </div>
                    <span className={`text-xs font-mono font-bold px-2.5 py-0.5 rounded-full border ${stage.badgeClass}`}>
                      {stage.badge}
                    </span>
                  </div>

                  <div className="space-y-1">
                    <h3 className="text-lg sm:text-xl font-bold text-foreground">
                      {stage.title}
                    </h3>
                    <p className="text-xs sm:text-sm text-foreground/90 leading-relaxed font-medium">
                      {stage.whatHappens}
                    </p>
                  </div>

                  {/* Input vs Output Box */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
                    <div className="rounded-xl border border-border/80 bg-card p-3.5 space-y-1">
                      <div className="text-2xs font-bold uppercase tracking-wider text-muted-fg">
                        Input Expression / State:
                      </div>
                      <div className="font-mono text-xs text-foreground font-semibold">
                        {stage.sampleInput}
                      </div>
                    </div>
                    <div className="rounded-xl border border-border/80 bg-card p-3.5 space-y-1">
                      <div className="text-2xs font-bold uppercase tracking-wider text-muted-fg">
                        Runtime Internal State:
                      </div>
                      <div className="font-mono text-xs text-foreground font-semibold">
                        {stage.sampleOutput}
                      </div>
                    </div>
                  </div>

                  {/* Deep Internals */}
                  <div className={`rounded-xl border p-4 space-y-1.5 ${stage.boxBg}`}>
                    <span className="text-xs font-bold uppercase tracking-wider text-foreground flex items-center gap-1.5">
                      <Zap size={13} className={stage.accentText} /> CPython Engine Internals:
                    </span>
                    <p className="text-xs sm:text-sm text-foreground/85 leading-relaxed">
                      {stage.internals}
                    </p>
                  </div>

                  {/* Pagination Actions */}
                  <div className="flex items-center justify-between pt-2">
                    <button
                      type="button"
                      disabled={activeStage === 1}
                      onClick={() => setActiveStage((prev) => Math.max(1, prev - 1))}
                      className="px-3.5 py-1.5 rounded-xl border border-border bg-card text-xs font-semibold text-muted-fg hover:text-foreground disabled:opacity-30 disabled:pointer-events-none transition-all cursor-pointer"
                    >
                      ◀ Previous Stage
                    </button>
                    {activeStage < 4 ? (
                      <button
                        type="button"
                        onClick={() => setActiveStage((prev) => Math.min(4, prev + 1))}
                        className="px-4 py-1.5 rounded-xl border border-primary bg-primary text-primary-fg text-xs font-bold hover:opacity-90 transition-all cursor-pointer flex items-center gap-1 shadow-xs"
                      >
                        <span>Next Stage</span>
                        <ChevronRight size={14} />
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => scrollToSection("matrix")}
                        className="px-4 py-1.5 rounded-xl border border-primary bg-primary text-primary-fg text-xs font-bold hover:opacity-90 transition-all cursor-pointer flex items-center gap-1 shadow-xs"
                      >
                        <span>Explore Matrix</span>
                        <ChevronRight size={14} />
                      </button>
                    )}
                  </div>
                </div>
              );
            })()}
          </div>
        ) : (
          /* Full Flow Overview Cards */
          <div className="space-y-4">
            {variableStages.map((stage) => (
              <div
                key={stage.step}
                className={`rounded-2xl p-5 sm:p-6 space-y-3 border shadow-xs ${stage.cardStyle}`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-mono font-bold uppercase text-muted-fg">
                    Stage 0{stage.step}
                  </span>
                  <span className={`text-2xs font-mono px-2 py-0.5 rounded-full border ${stage.badgeClass}`}>
                    {stage.badge}
                  </span>
                </div>
                <h3 className="text-base font-bold text-foreground">{stage.title}</h3>
                <p className="text-xs sm:text-sm text-foreground/85 leading-relaxed">
                  {stage.internals}
                </p>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* -------------------------------------------------------------
          04 / INTERACTIVE COMPARISON MATRIX
      ------------------------------------------------------------- */}
      <section id="matrix" className="space-y-6 scroll-mt-28">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-primary">
            <Sliders size={14} />
            <span>04 / Architecture Comparison Matrix</span>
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
              Interactive Tabs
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
              Side-by-Side Table
            </button>
          </div>
        </div>

        <div className="space-y-3">
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
            Variables &amp; Constants Decision Matrix
          </h2>
          <p className="text-sm sm:text-base text-muted-fg leading-relaxed">
            Compare essential Python variable mechanisms against traditional language paradigms and production idioms:
          </p>
        </div>

        {matrixMode === "cards" ? (
          <div className="rounded-3xl border border-border bg-card p-6 sm:p-8 space-y-6 shadow-xs">
            {/* Dimension Pills */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {matrixDimensions.map((dim, idx) => {
                const isSelected = activeDimension === idx;
                return (
                  <button
                    key={idx}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => setActiveDimension(idx)}
                    className={`p-3 rounded-xl border text-left transition-all cursor-pointer text-xs ${focusRing} ${
                      isSelected
                        ? dim.activeTabClass
                        : "border-border bg-bg-subtle/50 text-muted-fg hover:text-foreground"
                    }`}
                  >
                    <div className="font-bold truncate">{dim.title}</div>
                    <div className="text-2xs opacity-80 truncate">{dim.tag}</div>
                  </button>
                );
              })}
            </div>

            {/* Active Dimension Details */}
            {(() => {
              const dim = matrixDimensions[activeDimension];
              return (
                <div className={`rounded-2xl p-5 sm:p-6 space-y-4 border ${dim.colorBorder} ${dim.colorBg}`}>
                  <div className="space-y-1">
                    <span className="text-xs font-bold uppercase tracking-wider text-muted-fg">
                      Core Architectural Question:
                    </span>
                    <h3 className="text-lg sm:text-xl font-bold text-foreground">
                      {dim.question}
                    </h3>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="rounded-xl border border-border/80 bg-card p-4 space-y-1.5">
                      <span className="text-xs font-bold uppercase tracking-wider text-muted-fg">
                        Traditional / Alternative Model:
                      </span>
                      <p className="text-xs sm:text-sm text-foreground/85 leading-relaxed">
                        {dim.optionA}
                      </p>
                    </div>
                    <div className="rounded-xl border border-primary/20 bg-card p-4 space-y-1.5">
                      <span className="text-xs font-bold uppercase tracking-wider text-primary">
                        Python Architecture Model:
                      </span>
                      <p className="text-xs sm:text-sm text-foreground/85 leading-relaxed">
                        {dim.optionB}
                      </p>
                    </div>
                  </div>

                  <div className="rounded-xl border border-primary/25 bg-card/90 p-4 space-y-1">
                    <span className="text-xs font-bold uppercase tracking-wider text-primary flex items-center gap-1.5">
                      <Lightbulb size={13} /> Production Insight:
                    </span>
                    <p className="text-xs sm:text-sm text-foreground/90 font-medium">
                      {dim.highlight}
                    </p>
                  </div>
                </div>
              );
            })()}
          </div>
        ) : (
          /* Table Mode */
          <div className="overflow-x-auto rounded-2xl border border-border bg-card shadow-xs">
            <table className="w-full text-left text-xs sm:text-sm border-collapse">
              <thead>
                <tr className="border-b border-border bg-bg-subtle/70 text-foreground font-bold">
                  <th className="p-3.5 sm:p-4">Dimension</th>
                  <th className="p-3.5 sm:p-4">Traditional / Baseline</th>
                  <th className="p-3.5 sm:p-4">Python Engine Model</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {matrixDimensions.map((dim, idx) => (
                  <tr key={idx} className="hover:bg-bg-subtle/30">
                    <td className="p-3.5 sm:p-4 font-bold text-foreground align-top">
                      {dim.title}
                    </td>
                    <td className="p-3.5 sm:p-4 text-muted-fg align-top leading-relaxed">
                      {dim.optionA}
                    </td>
                    <td className="p-3.5 sm:p-4 text-foreground/90 align-top leading-relaxed font-medium">
                      {dim.optionB}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* -------------------------------------------------------------
          05 / ESSENTIAL SYNTAX & GRAMMAR
      ------------------------------------------------------------- */}
      {enriched.syntax_reference ? (
        <section id="syntax-reference" className="space-y-6 scroll-mt-28">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-primary">
            <Terminal size={14} />
            <span>05 / Syntax Reference</span>
          </div>

          <div className="space-y-3">
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
              Essential Syntax &amp; Language Grammar
            </h2>
            <p className="text-sm sm:text-base text-muted-fg leading-relaxed">
              Standard Python variable assignment rules, operator precedence, and constant conventions:
            </p>
          </div>

          <div className="rounded-3xl border border-primary/30 bg-card p-6 sm:p-7 space-y-4 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
              <div className="flex items-center gap-2 font-bold text-foreground text-sm sm:text-base">
                <Code2 size={16} className="text-primary" />
                <span>Variable Syntax Specification</span>
              </div>
              <Badge tone="primary" className="text-3xs font-mono">Python 3</Badge>
            </div>
            <CodeCard
              code={stripCodeFences(enriched.syntax_reference)}
              caption="variables_syntax_reference.py"
              runnable={true}
            />
          </div>
        </section>
      ) : null}

      {/* -------------------------------------------------------------
          06 / STEP-BY-STEP HANDS-ON WALKTHROUGHS
      ------------------------------------------------------------- */}
      {workedExamples.length > 0 ? (
        <section id="examples" className="space-y-6 scroll-mt-28">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-primary">
            <BookOpen size={14} />
            <span>06 / Hands-on Walkthroughs</span>
          </div>

          <div className="space-y-3">
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
              Step-by-Step Hands-on Walkthroughs
            </h2>
            <p className="text-sm sm:text-base text-muted-fg leading-relaxed">
              Progress through practical implementations, from baseline state management to enterprise microservice configuration:
            </p>
          </div>

          <div className="space-y-8">
            {workedExamples.map((ex: any, idx: number) => {
              const parsed = parseTierHeading(ex.title);
              const difficultyPill =
                ex.difficulty?.toLowerCase() === "advanced"
                  ? "bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/25"
                  : ex.difficulty?.toLowerCase() === "intermediate"
                  ? "bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/25"
                  : "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/25";

              return (
                <div
                  key={idx}
                  className="rounded-3xl border border-border/80 bg-card p-6 sm:p-8 space-y-6 shadow-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold border ${difficultyPill}`}>
                          Walkthrough 0{idx + 1} · {ex.difficulty || "Practice"}
                        </span>
                        {parsed.tier ? (
                          <span className={parsed.tier.className}>
                            {parsed.tier.label}
                          </span>
                        ) : null}
                      </div>
                      <h3 className="text-lg sm:text-xl font-bold text-foreground">
                        {parsed.cleanTitle || ex.title}
                      </h3>
                    </div>
                    <Badge tone="neutral" className="text-xs font-mono">Example #{idx + 1}</Badge>
                  </div>

                  {ex.problem ? (
                    <div className="rounded-2xl border border-border bg-bg-subtle/50 p-4 sm:p-5 space-y-2">
                      <span className="text-xs font-bold uppercase tracking-wider text-muted-fg flex items-center gap-1.5">
                        <HelpCircle size={14} className="text-primary" /> Problem Scenario
                      </span>
                      <p className="text-sm text-foreground/90 leading-relaxed font-medium">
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
                        onClick={() => handleCopy(ex.solution || ex.code || "", `ex-${idx}`)}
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
                      code={stripCodeFences(ex.solution || ex.code || "")}
                      caption={parsed.cleanTitle || ex.title}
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
      ) : null}

      {/* -------------------------------------------------------------
          07 / FREQUENT TRAPS TO AVOID
      ------------------------------------------------------------- */}
      {pitfalls.length > 0 ? (
        <section id="pitfalls" className="space-y-6 scroll-mt-28">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-rose-600 dark:text-rose-400">
            <Bug size={14} />
            <span>07 / Common Traps to Avoid</span>
          </div>

          <div className="space-y-3">
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
              Frequent Traps &amp; How to Avoid Them
            </h2>
            <p className="text-sm sm:text-base text-muted-fg leading-relaxed">
              Study common syntax violations, reserved keyword collisions, and memory aliasing bugs:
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
                        Trap {idx + 1}: {parsed.cleanTitle || pit.name}
                      </span>
                    </div>
                    {parsed.tier ? (
                      <span className={parsed.tier.className}>
                        {parsed.tier.label}
                      </span>
                    ) : null}
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                    {/* The Bug (Avoid) */}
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

                    {/* The Clean Fix */}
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
                          <span>Follow PEP 8 identifier guidelines and write explicit, defensive variable bindings.</span>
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
      ) : null}

      {/* -------------------------------------------------------------
          08 / REAL-WORLD SYSTEMS IN ACTION
      ------------------------------------------------------------- */}
      {realWorld.length > 0 ? (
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
                const isSelected = systemFilter === idx;
                const shortLabel = rw.industry || `System #${idx + 1}`;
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
                    {shortLabel}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-3">
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
              Production Architecture in Action
            </h2>
            <p className="text-sm sm:text-base text-muted-fg leading-relaxed">
              Explore how high-throughput systems leverage typing.Final constants and reference memory models:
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
                            {rw.industry || "Production System"}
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
                          {rw.company_context || rw.scenario || "Mission-critical enterprise infrastructure deployed in production environments."}
                        </p>
                      </div>

                      <div className="rounded-2xl border border-primary/25 bg-primary/5 p-4 sm:p-5 space-y-2">
                        <span className="text-xs font-bold uppercase tracking-wider text-primary flex items-center gap-1.5">
                          <Zap size={14} /> Why Python Works Here
                        </span>
                        <p className="text-xs sm:text-sm text-foreground/90 leading-relaxed">
                          {rw.explanation || "Python provides expressive syntax, robust typing annotations, and deterministic reference tracking."}
                        </p>
                      </div>
                    </div>

                    {rw.code ? (
                      <div className="space-y-2">
                        <div className="flex items-center justify-between text-xs text-muted-fg">
                          <span className="font-bold uppercase tracking-wider flex items-center gap-1.5">
                            <Code2 size={14} className="text-good" /> Production Code Wrapper
                          </span>
                          <button
                            type="button"
                            aria-label="Copy code to clipboard"
                            onClick={() => handleCopy(rw.code || "", `rw-${actualIdx}`)}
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
                          code={stripCodeFences(rw.code)}
                          caption={cleanTitle}
                          runnable={true}
                          expectedOutput={rw.output}
                        />
                      </div>
                    ) : null}
                  </div>
                );
              })}
          </div>
        </section>
      ) : null}

      {/* -------------------------------------------------------------
          09 / CASE STUDY (if available)
      ------------------------------------------------------------- */}
      {caseStudy ? (
        <section id="case-study" className="rounded-3xl border border-border/80 bg-card p-6 sm:p-10 space-y-6 shadow-xs scroll-mt-28">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
            <div className="space-y-1">
              <span className="text-xs font-bold uppercase tracking-wider text-violet-600 dark:text-violet-400">
                Industry Architecture Deep Dive
              </span>
              <h2 className="text-xl sm:text-2xl font-bold text-foreground">
                Case Study: {caseStudy.company || "Enterprise Scale"}
              </h2>
            </div>
            {caseStudy.scale ? (
              <Badge tone="primary" className="text-xs font-mono">{caseStudy.scale}</Badge>
            ) : null}
          </div>

          {caseStudy.architecture_overview || caseStudy.how_they_use_it ? (
            <p className="text-sm text-foreground/90 leading-relaxed">
              {caseStudy.architecture_overview || caseStudy.how_they_use_it}
            </p>
          ) : null}

          {caseStudy.code_pattern ? (
            <CodeCard code={stripCodeFences(caseStudy.code_pattern)} caption="Production Architecture Pattern" runnable={true} />
          ) : null}

          {caseStudy.key_takeaways?.length ? (
            <div className="space-y-2">
              <span className="text-xs font-bold uppercase tracking-wider text-primary">Architecture Takeaways:</span>
              <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs sm:text-sm">
                {caseStudy.key_takeaways.map((takeaway: string, tIdx: number) => (
                  <li key={tIdx} className="flex items-start gap-2 rounded-xl border border-border bg-bg-subtle/50 p-3">
                    <CheckCircle2 size={14} className="text-primary shrink-0 mt-0.5" />
                    <span>{takeaway}</span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </section>
      ) : null}

      {/* -------------------------------------------------------------
          10 / STEP-BY-STEP GUIDED CODING LABS
      ------------------------------------------------------------- */}
      {guidedExercises.length > 0 ? (
        <section id="guided-exercises" className="space-y-6 scroll-mt-28">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-primary">
            <Code size={14} />
            <span>10 / Guided Coding Labs</span>
          </div>

          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
                Step-by-Step Guided Coding Labs
              </h2>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                <Sparkles size={12} />
                {guidedExercises.length} Structured Challenges
              </span>
            </div>
            <p className="text-sm sm:text-base text-muted-fg leading-relaxed">
              Work through these guided challenges to practice simultaneous swapping, naming rules, and augmented assignments. Follow the instructions and run your code:
            </p>
          </div>

          <RevealNotice message={secrets.noticeFor(labsPath)} />
          <div className="space-y-8">
            {guidedExercises.map((ex: any, idx: number) => {
              const isSolutionRevealed = Boolean(revealedExerciseSolutions[idx]);
              const areHintsRevealed = Boolean(revealedHints[idx]);
              const labSolution = secrets.get<string>(`${labsPath}.${idx}.solution`);
              const labExpected = secrets.get<string>(`${labsPath}.${idx}.expected_output`);
              const labHints = secrets.get<string[]>(`${labsPath}.${idx}.hints`) ?? [];
              const parsed = parseTierHeading(ex.title);
              const tierBadge =
                idx === 0
                  ? { label: "Level 1 · Foundation", dot: "bg-emerald-500", text: "text-emerald-700 dark:text-emerald-400", border: "border-emerald-500/25", bg: "bg-emerald-500/10" }
                  : idx === 1
                  ? { label: "Level 2 · Applied", dot: "bg-amber-500", text: "text-amber-700 dark:text-amber-400", border: "border-amber-500/25", bg: "bg-amber-500/10" }
                  : { label: "Level 3 · Architecture Lab", dot: "bg-violet-500", text: "text-violet-700 dark:text-violet-300", border: "border-violet-500/30", bg: "bg-violet-500/15" };

              return (
                <div
                  key={idx}
                  className="rounded-3xl border border-border/80 bg-card p-6 sm:p-8 space-y-6 shadow-xs"
                >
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
                        {parsed.cleanTitle || ex.title}
                      </h3>
                    </div>
                    {ex.xp_reward ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-500/10 text-amber-700 dark:text-amber-400 border border-amber-500/25 font-mono">
                        <Zap size={12} /> +{ex.xp_reward} XP
                      </span>
                    ) : null}
                  </div>

                  {ex.instructions ? (
                    <div className="rounded-2xl border border-border bg-bg-subtle/50 p-4 sm:p-5 space-y-2">
                      <span className="text-xs font-bold uppercase tracking-wider text-muted-fg flex items-center gap-1.5">
                        <HelpCircle size={14} className="text-primary" /> Goal &amp; Specifications
                      </span>
                      <p className="text-sm text-foreground/90 leading-relaxed font-medium">
                        {ex.instructions}
                      </p>
                    </div>
                  ) : null}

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

                  {ex.starter_code ? (
                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-xs text-muted-fg">
                        <span className="font-bold uppercase tracking-wider flex items-center gap-1.5">
                          <Terminal size={14} className="text-primary" /> Interactive Workspace
                        </span>
                        <span className="text-2xs text-muted-fg">Edit &amp; click &ldquo;Run Code&rdquo; to test</span>
                      </div>
                      <CodeCard
                        code={stripCodeFences(ex.starter_code)}
                        caption={`${(parsed.cleanTitle || ex.title).toLowerCase().replace(/[^a-z0-9]+/g, "_")}.py`}
                        runnable={true}
                        expectedOutput={labExpected}
                      />
                    </div>
                  ) : null}

                  {ex.common_mistakes?.length ? (
                    <div className="rounded-2xl border border-border/80 bg-bg-subtle/40 p-4 space-y-2">
                      <span className="text-xs font-bold uppercase tracking-wider text-muted-fg flex items-center gap-1.5">
                        <Bug size={13} className="text-rose-500" /> Watch Out For:
                      </span>
                      <ul className="space-y-1 list-disc pl-5 text-xs text-muted-fg">
                        {ex.common_mistakes.map((mistake: string, mIdx: number) => (
                          <li key={mIdx}>{renderCodePills(mistake)}</li>
                        ))}
                      </ul>
                    </div>
                  ) : null}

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
                        <div
                          id={`lab-solution-${idx}`}
                          className="rounded-2xl border border-emerald-500/25 bg-emerald-500/5 p-4 sm:p-5 space-y-3"
                        >
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-bold text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5">
                              <CheckCircle2 size={14} /> Verified Solution
                            </span>
                            <button
                              type="button"
                              aria-label="Copy solution code"
                              onClick={() => handleCopy(labSolution ?? "", `lab-sol-${idx}`)}
                              className={`inline-flex items-center gap-1 rounded-md border border-border bg-card px-2 py-1 text-2xs font-medium hover:bg-bg-subtle transition-colors ${focusRing}`}
                            >
                              {copiedSnippet === `lab-sol-${idx}` ? (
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
                            code={stripCodeFences((labSolution ?? ""))}
                            caption={`${(parsed.cleanTitle || ex.title).toLowerCase().replace(/[^a-z0-9]+/g, "_")}_solution.py`}
                            runnable={true}
                            expectedOutput={labExpected}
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
      ) : null}

      {/* -------------------------------------------------------------
          11 / OPEN-ENDED PRACTICE TASKS
      ------------------------------------------------------------- */}
      {practiceTasks.length > 0 ? (
        <section id="practice-tasks" className="space-y-6 scroll-mt-28">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-primary">
            <ListChecks size={14} />
            <span>11 / Open-Ended Practice Tasks</span>
          </div>

          <div className="space-y-3">
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
              Open-Ended Practice Tasks
            </h2>
            <p className="text-sm sm:text-base text-muted-fg leading-relaxed">
              Apply what you&apos;ve learned with these hands-on challenges. Write your solution in the browser editor, meet the specifications, and verify your output:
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

                  {task.description ? (
                    <div className="rounded-2xl border border-border bg-bg-subtle/50 p-4 sm:p-5 space-y-2">
                      <span className="text-xs font-bold uppercase tracking-wider text-muted-fg flex items-center gap-1.5">
                        <HelpCircle size={14} className="text-primary" /> Challenge Scenario
                      </span>
                      <p className="text-sm text-foreground/90 leading-relaxed font-medium">
                        {task.description}
                      </p>
                    </div>
                  ) : null}

                  {task.requirements?.length ? (
                    <div className="rounded-2xl border border-primary/20 bg-primary/5 p-4 sm:p-5 space-y-2.5">
                      <span className="text-xs font-bold uppercase tracking-wider text-primary flex items-center gap-1.5">
                        <CheckCircle2 size={14} /> Requirements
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

                  {task.starter_code ? (
                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-xs text-muted-fg">
                        <span className="font-bold uppercase tracking-wider flex items-center gap-1.5">
                          <Code2 size={14} className="text-good" /> Starter Template
                        </span>
                        <span className="text-2xs text-muted-fg">Edit &amp; click &ldquo;Run Code&rdquo;</span>
                      </div>
                      <CodeCard
                        code={stripCodeFences(task.starter_code)}
                        caption={`${task.title.toLowerCase().replace(/[^a-z0-9]+/g, "_")}.py`}
                        runnable={true}
                      />
                    </div>
                  ) : null}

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
                        <div
                          id={`practice-solution-${idx}`}
                          className="rounded-2xl border border-emerald-500/25 bg-emerald-500/5 p-4 sm:p-5 space-y-3"
                        >
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-bold text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5">
                              <CheckCircle2 size={14} /> Reference Model Solution
                            </span>
                            <button
                              type="button"
                              aria-label="Copy solution code"
                              onClick={() => handleCopy(taskSolution ?? "", `task-sol-${idx}`)}
                              className={`inline-flex items-center gap-1 rounded-md border border-border bg-card px-2 py-1 text-2xs font-medium hover:bg-bg-subtle transition-colors ${focusRing}`}
                            >
                              {copiedSnippet === `task-sol-${idx}` ? (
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
                            code={stripCodeFences((taskSolution ?? ""))}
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
      ) : null}

      {/* -------------------------------------------------------------
          12 / CORE ARCHITECTURE GLOSSARY & KEY TAKEAWAYS
      ------------------------------------------------------------- */}
      <section id="key-takeaways" className="space-y-6 scroll-mt-28">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-primary">
          <Sparkles size={14} />
          <span>12 / Key Takeaways &amp; Glossary</span>
        </div>

        <div className="space-y-3">
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
            Core Architecture Glossary: Key Concepts Demystified
          </h2>
          <p className="text-sm sm:text-base text-muted-fg leading-relaxed">
            Essential reference terminology defining Python&apos;s runtime memory management and symbol bindings:
          </p>
        </div>

        {/* Glossary Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="rounded-2xl border border-cyan-500/25 bg-card p-5 space-y-2 shadow-xs">
            <div className="flex items-center gap-2">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-cyan-500/10 text-cyan-600 dark:text-cyan-300 font-mono text-xs font-bold">
                Py
              </span>
              <h3 className="text-sm font-bold text-foreground">PyObject</h3>
            </div>
            <p className="text-xs sm:text-sm text-muted-fg leading-relaxed">
              The fundamental base C structure for all Python data on the heap. Contains reference counter <code>ob_refcnt</code> and type descriptor pointer <code>ob_type</code>.
            </p>
          </div>

          <div className="rounded-2xl border border-violet-500/25 bg-card p-5 space-y-2 shadow-xs">
            <div className="flex items-center gap-2">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-violet-500/10 text-violet-600 dark:text-violet-300 font-mono text-xs font-bold">
                Ref
              </span>
              <h3 className="text-sm font-bold text-foreground">Reference Counting</h3>
            </div>
            <p className="text-xs sm:text-sm text-muted-fg leading-relaxed">
              CPython&apos;s primary garbage collector mechanism. Tracks how many variables point to an object. When count reaches zero, memory is deallocated instantly.
            </p>
          </div>

          <div className="rounded-2xl border border-amber-500/25 bg-card p-5 space-y-2 shadow-xs">
            <div className="flex items-center gap-2">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-amber-500/10 text-amber-700 dark:text-amber-300 font-mono text-xs font-bold">
                Int
              </span>
              <h3 className="text-sm font-bold text-foreground">Small Integer Cache</h3>
            </div>
            <p className="text-xs sm:text-sm text-muted-fg leading-relaxed">
              Pre-allocated global array of integer singletons from -5 to 256 created at interpreter startup to optimize common counting and loop operations.
            </p>
          </div>

          <div className="rounded-2xl border border-emerald-500/25 bg-card p-5 space-y-2 shadow-xs">
            <div className="flex items-center gap-2">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 font-mono text-xs font-bold">
                Fin
              </span>
              <h3 className="text-sm font-bold text-foreground">typing.Final</h3>
            </div>
            <p className="text-xs sm:text-sm text-muted-fg leading-relaxed">
              PEP 591 typing construct that specifies an identifier is immutable, allowing linters and type checkers to catch reassignments before runtime.
            </p>
          </div>
        </div>

        {/* Key Takeaways */}
        {keyTakeaways.length > 0 ? (
          <div className="rounded-3xl border border-primary/20 bg-primary/5 p-6 sm:p-8 space-y-4 shadow-xs mt-6">
            <span className="text-xs font-bold uppercase tracking-wider text-primary flex items-center gap-1.5">
              <Sparkles size={14} /> Architectural Review Points:
            </span>
            <ul className="grid grid-cols-1 md:grid-cols-2 gap-3.5 text-sm">
              {keyTakeaways.map((point: string, pIdx: number) => (
                <li key={pIdx} className="flex items-start gap-2.5 rounded-xl border border-border bg-card p-3.5 shadow-2xs">
                  <CheckCircle2 size={16} className="text-primary shrink-0 mt-0.5" />
                  <span className="text-foreground/90 leading-relaxed font-medium">{renderCodePills(point)}</span>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </section>

      {/* -------------------------------------------------------------
          13 / SELF-CHECK CONCEPT BOOSTER
      ------------------------------------------------------------- */}
      {quizBooster.length > 0 ? (
        <section id="quiz-booster" className="space-y-6 scroll-mt-28">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-primary">
            <HelpCircle size={14} />
            <span>13 / Knowledge Assessment Quiz Booster</span>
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

                <div
                  role="radiogroup"
                  aria-label="Answer options"
                  className="grid grid-cols-1 gap-2.5"
                >
                  {currentQ.options.map((opt: string, optIdx: number) => {
                    const isSelected = selectedOpt === optIdx;
                    const isTargetCorrect = optIdx === quizAnswer;

                    let btnClass = "border-border bg-bg-subtle/50 hover:bg-card hover:border-primary/40 text-foreground";
                    let badgeClass = "border-border bg-card text-muted-fg";

                    if (hasAnswered) {
                      if (isTargetCorrect) {
                        btnClass = "border-emerald-500/50 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300 font-semibold";
                        badgeClass = "border-emerald-500/40 bg-emerald-500 text-white font-bold";
                      } else if (isSelected) {
                        btnClass = "border-rose-500/50 bg-rose-500/10 text-rose-800 dark:text-rose-300 font-semibold";
                        badgeClass = "border-rose-500/40 bg-rose-500 text-white font-bold";
                      } else {
                        btnClass = "border-border/60 bg-bg-subtle/30 opacity-60 text-muted-fg";
                        badgeClass = "border-border/50 bg-card text-muted-fg/60";
                      }
                    }

                    return (
                      <button
                        key={optIdx}
                        type="button"
                        role="radio"
                        aria-checked={isSelected}
                        disabled={hasAnswered}
                        onClick={() => handleSelectQuizAnswer(activeQuizIndex, optIdx)}
                        className={`p-3.5 sm:p-4 rounded-2xl border text-left transition-all cursor-pointer flex items-center gap-3.5 ${focusRing} ${btnClass}`}
                      >
                        <span
                          className={`h-7 w-7 rounded-xl border flex items-center justify-center text-xs font-mono shrink-0 transition-colors ${badgeClass}`}
                        >
                          {String.fromCharCode(65 + optIdx)}
                        </span>
                        <span className="text-xs sm:text-sm leading-relaxed flex-1">
                          {opt}
                        </span>
                        {hasAnswered && isTargetCorrect && (
                          <CheckCircle2 size={18} className="text-emerald-500 shrink-0" />
                        )}
                        {hasAnswered && isSelected && !isTargetCorrect && (
                          <XCircle size={18} className="text-rose-500 shrink-0" />
                        )}
                      </button>
                    );
                  })}
                </div>

                {hasAnswered && (
                  <div
                    className={`rounded-2xl border p-4 sm:p-5 space-y-2 animate-in fade-in duration-200 ${
                      isCorrect
                        ? "border-emerald-500/30 bg-emerald-500/5 text-emerald-900 dark:text-emerald-200"
                        : "border-rose-500/30 bg-rose-500/5 text-rose-900 dark:text-rose-200"
                    }`}
                  >
                    <div className="flex items-center gap-2 font-bold text-xs sm:text-sm">
                      {isCorrect ? (
                        <>
                          <CheckCircle2 size={16} className="text-emerald-500 shrink-0" />
                          <span>Spot on! Excellent deduction.</span>
                        </>
                      ) : (
                        <>
                          <XCircle size={16} className="text-rose-500 shrink-0" />
                          <span>Not quite. Let&apos;s review the core principle:</span>
                        </>
                      )}
                    </div>
                    {quizExplain && (
                      <p className="text-xs sm:text-sm text-foreground/85 leading-relaxed pl-6">
                        {renderCodePills(quizExplain ?? "")}
                      </p>
                    )}
                  </div>
                )}

                <div className="flex items-center justify-between pt-2 border-t border-border/60">
                  <button
                    type="button"
                    disabled={activeQuizIndex === 0}
                    onClick={() => setActiveQuizIndex((prev) => Math.max(0, prev - 1))}
                    className="px-3.5 py-1.5 rounded-xl border border-border bg-card text-xs font-semibold text-muted-fg hover:text-foreground disabled:opacity-30 disabled:pointer-events-none transition-all cursor-pointer"
                  >
                    ◀ Previous
                  </button>

                  <div className="flex items-center gap-1.5 text-xs text-muted-fg font-mono">
                    <span>{activeQuizIndex + 1}</span>
                    <span>/</span>
                    <span>{quizBooster.length}</span>
                  </div>

                  <button
                    type="button"
                    disabled={activeQuizIndex === quizBooster.length - 1}
                    onClick={() => setActiveQuizIndex((prev) => Math.min(quizBooster.length - 1, prev + 1))}
                    className="px-4 py-1.5 rounded-xl border border-primary bg-primary text-primary-fg text-xs font-bold hover:opacity-90 disabled:opacity-30 disabled:pointer-events-none transition-all cursor-pointer flex items-center gap-1 shadow-xs"
                  >
                    <span>Next</span>
                    <ChevronRight size={14} />
                  </button>
                </div>
              </div>
            );
          })()}
        </section>
      ) : null}

      {/* -------------------------------------------------------------
          14 / STUDY GUIDE & FAQ
      ------------------------------------------------------------- */}
      {faqList.length > 0 ? (
        <section id="study-guide" className="space-y-6 pt-8 border-t border-border/80 scroll-mt-28">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-primary">
                <CheckCircle2 size={14} />
                <span>14 / Study Guide &amp; FAQ</span>
              </div>
              <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
                Frequently Asked Questions &amp; Pro Tips
              </h2>
            </div>
            <Badge tone="primary" className="text-xs font-mono">
              FAQ &amp; References
            </Badge>
          </div>

          <div className="rounded-3xl border border-sky-500/30 bg-gradient-to-r from-sky-500/10 via-card to-card p-6 sm:p-7 shadow-xs space-y-3">
            <div className="flex items-center gap-2.5 text-sky-600 dark:text-sky-400 font-bold text-sm sm:text-base">
              <Lightbulb size={20} className="text-sky-500 shrink-0" />
              <span>Growth Mindset: Intuition Solidifies with Hands-on Execution</span>
            </div>
            <p className="text-sm sm:text-base text-foreground/90 leading-relaxed">
              Mastery develops through iterative experimentation. Every software engineer refines their mental models by testing code, observing outputs, and troubleshooting errors. <strong>Return to these references anytime as you build your own projects.</strong>
            </p>
          </div>

          {/* Topic-Specific Frequently Asked Questions */}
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
              Curious to dive deeper into Python&apos;s memory architecture, variables, and constants? Here are high-yield search terms with clear, practical explanations:
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {[
                {
                  query: "Python variables memory model PyObject reference counting",
                  desc: "Learn how CPython stores objects on the heap and manages memory automatically with ob_refcnt.",
                },
                {
                  query: "Python typing.Final PEP 591 constant immutability tutorial",
                  desc: "Discover how static type checkers use Final qualifiers to prevent variable reassignment in enterprise code.",
                },
                {
                  query: "Python multiple assignment tuple unpacking atomic swap",
                  desc: "Understand how Python evaluates right-hand expressions into tuples to swap state in a single line.",
                },
                {
                  query: "Python small integer caching memory optimization",
                  desc: "Explore why Python pre-allocates numbers -5 through 256 as global singletons for memory performance.",
                },
                {
                  query: "Python LEGB scope variable shadowing best practices",
                  desc: "Learn the four-level name resolution order and how to prevent local variables from shadowing built-ins.",
                },
                {
                  query: "Python sys.getrefcount garbage collection internals",
                  desc: "How to inspect the reference counts of living objects in memory for performance profiling.",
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
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {[
                {
                  name: "id()",
                  href: "/reference/builtin/builtin-id",
                  badge: "Identity",
                  desc: "Return the unique memory address (identity integer) of any Python object on the heap.",
                },
                {
                  name: "type()",
                  href: "/reference/builtin/builtin-type",
                  badge: "Introspection",
                  desc: "Inspect runtime data types and verify whether variables are strings, integers, or lists.",
                },
                {
                  name: "globals()",
                  href: "/reference/builtin/builtin-globals",
                  badge: "Symbol Table",
                  desc: "Examine the current module global symbol dictionary mapping variable names to heap objects.",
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
                href="https://docs.python.org/3/tutorial/introduction.html#using-python-as-a-calculator"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-xs text-primary hover:underline font-medium"
              >
                <span>Python 3 Official Tutorial — Variables &amp; Types</span>
                <ExternalLink size={12} />
              </a>
              <span className="text-muted-fg/40 text-xs">·</span>
              <a
                href="https://peps.python.org/pep-0591/"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-xs text-primary hover:underline font-medium"
              >
                <span>PEP 591 — Adding a Final Qualifier to typing</span>
                <ExternalLink size={12} />
              </a>
              <span className="text-muted-fg/40 text-xs">·</span>
              <a
                href="https://docs.python.org/3/reference/datamodel.html#objects-values-and-types"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-xs text-primary hover:underline font-medium"
              >
                <span>Python Data Model — Objects, values, and types</span>
                <ExternalLink size={12} />
              </a>
            </div>
          </div>
        </section>
      ) : null}

      {/* -------------------------------------------------------------
          Ready for Action: Bridge to Practice & Quiz
      ------------------------------------------------------------- */}
      <section className="rounded-3xl border border-primary/30 bg-gradient-to-b from-primary/10 via-card to-card p-6 sm:p-10 shadow-sm space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border/60 pb-6">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-primary">
              <Sparkles size={14} />
              <span>Ready for Action</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
              You&apos;ve Mastered Variables &amp; Constants!
            </h2>
            <p className="text-sm text-muted-fg leading-relaxed">
              You understand reference pointers, dynamic heap bindings, small integer caching, and immutability contracts. Now prove your knowledge with hands-on exercises.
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
            <p className="text-xs text-muted-fg">Swap user coordinates and declare immutable configuration parameters.</p>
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
