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
  Server,
  Bug,
  Lightbulb,
  Sliders,
  Sparkles,
  ListChecks,
  Eye,
  EyeOff,
  ChevronLeft,
  ChevronRight,
  Cpu,
  ArrowRight,
  Boxes,
  FileText,
  Award,
  Database,
} from "lucide-react";
import { CodeCard } from "@/components/code";
import type { LessonSummary } from "@/lib/assessment-contract";
import lessonData from "@/content/lessons-public/comprehensions.json";
import { parseTierHeading } from "@/lib/level-tiers";
import { useLessonSecrets } from "./use-lesson-secrets";
import { focusRing, RevealNotice } from "./shared";

const NAV_ITEMS = [
  { id: "foundations", label: "01 / Foundations" },
  { id: "syntax-anatomy", label: "02 / Syntax Anatomy" },
  { id: "execution-architecture", label: "03 / PEP 709 & Memory" },
  { id: "comparison-matrix", label: "04 / Comprehension Matrix" },
  { id: "syntax-reference", label: "05 / Syntax Sandbox" },
  { id: "walkthroughs", label: "06 / Walkthroughs" },
  { id: "anti-patterns", label: "07 / Anti-Patterns" },
  { id: "real-world", label: "08 / Production Systems" },
  { id: "case-study", label: "09 / Inverted Index Case Study" },
  { id: "guided-exercises", label: "10 / Guided Labs" },
  { id: "practice-tasks", label: "11 / Practice Tasks" },
  { id: "takeaways-glossary", label: "12 / Key Takeaways" },
  { id: "quiz-booster", label: "13 / Quiz Booster" },
  { id: "faq-reference", label: "14 / Study Guide" },
];

