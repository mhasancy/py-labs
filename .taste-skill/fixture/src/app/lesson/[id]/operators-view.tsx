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
import lessonData from "@/content/lessons-public/operators.json";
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

export function OperatorsView({ lesson, signedIn = false }: { lesson: LessonSummary; signedIn?: boolean }) {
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
  const [activeToken, setActiveToken] = useState<"target" | "chained" | "conjunction" | "relational" | "membership">("chained");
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

  const toggleExerciseSolution = async (idx: number) => {
    if (!revealedExerciseSolutions[idx] && !(await secrets.reveal(`${labsPath}.${idx}.solution`, `${labsPath}.${idx}.expected_output`, `${labsPath}.${idx}.test_cases`))) return;
    setRevealedExerciseSolutions((prev) => ({ ...prev, [idx]: !prev[idx] }));
  };

  const toggleTaskSolution = async (idx: number) => {
    if (!revealedSolutions[100 + idx] && !(await secrets.reveal(`${tasksPath}.${idx}.solution`, `${tasksPath}.${idx}.test_cases`))) return;
    setRevealedSolutions((prev) => ({ ...prev, [100 + idx]: !prev[100 + idx] }));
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

  // 4 Stages for CPython Operator Dispatch & Evaluation Lifecycle
  const operatorStages = [
    {
      step: 1,
      title: "AST Expression Parsing & Operator Tokenization",
      badge: "Syntax Tree",
      whatHappens: "CPython parses operands and operators into binary/unary abstract syntax tree nodes.",
      internals: "Parser Phase: When CPython tokenizes an expression like a + b, it builds a BinOp(left=Name('a'), op=Add(), right=Name('b')) AST node. It verifies syntactic validity before emitting bytecode instructions.",
      sampleInput: "total = price + tax",
      sampleOutput: "AST: BinOp(left=Name(id='price'), op=Add(), right=Name(id='tax'))",
      snippet: "total = price + tax (BinOp)",
      btnActive: "border-cyan-500/60 bg-cyan-500/15 ring-2 ring-cyan-500/25 shadow-xs text-cyan-600 dark:text-cyan-300",
      btnInactive: "border-cyan-500/25 bg-cyan-500/[0.03] hover:bg-cyan-500/10 hover:border-cyan-500/50 text-foreground",
      numActive: "bg-cyan-500 text-white dark:bg-cyan-400 dark:text-gray-950 font-bold",
      numInactive: "bg-cyan-500/15 text-cyan-600 dark:text-cyan-300 border border-cyan-500/25 font-bold",
      badgeClass: "bg-cyan-500/15 text-cyan-600 dark:text-cyan-300 border border-cyan-500/30",
      cardStyle: "border-cyan-500/30 border-l-4 border-l-cyan-400 bg-cyan-500/[0.04] dark:bg-cyan-500/[0.08]",
      pillStyle: "border-cyan-500/30 bg-card/90 text-cyan-600 dark:text-cyan-300",
    },
    {
      step: 2,
      title: "Left-Hand Primary Dunder Dispatch (__add__)",
      badge: "Primary Dunder",
      whatHappens: "CPython checks the left operand's type object for the required magic method protocol.",
      internals: "Special Method Dispatch: The evaluation engine executes type(a).__add__(a, b). For numeric types, CPython calls the C-level slot nb_add. If the types match or coercion succeeds, the computation completes immediately.",
      sampleInput: "type(price).__add__(price, tax)",
      sampleOutput: "Result: 161.95 (Dispatched via PyFloatObject.nb_add)",
      snippet: "type(a).__add__(a, b) -> Result",
      btnActive: "border-violet-500/60 bg-violet-500/15 ring-2 ring-violet-500/25 shadow-xs text-violet-600 dark:text-violet-300",
      btnInactive: "border-violet-500/25 bg-violet-500/[0.03] hover:bg-violet-500/10 hover:border-violet-500/50 text-foreground",
      numActive: "bg-violet-500 text-white dark:bg-violet-400 dark:text-gray-950 font-bold",
      numInactive: "bg-violet-500/15 text-violet-600 dark:text-violet-300 border border-violet-500/25 font-bold",
      badgeClass: "bg-violet-500/15 text-violet-600 dark:text-violet-300 border border-violet-500/30",
      cardStyle: "border-violet-500/30 border-l-4 border-l-violet-400 bg-violet-500/[0.04] dark:bg-violet-500/[0.08]",
      pillStyle: "border-violet-500/30 bg-card/90 text-violet-600 dark:text-violet-300",
    },
    {
      step: 3,
      title: "Reflected Dunder Fallback (__radd__) & NotImplemented",
      badge: "Reflected Dunder",
      whatHappens: "If the left operand cannot handle the right operand, CPython attempts the reverse operation.",
      internals: "Fallback Protocol: When type(a).__add__(a, b) returns NotImplemented, CPython inverts the operands and invokes type(b).__radd__(b, a). If neither operand supports the combination, Python terminates with TypeError.",
      sampleInput: "type(b).__radd__(b, a)",
      sampleOutput: "Reflected call succeeds or raises TypeError: unsupported operand type(s)",
      snippet: "type(b).__radd__(b, a) -> Fallback",
      btnActive: "border-amber-500/60 bg-amber-500/15 ring-2 ring-amber-500/25 shadow-xs text-amber-700 dark:text-amber-300",
      btnInactive: "border-amber-500/25 bg-amber-500/[0.03] hover:bg-amber-500/10 hover:border-amber-500/50 text-foreground",
      numActive: "bg-amber-500 text-white dark:bg-amber-400 dark:text-gray-950 font-bold",
      numInactive: "bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/25 font-bold",
      badgeClass: "bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30",
      cardStyle: "border-amber-500/30 border-l-4 border-l-amber-400 bg-amber-500/[0.04] dark:bg-amber-500/[0.08]",
      pillStyle: "border-amber-500/30 bg-card/90 text-amber-700 dark:text-amber-300",
    },
    {
      step: 4,
      title: "Short-Circuit Conditional Branching & Heap Allocation",
      badge: "Jump Bytecode",
      whatHappens: "Logical operators bypass dunder dispatch entirely, executing fast conditional jump bytecodes.",
      internals: "Bytecode Optimization: Expressions like a or b emit JUMP_IF_TRUE_OR_POP. If a evaluates to truthy, the evaluation terminates immediately, returning the actual heap reference a without evaluating b.",
      sampleInput: 'user = cached_user or fetch_db()',
      sampleOutput: "CPython skips fetch_db() completely if cached_user is truthy!",
      snippet: "JUMP_IF_TRUE_OR_POP -> Return 'a'",
      btnActive: "border-emerald-500/60 bg-emerald-500/15 ring-2 ring-emerald-500/25 shadow-xs text-emerald-600 dark:text-emerald-300",
      btnInactive: "border-emerald-500/25 bg-emerald-500/[0.03] hover:bg-emerald-500/10 hover:border-emerald-500/50 text-foreground",
      numActive: "bg-emerald-500 text-white dark:bg-emerald-400 dark:text-gray-950 font-bold",
      numInactive: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 border border-emerald-500/25 font-bold",
      badgeClass: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 border border-emerald-500/30",
      cardStyle: "border-emerald-500/30 border-l-4 border-l-emerald-400 bg-emerald-500/[0.04] dark:bg-emerald-500/[0.08]",
      pillStyle: "border-emerald-500/30 bg-card/90 text-emerald-600 dark:text-emerald-300",
    },
  ];

  // 4 Dimensions for Architectural Comparison Matrix
  const matrixDimensions = [
    {
      title: "True Division (/) vs Floor Division (//)",
      question: "How do true division and integer floor division differ in output types and negative rounding?",
      optionA: "True Division (/): Always returns a float, even if operands divide evenly (e.g. 10 / 2 produces 5.0). Essential for ratios and continuous metrics.",
      optionB: "Floor Division (//): Truncates fractional parts towards negative infinity (-inf), returning int for integer inputs (e.g. 10 // 2 produces 5, but -7 // 2 produces -4).",
      highlight: "In Python, floor division rounds down towards -inf, NOT towards zero as in C or Java. Use int(a / b) if truncation towards zero is desired.",
      tag: "Division Semantics",
      dotClass: "bg-cyan-500",
      activeTabClass: "border-cyan-500/60 bg-cyan-500/15 ring-2 ring-cyan-500/25 shadow-xs text-cyan-600 dark:text-cyan-300 font-bold",
      pillClass: "border-cyan-500/20 bg-cyan-500/5 text-cyan-600 dark:text-cyan-300",
      colorBorder: "border-cyan-500/30",
      colorBg: "bg-cyan-500/5",
    },
    {
      title: "Value Equality (==) vs Object Identity (is)",
      question: "When should software engineers use '==' versus the identity operator 'is'?",
      optionA: "Equality (==): Compares contents and values by invoking __eq__(). Use for numbers, text, collections, and domain objects (e.g. [1, 2] == [1, 2] is True).",
      optionB: "Identity (is): Checks whether two variables point to the exact same physical memory address in RAM (id(a) == id(b)). Use exclusively for singletons like None.",
      highlight: "Never use 'is' to compare numbers or strings. While small integers (-5 to 256) share cached addresses, numbers outside this range fail identity tests.",
      tag: "Comparison Precision",
      dotClass: "bg-violet-500",
      activeTabClass: "border-violet-500/60 bg-violet-500/15 ring-2 ring-violet-500/25 shadow-xs text-violet-600 dark:text-violet-300 font-bold",
      pillClass: "border-violet-500/20 bg-violet-500/5 text-violet-600 dark:text-violet-300",
      colorBorder: "border-violet-500/30",
      colorBg: "bg-violet-500/5",
    },
    {
      title: "Logical Operators (and/or) vs Bitwise (&/|)",
      question: "What is the computational and behavioral difference between logical and bitwise operators?",
      optionA: "Logical (and, or): Evaluate truthiness, execute short-circuit branching, and return the satisfying operand itself (e.g. '' or 'default' returns 'default').",
      optionB: "Bitwise (&, |): Perform low-level bit-by-bit manipulation on binary integer representations, always evaluating both sides without short-circuiting.",
      highlight: "Using & or | in conditional statements disables short-circuit evaluation, risking AttributeError or ZeroDivisionError if the right side is guarded.",
      tag: "Boolean vs Binary",
      dotClass: "bg-amber-500",
      activeTabClass: "border-amber-500/60 bg-amber-500/15 ring-2 ring-amber-500/25 shadow-xs text-amber-700 dark:text-amber-300 font-bold",
      pillClass: "border-amber-500/20 bg-amber-500/5 text-amber-700 dark:text-amber-300",
      colorBorder: "border-amber-500/30",
      colorBg: "bg-amber-500/5",
    },
    {
      title: "Membership (in) on Lists vs Sets/Dicts",
      question: "How does the performance of the membership operator 'in' scale across collection types?",
      optionA: "Sequential (in list/tuple): Executes linear O(n) scan from start to finish. Checking membership on 1,000,000 items requires up to 1,000,000 checks.",
      optionB: "Hash-Table (in set/dict): Executes instantaneous O(1) hash lookup. Checking membership on 1,000,000 items takes constant time under 50 nanoseconds.",
      highlight: "Convert high-frequency lookup lists to sets (allowed_roles = set(roles)) to prevent severe O(n) algorithmic bottlenecks in API filters.",
      tag: "Complexity Scaling",
      dotClass: "bg-emerald-500",
      activeTabClass: "border-emerald-500/60 bg-emerald-500/15 ring-2 ring-emerald-500/25 shadow-xs text-emerald-600 dark:text-emerald-300 font-bold",
      pillClass: "border-emerald-500/20 bg-emerald-500/5 text-emerald-600 dark:text-emerald-300",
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
              MODULE 02 · LESSON 01
            </div>
            <span className="text-muted-fg text-xs font-mono">Control Flow &amp; Logic</span>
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
                <span>Arithmetic Dunders</span>
              </div>
              <div className="text-2xs text-muted-fg pl-4">__add__ &amp; __radd__</div>
            </div>
            <div className="rounded-xl border border-border/70 bg-bg-subtle/40 p-2.5 space-y-0.5">
              <div className="text-xs font-bold text-foreground flex items-center gap-1.5">
                <Check size={13} className="text-primary shrink-0" />
                <span>Knuth Division</span>
              </div>
              <div className="text-2xs text-muted-fg pl-4">{"//"} rounds towards -inf</div>
            </div>
            <div className="rounded-xl border border-border/70 bg-bg-subtle/40 p-2.5 space-y-0.5">
              <div className="text-xs font-bold text-foreground flex items-center gap-1.5">
                <Check size={13} className="text-primary shrink-0" />
                <span>Chained Comparisons</span>
              </div>
              <div className="text-2xs text-muted-fg pl-4">18 &lt;= age &lt;= 65</div>
            </div>
            <div className="rounded-xl border border-border/70 bg-bg-subtle/40 p-2.5 space-y-0.5">
              <div className="text-xs font-bold text-foreground flex items-center gap-1.5">
                <Check size={13} className="text-primary shrink-0" />
                <span>Short-Circuiting</span>
              </div>
              <div className="text-2xs text-muted-fg pl-4">Bytecode jump optimization</div>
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
            The Philosophy of Python Operators &amp; Computational Dispatch
          </h2>
          <div className="text-sm sm:text-base text-foreground/85 leading-relaxed space-y-3">
            <p>
              In primitive assembly programming, operations are rigid CPU opcodes directly bound to hardware arithmetic logic units (ALUs). Writing <code>ADD R1, R2</code> simply combines two 32-bit registers.
            </p>
            <p>
              Python abstracts hardware through <strong>object-oriented operator dispatch protocols</strong>. An operator like <code>+</code> or <code>*</code> is not a fixed CPU instruction; it is a polymorphic contract. Writing <code>a + b</code> prompts CPython to invoke the special dunder method <code>type(a).__add__(a, b)</code>, empowering custom data structures, vectors, financial ledgers, and matrices to implement intuitive mathematical notation seamlessly.
            </p>
            <p>
              Technically, computer scientists understand Python&apos;s computational operators through three foundational pillars:
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 pt-2">
              <div className="rounded-2xl border border-border bg-card p-4 sm:p-5 space-y-2.5 shadow-xs hover:border-primary/40 transition-all">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-primary flex items-center gap-1.5">
                    <Cpu size={14} />
                    1. Polymorphic Dunder Dispatch
                  </span>
                  <span className="text-3xs font-mono font-semibold px-2 py-0.5 rounded-full bg-primary/10 text-primary border border-primary/20">
                    __add__ / __radd__
                  </span>
                </div>
                <p className="text-xs text-foreground/90 leading-relaxed font-medium">
                  Operators delegate to object magic methods. If the left operand does not support the type, Python gracefully falls back to the right operand&apos;s reflected method.
                </p>
              </div>

              <div className="rounded-2xl border border-border bg-card p-4 sm:p-5 space-y-2.5 shadow-xs hover:border-violet-500/40 transition-all">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-violet-600 dark:text-violet-400 flex items-center gap-1.5">
                    <Sliders size={14} />
                    2. Knuth&apos;s Floor Invariant
                  </span>
                  <span className="text-3xs font-mono font-semibold px-2 py-0.5 rounded-full bg-violet-500/10 text-violet-600 dark:text-violet-300 border border-violet-500/20">
                    Floor &amp; Modulo
                  </span>
                </div>
                <p className="text-xs text-foreground/90 leading-relaxed font-medium">
                  Floor division <code>{"//"}</code> rounds towards negative infinity ($-\infty$), ensuring the mathematical guarantee <code>a == (a // b) * b + (a % b)</code> with consistent positive remainders.
                </p>
              </div>

              <div className="rounded-2xl border border-border bg-card p-4 sm:p-5 space-y-2.5 shadow-xs hover:border-emerald-500/40 transition-all">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5">
                    <Zap size={14} />
                    3. Short-Circuit Bytecode
                  </span>
                  <span className="text-3xs font-mono font-semibold px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-300 border border-emerald-500/20">
                    Jump Optimizations
                  </span>
                </div>
                <p className="text-xs text-foreground/90 leading-relaxed font-medium">
                  Logical <code>and</code> and <code>or</code> compile into conditional jump bytecodes, evaluating operands from left to right and returning the actual satisfying operand instantly.
                </p>
              </div>
            </div>
            <p>
              This combination of polymorphic flexibility, strict mathematical invariants, and runtime short-circuiting makes Python expressions exceptionally concise yet resilient against silent calculation bugs.
            </p>
          </div>
        </div>

        {/* Analogy Callout Card */}
        <div className="rounded-2xl border border-primary/20 bg-primary/5 p-5 sm:p-6 space-y-2">
          <div className="flex items-center gap-2 text-primary font-bold text-sm">
            <Zap size={16} /> Think of it like this:
          </div>
          <p className="text-sm text-foreground/90 leading-relaxed">
            Think of Python operators like <strong>specialized tools on an automated factory assembly line</strong>: arithmetic operators are precision milling machines shaping raw numbers; comparison calipers verify that parts fall within acceptable tolerances; and logical operators act like emergency stop sensors that instantly short-circuit and halt downstream operations the moment a safety condition fails!
          </p>
        </div>

        {/* Side-by-Side Language Contrast */}
        <div className="rounded-3xl border border-border/80 bg-card p-6 sm:p-8 space-y-6 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
            <div className="space-y-1">
              <span className="text-xs font-bold uppercase tracking-wider text-primary">
                Why Python Shines: Clarity &amp; Mathematical Consistency
              </span>
              <h3 className="text-lg sm:text-xl font-bold text-foreground">
                Integer Division &amp; Chained Comparisons: C/Java vs. Python
              </h3>
            </div>
            <div className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 text-xs text-emerald-600 dark:text-emerald-400 font-semibold">
              <Zap size={13} />
              <span>Mathematical Invariance</span>
            </div>
          </div>

          <p className="text-sm text-muted-fg leading-relaxed">
            Compare how traditional languages truncate division towards zero (causing negative modulo surprises), while Python adheres to Knuth&apos;s floored division and supports elegant chained comparisons:
          </p>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-stretch">
            {/* Traditional Languages */}
            <div className="rounded-2xl border border-border bg-bg-subtle/60 p-5 space-y-3 flex flex-col justify-between">
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs font-bold">
                  <span className="text-muted-fg">Traditional Languages (C / Java)</span>
                  <span className="text-3xs font-mono px-2.5 py-0.5 rounded-full bg-card border border-border text-muted-fg">Truncation Towards Zero</span>
                </div>
                <div className="rounded-xl border border-border bg-card p-3.5 font-mono text-xs text-muted-fg leading-relaxed overflow-x-auto">
                  <div className="text-muted-fg/60">{"// Truncates toward zero: -7 / 2 is -3"}</div>
                  <div><span className="text-violet-500 font-semibold">int</span> q = -7 / 2; <span className="text-bad font-semibold">{"// -3"}</span></div>
                  <div><span className="text-violet-500 font-semibold">int</span> r = -7 % 2; <span className="text-bad font-semibold">{"// -1 (Negative remainder!)"}</span></div>
                  <div className="text-muted-fg/60 mt-1">{"// Verbose range check:"}</div>
                  <div>if (age &gt;= 18 &amp;&amp; age &lt;= 65) ...</div>
                </div>
              </div>
              <p className="text-xs text-muted-fg">
                Negative remainders break circular buffer indexes and clock arithmetic.
              </p>
            </div>

            {/* The Python Way */}
            <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/5 p-5 space-y-3 flex flex-col justify-between">
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs font-bold">
                  <span className="text-emerald-600 dark:text-emerald-400">The Python Way</span>
                  <span className="text-3xs font-mono px-2.5 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/25 text-emerald-600 dark:text-emerald-400">Knuth Floor &amp; Chained Syntax</span>
                </div>
                <div className="rounded-xl border border-emerald-500/20 bg-card p-3.5 font-mono text-xs text-foreground leading-relaxed">
                  <div className="text-emerald-600 dark:text-emerald-400">{"# Floor division rounds toward -inf"}</div>
                  <div>q = -7 // 2 <span className="text-primary font-bold">{"# -4"}</span></div>
                  <div>r = -7 % 2  <span className="text-emerald-600 font-bold">{"# 1 (Always positive modulo!)"}</span></div>
                  <div className="text-emerald-600 dark:text-emerald-400 mt-1">{"# Clean chained comparison:"}</div>
                  <div className="text-primary font-bold">if 18 &lt;= age &lt;= 65:</div>
                </div>
              </div>
              <p className="text-xs text-foreground/90 font-medium">
                Knuth floor guarantees mathematical invariants and seamless coordinate wrapping.
              </p>
            </div>
          </div>

          {/* Interactive CodeCard Runner */}
          <CodeCard
            code={`# 1. Floor division and modulo with negative numbers\nq = -7 // 2\nr = -7 % 2\nprint(f"-7 // 2 = {q}, -7 % 2 = {r}")\nprint(f"Knuth Invariant Verified: {2 * q + r == -7}")\n\n# 2. Chained comparison (middle operand evaluated once)\nuser_age = 28\nprint(f"Eligible Working Age (18 <= {user_age} <= 65): {18 <= user_age <= 65}")\n\n# 3. Short-circuit fallback return\nconfigured_host = ""\nhost = configured_host or "127.0.0.1"\nprint(f"Active Server Host: {host}")`}
            caption="operators_foundations.py — Press 'Run Code' to execute in your browser"
            runnable={true}
            expectedOutput={`-7 // 2 = -4, -7 % 2 = 1\nKnuth Invariant Verified: True\nEligible Working Age (18 <= 28 <= 65): True\nActive Server Host: 127.0.0.1\n`}
          />
        </div>

        {/* Operators & Expressions Glossary */}
        <div className="rounded-2xl border border-primary/20 bg-gradient-to-b from-primary/5 to-transparent p-5 sm:p-6 space-y-4 shadow-xs">
          <div className="flex items-center gap-2 text-primary font-bold text-sm tracking-wide uppercase">
            <Zap size={16} /> Operators &amp; Expressions Glossary: Computational Engine Terms
          </div>
          <p className="text-sm text-muted-fg leading-relaxed">
            Master the core concepts governing operator overloading, arithmetic rules, and boolean short-circuiting:
          </p>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 pt-1">
            {/* Dunder Protocol */}
            <div className="rounded-xl border border-border bg-card p-4 space-y-1.5 shadow-xs hover:border-primary/40 transition-all">
              <div className="flex items-center justify-between">
                <span className="font-bold text-sm text-foreground font-mono text-cyan-500 dark:text-cyan-400">Dunder Protocol</span>
                <Badge tone="primary" className="text-3xs">__add__ / __radd__</Badge>
              </div>
              <p className="text-sm text-foreground/85 leading-relaxed">
                Python&apos;s special method dispatch mechanism that maps mathematical operators to object methods. Allows classes to define custom addition, subtraction, and comparison logic.
              </p>
            </div>

            {/* Knuth's Floor Rule */}
            <div className="rounded-xl border border-border bg-card p-4 space-y-1.5 shadow-xs hover:border-violet-500/40 transition-all">
              <div className="flex items-center justify-between">
                <span className="font-bold text-sm text-foreground font-mono text-violet-500 dark:text-violet-400">Knuth&apos;s Floor Rule</span>
                <Badge tone="warn" className="text-3xs">Floor Division</Badge>
              </div>
              <p className="text-sm text-foreground/85 leading-relaxed">
                Integer floor division {renderCodePills("`//`")} rounds down towards $-\infty$. Preserves the invariant {renderCodePills("`a == (a // b) * b + (a % b)`")} and ensures remainders share the divisor&apos;s sign.
              </p>
            </div>

            {/* Short-Circuiting */}
            <div className="rounded-xl border border-border bg-card p-4 space-y-1.5 shadow-xs hover:border-amber-500/40 transition-all">
              <div className="flex items-center justify-between">
                <span className="font-bold text-sm text-foreground font-mono text-amber-500 dark:text-amber-400">Short-Circuiting</span>
                <Badge tone="neutral" className="text-3xs">Jump Bytecode</Badge>
              </div>
              <p className="text-sm text-foreground/85 leading-relaxed">
                Logical evaluation strategy where CPython stops processing remaining expressions once the truth value is established, returning the actual satisfying operand.
              </p>
            </div>

            {/* Chained Comparisons */}
            <div className="rounded-xl border border-border bg-card p-4 space-y-1.5 shadow-xs hover:border-emerald-500/40 transition-all">
              <div className="flex items-center justify-between">
                <span className="font-bold text-sm text-foreground font-mono text-emerald-500 dark:text-emerald-400">Chained Comparisons</span>
                <Badge tone="good" className="text-3xs">Single Eval</Badge>
              </div>
              <p className="text-sm text-foreground/85 leading-relaxed">
                Mathematical syntax like {renderCodePills("`0 <= x <= 100`")} translated into {renderCodePills("`(0 <= x) and (x <= 100)`")}, guaranteeing the middle operand {renderCodePills("`x`")} evaluates exactly once.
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
                Interactive Syntax Inspector: Anatomy of a Compound Operator Statement
              </h3>
              <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-primary/10 text-primary border border-primary/20">
                Click any token below to inspect!
              </span>
            </div>
            <p className="text-sm text-muted-fg">
              Every token in a Python expression plays a distinct syntactic role. Click each part of the statement below to see what it does, how CPython evaluates it, and critical traps to avoid:
            </p>
          </div>

          {/* Interactive Token Selector Ribbon */}
          <div
            role="group"
            aria-label="Parts of the compound operator statement: select one to inspect"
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
              is_eligible
            </button>

            <button
              type="button"
              aria-pressed={activeToken === "chained"}
              onClick={() => setActiveToken("chained")}
              className={`px-3 py-1.5 rounded-xl transition-all cursor-pointer ${focusRing} ${
                activeToken === "chained"
                  ? "bg-cyan-600 text-white ring-4 ring-cyan-500/20 scale-105 shadow-md font-bold"
                  : "bg-card text-cyan-600 dark:text-cyan-400 hover:bg-card/80 border border-border"
              }`}
            >
              18 &lt;= age &lt;= 65
            </button>

            <button
              type="button"
              aria-pressed={activeToken === "conjunction"}
              onClick={() => setActiveToken("conjunction")}
              className={`px-3 py-1.5 rounded-xl transition-all cursor-pointer ${focusRing} ${
                activeToken === "conjunction"
                  ? "bg-amber-500 text-white ring-4 ring-amber-500/20 scale-105 shadow-md font-bold"
                  : "bg-card text-amber-500 hover:bg-card/80 border border-border"
              }`}
            >
              and
            </button>

            <button
              type="button"
              aria-pressed={activeToken === "relational"}
              onClick={() => setActiveToken("relational")}
              className={`px-3 py-1.5 rounded-xl transition-all cursor-pointer ${focusRing} ${
                activeToken === "relational"
                  ? "bg-violet-600 text-white ring-4 ring-violet-500/20 scale-105 shadow-md font-bold"
                  : "bg-card text-violet-600 dark:text-violet-400 hover:bg-card/80 border border-border"
              }`}
            >
              balance &gt;= 500
            </button>

            <button
              type="button"
              aria-pressed={activeToken === "membership"}
              onClick={() => setActiveToken("membership")}
              className={`px-3 py-1.5 rounded-xl transition-all cursor-pointer ${focusRing} ${
                activeToken === "membership"
                  ? "bg-emerald-600 text-white ring-4 ring-emerald-500/20 scale-105 shadow-md font-bold"
                  : "bg-card text-emerald-600 dark:text-emerald-400 hover:bg-card/80 border border-border"
              }`}
            >
              role in ROLES
            </button>
          </div>

          {/* Token Breakdown Detail Card */}
          <div className="rounded-2xl border border-border bg-bg-subtle/40 p-5 sm:p-6 space-y-4">
            {activeToken === "target" && (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/60 pb-3">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-sm font-bold text-primary bg-primary/10 px-2 py-0.5 rounded border border-primary/20">is_eligible</span>
                    <span className="text-sm font-bold text-foreground">
                      is the <strong className="text-primary font-bold">result target variable</strong> (Symbol Binding)
                    </span>
                  </div>
                  <Badge tone="primary" className="text-xs font-mono">Boolean Target</Badge>
                </div>
                <p className="text-sm text-foreground/90 leading-relaxed">
                  The identifier {renderCodePills("`is_eligible`")} receives a reference to the boolean result of the full compound expression. CPython evaluates the right-hand expression completely before binding the resulting reference in the local namespace.
                </p>
                <div className="rounded-xl border border-bad/20 bg-bad/5 p-3 text-xs text-foreground/80 flex items-start gap-2">
                  <AlertTriangle size={15} className="text-bad shrink-0 mt-0.5" />
                  <span>
                    <strong>Common Pitfall:</strong> Accidentally using a single equals {renderCodePills("`=`")} inside conditional checks instead of comparison {renderCodePills("`==`")}. Python raises a compile-time {renderCodePills("`SyntaxError`")} to prevent accidental assignments in conditionals.
                  </span>
                </div>
              </div>
            )}

            {activeToken === "chained" && (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/60 pb-3">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-sm font-bold text-cyan-600 dark:text-cyan-400 bg-cyan-500/10 px-2 py-0.5 rounded border border-cyan-500/20">18 &lt;= age &lt;= 65</span>
                    <span className="text-sm font-bold text-foreground">
                      is the <strong className="text-cyan-600 dark:text-cyan-400 font-bold">chained relational comparison</strong> (Single-Eval Range)
                    </span>
                  </div>
                  <Badge tone="good" className="text-xs font-mono">Range Contract</Badge>
                </div>
                <p className="text-sm text-foreground/90 leading-relaxed">
                  Python compiles chained comparisons into a composite test: {renderCodePills("`(18 <= age) and (age <= 65)`")}. Crucially, CPython guarantees that the middle operand {renderCodePills("`age`")} is evaluated exactly once, preventing double-invocation bugs if the middle term is a function call.
                </p>
                <div className="rounded-xl border border-bad/20 bg-bad/5 p-3 text-xs text-foreground/80 flex items-start gap-2">
                  <AlertTriangle size={15} className="text-bad shrink-0 mt-0.5" />
                  <span>
                    <strong>Common Pitfall:</strong> Writing {renderCodePills("`18 <= age == True`")}. Python chains all comparisons, translating this into {renderCodePills("`(18 <= age) and (age == True)`")}, which fails because the integer {renderCodePills("`age`")} is compared directly with {renderCodePills("`True`")} (1)!
                  </span>
                </div>
              </div>
            )}

            {activeToken === "conjunction" && (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/60 pb-3">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-sm font-bold text-amber-500 bg-amber-500/10 px-2 py-0.5 rounded border border-amber-500/20">and</span>
                    <span className="text-sm font-bold text-foreground">
                      is the <strong className="text-amber-500 font-bold">short-circuit logical conjunction</strong> (Jump Gate)
                    </span>
                  </div>
                  <Badge tone="warn" className="text-xs font-mono">Short-Circuit</Badge>
                </div>
                <p className="text-sm text-foreground/90 leading-relaxed">
                  The {renderCodePills("`and`")} keyword short-circuits. If the preceding condition is false, CPython halts execution immediately and never evaluates the remaining terms. This allows you to place inexpensive bounds checks first to protect against costly downstream database or network queries.
                </p>
                <div className="rounded-xl border border-bad/20 bg-bad/5 p-3 text-xs text-foreground/80 flex items-start gap-2">
                  <AlertTriangle size={15} className="text-bad shrink-0 mt-0.5" />
                  <span>
                    <strong>Common Pitfall:</strong> Using bitwise {renderCodePills("`&`")} instead of logical {renderCodePills("`and`")}. Bitwise operators do not short-circuit, which causes exceptions like {renderCodePills("`ZeroDivisionError`")} or {renderCodePills("`AttributeError`")} if the right operand relies on left operand guards!
                  </span>
                </div>
              </div>
            )}

            {activeToken === "relational" && (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/60 pb-3">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-sm font-bold text-violet-600 dark:text-violet-400 bg-violet-500/10 px-2 py-0.5 rounded border border-violet-500/20">balance &gt;= 500</span>
                    <span className="text-sm font-bold text-foreground">
                      is the <strong className="text-violet-600 dark:text-violet-400 font-bold">relational boundary test</strong> (Numerical Threshold)
                    </span>
                  </div>
                  <Badge tone="neutral" className="text-xs font-mono">Dunder __ge__</Badge>
                </div>
                <p className="text-sm text-foreground/90 leading-relaxed">
                  The comparison {renderCodePills("`balance >= 500`")} triggers {renderCodePills("`type(balance).__ge__(balance, 500)`")}. Relational operators strictly return a boolean {renderCodePills("`True`")} or {renderCodePills("`False`")}, maintaining unambiguous control flow branching.
                </p>
                <div className="rounded-xl border border-bad/20 bg-bad/5 p-3 text-xs text-foreground/80 flex items-start gap-2">
                  <AlertTriangle size={15} className="text-bad shrink-0 mt-0.5" />
                  <span>
                    <strong>Common Pitfall:</strong> Testing exact floating-point equality with {renderCodePills("`==`")}. Due to IEEE 754 precision, {renderCodePills("`0.1 + 0.2 == 0.3`")} evaluates to {renderCodePills("`False`")}. Use {renderCodePills("`math.isclose()`")} for float comparisons!
                  </span>
                </div>
              </div>
            )}

            {activeToken === "membership" && (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/60 pb-3">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-sm font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/20">role in ROLES</span>
                    <span className="text-sm font-bold text-foreground">
                      is the <strong className="text-emerald-600 dark:text-emerald-400 font-bold">container membership query</strong> (Dunder __contains__)
                    </span>
                  </div>
                  <Badge tone="good" className="text-xs font-mono">Dunder __contains__</Badge>
                </div>
                <p className="text-sm text-foreground/90 leading-relaxed">
                  The {renderCodePills("`in`")} operator queries container collections via {renderCodePills("`type(ROLES).__contains__(ROLES, role)`")}. For sets and dictionaries, this operation executes in instantaneous $O(1)$ constant time; for lists and tuples, it performs an $O(n)$ linear traversal.
                </p>
                <div className="rounded-xl border border-bad/20 bg-bad/5 p-3 text-xs text-foreground/80 flex items-start gap-2">
                  <AlertTriangle size={15} className="text-bad shrink-0 mt-0.5" />
                  <span>
                    <strong>Common Pitfall:</strong> Testing dictionary values with {renderCodePills("`\"admin\" in user_dict`")}. By default, {renderCodePills("`in`")} checks dictionary <em>keys</em>. To test values, you must explicitly write {renderCodePills("`\"admin\" in user_dict.values()`")}.
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* 5 Summary Action Chips */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 sm:gap-3">
            {[
              { id: "target", label: "is_eligible", desc: "Result variable", color: "text-primary border-primary bg-primary/10" },
              { id: "chained", label: "18 <= age <= 65", desc: "Chained range", color: "text-cyan-600 dark:text-cyan-400 border-cyan-500 bg-cyan-500/10" },
              { id: "conjunction", label: "and", desc: "Short-circuit gate", color: "text-amber-500 border-amber-500 bg-amber-500/10" },
              { id: "relational", label: "balance >= 500", desc: "Boundary check", color: "text-violet-600 dark:text-violet-400 border-violet-500 bg-violet-500/10" },
              { id: "membership", label: "role in ROLES", desc: "Container query", color: "text-emerald-600 dark:text-emerald-400 border-emerald-500 bg-emerald-500/10" },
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
              CPython Operator Dispatch &amp; Short-Circuit Pipeline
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
              {operatorStages.map((stage) => {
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
              const current = operatorStages.find((s) => s.step === activeStage) || operatorStages[0];
              return (
                <div
                  className={`rounded-2xl border p-5 sm:p-7 space-y-5 transition-all ${current.cardStyle}`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/50 pb-3">
                    <div className="flex items-center gap-2">
                      <span className={`h-3 w-3 rounded-full ${current.btnActive.includes("cyan") ? "bg-cyan-500" : current.btnActive.includes("violet") ? "bg-violet-500" : current.btnActive.includes("amber") ? "bg-amber-500" : "bg-emerald-500"}`} />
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

                  <p className="text-sm sm:text-base text-foreground/90 font-medium leading-relaxed">
                    {current.whatHappens}
                  </p>

                  <div className="rounded-xl border border-border/80 bg-card p-4 space-y-2">
                    <span className="text-2xs font-bold uppercase tracking-wider text-primary block">
                      Under the Hood Engine Internals:
                    </span>
                    <p className="text-xs sm:text-sm text-foreground/80 leading-relaxed font-mono">
                      {current.internals}
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="rounded-xl border border-border/70 bg-bg-subtle/80 p-3 space-y-1">
                      <span className="text-3xs font-mono uppercase tracking-wider text-muted-fg block">
                        Input Expression Sample
                      </span>
                      <pre className="font-mono text-xs text-foreground/90">{current.sampleInput}</pre>
                    </div>
                    <div className="rounded-xl border border-border/70 bg-bg-subtle/80 p-3 space-y-1">
                      <span className="text-3xs font-mono uppercase tracking-wider text-muted-fg block">
                        Runtime Engine State
                      </span>
                      <pre className="font-mono text-xs text-primary font-bold">{current.sampleOutput}</pre>
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-2">
                    <button
                      type="button"
                      disabled={activeStage === 1}
                      onClick={() => setActiveStage((prev) => Math.max(1, prev - 1))}
                      className="px-3.5 py-1.5 rounded-xl border border-border bg-card text-xs font-semibold text-muted-fg hover:text-foreground disabled:opacity-30 disabled:pointer-events-none transition-all cursor-pointer"
                    >
                      ◀ Previous Stage
                    </button>
                    <span className="text-xs text-muted-fg font-mono">
                      Stage {activeStage} of {operatorStages.length}
                    </span>
                    <button
                      type="button"
                      disabled={activeStage === operatorStages.length}
                      onClick={() => setActiveStage((prev) => Math.min(operatorStages.length, prev + 1))}
                      className="px-4 py-1.5 rounded-xl border border-primary bg-primary text-primary-fg text-xs font-bold hover:opacity-90 disabled:opacity-30 disabled:pointer-events-none transition-all cursor-pointer flex items-center gap-1 shadow-xs"
                    >
                      <span>Next Stage</span>
                      <ChevronRight size={14} />
                    </button>
                  </div>
                </div>
              );
            })()}
          </div>
        ) : (
          /* Full Flow Mode */
          <div className="rounded-3xl border border-border bg-card p-6 sm:p-8 space-y-6 shadow-xs">
            <div className="space-y-4">
              {operatorStages.map((stage, idx) => (
                <div key={stage.step} className="space-y-2">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between p-4 rounded-2xl border border-border/80 bg-bg-subtle/50 gap-3">
                    <div className="flex items-center gap-3">
                      <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-primary/10 text-primary border border-primary/25 font-mono text-xs font-bold shrink-0">
                        {stage.step}
                      </span>
                      <div>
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
                  {idx < operatorStages.length - 1 && (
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
              Operator Semantics &amp; Performance Tradeoffs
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
                Operators Syntax &amp; Computational Primitives
              </h2>
            </div>
            <Badge tone="primary" className="text-xs font-mono">
              Executable Sandbox
            </Badge>
          </div>

          <div className="rounded-3xl border border-border bg-card p-6 sm:p-8 space-y-4 shadow-xs">
            <p className="text-sm text-muted-fg leading-relaxed">
              Every operator syntax pattern in Python: true division vs floor division, augmented assignment, chained comparisons, short-circuit defaults, membership checks, and singleton identity:
            </p>
            <CodeCard
              caption="operators_syntax_reference.py"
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
                6 Critical Traps in Python Operators &amp; Boolean Logic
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
                How Production Systems Leverage Python Operators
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
                {caseStudy.company}: Spatial Index Partitioning &amp; Real-Time Dispatch
              </h2>
            </div>
            <Badge tone="primary" className="text-xs font-mono">
              Enterprise Dispatch
            </Badge>
          </div>

          <div className="rounded-3xl border border-border bg-card p-6 sm:p-8 space-y-6 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/60 pb-4">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-primary/10 text-primary border border-primary/25 font-bold">
                  UB
                </div>
                <div>
                  <h3 className="text-base sm:text-lg font-bold text-foreground">
                    {caseStudy.company} Marketplace Infrastructure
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
                  Uber H3 Candidate Dispatch Pattern:
                </span>
                <CodeCard
                  caption="uber_driver_dispatch.py"
                  code={stripCodeFences(caseStudy.code_pattern)}
                  runnable={true}
                />
              </div>
            )}

            {caseStudy.key_takeaways && caseStudy.key_takeaways.length > 0 && (
              <div className="rounded-2xl border border-primary/25 bg-primary/[0.04] p-5 space-y-3">
                <span className="text-xs font-bold uppercase tracking-wider text-primary block">
                  Uber Engineering Principles:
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
          10 / GUIDED CODING LABS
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
              const labSolution = secrets.get<string>(`${labsPath}.${lIdx}.solution`);
              const labExpected = secrets.get<string>(`${labsPath}.${lIdx}.expected_output`);
              const labTests = secrets.get<string>(`${labsPath}.${lIdx}.test_cases`);
              const labHints = secrets.get<string[]>(`${labsPath}.${lIdx}.hints`) ?? [];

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
          11 / OPEN-ENDED PRACTICE TASKS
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
            Essential reference terminology defining Python&apos;s operator precedence, magic method protocols, and expression semantics:
          </p>
        </div>

        {/* Glossary Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="rounded-2xl border border-cyan-500/25 bg-card p-5 space-y-2 shadow-xs">
            <div className="flex items-center gap-2">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-cyan-500/10 text-cyan-600 dark:text-cyan-300 font-mono text-xs font-bold">
                Dun
              </span>
              <h3 className="text-sm font-bold text-foreground">Dunder Dispatch</h3>
            </div>
            <p className="text-xs sm:text-sm text-muted-fg leading-relaxed">
              Special method protocol (e.g. <code>__add__</code>, <code>__mul__</code>) delegating operations to object methods, with reflected fallback <code>__radd__</code> when types differ.
            </p>
          </div>

          <div className="rounded-2xl border border-violet-500/25 bg-card p-5 space-y-2 shadow-xs">
            <div className="flex items-center gap-2">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-violet-500/10 text-violet-600 dark:text-violet-300 font-mono text-xs font-bold">
                Knu
              </span>
              <h3 className="text-sm font-bold text-foreground">Knuth Floored Division</h3>
            </div>
            <p className="text-xs sm:text-sm text-muted-fg leading-relaxed">
              Floor division rounding towards $-\infty$, preserving <code>a == (a // b) * b + (a % b)</code> with remainders that match the divisor&apos;s sign.
            </p>
          </div>

          <div className="rounded-2xl border border-amber-500/25 bg-card p-5 space-y-2 shadow-xs">
            <div className="flex items-center gap-2">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-amber-500/10 text-amber-700 dark:text-amber-300 font-mono text-xs font-bold">
                Jmp
              </span>
              <h3 className="text-sm font-bold text-foreground">Short-Circuit Execution</h3>
            </div>
            <p className="text-xs sm:text-sm text-muted-fg leading-relaxed">
              Bytecode-level jump mechanism for <code>and</code>/<code>or</code> that evaluates operands left-to-right, stopping as soon as the result is determined and returning that operand.
            </p>
          </div>

          <div className="rounded-2xl border border-emerald-500/25 bg-card p-5 space-y-2 shadow-xs">
            <div className="flex items-center gap-2">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 font-mono text-xs font-bold">
                Chn
              </span>
              <h3 className="text-sm font-bold text-foreground">Chained Comparisons</h3>
            </div>
            <p className="text-xs sm:text-sm text-muted-fg leading-relaxed">
              Syntactic construct like <code>0 &lt;= x &lt;= 100</code> compiled into composite tests with a strict guarantee that the shared middle operand is evaluated only once.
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
            <RevealNotice message={secrets.noticeFor(boosterPath)} />
          </div>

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
            const answerKey = secrets.get<number>(`${boosterPath}.${activeQuizIndex}.answer`);
            const explainText = secrets.get<string>(`${boosterPath}.${activeQuizIndex}.explain`);
            const isCorrect = hasAnswered && selectedOpt === answerKey;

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
                    const isTargetCorrect = optIdx === answerKey;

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
                    {explainText && (
                      <p className="text-xs sm:text-sm text-foreground/85 leading-relaxed pl-6">
                        {renderCodePills(explainText)}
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
              <span>Growth Mindset: Computational Intuition Forms in Loops</span>
            </div>
            <p className="text-sm sm:text-base text-foreground/90 leading-relaxed">
              Every algorithmic calculation boils down to combining operators cleanly. <strong>Mastering Knuth floor division, short-circuit defaults, and chained comparisons ensures your code runs predictably under high-throughput edge cases!</strong>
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
              Curious to dive deeper into Python&apos;s operator mechanisms, dunder dispatch, and boolean short-circuiting? Here are high-yield search terms with clear, practical explanations:
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {[
                {
                  query: "Python Knuth floor division negative numbers modulo remainder rule",
                  desc: "Learn why Python's // rounds toward -inf and how the modulo operator guarantees positive remainders.",
                },
                {
                  query: "Python dunder operator overloading __add__ __radd__ protocol",
                  desc: "Discover how CPython dispatches binary operations to object magic methods and handles reflected calls.",
                },
                {
                  query: "Python short circuit evaluation and or bytecode jump instructions",
                  desc: "Understand how JUMP_IF_TRUE_OR_POP bytecodes optimize boolean expressions by halting early.",
                },
                {
                  query: "Python chained comparison performance single evaluation bytecode",
                  desc: "Explore why expressions like 0 <= x <= 100 evaluate the middle operand only once in CPython.",
                },
                {
                  query: "Python identity is vs equality == CPython singleton caching",
                  desc: "Master the distinction between pointer address identity (is) and value equality (==) for robust checks.",
                },
                {
                  query: "Python membership in operator time complexity list vs set",
                  desc: "How converting lists to sets transforms sequential O(n) membership scans into O(1) constant-time lookups.",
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
                  name: "abs()",
                  href: "/reference/builtin/builtin-abs",
                  badge: "Numeric",
                  desc: "Return the absolute non-negative magnitude of an integer or floating-point number.",
                },
                {
                  name: "divmod()",
                  href: "/reference/builtin/builtin-divmod",
                  badge: "Math Tuple",
                  desc: "Compute the quotient and remainder simultaneously in a single step, returning (a // b, a % b).",
                },
                {
                  name: "all()",
                  href: "/reference/builtin/builtin-all",
                  badge: "Predicate",
                  desc: "Return True if all elements in an iterable evaluate to truthy with short-circuit termination.",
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
                href="https://docs.python.org/3/reference/expressions.html"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-xs text-primary hover:underline font-medium"
              >
                <span>Python 3 Official Reference — Expressions &amp; Operators</span>
                <ExternalLink size={12} />
              </a>
              <span className="text-muted-fg/40 text-xs">·</span>
              <a
                href="https://docs.python.org/3/library/operator.html"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-xs text-primary hover:underline font-medium"
              >
                <span>Python Library — operator Standard Module</span>
                <ExternalLink size={12} />
              </a>
              <span className="text-muted-fg/40 text-xs">·</span>
              <a
                href="https://docs.python.org/3/reference/datamodel.html#special-method-names"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-xs text-primary hover:underline font-medium"
              >
                <span>Python Data Model — Special Method Names (Dunders)</span>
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
              You&apos;ve Mastered Operators &amp; Expressions!
            </h2>
            <p className="text-sm text-muted-fg leading-relaxed">
              You understand dunder dispatch protocols, Knuth floor division invariants, chained comparison syntax, and short-circuit evaluation. Now test your skills in the interactive editor and quiz.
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
            <p className="text-xs text-muted-fg">Calculate exact cash denominations and validate temperature thresholds.</p>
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
