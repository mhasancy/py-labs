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
import lessonData from "@/content/lessons-public/data-types-conversion.json";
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

export function DataTypesConversionView({ lesson, signedIn = false }: { lesson: LessonSummary; signedIn?: boolean }) {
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
  const keyTakeaways = (lessonData as any).key_takeaways || enriched.key_takeaways || [];
  // Hints, solutions, test cases and quiz answers are not in the public JSON; they come from revealLessonSecret.
  const labsPath = (lessonData as any).exercises ? "exercises" : "enriched_content.exercises";
  const tasksPath = (lessonData as any).practice_tasks ? "practice_tasks" : "enriched_content.practice_tasks";
  const boosterPath = (lessonData as any).additional_quiz_questions ? "additional_quiz_questions" : "enriched_content.additional_quiz_questions";

  // --- Interactive UX State ---
  const [activeSection, setActiveSection] = useState<string>("foundations");
  const [activeToken, setActiveToken] = useState<"target" | "annotation" | "assign" | "constructor" | "coercion">("constructor");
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

  const toggleSolution = (idx: number) => {
    setRevealedSolutions((prev) => ({ ...prev, [idx]: !prev[idx] }));
  };

  const toggleTaskSolution = async (idx: number) => {
    if (!revealedSolutions[100 + idx] && !(await secrets.reveal(`${tasksPath}.${idx}.solution`, `${tasksPath}.${idx}.test_cases`))) return;
    setRevealedSolutions((prev) => ({ ...prev, [100 + idx]: !prev[100 + idx] }));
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
    { id: "architecture", label: "Engine" },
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

  // 4 Stages for CPython Type Conversion Lifecycle
  const typeStages = [
    {
      step: 1,
      title: "External Ingestion & PyASCIIObject Representation",
      badge: "String Buffer",
      whatHappens: "CPython ingests the external textual payload as an immutable Unicode text buffer.",
      internals: "String Representation: When parsing inputs from APIs or terminals (e.g. '149.95'), CPython allocates a PyASCIIObject. The string stores ASCII character bytes in contiguous memory, but cannot be used in arithmetic without raising TypeError.",
      sampleInput: 'raw_price = "149.95"',
      sampleOutput: "PyASCIIObject: '149.95' (ASCII buffer on heap)",
      snippet: 'raw_price = "149.95" (str)',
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
      title: "Constructor Parsing & C-Level Validation",
      badge: "float_from_string()",
      whatHappens: "The float() constructor scans characters in C, validating numeric radix and decimal points.",
      internals: "Parsing & Safety: CPython invokes PyOS_string_to_double(). It skips leading whitespace, inspects optional +/- signs, and verifies valid IEEE digit formats. If invalid alphabetical characters are found, it raises ValueError immediately without memory leak.",
      sampleInput: 'float("149.95")',
      sampleOutput: "Valid decimal token identified -> radix 10, mantissa 14995, exp -2",
      snippet: "PyOS_string_to_double('149.95')",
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
      title: "Heap PyFloatObject 64-Bit IEEE Allocation",
      badge: "PyFloatObject Heap",
      whatHappens: "CPython allocates an IEEE 754 double precision object with a standard C reference header.",
      internals: "Heap Object Creation: CPython's allocator creates a PyFloatObject. Its header holds ob_refcnt = 1, ob_type = &PyFloat_Type, and ob_fval = 149.95 (stored as a standard C 64-bit IEEE 754 double). The name tag is bound to this address.",
      sampleInput: "price = float('149.95')",
      sampleOutput: "PyFloatObject at 0x7F9A10 (ob_fval=149.95, ob_type=float)",
      snippet: "price = 149.95 (<class 'float'>)",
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
      title: "Implicit Numeric Promotion & Arithmetic Dispatch",
      badge: "Coercion & Add",
      whatHappens: "Mixed addition automatically promotes integers to floats and computes the resulting total.",
      internals: "Promotion Dispatch: When evaluating '149.95 + 10', CPython detects binary addition between float and int. The integer 10 is automatically coerced to 10.0, and float.__add__(149.95, 10.0) executes, returning a new float object containing 159.95.",
      sampleInput: "order_total = price + 10",
      sampleOutput: "10 (int) -> 10.0 (float) -> 159.95 (<class 'float'>)",
      snippet: "order_total = 159.95 (<class 'float'>)",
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

  // 4 Dimensions for Data Types Comparison Matrix
  const matrixDimensions = [
    {
      title: "Arbitrary int vs IEEE 754 float",
      question: "How do Python integers and floating-point numbers differ internally?",
      optionA: "int (PyLongObject): Unbounded precision using variable-length arrays of 30-bit digits. Integer overflow is structurally impossible in pure Python.",
      optionB: "float (PyFloatObject): Fixed 64-bit IEEE 754 double precision. Cannot represent certain base-10 fractions exactly (e.g. 0.1 + 0.2 != 0.3).",
      highlight: "Use int for discrete counts, IDs, and currency cents. Use float for scientific measurements, and decimal.Decimal for financial ledgers.",
      tag: "Numeric Types",
      dotClass: "bg-primary",
      activeTabClass: "border-primary bg-primary text-primary-fg shadow-xs font-bold",
      pillClass: "border-primary/20 bg-primary/5 text-primary",
      colorBorder: "border-primary/30",
      colorBg: "bg-primary/5",
    },
    {
      title: "True Division (/) vs Floor Division (//)",
      question: "Why does Python provide two distinct division operators?",
      optionA: "True Division (/): Always returns a float in Python 3 (e.g. 10 / 2 returns 5.0), preserving decimal precision even for exact divisions.",
      optionB: "Floor Division (//): Truncates the quotient to the nearest lower integer (e.g. 10 // 2 returns 5, 7 // 2 returns 3). Returns int if both operands are int.",
      highlight: "Always use floor division // when computing list indexes or pagination offsets where float indices would raise TypeError.",
      tag: "Division Semantics",
      dotClass: "bg-cyan-500",
      activeTabClass: "border-cyan-500/60 bg-cyan-500/15 ring-2 ring-cyan-500/25 shadow-xs text-cyan-600 dark:text-cyan-300 font-bold",
      pillClass: "border-cyan-500/20 bg-cyan-500/5 text-cyan-600 dark:text-cyan-300",
      colorBorder: "border-cyan-500/30",
      colorBg: "bg-cyan-500/5",
    },
    {
      title: "Truncation int() vs Rounding round()",
      question: "What is the difference between casting int(x) and calling round(x)?",
      optionA: "int(x) Cast: Strictly truncates fractional digits towards zero without rounding (e.g. int(4.9) produces 4, int(-3.8) produces -3).",
      optionB: "round(x, n) Function: Performs banker's rounding to the nearest even number (e.g. round(4.9) produces 5, round(2.5) produces 2).",
      highlight: "Never use int() for score or star ratings where fractional values must round to the closest whole number.",
      tag: "Conversion Behavior",
      dotClass: "bg-violet-500",
      activeTabClass: "border-violet-500/60 bg-violet-500/15 ring-2 ring-violet-500/25 shadow-xs text-violet-600 dark:text-violet-300 font-bold",
      pillClass: "border-violet-500/20 bg-violet-500/5 text-violet-600 dark:text-violet-300",
      colorBorder: "border-violet-500/30",
      colorBg: "bg-violet-500/5",
    },
    {
      title: "Truthiness bool(x) vs Equality (== True)",
      question: "Why is bool('False') True in Python, and how should strings be parsed?",
      optionA: "bool(x) Semantics: Evaluates whether an object is non-empty. Any string with length > 0 is True, meaning bool('False') evaluates to True!",
      optionB: "Explicit Comparison: To parse boolean text from APIs or forms, compare the normalized string: user_str.lower() == 'true'.",
      highlight: "Only zero (0, 0.0), empty collections ([], '', {}), and None evaluate to False in truthiness checks.",
      tag: "Boolean Logic",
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
              MODULE 01 · LESSON 05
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
                <span>Arbitrary int</span>
              </div>
              <div className="text-2xs text-muted-fg pl-4">PyLongObject Heap</div>
            </div>
            <div className="rounded-xl border border-border/70 bg-bg-subtle/40 p-2.5 space-y-0.5">
              <div className="text-xs font-bold text-foreground flex items-center gap-1.5">
                <Check size={13} className="text-primary shrink-0" />
                <span>IEEE 754 Float</span>
              </div>
              <div className="text-2xs text-muted-fg pl-4">64-bit precision</div>
            </div>
            <div className="rounded-xl border border-border/70 bg-bg-subtle/40 p-2.5 space-y-0.5">
              <div className="text-xs font-bold text-foreground flex items-center gap-1.5">
                <Check size={13} className="text-primary shrink-0" />
                <span>Implicit Promotion</span>
              </div>
              <div className="text-2xs text-muted-fg pl-4">int + float -&gt; float</div>
            </div>
            <div className="rounded-xl border border-border/70 bg-bg-subtle/40 p-2.5 space-y-0.5">
              <div className="text-xs font-bold text-foreground flex items-center gap-1.5">
                <Check size={13} className="text-primary shrink-0" />
                <span>Explicit Casting</span>
              </div>
              <div className="text-2xs text-muted-fg pl-4">int(), float(), bool()</div>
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
          01 / FOUNDATIONS: Origins & Mental Model
      ------------------------------------------------------------- */}
      <section id="foundations" className="space-y-6 scroll-mt-28">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-primary">
          <Compass size={14} />
          <span>01 / Foundations</span>
        </div>

        <div className="space-y-3">
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
            The Philosophy of Python Types &amp; The Dynamic Typing Model
          </h2>
          <div className="text-sm sm:text-base text-foreground/85 leading-relaxed space-y-3">
            <p>
              In traditional compiled systems like C, C++, or Java, data types belong to <strong>variable memory slots</strong>. When you write <code>int x</code>, the compiler permanently allocates a 32-bit slot in RAM. If a calculation exceeds 2,147,483,647, the number silently wraps around into negative values, corrupting financial ledgers and mission-critical software.
            </p>
            <p>
              When <strong>Guido van Rossum</strong> designed Python, he decoupled data types from variables entirely. In Python, <strong>types belong strictly to objects on the heap</strong>, never to variable names. Furthermore, Python integers utilize dynamic arrays of digits that expand automatically, guaranteeing <strong>arbitrary precision</strong> with zero risk of numerical overflow.
            </p>
            <p>
              Technically, computer scientists describe Python&apos;s scalar type system through three foundational pillars:
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 pt-2">
              <div className="rounded-2xl border border-border bg-card p-4 sm:p-5 space-y-2.5 shadow-xs hover:border-primary/40 transition-all">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-primary flex items-center gap-1.5">
                    <Cpu size={14} />
                    1. Arbitrary int Precision
                  </span>
                  <span className="text-3xs font-mono font-semibold px-2 py-0.5 rounded-full bg-primary/10 text-primary border border-primary/20">
                    PyLongObject
                  </span>
                </div>
                <p className="text-xs text-foreground/90 leading-relaxed font-medium">
                  Integers use dynamic digit arrays in memory. They never wrap around or overflow, whether calculating <code>10**2</code> or <code>10**100</code>!
                </p>
              </div>

              <div className="rounded-2xl border border-border bg-card p-4 sm:p-5 space-y-2.5 shadow-xs hover:border-violet-500/40 transition-all">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-violet-600 dark:text-violet-400 flex items-center gap-1.5">
                    <Sliders size={14} />
                    2. IEEE 754 Floats &amp; Decimals
                  </span>
                  <span className="text-3xs font-mono font-semibold px-2 py-0.5 rounded-full bg-violet-500/10 text-violet-600 dark:text-violet-300 border border-violet-500/20">
                    Precision
                  </span>
                </div>
                <p className="text-xs text-foreground/90 leading-relaxed font-medium">
                  Python floats wrap C 64-bit doubles. For exact base-10 financial ledgers, Python includes the dedicated <code>decimal.Decimal</code> standard module.
                </p>
              </div>

              <div className="rounded-2xl border border-border bg-card p-4 sm:p-5 space-y-2.5 shadow-xs hover:border-emerald-500/40 transition-all">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5">
                    <Terminal size={14} />
                    3. Strong Typing &amp; Casting
                  </span>
                  <span className="text-3xs font-mono font-semibold px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-300 border border-emerald-500/20">
                    Type Safety
                  </span>
                </div>
                <p className="text-xs text-foreground/90 leading-relaxed font-medium">
                  Python is strongly typed: it rejects incompatible operations with <code>TypeError</code>. Explicit constructors (<code>int()</code>, <code>float()</code>, <code>str()</code>) convert data safely.
                </p>
              </div>
            </div>
            <p>
              Because types attach to objects and operations are strongly enforced, Python prevents silent data corruption while maintaining the joyful flexibility of dynamic scripting.
            </p>
          </div>
        </div>

        {/* Analogy Callout Card */}
        <div className="rounded-2xl border border-primary/20 bg-primary/5 p-5 sm:p-6 space-y-2">
          <div className="flex items-center gap-2 text-primary font-bold text-sm">
            <Zap size={16} /> Think of it like this:
          </div>
          <p className="text-sm text-foreground/90 leading-relaxed">
            Think of Python data types like <strong>standardized shipping containers</strong>: a string is a container designed for raw text characters, an integer is an expandable steel vault for exact counts, a float is a graduated measuring cylinder for continuous measurements, and a boolean is a two-position light switch. When you cast data (e.g. {renderCodePills("`int(\"42\")`")}), you aren&apos;t changing the original text; you are unpacking the cargo from a shipping container and placing it into a numeric vault!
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
                Scalar Data Types: Fixed-Width Overflow vs. Infinite Dynamic Precision
              </h3>
            </div>
            <div className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 text-xs text-emerald-600 dark:text-emerald-400 font-semibold">
              <Zap size={13} />
              <span>Zero Overflow Errors</span>
            </div>
          </div>

          <p className="text-sm text-muted-fg leading-relaxed">
            Compare how traditional languages suffer from silent 32-bit integer overflow wrapping—while Python calculates arbitrary-scale numbers with effortless mathematical precision:
          </p>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-stretch">
            {/* Traditional Languages */}
            <div className="rounded-2xl border border-border bg-bg-subtle/60 p-5 space-y-3 flex flex-col justify-between">
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs font-bold">
                  <span className="text-muted-fg">Traditional Languages (C / Java)</span>
                  <span className="text-3xs font-mono px-2.5 py-0.5 rounded-full bg-card border border-border text-muted-fg">32-Bit Overflow Risk</span>
                </div>
                <div className="rounded-xl border border-border bg-card p-3.5 font-mono text-xs text-muted-fg leading-relaxed overflow-x-auto">
                  <div className="text-muted-fg/60">{"// Max signed 32-bit int: 2,147,483,647"}</div>
                  <div><span className="text-violet-500 font-semibold">int</span> balance = 2147483647;</div>
                  <div>balance = balance + 1;</div>
                  <div className="text-bad font-semibold">{"// balance is now -2147483648! (Corrupted)"}</div>
                </div>
              </div>
              <p className="text-xs text-muted-fg">
                Silent wrap-around corrupts calculations without throwing a runtime exception.
              </p>
            </div>

            {/* The Python Way */}
            <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/5 p-5 space-y-3 flex flex-col justify-between">
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs font-bold">
                  <span className="text-emerald-600 dark:text-emerald-400">The Python Way</span>
                  <span className="text-3xs font-mono px-2.5 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/25 text-emerald-600 dark:text-emerald-400">Arbitrary PyLong Precision</span>
                </div>
                <div className="rounded-xl border border-emerald-500/20 bg-card p-3.5 font-mono text-xs text-foreground leading-relaxed">
                  <div className="text-emerald-600 dark:text-emerald-400">{"// Unlimited digit expansion"}</div>
                  <div>balance = 2_147_483_647</div>
                  <div className="text-primary font-bold text-sm mt-1">balance = balance + 10**20</div>
                </div>
              </div>
              <p className="text-xs text-foreground/90 font-medium">
                CPython allocates memory dynamically to accommodate numbers of any magnitude.
              </p>
            </div>
          </div>

          {/* Interactive CodeCard Runner */}
          <CodeCard
            code={`# Python handles massive precision without overflow\nbig_int = 2 ** 100\nprint(f"2**100 = {big_int}")\n\n# Explicit casting from raw string payload\nraw_price = "149.95"\nprice = float(raw_price)\ntax = price * 0.08\nprint(f"Item Price: \${price:.2f}, Tax: \${tax:.2f}")`}
            caption="data_types_precision.py — Press 'Run Code' to execute in your browser"
            runnable={true}
            expectedOutput={`2**100 = 1267650600228229401496703205376\nItem Price: \$149.95, Tax: \$12.00\n`}
          />
        </div>

        {/* Data Types & Casting Glossary */}
        <div className="rounded-2xl border border-primary/20 bg-gradient-to-b from-primary/5 to-transparent p-5 sm:p-6 space-y-4 shadow-xs">
          <div className="flex items-center gap-2 text-primary font-bold text-sm tracking-wide uppercase">
            <Zap size={16} /> Data Types &amp; Casting Glossary: Core Type Architecture
          </div>
          <p className="text-sm text-muted-fg leading-relaxed">
            Master the core architectural concepts governing Python scalar data types, numeric precision, and explicit type conversion:
          </p>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 pt-1">
            {/* PyLongObject */}
            <div className="rounded-xl border border-border bg-card p-4 space-y-1.5 shadow-xs hover:border-primary/40 transition-all">
              <div className="flex items-center justify-between">
                <span className="font-bold text-sm text-foreground font-mono text-cyan-500 dark:text-cyan-400">PyLongObject</span>
                <Badge tone="primary" className="text-3xs">Arbitrary int</Badge>
              </div>
              <p className="text-sm text-foreground/85 leading-relaxed">
                The underlying C structure implementing Python integers as dynamic arrays of 30-bit digits ({renderCodePills("`ob_digit[]`")}). Memory expands as needed so numbers never overflow.
              </p>
            </div>

            {/* IEEE 754 */}
            <div className="rounded-xl border border-border bg-card p-4 space-y-1.5 shadow-xs hover:border-violet-500/40 transition-all">
              <div className="flex items-center justify-between">
                <span className="font-bold text-sm text-foreground font-mono text-violet-500 dark:text-violet-400">IEEE 754 Float</span>
                <Badge tone="warn" className="text-3xs">Binary Float</Badge>
              </div>
              <p className="text-sm text-foreground/85 leading-relaxed">
                The international standard for binary floating-point representation used by C doubles. Certain decimal fractions like {renderCodePills("`0.1 + 0.2`")} produce approximate values ({renderCodePills("`0.30000000000000004`")}).
              </p>
            </div>

            {/* Type Coercion */}
            <div className="rounded-xl border border-border bg-card p-4 space-y-1.5 shadow-xs hover:border-amber-500/40 transition-all">
              <div className="flex items-center justify-between">
                <span className="font-bold text-sm text-foreground font-mono text-amber-500 dark:text-amber-400">Type Widening</span>
                <Badge tone="neutral" className="text-3xs">Promotion</Badge>
              </div>
              <p className="text-sm text-foreground/85 leading-relaxed">
                Python&apos;s automatic numeric promotion hierarchy ({renderCodePills("`bool -> int -> float -> complex`")}). Adding an integer to a float automatically widens the integer to a float without data loss.
              </p>
            </div>

            {/* Truthiness */}
            <div className="rounded-xl border border-border bg-card p-4 space-y-1.5 shadow-xs hover:border-emerald-500/40 transition-all">
              <div className="flex items-center justify-between">
                <span className="font-bold text-sm text-foreground font-mono text-emerald-500 dark:text-emerald-400">Truthiness (__bool__)</span>
                <Badge tone="good" className="text-3xs">Boolean Value</Badge>
              </div>
              <p className="text-sm text-foreground/85 leading-relaxed">
                The protocol governing how objects evaluate in boolean contexts. Numeric 0, empty strings {renderCodePills("`\"\"`")}, and {renderCodePills("`None`")} evaluate to {renderCodePills("`False`")}; non-empty values evaluate to {renderCodePills("`True`")}.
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
                Interactive Syntax Inspector: Anatomy of a Type Casting Statement
              </h3>
              <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-primary/10 text-primary border border-primary/20">
                Click any token below to inspect!
              </span>
            </div>
            <p className="text-sm text-muted-fg">
              Every token in a Python type conversion has a specific role. Click each part of the code below to see what it does, why it matters, and common pitfalls to avoid:
            </p>
          </div>

          {/* Interactive Token Selector Ribbon */}
          <div
            role="group"
            aria-label="Parts of the type conversion statement: select one to inspect"
            className="rounded-2xl border border-border bg-bg-subtle/80 p-4 sm:p-6 flex flex-wrap items-center justify-center gap-2 sm:gap-3 text-sm sm:text-base font-mono"
          >
            <button
              type="button"
              aria-pressed={activeToken === "target"}
              onClick={() => setActiveToken("target")}
              className={`px-3 py-1.5 rounded-xl transition-all cursor-pointer ${focusRing} ${
                activeToken === "target"
                  ? "bg-primary text-primary-fg ring-4 ring-primary/20 scale-105 shadow-md font-bold"
                  : "bg-card text-primary hover:bg-card/80 border border-border"
              }`}
            >
              order_total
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
              : float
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
              aria-pressed={activeToken === "constructor"}
              onClick={() => setActiveToken("constructor")}
              className={`px-3 py-1.5 rounded-xl transition-all cursor-pointer ${focusRing} ${
                activeToken === "constructor"
                  ? "bg-emerald-600 text-white ring-4 ring-emerald-500/20 scale-105 shadow-md font-bold"
                  : "bg-card text-emerald-600 dark:text-emerald-400 hover:bg-card/80 border border-border"
              }`}
            >
              float(&quot;149.95&quot;)
            </button>

            <button
              type="button"
              aria-pressed={activeToken === "coercion"}
              onClick={() => setActiveToken("coercion")}
              className={`px-3 py-1.5 rounded-xl transition-all cursor-pointer ${focusRing} ${
                activeToken === "coercion"
                  ? "bg-rose-600 text-white ring-4 ring-rose-500/20 scale-105 shadow-md font-bold"
                  : "bg-card text-rose-600 dark:text-rose-400 hover:bg-card/80 border border-border"
              }`}
            >
              + 10
            </button>
          </div>

          {/* Token Breakdown Detail Card */}
          <div className="rounded-2xl border border-border bg-bg-subtle/40 p-5 sm:p-6 space-y-4">
            {activeToken === "target" && (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/60 pb-3">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-sm font-bold text-primary bg-primary/10 px-2 py-0.5 rounded border border-primary/20">order_total</span>
                    <span className="text-sm font-bold text-foreground">
                      is the <strong className="text-primary font-bold">target identifier</strong> (Symbol Name Tag)
                    </span>
                  </div>
                  <Badge tone="primary" className="text-xs font-mono">Symbol Binding</Badge>
                </div>
                <p className="text-sm text-foreground/90 leading-relaxed">
                  The variable name {renderCodePills("`order_total`")} acts as a reference pointer in the local symbol table. It holds no storage capacity or data type itself; instead, it receives a reference to the resulting {renderCodePills("`PyFloatObject`")} once the right-hand expression evaluates.
                </p>
                <div className="rounded-xl border border-bad/20 bg-bad/5 p-3 text-xs text-foreground/80 flex items-start gap-2">
                  <AlertTriangle size={15} className="text-bad shrink-0 mt-0.5" />
                  <span>
                    <strong>Common Pitfall:</strong> Naming a variable after a built-in type like {renderCodePills("`int = 5`")} or {renderCodePills("`float = 10.5`")}. This shadows the built-in constructor, causing future calls like {renderCodePills("`int(\"42\")`")} to raise {renderCodePills("`TypeError: 'int' object is not callable`")}.
                  </span>
                </div>
              </div>
            )}

            {activeToken === "annotation" && (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/60 pb-3">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-sm font-bold text-violet-600 dark:text-violet-400 bg-violet-500/10 px-2 py-0.5 rounded border border-violet-500/20">: float</span>
                    <span className="text-sm font-bold text-foreground">
                      is the <strong className="text-violet-600 dark:text-violet-400 font-bold">type hint annotation</strong> (PEP 484 Metadata)
                    </span>
                  </div>
                  <Badge tone="neutral" className="text-xs font-mono">PEP 484 Contract</Badge>
                </div>
                <p className="text-sm text-foreground/90 leading-relaxed">
                  The annotation {renderCodePills("`: float`")} documents the expected type for developers, IDE autocomplete, and static analyzers (MyPy, Pyright). In standard CPython runtime, type annotations are ignored during execution and do not enforce runtime casting.
                </p>
                <div className="rounded-xl border border-bad/20 bg-bad/5 p-3 text-xs text-foreground/80 flex items-start gap-2">
                  <AlertTriangle size={15} className="text-bad shrink-0 mt-0.5" />
                  <span>
                    <strong>Common Pitfall:</strong> Expecting type hints to enforce runtime casting. Python never converts values based on annotations alone; writing {renderCodePills("`order: float = \"149.95\"`")} keeps {renderCodePills("`order`")} as a raw string!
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
                      is the <strong className="text-amber-500 font-bold">assignment operator</strong> (Right-to-Left Binding)
                    </span>
                  </div>
                  <Badge tone="warn" className="text-xs font-mono">Right-to-Left Eval</Badge>
                </div>
                <p className="text-sm text-foreground/90 leading-relaxed">
                  The {renderCodePills("`=`")} token initiates Python&apos;s right-to-left evaluation order. The interpreter first completes the entire expression on the right ({renderCodePills("`float(\"149.95\") + 10`")}) into an immutable float object before binding the pointer to {renderCodePills("`order_total`")}.
                </p>
                <div className="rounded-xl border border-bad/20 bg-bad/5 p-3 text-xs text-foreground/80 flex items-start gap-2">
                  <AlertTriangle size={15} className="text-bad shrink-0 mt-0.5" />
                  <span>
                    <strong>Common Pitfall:</strong> Confusing assignment {renderCodePills("`=`")} with equality testing {renderCodePills("`==`")}. Assignment stores the result; double equals compares values and returns {renderCodePills("`True`")} or {renderCodePills("`False`")}.
                  </span>
                </div>
              </div>
            )}

            {activeToken === "constructor" && (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/60 pb-3">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-sm font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/20">float(&quot;149.95&quot;)</span>
                    <span className="text-sm font-bold text-foreground">
                      is the <strong className="text-emerald-600 dark:text-emerald-400 font-bold">explicit constructor cast</strong> (Constructor Parsing)
                    </span>
                  </div>
                  <Badge tone="good" className="text-xs font-mono">Constructor Parsing</Badge>
                </div>
                <p className="text-sm text-foreground/90 leading-relaxed">
                  Calling {renderCodePills("`float(...)`")} invokes the type constructor function. CPython parses the string literal &quot;149.95&quot;, verifies its numeric characters, and creates a heap-allocated {renderCodePills("`PyFloatObject`")} with 64-bit IEEE 754 precision.
                </p>
                <div className="rounded-xl border border-bad/20 bg-bad/5 p-3 text-xs text-foreground/80 flex items-start gap-2">
                  <AlertTriangle size={15} className="text-bad shrink-0 mt-0.5" />
                  <span>
                    <strong>Common Pitfall:</strong> Passing malformed strings like currency symbols {renderCodePills("`float(\"$149.95\")`")} or text {renderCodePills("`float(\"N/A\")`")}, which triggers fatal {renderCodePills("`ValueError: could not convert string to float`")}. Strip symbols first!
                  </span>
                </div>
              </div>
            )}

            {activeToken === "coercion" && (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/60 pb-3">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-sm font-bold text-rose-600 dark:text-rose-400 bg-rose-500/10 px-2 py-0.5 rounded border border-rose-500/20">+ 10</span>
                    <span className="text-sm font-bold text-foreground">
                      is the <strong className="text-rose-600 dark:text-rose-400 font-bold">implicit type promotion</strong> (Numeric Widening)
                    </span>
                  </div>
                  <Badge tone="bad" className="text-xs font-mono">Implicit Coercion</Badge>
                </div>
                <p className="text-sm text-foreground/90 leading-relaxed">
                  Adding integer <strong>10</strong> to float <strong>149.95</strong> triggers Python&apos;s numeric promotion hierarchy. Python automatically converts the integer into float <strong>10.0</strong> and invokes {renderCodePills("`float.__add__(149.95, 10.0)`")}, producing float <strong>159.95</strong> without data loss.
                </p>
                <div className="rounded-xl border border-bad/20 bg-bad/5 p-3 text-xs text-foreground/80 flex items-start gap-2">
                  <AlertTriangle size={15} className="text-bad shrink-0 mt-0.5" />
                  <span>
                    <strong>Common Pitfall:</strong> Attempting to concatenate strings with numbers using {renderCodePills("`+`")} like {renderCodePills("`\"Total: \" + 10`")}. Python does not coerce numbers to strings automatically; use f-strings or {renderCodePills("`str(10)`")}.
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* 5 Summary Action Chips */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 sm:gap-3">
            {[
              { id: "target", label: "order_total", desc: "Target name tag", color: "text-primary border-primary bg-primary/10" },
              { id: "annotation", label: ": float", desc: "Type contract", color: "text-violet-600 dark:text-violet-400 border-violet-500 bg-violet-500/10" },
              { id: "assign", label: "=", desc: "Binding operator", color: "text-amber-500 border-amber-500 bg-amber-500/10" },
              { id: "constructor", label: 'float("149.95")', desc: "Constructor cast", color: "text-emerald-600 dark:text-emerald-400 border-emerald-500 bg-emerald-500/10" },
              { id: "coercion", label: "+ 10", desc: "Numeric widening", color: "text-rose-600 dark:text-rose-400 border-rose-500 bg-rose-500/10" },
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
          03 / EXECUTION ARCHITECTURE: CPYTHON ENGINE LIFECYCLE
      ------------------------------------------------------------- */}
      <section id="architecture" className="space-y-6 scroll-mt-28">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-primary">
              <Server size={14} />
              <span>03 / Execution Architecture</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
              CPython Type Conversion &amp; Promotion Pipeline
            </h2>
          </div>

          {/* Stepper vs Flow Mode Toggle */}
          <div className="flex items-center rounded-xl border border-border bg-card p-1 text-xs">
            <button
              type="button"
              onClick={() => setEngineMode("stepper")}
              className={`px-3 py-1 rounded-lg transition-all cursor-pointer ${focusRing} ${
                engineMode === "stepper"
                  ? "bg-primary text-primary-fg font-bold shadow-xs"
                  : "text-muted-fg hover:text-foreground"
              }`}
            >
              Interactive Stepper
            </button>
            <button
              type="button"
              onClick={() => setEngineMode("flow")}
              className={`px-3 py-1 rounded-lg transition-all cursor-pointer ${focusRing} ${
                engineMode === "flow"
                  ? "bg-primary text-primary-fg font-bold shadow-xs"
                  : "text-muted-fg hover:text-foreground"
              }`}
            >
              Full Architecture Flow
            </button>
          </div>
        </div>

        {engineMode === "stepper" ? (
          <div className="rounded-3xl border border-border bg-card p-6 sm:p-8 space-y-6 shadow-xs">
            {/* 4-Step Selection Tabs */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {typeStages.map((stage) => {
                const isActive = activeStage === stage.step;
                return (
                  <button
                    key={stage.step}
                    type="button"
                    onClick={() => setActiveStage(stage.step)}
                    className={`flex flex-col items-start p-3.5 rounded-2xl border text-left transition-all cursor-pointer ${focusRing} ${
                      isActive ? stage.btnActive : stage.btnInactive
                    }`}
                  >
                    <div className="flex items-center justify-between w-full mb-1">
                      <span
                        className={`flex h-6 w-6 items-center justify-center rounded-full text-xs ${
                          isActive ? stage.numActive : stage.numInactive
                        }`}
                      >
                        {stage.step}
                      </span>
                      <span
                        className={`text-3xs font-mono font-bold uppercase px-1.5 py-0.5 rounded-md ${stage.badgeClass}`}
                      >
                        Stage {stage.step}
                      </span>
                    </div>
                    <span className="text-xs font-bold truncate w-full">{stage.title}</span>
                  </button>
                );
              })}
            </div>

            {/* Active Stage Display Panel */}
            {(() => {
              const current = typeStages.find((s) => s.step === activeStage) || typeStages[0];
              return (
                <div
                  className={`rounded-2xl border p-5 sm:p-7 space-y-5 transition-all ${current.cardStyle}`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/50 pb-3">
                    <div className="flex items-center gap-2">
                      <span className={`h-3 w-3 rounded-full ${current.dotStyle}`} />
                      <h3 className="text-base sm:text-lg font-bold text-foreground">
                        Stage {current.step}: {current.title}
                      </h3>
                    </div>
                    <span
                      className={`text-xs font-mono font-bold px-2.5 py-0.5 rounded-full border ${current.pillStyle}`}
                    >
                      {current.badge}
                    </span>
                  </div>

                  <div className="space-y-2">
                    <span className="text-2xs font-bold uppercase tracking-wider text-muted-fg">
                      What Happens in CPython:
                    </span>
                    <p className="text-xs sm:text-sm text-foreground/90 font-medium leading-relaxed">
                      {current.whatHappens}
                    </p>
                  </div>

                  <div className="rounded-xl border border-border/70 bg-card/90 p-4 space-y-2 shadow-2xs">
                    <span
                      className={`text-2xs font-mono font-bold uppercase tracking-wider block ${current.accentText}`}
                    >
                      CPython Runtime Internals:
                    </span>
                    <p className="text-xs sm:text-sm text-foreground/80 leading-relaxed font-mono">
                      {current.internals}
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                    <div className="rounded-xl border border-border/60 bg-card p-3 space-y-1">
                      <span className="text-3xs font-mono uppercase tracking-wider text-muted-fg">
                        Input Expression
                      </span>
                      <div className="font-mono text-xs text-foreground font-semibold">
                        {current.sampleInput}
                      </div>
                    </div>
                    <div className="rounded-xl border border-border/60 bg-card p-3 space-y-1">
                      <span className="text-3xs font-mono uppercase tracking-wider text-muted-fg">
                        CPython Engine State
                      </span>
                      <div className="font-mono text-xs text-primary font-semibold">
                        {current.sampleOutput}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })()}
          </div>
        ) : (
          /* Full Architecture Flow Mode */
          <div className="rounded-3xl border border-border bg-card p-6 sm:p-8 space-y-5 shadow-xs">
            <div className="space-y-4">
              {typeStages.map((stage, idx) => (
                <div key={stage.step} className="space-y-3">
                  <div
                    className={`rounded-2xl border p-4 sm:p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 ${stage.cardStyle}`}
                  >
                    <div className="flex items-start sm:items-center gap-3.5">
                      <span
                        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold ${stage.numActive}`}
                      >
                        {stage.step}
                      </span>
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-bold text-foreground">{stage.title}</span>
                          <span
                            className={`text-3xs font-mono font-bold px-2 py-0.5 rounded-full border ${stage.pillStyle}`}
                          >
                            {stage.badge}
                          </span>
                        </div>
                        <p className="text-xs text-foreground/80">{stage.whatHappens}</p>
                      </div>
                    </div>
                    <div className="font-mono text-xs px-3 py-1.5 rounded-xl border border-border/80 bg-card text-foreground shrink-0 shadow-2xs">
                      {stage.snippet}
                    </div>
                  </div>
                  {idx < typeStages.length - 1 && (
                    <div className="flex justify-center text-muted-fg">
                      <ArrowDown size={16} />
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* -------------------------------------------------------------
          04 / CORE ARCHITECTURAL COMPARISON MATRIX
      ------------------------------------------------------------- */}
      <section id="matrix" className="space-y-6 scroll-mt-28">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-primary">
              <Layers size={14} />
              <span>04 / Architectural Comparison Matrix</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
              Scalar Type &amp; Conversion Decision Matrix
            </h2>
          </div>

          <div className="flex items-center rounded-xl border border-border bg-card p-1 text-xs">
            <button
              type="button"
              onClick={() => setMatrixMode("cards")}
              className={`px-3 py-1 rounded-lg transition-all cursor-pointer ${focusRing} ${
                matrixMode === "cards"
                  ? "bg-primary text-primary-fg font-bold shadow-xs"
                  : "text-muted-fg hover:text-foreground"
              }`}
            >
              Interactive Tabs
            </button>
            <button
              type="button"
              onClick={() => setMatrixMode("table")}
              className={`px-3 py-1 rounded-lg transition-all cursor-pointer ${focusRing} ${
                matrixMode === "table"
                  ? "bg-primary text-primary-fg font-bold shadow-xs"
                  : "text-muted-fg hover:text-foreground"
              }`}
            >
              Full Matrix View
            </button>
          </div>
        </div>

        {matrixMode === "cards" ? (
          <div className="rounded-3xl border border-border bg-card p-6 sm:p-8 space-y-6 shadow-xs">
            {/* Dimension Selection Pills */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {matrixDimensions.map((dim, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setActiveDimension(idx)}
                  className={`p-3 rounded-2xl border text-left text-xs transition-all cursor-pointer flex flex-col justify-between gap-2 ${focusRing} ${
                    activeDimension === idx
                      ? dim.activeTabClass
                      : "border-border/80 bg-bg-subtle/50 text-muted-fg hover:text-foreground hover:bg-card"
                  }`}
                >
                  <span className="font-bold leading-snug">{dim.title}</span>
                  <span
                    className={`text-3xs font-mono font-bold px-2 py-0.5 rounded-full border self-start ${dim.pillClass}`}
                  >
                    {dim.tag}
                  </span>
                </button>
              ))}
            </div>

            {/* Active Dimension Comparison Cards */}
            {(() => {
              const current = matrixDimensions[activeDimension];
              return (
                <div
                  className={`rounded-2xl border p-5 sm:p-7 space-y-5 ${current.colorBorder} ${current.colorBg}`}
                >
                  <div className="flex items-center gap-2 border-b border-border/50 pb-3">
                    <span className={`h-3 w-3 rounded-full ${current.dotClass}`} />
                    <h3 className="text-base sm:text-lg font-bold text-foreground">
                      {current.question}
                    </h3>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="rounded-xl border border-border/80 bg-card p-4 space-y-2 shadow-2xs">
                      <div className="flex items-center gap-1.5 text-xs font-bold text-cyan-600 dark:text-cyan-400 uppercase tracking-wider">
                        <span className="h-2 w-2 rounded-full bg-cyan-400" />
                        Option A / Left Boundary
                      </div>
                      <p className="text-xs sm:text-sm text-foreground/85 leading-relaxed">
                        {current.optionA}
                      </p>
                    </div>

                    <div className="rounded-xl border border-border/80 bg-card p-4 space-y-2 shadow-2xs">
                      <div className="flex items-center gap-1.5 text-xs font-bold text-violet-600 dark:text-violet-400 uppercase tracking-wider">
                        <span className="h-2 w-2 rounded-full bg-violet-400" />
                        Option B / Right Boundary
                      </div>
                      <p className="text-xs sm:text-sm text-foreground/85 leading-relaxed">
                        {current.optionB}
                      </p>
                    </div>
                  </div>

                  <div className="rounded-xl border border-border/60 bg-card/90 p-4 flex items-start gap-3 shadow-2xs">
                    <Zap className="text-amber-500 shrink-0 mt-0.5" size={16} />
                    <div className="text-xs sm:text-sm text-foreground/90 font-medium leading-relaxed">
                      <strong>Architectural Takeaway:</strong> {current.highlight}
                    </div>
                  </div>
                </div>
              );
            })()}
          </div>
        ) : (
          /* Full Table Mode */
          <div className="overflow-x-auto rounded-3xl border border-border bg-card p-6 shadow-xs">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-border text-muted-fg font-mono uppercase tracking-wider text-2xs">
                  <th className="pb-3 pr-4">Dimension</th>
                  <th className="pb-3 px-4">Option A / Pattern</th>
                  <th className="pb-3 px-4">Option B / Alternative</th>
                  <th className="pb-3 pl-4">Production Guidance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {matrixDimensions.map((dim, idx) => (
                  <tr key={idx} className="hover:bg-bg-subtle/40 transition-colors">
                    <td className="py-4 pr-4 font-bold text-foreground whitespace-nowrap">
                      {dim.title}
                      <span className="block text-3xs font-mono text-muted-fg font-normal mt-0.5">
                        {dim.tag}
                      </span>
                    </td>
                    <td className="py-4 px-4 text-foreground/80 leading-relaxed min-w-[200px]">
                      {dim.optionA}
                    </td>
                    <td className="py-4 px-4 text-foreground/80 leading-relaxed min-w-[200px]">
                      {dim.optionB}
                    </td>
                    <td className="py-4 pl-4 text-primary font-medium leading-relaxed min-w-[220px]">
                      {dim.highlight}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* -------------------------------------------------------------
          05 / SYNTAX REFERENCE & QUICK SANDBOX
      ------------------------------------------------------------- */}
      {enriched.syntax_reference ? (
        <section id="syntax-reference" className="space-y-6 scroll-mt-28">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-primary">
                <Code size={14} />
                <span>05 / Syntax Reference</span>
              </div>
              <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
                Scalar Literals, Casting Constructors &amp; Type Introspection
              </h2>
            </div>
            <Badge tone="primary" className="text-xs font-mono">
              Executable Sandbox
            </Badge>
          </div>

          <div className="rounded-3xl border border-border bg-card p-6 sm:p-8 space-y-4 shadow-xs">
            <p className="text-sm text-muted-fg leading-relaxed">
              Every scalar syntax pattern in Python: literals, <code>type()</code> inspection, <code>isinstance()</code> inheritance checks, true division vs floor division, explicit casts, and truthiness evaluation:
            </p>
            <CodeCard
              caption="data_types_syntax_reference.py"
              code={stripCodeFences(enriched.syntax_reference)}
              runnable={true}
            />
          </div>
        </section>
      ) : null}

      {/* -------------------------------------------------------------
          06 / DEEP-DIVE WORKED EXAMPLES
      ------------------------------------------------------------- */}
      {workedExamples.length > 0 ? (
        <section id="examples" className="space-y-6 scroll-mt-28">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-primary">
                <Terminal size={14} />
                <span>06 / Hands-on Walkthroughs</span>
              </div>
              <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
                Multi-Tier Implementation Walkthroughs
              </h2>
            </div>
            <span className="text-xs text-muted-fg font-mono">
              3 Progressive Engineering Levels
            </span>
          </div>

          <div className="space-y-6">
            {workedExamples.map((ex: any, idx: number) => {
              const isRevealed = revealedSolutions[idx] ?? false;
              const parsed = parseTierHeading(ex.title);
              const cleanTitle = parsed.cleanTitle || ex.title;
              return (
                <div
                  key={idx}
                  className="rounded-3xl border border-border/80 bg-card p-6 sm:p-8 space-y-5 shadow-xs hover:border-primary/30 transition-all"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/60 pb-4">
                    <div className="flex flex-wrap items-center gap-2.5">
                      {parsed.tier ? (
                        <span className={parsed.tier.className}>
                          {parsed.tier.label}
                        </span>
                      ) : (
                        <span className="inline-flex items-center rounded-full border border-primary/30 bg-primary/10 px-2.5 py-0.5 text-xs font-bold text-primary font-mono">
                          Level {idx + 1}
                        </span>
                      )}
                      <h3 className="text-base sm:text-lg font-bold text-foreground">
                        {cleanTitle}
                      </h3>
                    </div>
                    {ex.difficulty && (
                      <Badge tone="neutral" className="text-2xs font-mono">
                        {ex.difficulty}
                      </Badge>
                    )}
                  </div>

                  <div className="space-y-2">
                    <span className="text-2xs font-bold uppercase tracking-wider text-muted-fg">
                      Engineering Problem:
                    </span>
                    <p className="text-xs sm:text-sm text-foreground/90 font-medium leading-relaxed">
                      {ex.problem}
                    </p>
                  </div>

                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-2xs font-mono font-bold uppercase tracking-wider text-muted-fg">
                        Production Implementation:
                      </span>
                      <button
                        type="button"
                        onClick={() => toggleSolution(idx)}
                        className={`text-xs font-semibold px-2.5 py-1 rounded-lg border transition-all cursor-pointer flex items-center gap-1.5 ${focusRing} ${
                          isRevealed
                            ? "border-primary/40 bg-primary/10 text-primary"
                            : "border-border bg-bg-subtle text-muted-fg hover:text-foreground"
                        }`}
                      >
                        {isRevealed ? <EyeOff size={13} /> : <Eye size={13} />}
                        <span>{isRevealed ? "Hide Solution" : "Reveal Solution"}</span>
                      </button>
                    </div>

                    {isRevealed && (
                      <div className="space-y-3 animate-in fade-in-50 duration-200">
                        <CodeCard
                          caption={`example_${idx + 1}.py`}
                          code={stripCodeFences(ex.solution)}
                          runnable={true}
                        />

                        {ex.output && (
                          <div className="rounded-xl border border-border/70 bg-bg-subtle/80 p-4 space-y-1.5">
                            <span className="text-3xs font-mono uppercase tracking-wider text-muted-fg block">
                              Verified Terminal Output
                            </span>
                            <pre className="font-mono text-xs text-foreground/90 whitespace-pre-wrap">
                              {ex.output}
                            </pre>
                          </div>
                        )}

                        {ex.explanation && (
                          <div className="rounded-xl border border-border/60 bg-card p-4 space-y-1.5">
                            <span className="text-2xs font-bold uppercase tracking-wider text-primary block">
                              Technical Deep Dive:
                            </span>
                            <p className="text-xs sm:text-sm text-foreground/80 leading-relaxed">
                              {renderCodePills(ex.explanation)}
                            </p>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      ) : null}

      {/* -------------------------------------------------------------
          07 / COMMON ANTI-PATTERNS & ENGINEERING TRAPS
      ------------------------------------------------------------- */}
      {pitfalls.length > 0 ? (
        <section id="pitfalls" className="space-y-6 scroll-mt-28">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-rose-500">
                <Bug size={14} />
                <span>07 / Common Anti-Patterns</span>
              </div>
              <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
                6 Critical Traps in Scalar Types &amp; Casting
              </h2>
            </div>
            <Badge tone="bad" className="text-xs font-mono">
              Defensive Best Practices
            </Badge>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {pitfalls.map((pitfall: any, idx: number) => {
              const parsed = parseTierHeading(pitfall.name);
              const cleanTitle = parsed.cleanTitle || pitfall.name;
              return (
                <div
                  key={idx}
                  className="rounded-3xl border border-rose-500/25 bg-card p-5 sm:p-6 space-y-4 shadow-xs hover:border-rose-500/40 transition-all flex flex-col justify-between"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between border-b border-border/60 pb-2.5">
                      <div className="flex items-center gap-2">
                        <AlertTriangle size={15} className="text-rose-500 shrink-0" />
                        <span className="text-xs font-bold text-foreground">
                          {cleanTitle}
                        </span>
                      </div>
                      {parsed.tier ? (
                        <span className={parsed.tier.className}>
                          {parsed.tier.label}
                        </span>
                      ) : (
                        <span className="text-3xs font-mono font-bold uppercase px-2 py-0.5 rounded-full bg-rose-500/10 text-rose-600 dark:text-rose-300 border border-rose-500/20">
                          Trap {idx + 1}
                        </span>
                      )}
                    </div>

                    {/* Buggy vs Fix Grid */}
                    <div className="space-y-2">
                      <div className="rounded-xl border border-rose-500/30 bg-rose-500/5 p-3 space-y-1">
                        <span className="text-3xs font-mono uppercase tracking-wider text-rose-500 block font-bold">
                          Anti-Pattern Code
                        </span>
                        <pre className="font-mono text-xs text-rose-600 dark:text-rose-300 whitespace-pre-wrap">
                          {pitfall.buggy_code}
                        </pre>
                      </div>

                      <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-3 space-y-1">
                        <span className="text-3xs font-mono uppercase tracking-wider text-emerald-600 dark:text-emerald-400 block font-bold">
                          Clean Production Fix
                        </span>
                        <pre className="font-mono text-xs text-emerald-700 dark:text-emerald-300 whitespace-pre-wrap">
                          {pitfall.how_to_fix}
                        </pre>
                      </div>
                    </div>

                    {pitfall.error_behavior && (
                      <div className="text-xs text-rose-500 font-mono">
                        Error: {pitfall.error_behavior}
                      </div>
                    )}

                    <p className="text-xs sm:text-sm text-foreground/80 leading-relaxed">
                      {renderCodePills(pitfall.why_it_happens)}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      ) : null}

      {/* -------------------------------------------------------------
          08 / REAL-WORLD PRODUCTION IMPLEMENTATIONS
      ------------------------------------------------------------- */}
      {realWorld.length > 0 ? (
        <section id="real-world" className="space-y-6 scroll-mt-28">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-primary">
                <Globe size={14} />
                <span>08 / Real-World Systems</span>
              </div>
              <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
                How Top Tech Companies Enforce Scalar Types
              </h2>
            </div>

            {/* Industry Filter Tabs */}
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setSystemFilter("all")}
                className={`px-3 py-1 rounded-full text-xs font-medium transition-all cursor-pointer ${focusRing} ${
                  systemFilter === "all"
                    ? "bg-primary text-primary-fg font-bold shadow-xs"
                    : "border border-border bg-card text-muted-fg hover:text-foreground"
                }`}
              >
                All Industries
              </button>
              {realWorld.map((rw: any, idx: number) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setSystemFilter(idx)}
                  className={`px-3 py-1 rounded-full text-xs font-medium transition-all cursor-pointer ${focusRing} ${
                    systemFilter === idx
                      ? "bg-primary text-primary-fg font-bold shadow-xs"
                      : "border border-border bg-card text-muted-fg hover:text-foreground"
                  }`}
                >
                  {rw.industry}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-5">
            {realWorld
              .filter((_: any, idx: number) => systemFilter === "all" || systemFilter === idx)
              .map((rw: any, idx: number) => {
                const parsed = parseTierHeading(rw.title);
                const cleanTitle = parsed.cleanTitle || rw.title;
                return (
                  <div
                    key={idx}
                    className="rounded-3xl border border-border/80 bg-card p-6 sm:p-8 space-y-5 shadow-xs hover:border-primary/30 transition-all"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/60 pb-3">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          {parsed.tier ? (
                            <span className={parsed.tier.className}>
                              {parsed.tier.label}
                            </span>
                          ) : (
                            <span className="inline-flex items-center rounded-full border border-primary/30 bg-primary/10 px-2.5 py-0.5 text-xs font-bold text-primary font-mono">
                              System 0{idx + 1}
                            </span>
                          )}
                          <h3 className="text-base sm:text-lg font-bold text-foreground">
                            {cleanTitle}
                          </h3>
                        </div>
                        <p className="text-xs text-muted-fg">{rw.company_context}</p>
                      </div>
                      <Badge tone="primary" className="text-xs font-mono">
                        {rw.industry}
                      </Badge>
                    </div>

                    <CodeCard
                      caption={cleanTitle}
                      code={stripCodeFences(rw.code)}
                      runnable={true}
                      expectedOutput={rw.output}
                    />

                    {rw.output && (
                      <div className="rounded-xl border border-border/70 bg-bg-subtle/80 p-4 space-y-1.5">
                        <span className="text-3xs font-mono uppercase tracking-wider text-muted-fg block">
                          Verified Execution Output
                        </span>
                        <pre className="font-mono text-xs text-foreground/90 whitespace-pre-wrap">
                          {rw.output}
                        </pre>
                      </div>
                    )}

                    <div className="rounded-xl border border-border/60 bg-bg-subtle/40 p-4 text-xs sm:text-sm text-foreground/85 leading-relaxed">
                      {renderCodePills(rw.explanation)}
                    </div>
                  </div>
                );
              })}
          </div>
        </section>
      ) : null}

      {/* -------------------------------------------------------------
          09 / PRODUCTION CASE STUDY
      ------------------------------------------------------------- */}
      {caseStudy ? (
        <section id="case-study" className="space-y-6 scroll-mt-28">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-primary">
                <Cpu size={14} />
                <span>09 / Industry Architecture Case Study</span>
              </div>
              <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
                {caseStudy.company}: High-Velocity Order Clearing &amp; Decimal Invariance
              </h2>
            </div>
            <Badge tone="primary" className="text-xs font-mono">
              Enterprise Ledger
            </Badge>
          </div>

          <div className="rounded-3xl border border-border bg-card p-6 sm:p-8 space-y-6 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/60 pb-4">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-primary/10 text-primary border border-primary/25 font-bold">
                  RH
                </div>
                <div>
                  <h3 className="text-base sm:text-lg font-bold text-foreground">
                    {caseStudy.company} Production Architecture
                  </h3>
                  <p className="text-xs text-muted-fg">{caseStudy.scale}</p>
                </div>
              </div>
            </div>

            <div className="space-y-3">
              <span className="text-2xs font-bold uppercase tracking-wider text-muted-fg">
                The Scale &amp; Architectural Challenge:
              </span>
              <p className="text-xs sm:text-sm text-foreground/90 leading-relaxed font-medium">
                {caseStudy.how_they_use_it}
              </p>
            </div>

            {caseStudy.code_pattern && (
              <div className="space-y-2">
                <span className="text-2xs font-mono font-bold uppercase tracking-wider text-muted-fg">
                  Robinhood Ledger Implementation Pattern:
                </span>
                <CodeCard
                  caption="robinhood_order_total.py"
                  code={stripCodeFences(caseStudy.code_pattern)}
                  runnable={true}
                />
              </div>
            )}

            {caseStudy.key_takeaways && caseStudy.key_takeaways.length > 0 && (
              <div className="rounded-2xl border border-primary/25 bg-primary/[0.04] p-5 space-y-3">
                <span className="text-xs font-bold uppercase tracking-wider text-primary block">
                  Robinhood Engineering Principles:
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {caseStudy.key_takeaways.map((takeaway: string, tIdx: number) => (
                    <div
                      key={tIdx}
                      className="rounded-xl border border-border/80 bg-card p-3 space-y-1 shadow-2xs"
                    >
                      <div className="flex items-center gap-1.5 text-primary text-xs font-bold">
                        <CheckCircle2 size={14} />
                        <span>Principle 0{tIdx + 1}</span>
                      </div>
                      <p className="text-xs text-foreground/80 leading-relaxed">
                        {renderCodePills(takeaway)}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </section>
      ) : null}

      {/* -------------------------------------------------------------
          10 / GUIDED LABS WORKSPACE
      ------------------------------------------------------------- */}
      {guidedExercises.length > 0 ? (
        <section id="guided-exercises" className="space-y-6 scroll-mt-28">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-primary">
                <Code size={14} />
                <span>10 / Guided Coding Labs</span>
              </div>
              <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
                Interactive Coding Labs
              </h2>
            </div>
            <span className="text-xs text-muted-fg font-mono">
              {guidedExercises.length} Hands-on Labs
            </span>
          </div>

          <RevealNotice message={secrets.noticeFor(labsPath)} />
          <div className="space-y-6">
            {guidedExercises.map((lab: any, lIdx: number) => {
              const isSolutionRevealed = revealedExerciseSolutions[lIdx] ?? false;
              const isHintRevealed = revealedHints[lIdx] ?? false;
              const labHints = secrets.get<string[]>(`${labsPath}.${lIdx}.hints`) ?? [];
              const labTests = secrets.get<string>(`${labsPath}.${lIdx}.test_cases`);
              const labSolution = secrets.get<string>(`${labsPath}.${lIdx}.solution`);
              const labExpected = secrets.get<string>(`${labsPath}.${lIdx}.expected_output`);

              return (
                <div
                  key={lIdx}
                  className="rounded-3xl border border-border/80 bg-card p-6 sm:p-8 space-y-5 shadow-xs hover:border-primary/30 transition-all"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/60 pb-4">
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-primary/10 text-primary border border-primary/25 text-xs font-bold">
                        {lIdx + 1}
                      </span>
                      <div>
                        <h3 className="text-base sm:text-lg font-bold text-foreground">
                          {lab.title}
                        </h3>
                        <span className="text-2xs text-muted-fg font-mono">
                          Type: {lab.type || "Code Completion"} · Difficulty: {lab.difficulty || "Beginner"}
                        </span>
                      </div>
                    </div>
                    {lab.xp_reward && (
                      <Badge tone="primary" className="text-xs font-mono">
                        +{lab.xp_reward} XP
                      </Badge>
                    )}
                  </div>

                  <div className="space-y-2">
                    <span className="text-2xs font-bold uppercase tracking-wider text-muted-fg">
                      Lab Instructions:
                    </span>
                    <p className="text-xs sm:text-sm text-foreground/90 font-medium leading-relaxed">
                      {lab.instructions}
                    </p>
                  </div>

                  {/* Starter Code Block with Copy */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-2xs font-mono font-bold uppercase tracking-wider text-muted-fg">
                        Starter Template:
                      </span>
                      <button
                        type="button"
                        onClick={() => handleCopy(lab.starter_code, `lab-${lIdx}`)}
                        className={`text-xs font-semibold px-2.5 py-1 rounded-lg border transition-all cursor-pointer flex items-center gap-1.5 ${focusRing} ${
                          copiedSnippet === `lab-${lIdx}`
                            ? "border-emerald-500 bg-emerald-500/10 text-emerald-600"
                            : "border-border bg-bg-subtle text-muted-fg hover:text-foreground"
                        }`}
                      >
                        {copiedSnippet === `lab-${lIdx}` ? <Check size={13} /> : <Copy size={13} />}
                        <span>{copiedSnippet === `lab-${lIdx}` ? "Copied!" : "Copy Code"}</span>
                      </button>
                    </div>

                    <div className="rounded-2xl border border-border/80 bg-bg-subtle/90 p-4 font-mono text-xs text-foreground/90 overflow-x-auto">
                      <pre className="whitespace-pre-wrap">{lab.starter_code}</pre>
                    </div>
                  </div>

                  {/* Hints Accordion */}
                  {lab.hintCount > 0 && (
                    <div className="space-y-2">
                      <button
                        type="button"
                        onClick={() => toggleHint(lIdx)}
                        className={`text-xs font-semibold px-3 py-1.5 rounded-xl border transition-all cursor-pointer flex items-center gap-2 ${focusRing} ${
                          isHintRevealed
                            ? "border-amber-500/50 bg-amber-500/10 text-amber-700 dark:text-amber-300"
                            : "border-border bg-card text-muted-fg hover:text-foreground"
                        }`}
                      >
                        <Lightbulb size={14} className={isHintRevealed ? "text-amber-500" : ""} />
                        <span>{isHintRevealed ? "Hide Hints" : `View Hints (${lab.hintCount})`}</span>
                      </button>

                      {isHintRevealed && (
                        <div className="rounded-2xl border border-amber-500/25 bg-amber-500/[0.04] p-4 space-y-2 animate-in fade-in-50 duration-200">
                          {labHints.map((hint: string, hIdx: number) => (
                            <div key={hIdx} className="flex items-start gap-2 text-xs text-foreground/85">
                              <span className="h-1.5 w-1.5 rounded-full bg-amber-400 mt-1.5 shrink-0" />
                              <span>{renderCodePills(hint)}</span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Test Cases / Validation Requirements */}
                  {labTests && (
                    <div className="rounded-xl border border-border/60 bg-bg-subtle/50 p-3.5 space-y-1.5">
                      <span className="text-3xs font-mono font-bold uppercase tracking-wider text-muted-fg block">
                        Automated Test Verifications:
                      </span>
                      <pre className="font-mono text-2xs text-muted-fg whitespace-pre-wrap">
                        {labTests}
                      </pre>
                    </div>
                  )}

                  {/* Solution Reveal Toggle */}
                  <div className="pt-2 border-t border-border/60 flex items-center justify-between">
                    <span className="text-2xs text-muted-fg">Need help or want to verify your approach?</span>
                    <button
                      type="button"
                      onClick={() => toggleExerciseSolution(lIdx)}
                      className={`text-xs font-semibold px-3 py-1.5 rounded-xl border transition-all cursor-pointer flex items-center gap-1.5 ${focusRing} ${
                        isSolutionRevealed
                          ? "border-primary/40 bg-primary/10 text-primary"
                          : "border-border bg-card text-muted-fg hover:text-foreground"
                      }`}
                    >
                      {isSolutionRevealed ? <EyeOff size={13} /> : <Eye size={13} />}
                      <span>{isSolutionRevealed ? "Hide Solution" : "Inspect Solution"}</span>
                    </button>
                  </div>

                  {isSolutionRevealed && (
                    <div className="space-y-3 pt-2 animate-in fade-in-50 duration-200">
                      <CodeCard
                        caption={`lab_${lIdx + 1}_solution.py`}
                        code={stripCodeFences(labSolution)}
                        runnable={true}
                        expectedOutput={labExpected}
                      />
                      {labExpected && (
                        <div className="rounded-xl border border-border/70 bg-bg-subtle/80 p-3.5 space-y-1">
                          <span className="text-3xs font-mono uppercase tracking-wider text-muted-fg block">
                            Expected Output
                          </span>
                          <pre className="font-mono text-xs text-foreground/90 whitespace-pre-wrap">
                            {labExpected}
                          </pre>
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
          11 / INDEPENDENT PRACTICE TASKS
      ------------------------------------------------------------- */}
      {practiceTasks.length > 0 ? (
        <section id="practice-tasks" className="space-y-6 scroll-mt-28">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-primary">
                <ListChecks size={14} />
                <span>11 / Open-Ended Practice Tasks</span>
              </div>
              <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
                Production-Grade Engineering Challenges
              </h2>
            </div>
            <span className="text-xs text-muted-fg font-mono">
              Self-Directed Practice
            </span>
          </div>

          <RevealNotice message={secrets.noticeFor(tasksPath)} />
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {practiceTasks.map((task: any, tIdx: number) => {
              const isSolutionRevealed = revealedSolutions[100 + tIdx] ?? false;
              const taskSolution = secrets.get<string>(`${tasksPath}.${tIdx}.solution`);
              const taskTests = secrets.get<string>(`${tasksPath}.${tIdx}.test_cases`);
              return (
                <div
                  key={tIdx}
                  className="rounded-3xl border border-border/80 bg-card p-6 sm:p-7 space-y-5 shadow-xs hover:border-primary/30 transition-all flex flex-col justify-between"
                >
                  <div className="space-y-4">
                    <div className="flex items-center justify-between border-b border-border/60 pb-3">
                      <div className="flex items-center gap-2">
                        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-primary/10 text-primary border border-primary/25 text-xs font-bold">
                          {tIdx + 1}
                        </span>
                        <h3 className="text-base font-bold text-foreground">{task.title}</h3>
                      </div>
                      {task.estimated_time_minutes && (
                        <span className="text-2xs font-mono text-muted-fg">
                          ~{task.estimated_time_minutes}m
                        </span>
                      )}
                    </div>

                    <p className="text-xs sm:text-sm text-foreground/85 leading-relaxed">
                      {task.description}
                    </p>

                    {task.requirements && task.requirements.length > 0 && (
                      <div className="space-y-2">
                        <span className="text-2xs font-bold uppercase tracking-wider text-muted-fg block">
                          Technical Requirements:
                        </span>
                        <div className="space-y-1.5">
                          {task.requirements.map((req: string, rIdx: number) => (
                            <div key={rIdx} className="flex items-start gap-2 text-xs text-foreground/80">
                              <CheckCircle2 size={13} className="text-primary mt-0.5 shrink-0" />
                              <span>{renderCodePills(req)}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {task.starter_code && (
                      <div className="space-y-1.5">
                        <span className="text-3xs font-mono uppercase tracking-wider text-muted-fg block">
                          Starter Code
                        </span>
                        <pre className="font-mono text-xs p-3 rounded-xl border border-border/70 bg-bg-subtle/80 text-foreground/90 overflow-x-auto whitespace-pre-wrap">
                          {task.starter_code}
                        </pre>
                      </div>
                    )}

                    {taskTests && (
                      <div className="rounded-xl border border-border/60 bg-bg-subtle/40 p-3 space-y-1">
                        <span className="text-3xs font-mono uppercase tracking-wider text-muted-fg block">
                          Test Verification:
                        </span>
                        <pre className="font-mono text-2xs text-muted-fg whitespace-pre-wrap">
                          {taskTests}
                        </pre>
                      </div>
                    )}
                  </div>

                  <div className="pt-3 border-t border-border/60">
                    <button
                      type="button"
                      onClick={() => toggleTaskSolution(tIdx)}
                      className={`w-full py-2 rounded-xl border text-xs font-semibold transition-all cursor-pointer flex items-center justify-center gap-2 ${focusRing} ${
                        isSolutionRevealed
                          ? "border-primary/40 bg-primary/10 text-primary"
                          : "border-border bg-bg-subtle text-muted-fg hover:text-foreground"
                      }`}
                    >
                      {isSolutionRevealed ? <EyeOff size={14} /> : <Eye size={14} />}
                      <span>{isSolutionRevealed ? "Hide Task Solution" : "Inspect Task Solution"}</span>
                    </button>

                    {isSolutionRevealed && taskSolution && (
                      <div className="mt-3 space-y-2 animate-in fade-in-50 duration-200">
                        <CodeCard
                          caption={`task_${tIdx + 1}_solution.py`}
                          code={stripCodeFences(taskSolution)}
                          runnable={true}
                        />
                      </div>
                    )}
                  </div>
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
            Essential reference terminology defining Python&apos;s scalar type system, arbitrary precision arithmetic, and explicit type conversion boundaries:
          </p>
        </div>

        {/* Glossary Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="rounded-2xl border border-cyan-500/25 bg-card p-5 space-y-2 shadow-xs">
            <div className="flex items-center gap-2">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-cyan-500/10 text-cyan-600 dark:text-cyan-300 font-mono text-xs font-bold">
                Py
              </span>
              <h3 className="text-sm font-bold text-foreground">PyLongObject</h3>
            </div>
            <p className="text-xs sm:text-sm text-muted-fg leading-relaxed">
              CPython&apos;s underlying C structure implementing integers as dynamic arrays of 30-bit digits (<code>ob_digit[]</code>), automatically expanding memory so integers never overflow.
            </p>
          </div>

          <div className="rounded-2xl border border-violet-500/25 bg-card p-5 space-y-2 shadow-xs">
            <div className="flex items-center gap-2">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-violet-500/10 text-violet-600 dark:text-violet-300 font-mono text-xs font-bold">
                Flt
              </span>
              <h3 className="text-sm font-bold text-foreground">IEEE 754 Float</h3>
            </div>
            <p className="text-xs sm:text-sm text-muted-fg leading-relaxed">
              Standard 64-bit binary floating-point representation storing numbers in sign, exponent, and fraction bits. Use <code>decimal.Decimal</code> when exact financial precision is required.
            </p>
          </div>

          <div className="rounded-2xl border border-amber-500/25 bg-card p-5 space-y-2 shadow-xs">
            <div className="flex items-center gap-2">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-amber-500/10 text-amber-700 dark:text-amber-300 font-mono text-xs font-bold">
                Cast
              </span>
              <h3 className="text-sm font-bold text-foreground">Explicit Casting</h3>
            </div>
            <p className="text-xs sm:text-sm text-muted-fg leading-relaxed">
              Invoking type constructors <code>int()</code>, <code>float()</code>, or <code>str()</code> to unpack and transform data across memory boundaries, throwing <code>ValueError</code> on invalid input.
            </p>
          </div>

          <div className="rounded-2xl border border-emerald-500/25 bg-card p-5 space-y-2 shadow-xs">
            <div className="flex items-center gap-2">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 font-mono text-xs font-bold">
                Bool
              </span>
              <h3 className="text-sm font-bold text-foreground">Truthiness (__bool__)</h3>
            </div>
            <p className="text-xs sm:text-sm text-muted-fg leading-relaxed">
              CPython&apos;s boolean evaluation protocol where zero, empty collections, and <code>None</code> resolve to <code>False</code>, and non-empty instances resolve to <code>True</code>.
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

        {/* Cheat Sheet / Architecture Glossary Reference */}
        {enriched.cheat_sheet_reference && enriched.cheat_sheet_reference.length > 0 && (
          <div className="rounded-3xl border border-border bg-card p-6 sm:p-8 space-y-4 shadow-xs">
            <div className="flex items-center justify-between border-b border-border/60 pb-3">
              <span className="text-xs font-mono font-bold uppercase tracking-wider text-primary">
                Quick Syntax Reference Table:
              </span>
              <Badge tone="primary" className="text-2xs font-mono">
                API Index
              </Badge>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {enriched.cheat_sheet_reference.map((refItem: string, rIdx: number) => (
                <div
                  key={rIdx}
                  className="rounded-xl border border-border/70 bg-bg-subtle/50 p-3 font-mono text-xs text-foreground/90"
                >
                  {renderCodePills(refItem)}
                </div>
              ))}
            </div>
          </div>
        )}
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

          <RevealNotice message={secrets.noticeFor(boosterPath)} />

          {/* Stepper Tabs Bar for Questions */}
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
            const currentAnswer = secrets.get<number>(`${boosterPath}.${activeQuizIndex}.answer`);
            const currentExplain = secrets.get<string>(`${boosterPath}.${activeQuizIndex}.explain`);
            const isCorrect = hasAnswered && selectedOpt === currentAnswer;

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
                    const isTargetCorrect = optIdx === currentAnswer;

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
                    {currentExplain && (
                      <p className="text-xs sm:text-sm text-foreground/85 leading-relaxed pl-6">
                        {renderCodePills(currentExplain)}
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
              <span>Growth Mindset: Strong Typing Protects Production Systems</span>
            </div>
            <p className="text-sm sm:text-base text-foreground/90 leading-relaxed">
              Mastering scalar types and casting boundaries ensures you never suffer silent data loss or unexpected conversion errors. <strong>With Module 1: Python Basics complete, you have built the foundational bedrock for algorithmic problem solving!</strong>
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
              Curious to dive deeper into Python&apos;s scalar data types, numeric precision, and explicit type conversion? Here are high-yield search terms with clear, practical explanations:
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {[
                {
                  query: "Python arbitrary precision integer PyLongObject digit array",
                  desc: "Explore how CPython's PyLongObject stores unbounded integers using 30-bit digit arrays on the heap.",
                },
                {
                  query: "Python float precision IEEE 754 decimal module financial accuracy",
                  desc: "Understand floating-point approximation issues and how decimal.Decimal prevents rounding errors in fintech.",
                },
                {
                  query: "Python type conversion int float str casting rules",
                  desc: "Master explicit casting constructors, ValueError handling, and strict string parsing conventions.",
                },
                {
                  query: "Python truthiness __bool__ boolean evaluation conventions",
                  desc: "Deep-dive into falsy values, non-empty collection truthiness, and best practices for conditional logic.",
                },
                {
                  query: "Python sys.float_info double precision machine epsilon limits",
                  desc: "Inspect hardware-level floating-point limits, maximum values, and machine precision in the sys module.",
                },
                {
                  query: "Python numeric type hierarchy int float complex promotion",
                  desc: "Learn how the numeric tower operates and how operations automatically widen operands without truncation.",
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
                  name: "int()",
                  href: "/reference/builtin/builtin-int",
                  badge: "Integer",
                  desc: "Construct an integer from a number or string, supporting custom bases like binary, octal, and hexadecimal.",
                },
                {
                  name: "float()",
                  href: "/reference/builtin/builtin-float",
                  badge: "Floating-Point",
                  desc: "Convert a string or number to a 64-bit IEEE 754 double-precision floating-point number.",
                },
                {
                  name: "bool()",
                  href: "/reference/builtin/builtin-bool",
                  badge: "Boolean",
                  desc: "Evaluate the truth value of any Python object using standard truthiness testing procedures.",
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
                href="https://docs.python.org/3/tutorial/introduction.html#numbers"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-xs text-primary hover:underline font-medium"
              >
                <span>Python 3 Official Tutorial — Numbers &amp; Conversions</span>
                <ExternalLink size={12} />
              </a>
              <span className="text-muted-fg/40 text-xs">·</span>
              <a
                href="https://docs.python.org/3/library/stdtypes.html#numeric-types-int-float-complex"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-xs text-primary hover:underline font-medium"
              >
                <span>Python Library — Numeric Types (int, float, complex)</span>
                <ExternalLink size={12} />
              </a>
              <span className="text-muted-fg/40 text-xs">·</span>
              <a
                href="https://docs.python.org/3/library/decimal.html"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-xs text-primary hover:underline font-medium"
              >
                <span>Python decimal Module — Floating Point Arithmetic</span>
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
              You&apos;ve Mastered Data Types &amp; Conversion!
            </h2>
            <p className="text-sm text-muted-fg leading-relaxed">
              You understand arbitrary precision integers, IEEE 754 floats, automatic type promotion, and explicit casting constructors. Now prove your knowledge with hands-on exercises.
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
            <p className="text-xs text-muted-fg">Parse raw string payloads and calculate precise monetary totals.</p>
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

      {/* -------------------------------------------------------------
          Module 1 Completion Celebration Banner
      ------------------------------------------------------------- */}
      <section className="rounded-3xl border border-primary/30 bg-gradient-to-br from-primary/15 via-card to-card p-6 sm:p-8 space-y-4 shadow-xs">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-primary">
          <Sparkles size={16} />
          <span>Milestone Achieved: Module 01 Completed</span>
        </div>
        <h3 className="text-xl sm:text-2xl font-bold text-foreground">
          Congratulations! You Have Mastered Python Basics
        </h3>
        <p className="text-sm sm:text-base text-muted-fg leading-relaxed">
          You now understand Python&apos;s architecture, the execution engine, variables &amp; references, and scalar type conversion. Next up: <strong>Module 02 · Control Flow &amp; Logic</strong>.
        </p>
        <div className="pt-2">
          <Link
            href="/module/control-flow"
            className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-xl border border-primary bg-primary text-primary-fg text-sm font-bold shadow-xs hover:opacity-90 transition-all ${focusRing}`}
          >
            <span>Proceed to Module 02: Control Flow</span>
            <ArrowRight size={16} />
          </Link>
        </div>
      </section>
    </div>
  );
}