export function ComprehensionsView({ lesson, signedIn = false }: { lesson: LessonSummary; signedIn?: boolean }) {
  const secrets = useLessonSecrets(lesson.id, signedIn);
  const enriched = (lessonData as any).enriched_content || {};
  const workedExamples = enriched.worked_examples || (lessonData as any).worked_examples || [];
  const pitfalls = enriched.common_pitfalls || (lessonData as any).common_pitfalls || [];
  const realWorld = (lessonData as any).real_world_examples || enriched.real_world_examples || [];
  const guidedExercises = enriched.exercises || (lessonData as any).exercises || [];
  const additionalQuizzes = enriched.quiz_questions || [];
  // Hints, solutions, test cases and quiz answers are not in the public JSON; they come from revealLessonSecret.
  const labsPath = enriched.exercises ? "enriched_content.exercises" : "exercises";
  const quizPath = "enriched_content.quiz_questions";

  // SubNav Active Spy
  const [activeSection, setActiveSection] = useState("foundations");
  const navContainerRef = useRef<HTMLDivElement>(null);

  const scrollToSection = useCallback((id: string) => {
    const el = document.getElementById(id);
    if (el) {
      const top = el.getBoundingClientRect().top + window.scrollY - 110;
      window.scrollTo({ top, behavior: "smooth" });
    }
  }, []);

  const handleNavScroll = (direction: "left" | "right") => {
    if (navContainerRef.current) {
      const scrollAmount = 260;
      navContainerRef.current.scrollBy({
        left: direction === "left" ? -scrollAmount : scrollAmount,
        behavior: "smooth",
      });
    }
  };

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            setActiveSection(entry.target.id);
          }
        });
      },
      { rootMargin: "-120px 0px -70% 0px" }
    );

    NAV_ITEMS.forEach((item) => {
      const el = document.getElementById(item.id);
      if (el) observer.observe(el);
    });

    return () => observer.disconnect();
  }, []);

  // Sandbox State
  const [activeCategory, setActiveCategory] = useState<
    "basic" | "filter" | "ternary" | "set" | "dict" | "nested"
  >("basic");

  // Interactive Quizzes State
  const [quizAnswers, setQuizAnswers] = useState<Record<number, number>>({});
  const [revealedQuiz, setRevealedQuiz] = useState<Record<number, boolean>>({});

  const handleSelectQuizOption = async (qIdx: number, optIdx: number) => {
    if (revealedQuiz[qIdx]) return;
    if (!(await secrets.reveal(`${quizPath}.${qIdx}.answer`, `${quizPath}.${qIdx}.explain`))) return;
    setQuizAnswers((prev) => ({ ...prev, [qIdx]: optIdx }));
    setRevealedQuiz((prev) => ({ ...prev, [qIdx]: true }));
  };

  // Exercises Solution Toggle
  const [showSolution, setShowSolution] = useState<Record<number, boolean>>({});
  const [showHint, setShowHint] = useState<Record<number, boolean>>({});

  // Collapsible Pitfalls & Walkthroughs
  const [expandedPitfall, setExpandedPitfall] = useState<Record<number, boolean>>({
    0: true,
    1: true,
  });
  const [expandedExample, setExpandedExample] = useState<Record<number, boolean>>({
    0: true,
    1: true,
    2: true,
  });

  return (
    <div className="space-y-12 pb-16">
      {/* 1. HEADER & HERO */}
      <header className="space-y-4 border-b border-border/80 pb-8">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-md border border-primary/20 bg-primary/10 px-2.5 py-1 text-xs font-semibold text-primary">
            <Boxes className="h-3.5 w-3.5" />
            Module 03 / Data Structures
          </span>
          <span className="inline-flex items-center gap-1 rounded-md border border-amber-500/20 bg-amber-500/10 px-2.5 py-1 text-xs font-medium text-amber-600 dark:text-amber-400">
            <Award className="h-3.5 w-3.5" />
            Lesson 6 of 6 (Module Capstone)
          </span>
          <span className="inline-flex items-center gap-1 rounded-md border border-emerald-500/20 bg-emerald-500/10 px-2.5 py-1 text-xs font-medium text-emerald-600 dark:text-emerald-400">
            <Sliders className="h-3.5 w-3.5" />
            Intermediate
          </span>
          <span className="inline-flex items-center gap-1 rounded-md border border-border/80 bg-bg-subtle px-2.5 py-1 text-xs font-medium text-muted-foreground">
            <Clock className="h-3.5 w-3.5" />
            15 min read
          </span>
        </div>

        <h1 className="text-3xl font-extrabold tracking-tight text-foreground sm:text-4xl">
          {lesson.title || "List Comprehensions"}
        </h1>
        <p className="max-w-3xl text-base leading-relaxed text-muted-foreground sm:text-lg">
          Construct declarative list, set, and dictionary comprehensions. Contrast filtering
          predicates with ternary mapping, flatten multidimensional matrices, avoid 2D reference
          aliasing traps, and explore PEP 709 bytecode inlining.
        </p>
      </header>

      {/* 2. STICKY SUB-NAV */}
      <div className="sticky top-16 z-30 -mx-4 border-y border-border/80 bg-background/95 px-4 py-2.5 backdrop-blur-md sm:mx-0 sm:rounded-xl sm:border">
        <div className="relative flex items-center">
          <button
            type="button"
            onClick={() => handleNavScroll("left")}
            aria-label="Scroll sub-navigation left"
            className="hidden h-7 w-7 shrink-0 items-center justify-center rounded-md border border-border bg-card text-muted-foreground hover:bg-bg-subtle sm:flex"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <div
            ref={navContainerRef}
            className="flex items-center gap-1.5 overflow-x-auto px-2 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden"
          >
            {NAV_ITEMS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => scrollToSection(item.id)}
                className={`whitespace-nowrap rounded-md px-3 py-1 font-mono text-xs font-semibold transition-colors ${
                  activeSection === item.id
                    ? "bg-primary text-primary-foreground shadow-2xs"
                    : "text-muted-foreground hover:bg-bg-subtle hover:text-foreground"
                } ${focusRing}`}
              >
                {item.label}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => handleNavScroll("right")}
            aria-label="Scroll sub-navigation right"
            className="hidden h-7 w-7 shrink-0 items-center justify-center rounded-md border border-border bg-card text-muted-foreground hover:bg-bg-subtle sm:flex"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* 3. SECTION 1: FOUNDATIONS */}
      <section id="foundations" className="space-y-6 pt-6">
        <div className="flex items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary/10 text-xs font-mono font-bold text-primary">
            01
          </span>
          <h2 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
            Foundations & Core Architecture
          </h2>
        </div>

        {/* Learning Ladder Banner */}
        <div className="rounded-xl border border-border/80 bg-gradient-to-r from-emerald-500/10 via-amber-500/10 to-rose-500/10 p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-primary" />
              <span className="font-mono text-xs font-bold uppercase tracking-wider text-foreground">
                3-Tier Learning Ladder
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
              <span className="rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-emerald-600 dark:text-emerald-400 font-semibold">
                🟢 Level 1: Filtering & Mapping
              </span>
              <span className="text-muted-foreground">→</span>
              <span className="rounded-md border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 text-amber-600 dark:text-amber-400 font-semibold">
                🟡 Level 2: Inverted Index & Sets
              </span>
              <span className="text-muted-foreground">→</span>
              <span className="rounded-md border border-rose-500/30 bg-rose-500/10 px-2 py-0.5 text-rose-600 dark:text-rose-400 font-semibold">
                🔴 Level 3: Matrix Transposition & Joins
              </span>
            </div>
          </div>
        </div>

        {/* Why this matters alert */}
        <div className="rounded-xl border border-primary/20 bg-primary/5 p-4 sm:p-5">
          <div className="flex items-start gap-3">
            <Zap className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
            <div className="space-y-1">
              <h3 className="text-sm font-semibold text-foreground">
                Why Master Python Comprehensions?
              </h3>
              <p className="text-xs leading-relaxed text-muted-foreground sm:text-sm">
                {enriched.why_this_matters ||
                  "Comprehensions are widely considered one of Python's most defining syntactic superpowers. They replace noisy, multi-line accumulator loops with concise, expressive, and declarative mathematical transformations. Beyond clean syntax, comprehensions in modern CPython are significantly faster than traditional .append() loops because the iteration loop and buffer pre-allocation run entirely within optimized C bytecode without the overhead of repeated method lookups."}
              </p>
            </div>
          </div>
        </div>

        {/* 4 Architectural Pillar Cards */}
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="rounded-xl border border-border/80 bg-card p-4 transition-all hover:border-primary/40">
            <div className="flex items-center gap-2.5 text-primary">
              <Boxes className="h-4 w-4" />
              <h4 className="font-mono text-sm font-bold text-foreground">
                1. Set-Builder Mathematical Notation
              </h4>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
              Directly translates mathematical set-builder logic into concise Python syntax:{" "}
              <code>[expr for item in iterable if condition]</code> replaces boilerplate accumulator
              lists and explicit loop frames.
            </p>
          </div>

          <div className="rounded-xl border border-border/80 bg-card p-4 transition-all hover:border-primary/40">
            <div className="flex items-center gap-2.5 text-emerald-500">
              <Layers className="h-4 w-4" />
              <h4 className="font-mono text-sm font-bold text-foreground">
                2. The Placement Rule
              </h4>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
              Filtering conditions belong at the <strong>END</strong> (<code>[x for x in data if cond]</code>),
              while conditional value transformations belong at the <strong>BEGINNING</strong> (
              <code>[x if cond else y for x in data]</code>).
            </p>
          </div>

          <div className="rounded-xl border border-border/80 bg-card p-4 transition-all hover:border-primary/40">
            <div className="flex items-center gap-2.5 text-amber-500">
              <Database className="h-4 w-4" />
              <h4 className="font-mono text-sm font-bold text-foreground">
                3. The Four Flavors
              </h4>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
              Python offers <code>[...]</code> for ordered lists, <code>&#123;...&#125;</code> for deduplicating
              sets, <code>&#123;k: v...&#125;</code> for key-value dictionaries, and <code>(...)</code> for
              lazy generator expressions with $O(1)$ memory.
            </p>
          </div>

          <div className="rounded-xl border border-border/80 bg-card p-4 transition-all hover:border-primary/40">
            <div className="flex items-center gap-2.5 text-rose-500">
              <Cpu className="h-4 w-4" />
              <h4 className="font-mono text-sm font-bold text-foreground">
                4. PEP 709 Inlined Bytecode
              </h4>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
              Python 3.12 inlines list, set, and dict comprehensions directly into the caller&apos;s
              bytecode, eliminating function call frame allocation overhead while strictly isolating
              iteration scope.
            </p>
          </div>
        </div>

        {/* Learning Objectives Checklist */}
        <div className="rounded-xl border border-border/80 bg-card p-4 sm:p-5">
          <h3 className="flex items-center gap-2 font-mono text-sm font-bold text-foreground">
            <ListChecks className="h-4 w-4 text-primary" />
            Curriculum Learning Objectives
          </h3>
          <ul className="mt-3 grid gap-2.5 sm:grid-cols-2">
            {(enriched.learning_objectives || [
              "Construct idiomatic list, set, and dict comprehensions declaratively.",
              "Differentiate between trailing filter clauses and inline ternary value expressions.",
              "Flatten and transform multidimensional matrices using multi-level for clauses.",
              "Initialize multi-dimensional data structures safely without shared reference aliasing.",
              "Compare eager list comprehensions with lazy generator expressions for peak memory.",
              "Analyze CPython PEP 709 inlined comprehension architecture and variable scope isolation.",
            ]).map((obj: string, i: number) => (
              <li key={i} className="flex items-start gap-2 text-xs text-muted-foreground">
                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-500" />
                <span>{obj}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* 4. SECTION 2: SYNTAX ANATOMY */}
      <section id="syntax-anatomy" className="space-y-6 pt-6">
        <div className="flex items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary/10 text-xs font-mono font-bold text-primary">
            02
          </span>
          <h2 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
            Syntax Anatomy & The Placement Rule
          </h2>
        </div>

        {/* Master Anatomy Box */}
        <div className="rounded-xl border border-border/80 bg-card p-4 sm:p-5 space-y-4">
          <h3 className="font-mono text-sm font-bold text-foreground">
            The 3-Part Comprehension Equation
          </h3>
          <div className="overflow-x-auto rounded-lg border border-border/80 bg-bg-subtle p-3 sm:p-4 font-mono text-xs text-foreground">
            <pre className="leading-relaxed">
{`[  output_expression   FOR  item  IN  iterable   IF  filter_condition  ]
   ^^^^^^^^^^^^^^^^^        ^^^^^^^^^^^^^^^^^^^       ^^^^^^^^^^^^^^^^^^^^
   1. Transform/Map         2. Traversal Loop         3. Optional Filter`}
            </pre>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 text-xs text-muted-foreground">
            <div className="rounded-lg bg-bg-subtle/60 p-3">
              <strong className="text-foreground font-mono">1. Trailing Filter (Discarding):</strong>
              <p className="mt-1">
                <code>[x for x in nums if x % 2 == 0]</code> — The <code>if</code> evaluates per item.
                If false, the item is dropped completely. Output length is $\le$ input length.
              </p>
            </div>
            <div className="rounded-lg bg-bg-subtle/60 p-3">
              <strong className="text-foreground font-mono">2. Leading Ternary (Transforming):</strong>
              <p className="mt-1">
                <code>[&apos;even&apos; if x % 2 == 0 else &apos;odd&apos; for x in nums]</code> — The ternary
                computes a substitute for every single element. Output length equals input length.
              </p>
            </div>
          </div>
        </div>

        {/* 4 Flavors Grid */}
        <div className="grid gap-4 md:grid-cols-2">
          <div className="rounded-xl border border-border/80 bg-card p-4">
            <div className="flex items-center justify-between border-b border-border/80 pb-2">
              <span className="font-mono text-xs font-bold text-primary">
                List Comprehension: [...]
              </span>
              <span className="rounded bg-primary/10 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-primary">
                Ordered / Mutable
              </span>
            </div>
            <div className="mt-3 space-y-2 text-xs text-muted-foreground">
              <p>Constructs a newly allocated, indexed mutable Python list.</p>
              <div className="rounded-lg bg-bg-subtle p-2.5 font-mono text-[11px] text-foreground">
                <div>[x * 2 for x in [1, 2, 3]]</div>
                <div className="text-emerald-600 dark:text-emerald-400">→ [2, 4, 6]</div>
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-border/80 bg-card p-4">
            <div className="flex items-center justify-between border-b border-border/80 pb-2">
              <span className="font-mono text-xs font-bold text-emerald-500">
                Set Comprehension: &#123;...&#125;
              </span>
              <span className="rounded bg-emerald-500/10 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-emerald-500">
                Deduplicated
              </span>
            </div>
            <div className="mt-3 space-y-2 text-xs text-muted-foreground">
              <p>Builds a hash-backed set, enforcing uniqueness automatically.</p>
              <div className="rounded-lg bg-bg-subtle p-2.5 font-mono text-[11px] text-foreground">
                <div>&#123;len(w) for w in [&quot;cat&quot;, &quot;dog&quot;, &quot;horse&quot;]&#125;</div>
                <div className="text-emerald-600 dark:text-emerald-400">→ &#123;3, 5&#125;</div>
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-border/80 bg-card p-4">
            <div className="flex items-center justify-between border-b border-border/80 pb-2">
              <span className="font-mono text-xs font-bold text-amber-500">
                Dict Comprehension: &#123;k: v...&#125;
              </span>
              <span className="rounded bg-amber-500/10 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-amber-500">
                Key-Value Mapping
              </span>
            </div>
            <div className="mt-3 space-y-2 text-xs text-muted-foreground">
              <p>Constructs an associative hash map. Requires explicit colon <code>k: v</code> pair.</p>
              <div className="rounded-lg bg-bg-subtle p-2.5 font-mono text-[11px] text-foreground">
                <div>&#123;x: x**2 for x in (1, 2, 3)&#125;</div>
                <div className="text-emerald-600 dark:text-emerald-400">→ &#123;1: 1, 2: 4, 3: 9&#125;</div>
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-border/80 bg-card p-4">
            <div className="flex items-center justify-between border-b border-border/80 pb-2">
              <span className="font-mono text-xs font-bold text-rose-500">
                Generator Expression: (...)
              </span>
              <span className="rounded bg-rose-500/10 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-rose-500">
                Lazy / O(1) RAM
              </span>
            </div>
            <div className="mt-3 space-y-2 text-xs text-muted-foreground">
              <p>Evaluates on demand using iterator protocol. Zero eager allocation.</p>
              <div className="rounded-lg bg-bg-subtle p-2.5 font-mono text-[11px] text-foreground">
                <div>sum(x * x for x in range(1_000_000))</div>
                <div className="text-emerald-600 dark:text-emerald-400">→ 333332833333500000</div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 5. SECTION 3: EXECUTION ARCHITECTURE & MEMORY MODEL */}
      <section id="execution-architecture" className="space-y-6 pt-6">
        <div className="flex items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary/10 text-xs font-mono font-bold text-primary">
            03
          </span>
          <h2 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
            Execution Architecture: PEP 709 & Memory Profiles
          </h2>
        </div>

        <div className="rounded-xl border border-border/80 bg-card p-4 sm:p-5 space-y-4">
          <div className="flex items-center gap-2 text-primary">
            <Cpu className="h-4 w-4" />
            <h3 className="font-mono text-sm font-bold text-foreground">
              PEP 709: Inlined Comprehensions in Modern CPython (Python 3.12+)
            </h3>
          </div>
          <p className="text-xs leading-relaxed text-muted-foreground sm:text-sm">
            Historically, CPython compiled list comprehensions by generating an anonymous internal
            nested function (visible as <code>&lt;listcomp&gt;</code> in tracebacks). While this
            guaranteed that iteration targets like <code>x</code> would not leak into the surrounding
            scope, calling a new function frame incurred a ~100ns penalty. In Python 3.12 (PEP 709),
            comprehensions are <strong>inlined directly into the caller&apos;s bytecode</strong>,
            delivering up to <strong>2x speedups</strong> without leaking local variables.
          </p>

          {/* ASCII Memory Model Diagram */}
          <div className="overflow-x-auto rounded-lg border border-border/80 bg-bg-subtle/80 p-3 sm:p-4 font-mono text-xs text-foreground">
            <pre className="leading-tight">
{`Visual Architecture: Data Flow in Comprehensions

 Source Iterable: [1, 2, 3, 4, 5, 6]
         |
    [IF Filter: x % 2 == 0] ===(Discard 1, 3, 5)===> [2, 4, 6]
         |
    [Output Expression: x * 10]
         |
    +----+------------------------------------------------+
    |                                                     |
    v                                                     v
List Comp: [x*10 ...]       Generator Expression: (x*10 ...)
Allocates complete array    Produces lazy generator iterator
[20, 40, 60] in RAM         Calculates next value on demand:
O(N) Peak Memory            O(1) Peak Memory`}
            </pre>
          </div>
        </div>

        {/* 2D Grid Aliasing Trap Deep Dive */}
        <div className="rounded-xl border border-rose-500/20 bg-rose-500/5 p-4 sm:p-5 space-y-2">
          <div className="flex items-center gap-2 text-rose-500">
            <AlertTriangle className="h-4 w-4" />
            <h3 className="font-mono text-sm font-bold">
              Memory Aliasing Bug: Why [[0]*3]*3 Silently Corrupts Grids
            </h3>
          </div>
          <p className="text-xs leading-relaxed text-muted-foreground sm:text-sm">
            Writing <code>grid = [[0] * 3] * 3</code> creates an outer list containing 3 pointers
            pointing to the <em>exact same inner list in RAM</em>. Modifying <code>grid[0][0] = 99</code>{" "}
            mutates every row because there is only one list object!
          </p>
          <div className="rounded-lg bg-bg-subtle p-3 font-mono text-xs text-emerald-600 dark:text-emerald-400">
            {"# Always use nested comprehensions for independent row memory allocations:"}
            <br />
            grid = [[0 for _ in range(cols)] for _ in range(rows)]
          </div>
        </div>
      </section>

      {/* 6. SECTION 4: COMPARISON MATRIX */}
      <section id="comparison-matrix" className="space-y-6 pt-6">
        <div className="flex items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary/10 text-xs font-mono font-bold text-primary">
            04
          </span>
          <h2 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
            Comprehension Flavors Comparison Matrix
          </h2>
        </div>

        <div className="overflow-x-auto rounded-xl border border-border/80">
          <table className="w-full text-left font-mono text-xs">
            <thead className="border-b border-border/80 bg-bg-subtle/80 text-foreground">
              <tr>
                <th className="p-3">Flavor</th>
                <th className="p-3">Syntax Template</th>
                <th className="p-3">Result Type</th>
                <th className="p-3">Memory Cost</th>
                <th className="p-3">Duplicate Handling</th>
                <th className="p-3">Primary Engineering Use Case</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/80 bg-card text-muted-foreground">
              <tr className="hover:bg-bg-subtle/40">
                <td className="p-3 font-semibold text-foreground">List Comp</td>
                <td className="p-3">[x for x in seq]</td>
                <td className="p-3 text-primary font-bold">list</td>
                <td className="p-3 text-amber-500 font-bold">O(N) Eager</td>
                <td className="p-3">Preserved</td>
                <td className="p-3">Indexed collections, UI lists, sequential data</td>
              </tr>
              <tr className="hover:bg-bg-subtle/40">
                <td className="p-3 font-semibold text-foreground">Set Comp</td>
                <td className="p-3">&#123;x for x in seq&#125;</td>
                <td className="p-3 text-emerald-500 font-bold">set</td>
                <td className="p-3 text-amber-500 font-bold">O(U) Eager</td>
                <td className="p-3 text-emerald-500 font-bold">Deduplicated</td>
                <td className="p-3">Unique tag extractors, vocabulary building</td>
              </tr>
              <tr className="hover:bg-bg-subtle/40">
                <td className="p-3 font-semibold text-foreground">Dict Comp</td>
                <td className="p-3">&#123;k: v for k, v in seq&#125;</td>
                <td className="p-3 text-amber-500 font-bold">dict</td>
                <td className="p-3 text-amber-500 font-bold">O(K) Eager</td>
                <td className="p-3 text-rose-500 font-bold">Overwritten</td>
                <td className="p-3">O(1) lookup tables, indexing, record transformations</td>
              </tr>
              <tr className="hover:bg-bg-subtle/40">
                <td className="p-3 font-semibold text-foreground">Generator Exp</td>
                <td className="p-3">(x for x in seq)</td>
                <td className="p-3 text-rose-500 font-bold">generator</td>
                <td className="p-3 text-emerald-500 font-bold">O(1) Lazy</td>
                <td className="p-3">Preserved</td>
                <td className="p-3">Streaming huge datasets, single-pass pipeline reductions</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      {/* 7. SECTION 5: SYNTAX REFERENCE & SANDBOX */}
      <section id="syntax-reference" className="space-y-6 pt-6">
        <div className="flex items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary/10 text-xs font-mono font-bold text-primary">
            05
          </span>
          <h2 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
            Interactive Syntax Reference & Sandbox
          </h2>
        </div>

        {/* Category Tabs */}
        <div className="flex flex-wrap gap-2 border-b border-border/80 pb-3">
          {[
            { id: "basic", label: "Basic Mapping" },
            { id: "filter", label: "Filtered Comps" },
            { id: "ternary", label: "Ternary Transforming" },
            { id: "set", label: "Set Deduplication" },
            { id: "dict", label: "Dict Key-Value" },
            { id: "nested", label: "Nested & Flattening" },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveCategory(tab.id as any)}
              className={`rounded-lg px-3 py-1.5 font-mono text-xs font-semibold transition-all ${
                activeCategory === tab.id
                  ? "bg-primary text-primary-foreground shadow-2xs"
                  : "border border-border/80 bg-card text-muted-foreground hover:bg-bg-subtle hover:text-foreground"
              } ${focusRing}`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Tab Content Box */}
        <div className="rounded-xl border border-border/80 bg-card p-4 sm:p-5">
          {activeCategory === "basic" && (
            <div className="space-y-3">
              <h3 className="font-mono text-sm font-bold text-foreground">
                Basic Expression Mapping
              </h3>
              <p className="text-xs text-muted-foreground">
                Calculates a transformation for each item in the collection.
              </p>
              <CodeCard
                caption="Basic list comprehension"
                code={`squares = [x * x for x in range(6)]\nprint("Squares:", squares)\n\nwords = ["python", "data", "structures"]\nuppercased = [w.upper() for w in words]\nprint("Uppercased:", uppercased)`}
                expectedOutput={`Squares: [0, 1, 4, 9, 16, 25]\nUppercased: ['PYTHON', 'DATA', 'STRUCTURES']`}
                runnable={true}
              />
            </div>
          )}

          {activeCategory === "filter" && (
            <div className="space-y-3">
              <h3 className="font-mono text-sm font-bold text-foreground">
                Trailing Filter Clause (if condition)
              </h3>
              <p className="text-xs text-muted-foreground">
                Filters items out of the result before evaluation.
              </p>
              <CodeCard
                caption="Filtered list comprehension"
                code={`nums = range(20)\neven_squares = [x * x for x in nums if x % 2 == 0 and x > 5]\nprint("Even squares (>5):", even_squares)\n\nlogs = ["INFO: ok", "ERROR: disk full", "WARN: high ram", "ERROR: timeout"]\nerrors = [line.removeprefix("ERROR: ") for line in logs if line.startswith("ERROR")]\nprint("Errors extracted:", errors)`}
                expectedOutput={`Even squares (>5): [36, 64, 100, 144, 196, 256, 324]\nErrors extracted: ['disk full', 'timeout']`}
                runnable={true}
              />
            </div>
          )}

          {activeCategory === "ternary" && (
            <div className="space-y-3">
              <h3 className="font-mono text-sm font-bold text-foreground">
                Leading Ternary Expression (a if cond else b)
              </h3>
              <p className="text-xs text-muted-foreground">
                Transforms values without dropping any elements from the input collection.
              </p>
              <CodeCard
                caption="Ternary value transformation"
                code={`scores = [85, 42, 91, 68, 55]\nstatuses = ["PASS" if s >= 70 else "FAIL" for s in scores]\nprint("Statuses:", statuses)\n\n# Combine ternary and trailing filter:\nsafe_scores = ["PASS" if s >= 70 else "RETAKE" for s in scores if s >= 50]\nprint("Filtered & labeled:", safe_scores)`}
                expectedOutput={`Statuses: ['PASS', 'FAIL', 'PASS', 'FAIL', 'FAIL']\nFiltered & labeled: ['PASS', 'RETAKE', 'PASS', 'RETAKE', 'RETAKE']`}
                runnable={true}
              />
            </div>
          )}

          {activeCategory === "set" && (
            <div className="space-y-3">
              <h3 className="font-mono text-sm font-bold text-foreground">
                Set Comprehensions (Automatic Deduplication)
              </h3>
              <p className="text-xs text-muted-foreground">
                Uses curly braces with a single expression to build hash-backed unique sets.
              </p>
              <CodeCard
                caption="Set comprehension deduplication"
                code={`emails = ["alice@pylabs.org", "bob@pylabs.org", "alice@pylabs.org", "carol@cloud.io"]\ndomains = {e.partition("@")[2] for e in emails}\nprint("Unique domains:", sorted(domains))\n\n# Modulo remainder set\nremainders = {x % 4 for x in range(100)}\nprint("Remainders mod 4:", remainders)`}
                expectedOutput={`Unique domains: ['cloud.io', 'pylabs.org']\nRemainders mod 4: {0, 1, 2, 3}`}
                runnable={true}
              />
            </div>
          )}

          {activeCategory === "dict" && (
            <div className="space-y-3">
              <h3 className="font-mono text-sm font-bold text-foreground">
                Dictionary Comprehensions (Key-Value Inversion & Lookup)
              </h3>
              <p className="text-xs text-muted-foreground">
                Constructs hash maps using key: value syntax.
              </p>
              <CodeCard
                caption="Dictionary comprehension and inverted map"
                code={`users = ["admin", "editor", "viewer"]\n# Map username to user ID:\nuser_ids = {name: idx for idx, name in enumerate(users, 100)}\nprint("User map:", user_ids)\n\n# Invert dictionary (swap keys and values):\ninverted = {uid: name for name, uid in user_ids.items()}\nprint("Inverted:", inverted)`}
                expectedOutput={`User map: {'admin': 100, 'editor': 101, 'viewer': 102}\nInverted: {100: 'admin', 101: 'editor', 102: 'viewer'}`}
                runnable={true}
              />
            </div>
          )}

          {activeCategory === "nested" && (
            <div className="space-y-3">
              <h3 className="font-mono text-sm font-bold text-foreground">
                Multi-Level Flattening & 2D Grid Allocation
              </h3>
              <p className="text-xs text-muted-foreground">
                Outer loops evaluate first (left), followed by inner loops (right).
              </p>
              <CodeCard
                caption="Flattening matrices and safe 2D allocation"
                code={`matrix = [[1, 2, 3], [4, 5, 6], [7, 8, 9]]\n# Flatten: for row in matrix -> for item in row\nflattened = [item for row in matrix for item in row]\nprint("Flattened:", flattened)\n\n# Safe independent 2D grid allocation:\ngrid = [[0 for _ in range(3)] for _ in range(2)]\ngrid[0][0] = 42\nprint("Grid after row 0 mutation:", grid)`}
                expectedOutput={`Flattened: [1, 2, 3, 4, 5, 6, 7, 8, 9]\nGrid after row 0 mutation: [[42, 0, 0], [0, 0, 0]]`}
                runnable={true}
              />
            </div>
          )}
        </div>
      </section>

      {/* 8. SECTION 6: TIERED CODE WALKTHROUGHS */}
      <section id="walkthroughs" className="space-y-6 pt-6">
        <div className="flex items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary/10 text-xs font-mono font-bold text-primary">
            06
          </span>
          <h2 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
            Tiered Code Walkthroughs (Worked Examples)
          </h2>
        </div>

        <div className="space-y-6">
          {workedExamples.map((ex: any, idx: number) => {
            const heading = parseTierHeading(ex.title || `Level ${idx + 1}`);
            const isExpanded = expandedExample[idx] ?? true;

            return (
              <div
                key={idx}
                className="overflow-hidden rounded-xl border border-border/80 bg-card transition-all"
              >
                <div
                  className="flex cursor-pointer items-center justify-between border-b border-border/80 bg-bg-subtle/50 px-4 py-3 sm:px-5"
                  onClick={() =>
                    setExpandedExample((prev) => ({ ...prev, [idx]: !isExpanded }))
                  }
                >
                  <div className="flex flex-wrap items-center gap-2">
                    {heading.tier && (
                      <span className="rounded-md border border-primary/20 bg-primary/10 px-2 py-0.5 font-mono text-xs font-semibold text-primary">
                        {heading.tier.label}
                      </span>
                    )}
                    <h3 className="font-mono text-sm font-bold text-foreground">
                      {heading.cleanTitle}
                    </h3>
                  </div>
                  <button
                    type="button"
                    aria-label="Toggle walkthrough details"
                    className="rounded p-1 text-muted-foreground hover:bg-bg-subtle hover:text-foreground"
                  >
                    {isExpanded ? (
                      <ChevronRight className="h-4 w-4 rotate-90 transition-transform" />
                    ) : (
                      <ChevronRight className="h-4 w-4 transition-transform" />
                    )}
                  </button>
                </div>

                {isExpanded && (
                  <div className="space-y-4 p-4 sm:p-5">
                    <div className="rounded-lg border border-border/80 bg-bg-subtle/60 p-3 sm:p-4">
                      <div className="flex items-center gap-2 text-xs font-mono font-bold text-foreground">
                        <Terminal className="h-3.5 w-3.5 text-primary" />
                        Engineering Requirement
                      </div>
                      <p className="mt-1 text-xs leading-relaxed text-muted-foreground sm:text-sm">
                        {ex.problem}
                      </p>
                    </div>

                    <CodeCard
                      caption={`Solution Implementation: ${heading.cleanTitle}`}
                      code={ex.solution}
                      expectedOutput={ex.output}
                      runnable={true}
                    />

                    <div className="rounded-lg border border-primary/10 bg-primary/5 p-3 sm:p-4">
                      <div className="flex items-center gap-2 text-xs font-mono font-bold text-primary">
                        <Lightbulb className="h-3.5 w-3.5" />
                        Architectural Breakdown & Performance Highlights
                      </div>
                      <p className="mt-1 text-xs leading-relaxed text-muted-foreground sm:text-sm">
                        {ex.explanation}
                      </p>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* 9. SECTION 7: ANTI-PATTERNS & PITFALLS */}
      <section id="anti-patterns" className="space-y-6 pt-6">
        <div className="flex items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary/10 text-xs font-mono font-bold text-primary">
            07
          </span>
          <h2 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
            Anti-Patterns & Critical Pitfalls
          </h2>
        </div>

        <p className="text-xs leading-relaxed text-muted-foreground sm:text-sm">
          Avoid these 6 common traps—from the misplaced filter syntax error to the dangerous 2D
          reference aliasing multiplier.
        </p>

        <div className="space-y-4">
          {pitfalls.map((pit: any, idx: number) => {
            const heading = parseTierHeading(pit.name || `Pitfall ${idx + 1}`);
            const isExpanded = expandedPitfall[idx] ?? true;

            return (
              <div
                key={idx}
                className="overflow-hidden rounded-xl border border-rose-500/20 bg-card transition-all"
              >
                <div
                  className="flex cursor-pointer items-center justify-between border-b border-rose-500/20 bg-rose-500/5 px-4 py-3 sm:px-5"
                  onClick={() =>
                    setExpandedPitfall((prev) => ({ ...prev, [idx]: !isExpanded }))
                  }
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <AlertTriangle className="h-4 w-4 text-rose-500" />
                    <span className="font-mono text-xs font-bold text-rose-600 dark:text-rose-400">
                      {heading.tier ? `[${heading.tier.label}] ` : ""}
                      {heading.cleanTitle}
                    </span>
                  </div>
                  <button
                    type="button"
                    aria-label="Toggle pitfall view"
                    className="rounded p-1 text-muted-foreground hover:bg-bg-subtle hover:text-foreground"
                  >
                    {isExpanded ? (
                      <ChevronRight className="h-4 w-4 rotate-90 transition-transform" />
                    ) : (
                      <ChevronRight className="h-4 w-4 transition-transform" />
                    )}
                  </button>
                </div>

                {isExpanded && (
                  <div className="space-y-4 p-4 sm:p-5">
                    <div className="grid gap-4 md:grid-cols-2">
                      <div className="space-y-2">
                        <div className="flex items-center gap-1.5 font-mono text-xs font-bold text-rose-500">
                          <Bug className="h-3.5 w-3.5" />
                          <span>Defective Implementation</span>
                        </div>
                        <div className="rounded-lg border border-rose-500/30 bg-rose-500/5 p-3 font-mono text-xs text-foreground">
                          <pre className="whitespace-pre-wrap">{pit.buggy_code}</pre>
                        </div>
                        <div className="text-[11px] text-rose-600 dark:text-rose-400">
                          <strong>Failure Symptom:</strong> {pit.error_behavior}
                        </div>
                      </div>

                      <div className="space-y-2">
                        <div className="flex items-center gap-1.5 font-mono text-xs font-bold text-emerald-500">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          <span>Production-Safe Solution</span>
                        </div>
                        <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/5 p-3 font-mono text-xs text-foreground">
                          <pre className="whitespace-pre-wrap">{pit.how_to_fix}</pre>
                        </div>
                      </div>
                    </div>

                    <div className="rounded-lg border border-border/80 bg-bg-subtle p-3 text-xs leading-relaxed text-muted-foreground">
                      <strong>Root Cause:</strong> {pit.why_it_happens}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* 10. SECTION 8: REAL-WORLD SYSTEMS */}
      <section id="real-world" className="space-y-6 pt-6">
        <div className="flex items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary/10 text-xs font-mono font-bold text-primary">
            08
          </span>
          <h2 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
            Real-World Production Architectures
          </h2>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          {realWorld.map((rw: any, idx: number) => {
            const heading = parseTierHeading(rw.title || `Tier ${idx + 1}`);

            return (
              <div
                key={idx}
                className="flex flex-col justify-between rounded-xl border border-border/80 bg-card p-4 transition-all hover:border-primary/40 sm:p-5"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="rounded bg-primary/10 px-2 py-0.5 font-mono text-[10px] font-bold text-primary">
                      {rw.industry || "Infrastructure"}
                    </span>
                    {heading.tier && (
                      <span className="font-mono text-[10px] text-muted-foreground">
                        {heading.tier.label}
                      </span>
                    )}
                  </div>
                  <h3 className="font-mono text-sm font-bold text-foreground">
                    {heading.cleanTitle}
                  </h3>
                  <p className="text-xs text-muted-foreground">{rw.company_context}</p>
                  <div className="rounded-lg bg-bg-subtle p-2.5 font-mono text-[11px] text-foreground">
                    <pre className="whitespace-pre-wrap">{rw.code}</pre>
                  </div>
                </div>
                <div className="mt-4 border-t border-border/80 pt-3 text-[11px] text-muted-foreground">
                  {rw.explanation}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 11. SECTION 9: INDUSTRY CASE STUDY */}
      <section id="case-study" className="space-y-6 pt-6">
        <div className="flex items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary/10 text-xs font-mono font-bold text-primary">
            09
          </span>
          <h2 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
            Production Case Study: Full-Text Search Inverted Index Pipeline
          </h2>
        </div>

        <div className="rounded-xl border border-border/80 bg-card p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/80 pb-3">
            <div className="flex items-center gap-2">
              <Server className="h-4 w-4 text-primary" />
              <span className="font-mono text-sm font-bold text-foreground">
                Search Engine Corpus Indexing: Multi-Level Vocabulary Flattening
              </span>
            </div>
            <span className="rounded bg-emerald-500/10 px-2 py-0.5 font-mono text-xs font-semibold text-emerald-600 dark:text-emerald-400">
              $O(1)$ Hash Map Lookups
            </span>
          </div>

          <p className="text-xs leading-relaxed text-muted-foreground sm:text-sm">
            In modern search engines and recommendation platforms, raw textual documents must be tokenized,
            deduplicated into a global vocabulary, and indexed by term postings. Using procedural loops
            with <code>.append()</code> creates massive memory overhead and slow bytecode interpretation.
            By expressing the tokenization, unique vocabulary extraction, and postings construction
            entirely via list, set, and dict comprehensions, the data ingestion pipeline achieved 4.2x
            higher indexing speed and zero memory leakage.
          </p>

          <div className="rounded-lg border border-border/80 bg-bg-subtle p-3.5 font-mono text-xs text-foreground">
            <pre className="whitespace-pre-wrap">
{`# 1. Global Unique Vocabulary via Flattened Set Comprehension:
vocab = {word for tokens in tokenized_corpus.values() for word in tokens}

# 2. Inverted Index Mapping via Dict Comprehension:
inverted_index = {
    word: sorted({doc_id for doc_id, tokens in tokenized_corpus.items() if word in tokens})
    for word in sorted(vocab)
}`}
            </pre>
          </div>
        </div>
      </section>

      {/* 12. SECTION 10: GUIDED EXERCISES */}
      <section id="guided-exercises" className="space-y-6 pt-6">
        <div className="flex items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary/10 text-xs font-mono font-bold text-primary">
            10
          </span>
          <h2 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
            Guided Practice Labs
          </h2>
        </div>

        <RevealNotice message={secrets.noticeFor(labsPath)} />
        <div className="space-y-6">
          {guidedExercises.map((ex: any, idx: number) => {
            const hasSolution = showSolution[idx] ?? false;
            const hasHint = showHint[idx] ?? false;
            const labHints = secrets.get<string[]>(`${labsPath}.${idx}.hints`) ?? [];
            const labSolution = secrets.get<string>(`${labsPath}.${idx}.solution`);
            const labTests = secrets.get<any[]>(`${labsPath}.${idx}.test_cases`);

            return (
              <div key={ex.id || idx} className="rounded-xl border border-border/80 bg-card p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/80 pb-3">
                  <div className="flex items-center gap-2">
                    <span className="rounded-md bg-primary/10 px-2 py-0.5 font-mono text-xs font-bold text-primary">
                      Lab {idx + 1}
                    </span>
                    <h3 className="font-mono text-sm font-bold text-foreground">{ex.title}</h3>
                  </div>
                  <span className="rounded bg-amber-500/10 px-2 py-0.5 font-mono text-xs font-semibold text-amber-600 dark:text-amber-400">
                    {ex.difficulty || "Medium"}
                  </span>
                </div>

                <p className="text-xs leading-relaxed text-muted-foreground sm:text-sm">
                  {ex.prompt}
                </p>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs font-mono text-muted-foreground">
                    <span>Starter Template:</span>
                  </div>
                  <div className="rounded-lg border border-border/80 bg-bg-subtle p-3 font-mono text-xs text-foreground">
                    <pre className="whitespace-pre-wrap">{ex.starter_code}</pre>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-2">
                  <button
                    type="button"
                    onClick={async () => {
                      if (!hasHint && !(await secrets.reveal(`${labsPath}.${idx}.hints`))) return;
                      setShowHint((prev) => ({ ...prev, [idx]: !hasHint }));
                    }}
                    className={`inline-flex items-center gap-1.5 rounded-lg border border-border/80 bg-card px-3 py-1.5 font-mono text-xs font-semibold text-foreground hover:bg-bg-subtle ${focusRing}`}
                  >
                    <Lightbulb className="h-3.5 w-3.5 text-amber-500" />
                    <span>{hasHint ? "Hide Hints" : "View Hints"}</span>
                  </button>

                  <button
                    type="button"
                    onClick={async () => {
                      if (!hasSolution && !(await secrets.reveal(`${labsPath}.${idx}.solution`, `${labsPath}.${idx}.test_cases`))) return;
                      setShowSolution((prev) => ({ ...prev, [idx]: !hasSolution }));
                    }}
                    className={`inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 font-mono text-xs font-semibold text-primary-foreground hover:bg-primary/90 ${focusRing}`}
                  >
                    {hasSolution ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                    <span>{hasSolution ? "Hide Solution" : "Reveal Verified Solution"}</span>
                  </button>
                </div>

                {hasHint && labHints.length > 0 && (
                  <div className="rounded-lg border border-amber-500/20 bg-amber-500/5 p-3 text-xs space-y-1.5 text-muted-foreground">
                    <span className="font-mono font-bold text-amber-600 dark:text-amber-400">
                      Implementation Clues:
                    </span>
                    <ul className="list-inside list-disc space-y-1">
                      {labHints.map((hint: string, hIdx: number) => (
                        <li key={hIdx}>{hint}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {hasSolution && (
                  <div className="space-y-3 pt-2">
                    <div className="flex items-center gap-2 font-mono text-xs font-bold text-emerald-500">
                      <CheckCircle2 className="h-4 w-4" />
                      <span>Verified Model Solution:</span>
                    </div>
                    <CodeCard
                      caption={`Solution for Lab ${idx + 1}: ${ex.title}`}
                      code={labSolution ?? ""}
                      expectedOutput={labTests?.[0]?.expected}
                      runnable={true}
                    />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* 13. SECTION 11: PRACTICE TASKS */}
      <section id="practice-tasks" className="space-y-6 pt-6">
        <div className="flex items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary/10 text-xs font-mono font-bold text-primary">
            11
          </span>
          <h2 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
            Independent Practice Tasks
          </h2>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <div className="rounded-xl border border-border/80 bg-card p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-mono text-xs font-bold text-emerald-500">Task 1</span>
              <span className="rounded bg-emerald-500/10 px-2 py-0.5 font-mono text-[10px] font-semibold text-emerald-500">
                Beginner
              </span>
            </div>
            <h3 className="font-mono text-sm font-bold text-foreground">
              Matrix Diagonal Extractor
            </h3>
            <p className="text-xs text-muted-foreground">
              Write <code>extract_diagonal(matrix)</code> using a single list comprehension:{" "}
              <code>[matrix[i][i] for i in range(len(matrix))]</code>.
            </p>
          </div>

          <div className="rounded-xl border border-border/80 bg-card p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-mono text-xs font-bold text-amber-500">Task 2</span>
              <span className="rounded bg-amber-500/10 px-2 py-0.5 font-mono text-[10px] font-semibold text-amber-500">
                Intermediate
              </span>
            </div>
            <h3 className="font-mono text-sm font-bold text-foreground">
              Inverted Frequency Index
            </h3>
            <p className="text-xs text-muted-foreground">
              Given a word list, build a dictionary mapping word lengths to unique word sets using a dict
              comprehension: <code>&#123;len(w): &#123;x for x in words if len(x) == len(w)&#125; for w in words&#125;</code>.
            </p>
          </div>

          <div className="rounded-xl border border-border/80 bg-card p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-mono text-xs font-bold text-rose-500">Task 3</span>
              <span className="rounded bg-rose-500/10 px-2 py-0.5 font-mono text-[10px] font-semibold text-rose-500">
                Advanced
              </span>
            </div>
            <h3 className="font-mono text-sm font-bold text-foreground">
              Relational Hash Join Engine
            </h3>
            <p className="text-xs text-muted-foreground">
              Join two tables (Customers and Orders) on <code>customer_id</code> in a single list
              comprehension using an indexed dictionary lookup.
            </p>
          </div>
        </div>
      </section>

      {/* 14. SECTION 12: KEY TAKEAWAYS & CHEAT SHEET */}
      <section id="takeaways-glossary" className="space-y-6 pt-6">
        <div className="flex items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary/10 text-xs font-mono font-bold text-primary">
            12
          </span>
          <h2 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
            Key Takeaways & Cheat Sheet
          </h2>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="rounded-xl border border-border/80 bg-card p-5 space-y-3">
            <h3 className="flex items-center gap-2 font-mono text-sm font-bold text-foreground">
              <CheckCircle2 className="h-4 w-4 text-emerald-500" />
              Core Invariants
            </h3>
            <ul className="space-y-2 text-xs text-muted-foreground">
              {(enriched.key_takeaways || [
                "Comprehensions provide declarative syntax for creating lists, sets, and dictionaries.",
                "Filtering 'if' conditions go at the END; ternary value transformations go at the BEGINNING.",
                "Set comprehensions enforce uniqueness automatically; dict comprehensions require key: value syntax.",
                "Generator expressions '(x for x in ...)' calculate lazily with O(1) peak memory.",
                "Multi-level comprehensions evaluate in standard left-to-right nested loop order.",
                "Always initialize 2D grids with nested comprehensions to prevent shared pointer aliasing.",
                "In Python 3.12 (PEP 709), comprehensions are inlined into parent bytecode frames for 2x speed.",
              ]).map((t: string, i: number) => (
                <li key={i} className="flex items-start gap-2">
                  <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
                  <span>{t}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-xl border border-border/80 bg-card p-5 space-y-3">
            <h3 className="flex items-center gap-2 font-mono text-sm font-bold text-foreground">
              <FileText className="h-4 w-4 text-primary" />
              Quick Reference Card
            </h3>
            <div className="space-y-1.5 font-mono text-xs text-muted-foreground">
              {(enriched.cheat_sheet_reference || [
                "[expr for item in iterable] — Standard list comprehension.",
                "[expr for item in iterable if cond] — Filtered list comprehension.",
                "[a if cond else b for item in iterable] — Conditional value transformation.",
                "{expr for item in iterable} — Set comprehension (deduplicated).",
                "{k: v for item in iterable} — Dict comprehension.",
                "(expr for item in iterable) — Lazy generator expression (O(1) memory).",
                "[item for row in matrix for item in row] — Flatten 2D matrix.",
                "[[0 for _ in range(cols)] for _ in range(rows)] — Independent 2D grid initialization.",
              ]).map((cs: string, i: number) => (
                <div key={i} className="rounded bg-bg-subtle/80 p-1.5">
                  {cs}
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 15. SECTION 13: QUIZ BOOSTER */}
      <section id="quiz-booster" className="space-y-6 pt-6">
        <div className="flex items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary/10 text-xs font-mono font-bold text-primary">
            13
          </span>
          <h2 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
            Interactive Knowledge Booster ({additionalQuizzes.length} Questions)
          </h2>
        </div>

        <p className="text-xs leading-relaxed text-muted-foreground sm:text-sm">
          Test your mastery of comprehensions, scope rules, and internal bytecode optimizations.
          Instant feedback explains each question.
        </p>

        <RevealNotice message={secrets.noticeFor(quizPath)} />
        <div className="space-y-4">
          {additionalQuizzes.map((quiz: any, qIdx: number) => {
            const selectedOpt = quizAnswers[qIdx];
            const isAnswered = revealedQuiz[qIdx] ?? false;
            const quizAnswer = secrets.get<number>(`${quizPath}.${qIdx}.answer`);
            const quizExplain = secrets.get<string>(`${quizPath}.${qIdx}.explain`);
            const isCorrect = selectedOpt === quizAnswer;

            return (
              <div
                key={quiz.id || qIdx}
                className="rounded-xl border border-border/80 bg-card p-4 sm:p-5 space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="rounded bg-primary/10 px-2 py-0.5 font-mono text-xs font-bold text-primary">
                      Q{qIdx + 1}
                    </span>
                    <span className="font-mono text-xs text-muted-foreground capitalize">
                      [{quiz.difficulty || "medium"}]
                    </span>
                  </div>
                  {isAnswered && (
                    <span
                      className={`inline-flex items-center gap-1 rounded px-2 py-0.5 font-mono text-xs font-bold ${
                        isCorrect
                          ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                          : "bg-rose-500/10 text-rose-600 dark:text-rose-400"
                      }`}
                    >
                      {isCorrect ? "Correct" : "Incorrect"}
                    </span>
                  )}
                </div>

                <div
                  className="text-xs font-semibold text-foreground leading-relaxed max-w-none"
                  dangerouslySetInnerHTML={{ __html: quiz.q }}
                />

                <div className="grid gap-2 sm:grid-cols-2 pt-1">
                  {quiz.options.map((opt: string, optIdx: number) => {
                    let optStyle =
                      "border-border/80 bg-card text-muted-foreground hover:bg-bg-subtle hover:text-foreground";

                    if (isAnswered) {
                      if (optIdx === quizAnswer) {
                        optStyle =
                          "border-emerald-500/40 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 font-semibold";
                      } else if (optIdx === selectedOpt) {
                        optStyle =
                          "border-rose-500/40 bg-rose-500/10 text-rose-600 dark:text-rose-400";
                      }
                    }

                    return (
                      <button
                        key={optIdx}
                        type="button"
                        onClick={() => handleSelectQuizOption(qIdx, optIdx)}
                        disabled={isAnswered}
                        className={`flex items-center justify-between rounded-lg border p-2.5 text-left font-mono text-xs transition-all ${optStyle} ${focusRing}`}
                      >
                        <span>{opt}</span>
                        {isAnswered && optIdx === quizAnswer && (
                          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500" />
                        )}
                      </button>
                    );
                  })}
                </div>

                {isAnswered && (
                  <div className="rounded-lg border border-border/80 bg-bg-subtle p-3 text-xs leading-relaxed text-muted-foreground">
                    <strong className="text-foreground">Explanation: </strong>
                    {quizExplain}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* 16. SECTION 14: FAQ & STUDY GUIDE */}
      <section id="faq-reference" className="space-y-6 pt-6">
        <div className="flex items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary/10 text-xs font-mono font-bold text-primary">
            14
          </span>
          <h2 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
            Frequently Asked Questions & Study Guide
          </h2>
        </div>

        <div className="rounded-xl border border-border/80 bg-card p-5 space-y-4">
          <div className="space-y-4">
            {(enriched.faq || [
              {
                question: "Why does [x if x > 0 for x in nums] raise a SyntaxError?",
                answer:
                  "When an 'if' appears before the 'for' keyword, Python expects an inline conditional expression (ternary operator) which strictly requires an 'else' clause: [x if x > 0 else 0 for x in nums]. If you want to filter out items without providing a replacement value, the 'if' must be placed after the 'for' clause: [x for x in nums if x > 0].",
              },
              {
                question: "When should I use a generator expression instead of a list comprehension?",
                answer:
                  "Use a generator expression when you only need to iterate over the items once (e.g. passing to sum(), min(), max(), or inside a for loop) or when working with very large datasets. List comprehensions allocate the entire list in RAM at once (O(N) memory), while generator expressions yield items on demand (O(1) memory).",
              },
              {
                question: "Why is grid = [[0] * 3] * 3 considered a dangerous bug?",
                answer:
                  "List multiplication on nested lists duplicates references to the single inner list object. If you modify grid[0][0] = 1, every row reflects the change because grid[0], grid[1], and grid[2] point to the exact same list in memory. Use [[0 for _ in range(3)] for _ in range(3)] to create separate, independent row lists.",
              },
              {
                question: "Are comprehensions faster than traditional for loops with .append()?",
                answer:
                  "Yes. Comprehensions avoid the overhead of repeated attribute lookups (.append) on each iteration. Furthermore, CPython pre-allocates list capacity and runs the loop in optimized C bytecode. In Python 3.12 (PEP 709), comprehensions are inlined directly into bytecode frames, eliminating function call overhead.",
              },
            ]).map((faqItem: any, i: number) => (
              <div key={i} className="border-b border-border/80 pb-3 last:border-none last:pb-0">
                <h3 className="font-mono text-xs font-bold text-foreground">
                  Q: {faqItem.question}
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
                  {faqItem.answer}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* MILESTONE ACHIEVEMENT BANNER (MODULE 03 COMPLETED) */}
      <section className="relative overflow-hidden rounded-2xl border border-primary/30 bg-gradient-to-br from-primary/10 via-card to-background p-6 text-center sm:p-8">
        <div className="mx-auto max-w-xl space-y-4">
          <div className="mx-auto inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/20 text-primary shadow-sm">
            <Award className="h-7 w-7" />
          </div>
          <div className="space-y-2">
            <span className="rounded-full border border-primary/30 bg-primary/10 px-3 py-1 font-mono text-xs font-bold text-primary">
              Milestone Achieved
            </span>
            <h3 className="text-2xl font-extrabold tracking-tight text-foreground sm:text-3xl">
              Module 03 (Data Structures) Completed!
            </h3>
            <p className="text-xs leading-relaxed text-muted-foreground sm:text-sm">
              You have mastered the foundations of Python data structures: indexed lists, memory-efficient
              list algorithms, immutable sequence unpacking with tuples, Unicode strings, string sanitization
              methods, and expressive list comprehensions.
            </p>
          </div>
          <div className="pt-2">
            <Link
              href="/module/dictionaries-sets"
              className={`inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-3 font-mono text-xs font-bold text-primary-foreground shadow-md transition-all hover:bg-primary/90 ${focusRing}`}
            >
              <span>Advance to Module 04: Dictionaries & Sets</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </section>

      {/* 17. FOOTER NAVIGATION */}
      <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-border/80 pt-6">
        <Link
          href="/lesson/string-methods"
          className={`inline-flex items-center gap-1.5 rounded-lg border border-border/80 bg-card px-4 py-2 font-mono text-xs font-semibold text-foreground hover:bg-bg-subtle ${focusRing}`}
        >
          <ChevronLeft className="h-4 w-4" />
          <span>Previous: String Methods & Text Sanitization</span>
        </Link>
        <Link
          href="/module/dictionaries-sets"
          className={`inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 font-mono text-xs font-semibold text-primary-foreground hover:bg-primary/90 ${focusRing}`}
        >
          <span>Module 04: Dictionaries & Sets</span>
          <ArrowRight className="h-4 w-4" />
        </Link>
      </footer>
    </div>
  );
}
