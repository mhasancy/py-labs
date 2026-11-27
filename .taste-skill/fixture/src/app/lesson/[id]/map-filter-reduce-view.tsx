"use client";

/* eslint-disable @typescript-eslint/no-explicit-any */
import Link from "next/link";
import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Clock,
  Terminal,
  CheckCircle2,
  AlertTriangle,
  Zap,
  Server,
  Bug,
  Lightbulb,
  Sparkles,
  ListChecks,
  Eye,
  EyeOff,
  Cpu,
  Boxes,
  FileText,
  ShieldCheck,
  Workflow,
  ArrowRight,
  Filter,
  Play,
  RotateCcw,
  RefreshCw,
  GitBranch,
} from "lucide-react";
import { CodeCard } from "@/components/code";
import type { LessonSummary } from "@/lib/assessment-contract";
import lessonData from "@/content/lessons-public/map-filter-reduce.json";
import { parseTierHeading } from "@/lib/level-tiers";
import { useLessonSecrets } from "./use-lesson-secrets";
import { focusRing, RevealNotice } from "./shared";

const NAV_ITEMS = [
  { id: "foundations", label: "01 / Foundations" },
  { id: "pure-functions", label: "02 / Pure Functions" },
  { id: "map-deep-dive", label: "03 / Lazy map()" },
  { id: "filter-deep-dive", label: "04 / Predicate filter()" },
  { id: "reduce-deep-dive", label: "05 / functools.reduce()" },
  { id: "pipeline-simulator", label: "06 / Pipeline Simulator" },
  { id: "iterator-exhaustion-lab", label: "07 / Exhaustion Lab" },
  { id: "comprehension-matrix", label: "08 / vs Comprehensions" },
  { id: "operator-module", label: "09 / operator Module" },
  { id: "code-walkthroughs", label: "10 / Tiered Walkthroughs" },
  { id: "pitfalls-antipatterns", label: "11 / Pitfalls & Traps" },
  { id: "production-etl", label: "12 / Production ETL" },
  { id: "real-world", label: "13 / Real-World Patterns" },
  { id: "quiz-booster", label: "14 / Quiz Booster" },
  { id: "guided-exercises", label: "15 / Guided Labs" },
  { id: "performance-memory", label: "16 / Performance & Big-O" },
  { id: "takeaways-cheatsheet", label: "17 / Cheatsheet & Next" },
];

export function MapFilterReduceView({ lesson, signedIn = false }: { lesson: LessonSummary; signedIn?: boolean }) {
  const secrets = useLessonSecrets(lesson.id, signedIn);
  const enriched = (lessonData as any).enriched_content || {};
  const workedExamples =
    (lessonData as any).worked_examples || enriched.worked_examples || [];
  const pitfalls =
    (lessonData as any).common_pitfalls || enriched.common_pitfalls || [];
  const realWorld =
    (lessonData as any).real_world_examples || enriched.real_world_examples || [];

  // Navigation scrollspy
  const [activeTab, setActiveTab] = useState<string>("foundations");
  const navTrackRef = useRef<HTMLDivElement>(null);

  // Section 06 Pipeline Simulator state
  const [inputDataset, setInputDataset] = useState<string>("15, -4, 28, 0, -9, 42, 10, -3");
  const [filterPredicate, setFilterPredicate] = useState<"positive" | "even" | "truthy" | "gt10">("positive");
  const [mapTransform, setMapTransform] = useState<"double" | "add_interest" | "square" | "negate">("double");
  const [reduceAccumulator, setReduceAccumulator] = useState<"sum" | "prod" | "max">("sum");
  const [pipelineCurrentStep, setPipelineCurrentStep] = useState<number>(0);

  // Section 07 Iterator Exhaustion Simulator
  const [exhaustionConsumedPass1, setExhaustionConsumedPass1] = useState<boolean>(false);
  const [exhaustionConsumedPass2, setExhaustionConsumedPass2] = useState<boolean>(false);

  // Quiz Booster state
  const quizList: any[] = (lessonData as any).quiz || [];
  // Hints, the solution and quiz answers are not in the public JSON; they come from revealLessonSecret.
  const quizPath = "quiz";
  const exercisePath = "exercise";
  const [quizAnswers, setQuizAnswers] = useState<Record<number, number>>({});
  const [revealedExplanations, setRevealedExplanations] = useState<
    Record<number, boolean>
  >({});

  // Labs visibility
  const [revealedSolutions, setRevealedSolutions] = useState<
    Record<number, boolean>
  >({});
  const [revealedHints, setRevealedHints] = useState<Record<number, boolean>>(
    {},
  );

  const scrollTo = useCallback((id: string) => {
    setActiveTab(id);
    const el = document.getElementById(id);
    if (el) {
      const topOffset = 80;
      const elementPosition = el.getBoundingClientRect().top;
      const offsetPosition = elementPosition + window.pageYOffset - topOffset;
      window.scrollTo({
        top: offsetPosition,
        behavior: "smooth",
      });
    }
  }, []);

  useEffect(() => {
    const handleScroll = () => {
      const scrollPosition = window.scrollY + 120;
      for (let i = NAV_ITEMS.length - 1; i >= 0; i--) {
        const item = NAV_ITEMS[i];
        const el = document.getElementById(item.id);
        if (el && el.offsetTop <= scrollPosition) {
          setActiveTab(item.id);
          break;
        }
      }
    };
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  // Compute pipeline stages
  const parsedInputs: number[] = inputDataset
    .split(",")
    .map((s) => parseFloat(s.trim()))
    .filter((n) => !isNaN(n));

  const filteredItems = parsedInputs.filter((x) => {
    if (filterPredicate === "positive") return x > 0;
    if (filterPredicate === "even") return x % 2 === 0;
    if (filterPredicate === "truthy") return Boolean(x);
    if (filterPredicate === "gt10") return x > 10;
    return true;
  });

  const mappedItems = filteredItems.map((x) => {
    if (mapTransform === "double") return x * 2;
    if (mapTransform === "add_interest") return Math.round(x * 1.05 * 100) / 100;
    if (mapTransform === "square") return x * x;
    if (mapTransform === "negate") return -x;
    return x;
  });

  const reducedResult = mappedItems.reduce((acc, curr) => {
    if (reduceAccumulator === "sum") return acc + curr;
    if (reduceAccumulator === "prod") return acc * curr;
    if (reduceAccumulator === "max") return Math.max(acc, curr);
    return acc + curr;
  }, reduceAccumulator === "prod" ? 1 : reduceAccumulator === "max" ? -Infinity : 0);

  const finalReducedDisplay = mappedItems.length === 0
    ? (reduceAccumulator === "prod" ? 1 : 0)
    : reducedResult;

  return (
    <div className="space-y-12">
      {/* 01. HERO / HEADER & META */}
      <section
        id="foundations"
        className="rounded-2xl border border-border bg-gradient-to-br from-card via-card to-card/60 p-6 md:p-8 shadow-sm"
      >
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border/60 pb-6">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="rounded-md bg-primary/10 px-2.5 py-1 text-xs font-semibold text-primary">
                Module 06 — Functional Python
              </span>
              <span className="rounded-md bg-emerald-500/10 px-2.5 py-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                Lesson 02
              </span>
              <span className="rounded-md bg-purple-500/10 px-2.5 py-1 text-xs font-semibold text-purple-600 dark:text-purple-400">
                {(lessonData as any).difficulty || "Intermediate"}
              </span>
            </div>
            <h1 className="text-3xl font-extrabold tracking-tight text-foreground md:text-4xl">
              {lessonData.title}
            </h1>
          </div>
          <div className="flex items-center gap-3 text-sm text-muted-foreground">
            <span className="flex items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-1.5 shadow-xs">
              <Clock className="size-4 text-primary" />
              {lesson.minutes || lessonData.readingTime} min study
            </span>
            <span className="flex items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-1.5 shadow-xs">
              <Boxes className="size-4 text-emerald-500" />
              17 Deep Sections
            </span>
          </div>
        </div>

        <p className="mt-4 text-base leading-relaxed text-muted-foreground md:text-lg">
          {lessonData.description}
        </p>

        {/* PREREQUISITES & OBJECTIVES PILLS */}
        <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="rounded-xl border border-border/80 bg-background/50 p-4">
            <h2 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-primary">
              <Sparkles className="size-4" /> Prerequisites &amp; Prior Knowledge
            </h2>
            <div className="mt-2.5 flex flex-wrap gap-2">
              {lessonData.prerequisites.map((prereq) => (
                <span
                  key={prereq}
                  className="rounded-md border border-border/60 bg-muted/40 px-2.5 py-1 text-xs font-medium text-foreground"
                >
                  `{prereq}`
                </span>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-border/80 bg-background/50 p-4">
            <h2 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
              <CheckCircle2 className="size-4" /> Core Mastery Goals
            </h2>
            <ul className="mt-2 space-y-1 text-xs text-muted-foreground">
              {lessonData.learningObjectives.slice(0, 3).map((obj, i) => (
                <li key={i} className="flex items-start gap-1.5">
                  <span className="text-emerald-500 font-bold">•</span>
                  <span>{obj}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* STICKY QUICK-JUMP NAVIGATION */}
      <nav
        aria-label="Lesson sections"
        className="sticky top-16 z-30 -mx-2 rounded-xl border border-border/80 bg-card/95 px-3 py-2.5 backdrop-blur-md shadow-xs md:mx-0"
      >
        <div
          ref={navTrackRef}
          className="flex items-center gap-2 overflow-x-auto [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => scrollTo(item.id)}
                className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${
                  isActive
                    ? "bg-primary text-primary-foreground shadow-xs"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground"
                } ${focusRing}`}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      </nav>

      {/* 02. PURE FUNCTIONS & HIGHER-ORDER CONCEPTS */}
      <section id="pure-functions" className="space-y-6">
        <div className="border-b border-border pb-3">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-primary">
              Section 02
            </span>
            <span className="text-muted-foreground">/</span>
            <span className="text-xs text-muted-foreground">Foundations</span>
          </div>
          <h2 className="text-2xl font-bold tracking-tight text-foreground">
            The Functional Paradigm &amp; Higher-Order Functions
          </h2>
        </div>

        <div className="prose-lesson text-muted-foreground">
          <p>
            Functional programming is a declarative paradigm that treats computation as the evaluation
            of mathematical functions, avoiding mutable state and side effects. A function is considered{" "}
            <strong className="text-foreground">pure</strong> if it satisfies two core criteria: it always
            yields the exact same output for the same input arguments (<em>referential transparency</em>),
            and it causes no observable side effects (such as mutating external objects, writing to disks, or altering global state).
          </p>
        </div>

        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          <div className="rounded-xl border border-red-500/20 bg-red-500/5 p-5">
            <div className="flex items-center gap-2 text-sm font-bold text-red-600 dark:text-red-400">
              <AlertTriangle className="size-4" /> Impure Function (Side Effects)
            </div>
            <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
              Alters external state, mutates globals or input parameters. Not thread-safe, hard to test,
              and non-deterministic when composed in asynchronous pipelines.
            </p>
            <div className="mt-4">
              <CodeCard
                code={`# Impure: depends on and mutates external cache\ntotal_cache = 0\n\ndef add_to_cache(val: int) -> int:\n    global total_cache\n    total_cache += val\n    return total_cache\n\nprint(add_to_cache(10))  # 10\nprint(add_to_cache(10))  # 20 (different output!)`}
                expectedOutput="10&#10;20"
                runnable={true}
                lessonId={lesson.id}
              />
            </div>
          </div>

          <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-5">
            <div className="flex items-center gap-2 text-sm font-bold text-emerald-600 dark:text-emerald-400">
              <CheckCircle2 className="size-4" /> Pure Function (Referential Transparency)
            </div>
            <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
              Always produces identical outputs for identical arguments. Zero mutations, zero global reads.
              Effortlessly parallelizable, cacheable via memoization, and safe to fold over.
            </p>
            <div className="mt-4">
              <CodeCard
                code={`# Pure: deterministic, zero external state mutations\ndef pure_add(a: int, b: int) -> int:\n    return a + b\n\nprint("Call 1:", pure_add(10, 20))  # 30\nprint("Call 2:", pure_add(10, 20))  # 30`}
                expectedOutput="Call 1: 30&#10;Call 2: 30"
                runnable={true}
                lessonId={lesson.id}
              />
            </div>
          </div>
        </div>
      </section>

      {/* 03. LAZY DATA TRANSFORMATION WITH MAP() */}
      <section id="map-deep-dive" className="space-y-6">
        <div className="border-b border-border pb-3">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-primary">
              Section 03
            </span>
            <span className="text-muted-foreground">/</span>
            <span className="text-xs text-muted-foreground">Core Primitive</span>
          </div>
          <h2 className="text-2xl font-bold tracking-tight text-foreground">
            Lazy Stream Transformation with map()
          </h2>
        </div>

        <div className="prose-lesson text-muted-foreground">
          <p>
            The built-in function <code className="text-primary font-mono font-semibold">map(func, *iterables)</code> transforms
            elements by applying a callable <code>func</code> to each item from one or more iterables.
            In Python 3, <code>map()</code> does not allocate an eager list; it returns a memory-efficient{" "}
            <strong className="text-foreground">lazy iterator</strong> yielding elements on demand.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <div className="rounded-xl border border-border bg-card p-4">
            <div className="flex items-center gap-2 text-xs font-bold text-foreground">
              <Zap className="size-4 text-amber-500" />
              <span>O(1) Memory Footprint</span>
            </div>
            <p className="mt-2 text-xs text-muted-foreground">
              Zero upfront allocation. It computes elements only when iterated via <code>next()</code>,
              a loop, or a collector like <code>list()</code>.
            </p>
          </div>
          <div className="rounded-xl border border-border bg-card p-4">
            <div className="flex items-center gap-2 text-xs font-bold text-foreground">
              <GitBranch className="size-4 text-blue-500" />
              <span>Multi-Iterable Mapping</span>
            </div>
            <p className="mt-2 text-xs text-muted-foreground">
              Consumes <em>N</em> streams in parallel. <code>func</code> receives <em>N</em> positional
              arguments, mirroring <code>(func(*args) for args in zip(*iterables))</code>.
            </p>
          </div>
          <div className="rounded-xl border border-border bg-card p-4">
            <div className="flex items-center gap-2 text-xs font-bold text-foreground">
              <ShieldCheck className="size-4 text-emerald-500" />
              <span>Shortest Termination</span>
            </div>
            <p className="mt-2 text-xs text-muted-foreground">
              If iterables differ in length, <code>map()</code> cleanly halts when the shortest
              iterable is exhausted, without raising an index error.
            </p>
          </div>
        </div>

        <div className="mt-4">
          <CodeCard
            code={`# 1. Single iterable transformation\ntemps_c = [0, 20, 35, 100]\ntemps_f = list(map(lambda c: round((c * 9/5) + 32, 1), temps_c))\nprint("Fahrenheit:", temps_f)\n\n# 2. Multi-iterable mapping with built-in pow\nbases = [2, 3, 5, 10]\npowers = [3, 2, 2, 4]\npow_results = list(map(pow, bases, powers))\nprint("Powers:", pow_results)\n\n# 3. Unequal length iterables stop at shortest\nshort_map = list(map(lambda a, b: f"{a}:{b}", [1, 2, 3], ["x", "y"]))\nprint("Shortest stop:", short_map)`}
            expectedOutput="Fahrenheit: [32.0, 68.0, 95.0, 212.0]&#10;Powers: [8, 9, 25, 10000]&#10;Shortest stop: ['1:x', '2:y']"
            runnable={true}
            lessonId={lesson.id}
            caption="Demonstrating single-stream mapping, multi-stream parallel mapping, and shortest-length termination."
          />
        </div>
      </section>

      {/* 04. SELECTIVE STREAM FILTERING WITH FILTER() */}
      <section id="filter-deep-dive" className="space-y-6">
        <div className="border-b border-border pb-3">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-primary">
              Section 04
            </span>
            <span className="text-muted-foreground">/</span>
            <span className="text-xs text-muted-foreground">Predicate Mechanics</span>
          </div>
          <h2 className="text-2xl font-bold tracking-tight text-foreground">
            Selective Stream Filtering with filter()
          </h2>
        </div>

        <div className="prose-lesson text-muted-foreground">
          <p>
            The built-in function <code className="text-primary font-mono font-semibold">filter(predicate, iterable)</code> constructs
            an iterator yielding only those elements for which <code>predicate(item)</code> evaluates to a truthy value.
            Like <code>map()</code>, <code>filter()</code> is fully lazy.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          <div className="rounded-xl border border-border bg-card p-5">
            <h3 className="text-sm font-bold text-foreground flex items-center gap-2">
              <Filter className="size-4 text-primary" /> Callable Predicate Mode
            </h3>
            <p className="mt-2 text-xs text-muted-foreground">
              Supplying a function or lambda evaluates <code>bool(predicate(item))</code> on every item.
              Items returning <code>True</code> pass downstream; items returning <code>False</code> are skipped.
            </p>
            <div className="mt-4">
              <CodeCard
                code={`numbers = range(1, 11)\nevens = list(filter(lambda x: x % 2 == 0, numbers))\nprint("Even numbers:", evens)`}
                expectedOutput="Even numbers: [2, 4, 6, 8, 10]"
                runnable={true}
                lessonId={lesson.id}
              />
            </div>
          </div>

          <div className="rounded-xl border border-border bg-card p-5">
            <h3 className="text-sm font-bold text-foreground flex items-center gap-2">
              <Zap className="size-4 text-amber-500" /> C-Speed Truthy Mode: filter(None, ...)
            </h3>
            <p className="mt-2 text-xs text-muted-foreground">
              Passing <code>None</code> as the predicate applies Python&apos;s native truth value testing directly
              at C-level. All falsy items (<code>0</code>, <code>&quot;&quot;</code>, <code>None</code>, <code>False</code>, <code>[]</code>)
              are eradicated without bytecode lambda overhead!
            </p>
            <div className="mt-4">
              <CodeCard
                code={`raw_entries = ["Alice", "", "Bob", None, "Charlie", 0, False, "Diana", []]\nclean_entries = list(filter(None, raw_entries))\nprint("Clean entries:", clean_entries)`}
                expectedOutput="Clean entries: ['Alice', 'Bob', 'Charlie', 'Diana']"
                runnable={true}
                lessonId={lesson.id}
              />
            </div>
          </div>
        </div>
      </section>

      {/* 05. CUMULATIVE FOLDING WITH FUNCTOOLS.REDUCE() */}
      <section id="reduce-deep-dive" className="space-y-6">
        <div className="border-b border-border pb-3">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-primary">
              Section 05
            </span>
            <span className="text-muted-foreground">/</span>
            <span className="text-xs text-muted-foreground">Stream Folding</span>
          </div>
          <h2 className="text-2xl font-bold tracking-tight text-foreground">
            Cumulative Folding with functools.reduce()
          </h2>
        </div>

        <div className="prose-lesson text-muted-foreground">
          <p>
            While <code>map()</code> produces a stream of transformed items (1-to-1) and <code>filter()</code> produces
            a subset of matching items (N-to-M), <strong>folding</strong> collapses an entire sequence into a single
            cumulative summary value (N-to-1). In Python 3, <code>reduce()</code> lives in the <code>functools</code> module.
          </p>
        </div>

        <div className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-4 text-xs text-muted-foreground">
          <div className="flex items-center gap-2 text-amber-600 dark:text-amber-400 font-bold text-sm">
            <AlertTriangle className="size-4" /> The Critical Empty-Iterable Rule:
          </div>
          <p className="mt-1">
            Calling <code>reduce(func, [])</code> <em>without</em> an initializer raises a fatal{" "}
            <code className="text-red-500 font-mono">TypeError: reduce() of empty iterable with no initial value</code>.
            Always pass an explicit <code>initializer</code> (e.g. <code>0</code> for addition, <code>1</code> for product, <code>{}</code> for dictionaries)
            to ensure type stability and safety on zero-length streams.
          </p>
        </div>

        <div className="mt-4">
          <CodeCard
            code={`from functools import reduce\nimport operator\n\n# 1. Product using operator.mul\nnums = [1, 2, 3, 4, 5]\nproduct = reduce(operator.mul, nums, 1)\nprint("Product:", product)\n\n# 2. Aggregating stream into a summary dictionary\nevents = [\n    {"type": "click", "user": "alice"},\n    {"type": "scroll", "user": "bob"},\n    {"type": "click", "user": "charlie"},\n    {"type": "hover", "user": "alice"},\n    {"type": "click", "user": "bob"}\n]\n\ndef count_event_types(acc, event):\n    etype = event["type"]\n    acc[etype] = acc.get(etype, 0) + 1\n    return acc\n\nevent_counts = reduce(count_event_types, events, {})\nprint("Event breakdown:", event_counts)\n\n# 3. Empty iterable safety with initializer\nempty_res = reduce(operator.add, [], 0)\nprint("Empty reduce with initializer:", empty_res)`}
            expectedOutput="Product: 120&#10;Event breakdown: {'click': 3, 'scroll': 1, 'hover': 1}&#10;Empty reduce with initializer: 0"
            runnable={true}
            lessonId={lesson.id}
            caption="Demonstrating scalar reduction, complex dictionary folding, and empty-iterable initializer safety."
          />
        </div>
      </section>

      {/* 06. INTERACTIVE FUNCTIONAL PIPELINE SIMULATOR */}
      <section
        id="pipeline-simulator"
        className="rounded-2xl border border-primary/30 bg-primary/[0.02] p-6 shadow-sm space-y-6"
      >
        <div className="border-b border-border pb-3">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-primary">
              Section 06
            </span>
            <span className="text-muted-foreground">/</span>
            <span className="text-xs text-muted-foreground">Interactive Lab</span>
          </div>
          <h2 className="text-2xl font-bold tracking-tight text-foreground flex items-center gap-2">
            <Workflow className="size-6 text-primary" />
            Interactive Functional Pipeline Simulator
          </h2>
          <p className="text-xs text-muted-foreground mt-1">
            Experiment with lazy stream processing. Watch elements stream through filter, map, and reduce stages without intermediate list allocations!
          </p>
        </div>

        {/* INPUTS CONTROL PANEL */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
          <div className="space-y-1.5 md:col-span-4">
            <label className="text-xs font-semibold text-foreground">
              Input Dataset (comma-separated integers):
            </label>
            <input
              type="text"
              value={inputDataset}
              onChange={(e) => setInputDataset(e.target.value)}
              className={`w-full rounded-lg border border-border bg-card px-3 py-2 text-xs font-mono text-foreground ${focusRing}`}
              placeholder="15, -4, 28, 0, -9, 42, 10, -3"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-foreground">
              1. Filter Predicate:
            </label>
            <select
              value={filterPredicate}
              onChange={(e) => setFilterPredicate(e.target.value as any)}
              className={`w-full rounded-lg border border-border bg-card px-3 py-2 text-xs font-medium text-foreground ${focusRing}`}
            >
              <option value="positive">Positive (x &gt; 0)</option>
              <option value="even">Evens (x % 2 == 0)</option>
              <option value="truthy">filter(None, ...) [Truthy]</option>
              <option value="gt10">Greater than 10 (x &gt; 10)</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-foreground">
              2. Map Transformation:
            </label>
            <select
              value={mapTransform}
              onChange={(e) => setMapTransform(e.target.value as any)}
              className={`w-full rounded-lg border border-border bg-card px-3 py-2 text-xs font-medium text-foreground ${focusRing}`}
            >
              <option value="double">Double (x * 2)</option>
              <option value="add_interest">+5% Interest (round(x * 1.05, 2))</option>
              <option value="square">Square (x ** 2)</option>
              <option value="negate">Negate (-x)</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-foreground">
              3. Reduce Fold:
            </label>
            <select
              value={reduceAccumulator}
              onChange={(e) => setReduceAccumulator(e.target.value as any)}
              className={`w-full rounded-lg border border-border bg-card px-3 py-2 text-xs font-medium text-foreground ${focusRing}`}
            >
              <option value="sum">Sum (operator.add, init=0)</option>
              <option value="prod">Product (operator.mul, init=1)</option>
              <option value="max">Max (max, init=-inf)</option>
            </select>
          </div>

          <div className="space-y-1.5 flex flex-col justify-end">
            <button
              type="button"
              onClick={() => setPipelineCurrentStep((prev) => (prev + 1) % 4)}
              className={`flex items-center justify-center gap-1.5 rounded-lg bg-primary px-3 py-2 text-xs font-bold text-primary-foreground shadow-xs hover:bg-primary/90 transition-all ${focusRing}`}
            >
              <Play className="size-3.5" /> Step Stage ({pipelineCurrentStep === 0 ? "All" : `Stage ${pipelineCurrentStep}`})
            </button>
          </div>
        </div>

        {/* PIPELINE VISUALIZATION STEPS */}
        <div className="space-y-3">
          <div className="grid grid-cols-1 gap-3 md:grid-cols-4">
            {/* Step 0: Input */}
            <div className={`rounded-xl border p-3.5 transition-all ${
              pipelineCurrentStep === 0 || pipelineCurrentStep === 1
                ? "border-primary bg-primary/5"
                : "border-border bg-card"
            }`}>
              <div className="flex items-center justify-between text-xs font-bold text-foreground">
                <span>Raw Iterable</span>
                <span className="text-[10px] text-muted-foreground font-mono">len: {parsedInputs.length}</span>
              </div>
              <div className="mt-2 flex flex-wrap gap-1">
                {parsedInputs.map((val, idx) => (
                  <span
                    key={idx}
                    className="rounded bg-muted px-1.5 py-0.5 text-[11px] font-mono font-medium text-foreground"
                  >
                    {val}
                  </span>
                ))}
              </div>
            </div>

            {/* Step 1: Filter */}
            <div className={`rounded-xl border p-3.5 transition-all ${
              pipelineCurrentStep === 0 || pipelineCurrentStep === 2
                ? "border-emerald-500 bg-emerald-500/5"
                : "border-border bg-card"
            }`}>
              <div className="flex items-center justify-between text-xs font-bold text-emerald-600 dark:text-emerald-400">
                <span>filter({filterPredicate})</span>
                <span className="text-[10px] text-muted-foreground font-mono">kept: {filteredItems.length}</span>
              </div>
              <div className="mt-2 flex flex-wrap gap-1">
                {filteredItems.map((val, idx) => (
                  <span
                    key={idx}
                    className="rounded bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 px-1.5 py-0.5 text-[11px] font-mono font-medium"
                  >
                    {val}
                  </span>
                ))}
              </div>
            </div>

            {/* Step 2: Map */}
            <div className={`rounded-xl border p-3.5 transition-all ${
              pipelineCurrentStep === 0 || pipelineCurrentStep === 3
                ? "border-blue-500 bg-blue-500/5"
                : "border-border bg-card"
            }`}>
              <div className="flex items-center justify-between text-xs font-bold text-blue-600 dark:text-blue-400">
                <span>map({mapTransform})</span>
                <span className="text-[10px] text-muted-foreground font-mono">yields: {mappedItems.length}</span>
              </div>
              <div className="mt-2 flex flex-wrap gap-1">
                {mappedItems.map((val, idx) => (
                  <span
                    key={idx}
                    className="rounded bg-blue-500/10 text-blue-700 dark:text-blue-300 px-1.5 py-0.5 text-[11px] font-mono font-medium"
                  >
                    {val}
                  </span>
                ))}
              </div>
            </div>

            {/* Step 3: Reduce */}
            <div className="rounded-xl border border-purple-500/40 bg-purple-500/5 p-3.5">
              <div className="flex items-center justify-between text-xs font-bold text-purple-600 dark:text-purple-400">
                <span>reduce({reduceAccumulator})</span>
                <span className="text-[10px] text-muted-foreground font-mono">Scalar</span>
              </div>
              <div className="mt-2">
                <span className="inline-block rounded-md bg-purple-600 px-3 py-1 text-sm font-mono font-bold text-white shadow-xs">
                  {finalReducedDisplay}
                </span>
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-border bg-muted/40 p-3 font-mono text-xs text-foreground">
            <span className="text-muted-foreground"># Generated Python Expression:</span>
            <div className="mt-1 font-semibold text-primary">
              reduce({reduceAccumulator === "sum" ? "operator.add" : reduceAccumulator === "prod" ? "operator.mul" : "max"},{" "}
              map(lambda x: ..., filter(lambda x: ..., items)),{" "}
              {reduceAccumulator === "prod" ? 1 : reduceAccumulator === "max" ? "-math.inf" : 0})
            </div>
          </div>
        </div>
      </section>

      {/* 07. LAZY VS EAGER MEMORY & EXHAUSTION LAB */}
      <section
        id="iterator-exhaustion-lab"
        className="rounded-2xl border border-border bg-card p-6 shadow-sm space-y-6"
      >
        <div className="border-b border-border pb-3">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-primary">
              Section 07
            </span>
            <span className="text-muted-foreground">/</span>
            <span className="text-xs text-muted-foreground">Runtime Trap</span>
          </div>
          <h2 className="text-2xl font-bold tracking-tight text-foreground flex items-center gap-2">
            <RotateCcw className="size-6 text-amber-500" />
            Lazy Iterator Exhaustion Lab
          </h2>
          <p className="text-xs text-muted-foreground mt-1">
            In Python 3, <code>map()</code> and <code>filter()</code> return single-pass generator-like iterators.
            Once consumed, they are permanently exhausted.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          <div className="space-y-4">
            <div className="rounded-xl border border-border bg-background p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-foreground">Iterator State Machine:</span>
                <button
                  type="button"
                  onClick={() => {
                    setExhaustionConsumedPass1(false);
                    setExhaustionConsumedPass2(false);
                  }}
                  className={`flex items-center gap-1 text-[11px] font-semibold text-primary hover:underline ${focusRing}`}
                >
                  <RefreshCw className="size-3" /> Reset Iterator
                </button>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between rounded-lg border border-border/60 bg-muted/30 p-2.5">
                  <div className="text-xs font-mono">1. it = map(double, [10, 20, 30])</div>
                  <span className="rounded bg-emerald-500/10 px-2 py-0.5 text-[10px] font-bold text-emerald-600 dark:text-emerald-400">
                    Ready (Unconsumed)
                  </span>
                </div>

                <div className="flex items-center justify-between rounded-lg border border-border/60 bg-muted/30 p-2.5">
                  <div className="text-xs font-mono">2. list1 = list(it)</div>
                  {exhaustionConsumedPass1 ? (
                    <span className="rounded bg-primary/10 px-2 py-0.5 text-[10px] font-bold text-primary">
                      Output: [20, 40, 60]
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setExhaustionConsumedPass1(true)}
                      className="rounded bg-primary px-2.5 py-1 text-[11px] font-bold text-primary-foreground shadow-xs hover:bg-primary/90"
                    >
                      Consume Pass 1
                    </button>
                  )}
                </div>

                <div className="flex items-center justify-between rounded-lg border border-border/60 bg-muted/30 p-2.5">
                  <div className="text-xs font-mono">3. list2 = list(it)</div>
                  {!exhaustionConsumedPass1 ? (
                    <span className="text-[10px] text-muted-foreground italic">Requires Pass 1</span>
                  ) : exhaustionConsumedPass2 ? (
                    <span className="rounded bg-red-500/10 px-2 py-0.5 text-[10px] font-bold text-red-600 dark:text-red-400">
                      Output: [] (Exhausted!)
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setExhaustionConsumedPass2(true)}
                      className="rounded bg-amber-600 px-2.5 py-1 text-[11px] font-bold text-white shadow-xs hover:bg-amber-700"
                    >
                      Consume Pass 2
                    </button>
                  )}
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-red-500/20 bg-red-500/5 p-4 text-xs text-muted-foreground">
              <strong className="text-red-600 dark:text-red-400">Production Impact:</strong> Passing an iterator
              to <code>sum(it)</code> and subsequently to <code>len(list(it))</code> causes the second operation
              to return <code>0</code> silently, resulting in fatal <code>ZeroDivisionError</code> bugs in average calculations!
            </div>
          </div>

          <div className="space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
              Memory Footprint Comparison (N = 10,000,000 Items)
            </h3>
            <div className="space-y-2.5">
              <div className="rounded-lg border border-border bg-card p-3">
                <div className="flex justify-between text-xs font-bold text-foreground">
                  <span>map() / filter() iterator</span>
                  <span className="font-mono text-emerald-500">~48 Bytes</span>
                </div>
                <div className="mt-1 h-2 w-full rounded-full bg-muted overflow-hidden">
                  <div className="h-full bg-emerald-500 w-[2%]" />
                </div>
                <p className="mt-1 text-[11px] text-muted-foreground">
                  Holds only generator pointer state and function reference. Zero heap allocation for transformed elements.
                </p>
              </div>

              <div className="rounded-lg border border-border bg-card p-3">
                <div className="flex justify-between text-xs font-bold text-foreground">
                  <span>Eager List [x * 2 for x in ...]</span>
                  <span className="font-mono text-red-500">~80 Megabytes</span>
                </div>
                <div className="mt-1 h-2 w-full rounded-full bg-muted overflow-hidden">
                  <div className="h-full bg-red-500 w-[95%]" />
                </div>
                <p className="mt-1 text-[11px] text-muted-foreground">
                  Immediately populates and retains all 10M pointers in memory. Risks Out-Of-Memory (OOM) crashes on large files.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 08. ARCHITECTURAL COMPARISON: MAP/FILTER VS COMPREHENSIONS */}
      <section id="comprehension-matrix" className="space-y-6">
        <div className="border-b border-border pb-3">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-primary">
              Section 08
            </span>
            <span className="text-muted-foreground">/</span>
            <span className="text-xs text-muted-foreground">Architectural Matrix</span>
          </div>
          <h2 className="text-2xl font-bold tracking-tight text-foreground">
            Architectural Comparison: map()/filter() vs Comprehensions
          </h2>
        </div>

        <div className="overflow-x-auto rounded-xl border border-border">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-border bg-muted/50 font-semibold text-foreground">
              <tr>
                <th className="p-3">Dimension</th>
                <th className="p-3">map() / filter()</th>
                <th className="p-3">List / Generator Comprehension</th>
                <th className="p-3">Engineering Verdict</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border text-muted-foreground">
              <tr>
                <td className="p-3 font-semibold text-foreground">Evaluation Timing</td>
                <td className="p-3 font-mono text-emerald-600 dark:text-emerald-400">Strictly Lazy (Iterators)</td>
                <td className="p-3 font-mono">Eager `[...]` or Lazy `(...)`</td>
                <td className="p-3">Comprehensions allow flexible choice</td>
              </tr>
              <tr>
                <td className="p-3 font-semibold text-foreground">Lambda Call Overhead</td>
                <td className="p-3 text-red-500 font-semibold">High (C-to-Python frame per item)</td>
                <td className="p-3 text-emerald-500 font-semibold">Zero (Inline bytecode loop)</td>
                <td className="p-3">Comprehensions are ~20-30% faster for lambdas</td>
              </tr>
              <tr>
                <td className="p-3 font-semibold text-foreground">C Built-in Performance</td>
                <td className="p-3 text-emerald-500 font-semibold">Fastest (direct C function pointer)</td>
                <td className="p-3">Slightly slower function calls</td>
                <td className="p-3">Use `map(int, strings)` over `[int(x) for x in strings]`</td>
              </tr>
              <tr>
                <td className="p-3 font-semibold text-foreground">Multi-Sequence Inputs</td>
                <td className="p-3 text-emerald-500 font-semibold">Native parallel: `map(f, s1, s2)`</td>
                <td className="p-3">Requires explicit `zip()`</td>
                <td className="p-3">`map()` excels when zipping multiple inputs</td>
              </tr>
              <tr>
                <td className="p-3 font-semibold text-foreground">Readability &amp; PEP 8</td>
                <td className="p-3">Can become messy when nested</td>
                <td className="p-3 text-emerald-500 font-semibold">Idiomatic Python standard</td>
                <td className="p-3">Favor comprehensions for readability</td>
              </tr>
            </tbody>
          </table>
        </div>

        <div className="mt-4">
          <CodeCard
            code={`# Comparing Equivalent Functional vs Comprehension Pipelines\nnums = range(10)\n\n# Functional pipeline approach\npipe_res = list(map(lambda x: x ** 2, filter(lambda x: x % 2 != 0, nums)))\n\n# Pythonic list comprehension approach\ncomp_res = [x ** 2 for x in nums if x % 2 != 0]\n\nprint("Pipeline output:", pipe_res)\nprint("Comprehension output:", comp_res)\nprint("Outputs identical:", pipe_res == comp_res)`}
            expectedOutput="Pipeline output: [1, 9, 25, 49, 81]&#10;Comprehension output: [1, 9, 25, 49, 81]&#10;Outputs identical: True"
            runnable={true}
            lessonId={lesson.id}
          />
        </div>
      </section>

      {/* 09. OPERATOR MODULE OPTIMIZATION */}
      <section id="operator-module" className="space-y-6">
        <div className="border-b border-border pb-3">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-primary">
              Section 09
            </span>
            <span className="text-muted-foreground">/</span>
            <span className="text-xs text-muted-foreground">C-Level Speed</span>
          </div>
          <h2 className="text-2xl font-bold tracking-tight text-foreground">
            The operator Module: Eliminating Lambda Overhead
          </h2>
        </div>

        <div className="prose-lesson text-muted-foreground">
          <p>
            Whenever you pass a lambda like <code>lambda a, b: a + b</code> to <code>reduce()</code> or <code>sorted()</code>,
            Python spins up a full Python stack frame for every single invocation. Python&apos;s standard{" "}
            <code className="text-primary font-mono font-semibold">operator</code> module exposes pre-compiled C-level
            functions for all arithmetic, comparison, and item access operations.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <div className="rounded-xl border border-border bg-card p-4">
            <div className="font-mono text-xs font-bold text-primary">operator.add / mul</div>
            <p className="mt-1 text-xs text-muted-foreground">
              Replaces <code>lambda a, b: a + b</code> and <code>lambda a, b: a * b</code> with direct C-speed reduction.
            </p>
          </div>
          <div className="rounded-xl border border-border bg-card p-4">
            <div className="font-mono text-xs font-bold text-primary">operator.itemgetter(key)</div>
            <p className="mt-1 text-xs text-muted-foreground">
              Replaces <code>lambda x: x[&apos;key&apos;]</code>. Ultra-fast sorting and mapping of dictionaries and tuples.
            </p>
          </div>
          <div className="rounded-xl border border-border bg-card p-4">
            <div className="font-mono text-xs font-bold text-primary">operator.attrgetter(attr)</div>
            <p className="mt-1 text-xs text-muted-foreground">
              Replaces <code>lambda obj: obj.attr</code> for high-throughput object attribute projection.
            </p>
          </div>
        </div>

        <div className="mt-4">
          <CodeCard
            code={`from functools import reduce\nimport operator\n\nitems = [10, 20, 30, 40]\n\n# 1. operator.add vs lambda\ntotal = reduce(operator.add, items, 0)\nprint("operator.add total:", total)\n\n# 2. operator.itemgetter for sorting\nusers = [\n    {"name": "Alice", "score": 88},\n    {"name": "Bob", "score": 95},\n    {"name": "Charlie", "score": 72}\n]\n\nsorted_users = sorted(users, key=operator.itemgetter("score"), reverse=True)\nprint("Top user:", sorted_users[0]["name"])`}
            expectedOutput="operator.add total: 100&#10;Top user: Bob"
            runnable={true}
            lessonId={lesson.id}
          />
        </div>
      </section>

      {/* 10. TIERED CODE WALKTHROUGHS */}
      <section id="code-walkthroughs" className="space-y-6">
        <div className="border-b border-border pb-3">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-primary">
              Section 10
            </span>
            <span className="text-muted-foreground">/</span>
            <span className="text-xs text-muted-foreground">Graduated Mastery</span>
          </div>
          <h2 className="text-2xl font-bold tracking-tight text-foreground">
            Tiered Code Walkthroughs
          </h2>
        </div>

        <div className="space-y-6">
          {workedExamples.map((example: any, idx: number) => {
            const { tier, cleanTitle } = parseTierHeading(example.title || `Example ${idx + 1}`);
            return (
              <div
                key={idx}
                className="rounded-2xl border border-border bg-card p-5 md:p-6 shadow-xs space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/60 pb-3">
                  <div className="flex items-center gap-2">
                    {tier && (
                      <span className={tier.className}>{tier.label}</span>
                    )}
                    <h3 className="text-base font-bold text-foreground">
                      {cleanTitle}
                    </h3>
                  </div>
                  <span className="text-xs font-medium text-muted-foreground">
                    Difficulty: {example.difficulty || "All Levels"}
                  </span>
                </div>

                <p className="text-xs leading-relaxed text-muted-foreground">
                  {example.problem || example.explanation}
                </p>

                <CodeCard
                  code={example.solution || example.code}
                  expectedOutput={example.output}
                  runnable={true}
                  lessonId={lesson.id}
                  isWorkedExample={true}
                  caption={example.explanation}
                />
              </div>
            );
          })}
        </div>
      </section>

      {/* 11. PITFALLS & ANTI-PATTERNS */}
      <section id="pitfalls-antipatterns" className="space-y-6">
        <div className="border-b border-border pb-3">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-primary">
              Section 11
            </span>
            <span className="text-muted-foreground">/</span>
            <span className="text-xs text-muted-foreground">Defensive Engineering</span>
          </div>
          <h2 className="text-2xl font-bold tracking-tight text-foreground">
            Common Traps &amp; Anti-Patterns
          </h2>
        </div>

        <div className="space-y-6">
          {pitfalls.map((pitfall: any, idx: number) => {
            const { tier, cleanTitle } = parseTierHeading(pitfall.name || `Pitfall ${idx + 1}`);
            return (
              <div
                key={idx}
                className="rounded-2xl border border-border bg-card p-5 md:p-6 shadow-xs space-y-4"
              >
                <div className="flex items-center gap-2 border-b border-border/60 pb-3">
                  <Bug className="size-4 text-red-500" />
                  {tier && (
                    <span className={tier.className}>{tier.label}</span>
                  )}
                  <h3 className="text-sm font-bold text-foreground">
                    {cleanTitle}
                  </h3>
                </div>

                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  <div className="space-y-2">
                    <span className="text-xs font-bold text-red-600 dark:text-red-400 flex items-center gap-1.5">
                      <AlertTriangle className="size-3.5" /> Buggy Pattern
                    </span>
                    <div className="rounded-lg border border-red-500/20 bg-red-500/5 p-3 font-mono text-xs text-red-600 dark:text-red-400">
                      <pre className="whitespace-pre-wrap">{pitfall.buggy_code}</pre>
                    </div>
                    <div className="text-[11px] text-muted-foreground">
                      <strong>Why it fails:</strong> {pitfall.why_it_happens}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5">
                      <CheckCircle2 className="size-3.5" /> Correct Production Fix
                    </span>
                    <div className="rounded-lg border border-emerald-500/20 bg-emerald-500/5 p-3 font-mono text-xs text-emerald-600 dark:text-emerald-400">
                      <pre className="whitespace-pre-wrap">{pitfall.how_to_fix}</pre>
                    </div>
                    <div className="text-[11px] text-muted-foreground">
                      <strong>Expected:</strong> {pitfall.error_behavior || "Safe deterministic execution"}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 12. PRODUCTION TRANSACTION ETL PIPELINE */}
      <section id="production-etl" className="space-y-6">
        <div className="border-b border-border pb-3">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-primary">
              Section 12
            </span>
            <span className="text-muted-foreground">/</span>
            <span className="text-xs text-muted-foreground">Industrial Case Study</span>
          </div>
          <h2 className="text-2xl font-bold tracking-tight text-foreground">
            Production ETL Pipeline: E-Commerce Revenue Stream
          </h2>
        </div>

        <div className="prose-lesson text-muted-foreground">
          <p>
            In production data engineering, functional pipelines enable composable streaming over millions of records.
            By connecting lazy <code>filter()</code> and <code>map()</code> iterators before a final <code>reduce()</code> fold,
            the entire ETL pipeline operates in <strong>O(1) auxiliary space</strong>.
          </p>
        </div>

        <div className="mt-4">
          <CodeCard
            code={`from functools import reduce\nimport operator\n\ntransactions = [\n    {"id": "tx1", "category": "books", "amount": 25.50, "status": "completed"},\n    {"id": "tx2", "category": "electronics", "amount": 450.00, "status": "pending"},\n    {"id": "tx3", "category": "electronics", "amount": 120.00, "status": "completed"},\n    {"id": "tx4", "category": "groceries", "amount": 65.20, "status": "cancelled"},\n    {"id": "tx5", "category": "electronics", "amount": 89.90, "status": "completed"},\n]\n\n# Stage 1: Filter completed electronics transactions\nvalid_records = filter(\n    lambda t: t["status"] == "completed" and t["category"] == "electronics",\n    transactions\n)\n\n# Stage 2: Map 10% loyalty discount\ndiscounted_amounts = map(\n    lambda t: round(t["amount"] * 0.90, 2),\n    valid_records\n)\n\n# Stage 3: Reduce to aggregate discounted total revenue\ntotal_rev = round(reduce(operator.add, discounted_amounts, 0.0), 2)\nprint(f"Total discounted electronics revenue: \${total_rev:.2f}")`}
            expectedOutput="Total discounted electronics revenue: $188.91"
            runnable={true}
            lessonId={lesson.id}
            caption="Zero intermediate allocations: records stream element-by-element straight into the scalar sum."
          />
        </div>
      </section>

      {/* 13. REAL-WORLD PRODUCTION EXAMPLES */}
      <section id="real-world" className="space-y-6">
        <div className="border-b border-border pb-3">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-primary">
              Section 13
            </span>
            <span className="text-muted-foreground">/</span>
            <span className="text-xs text-muted-foreground">Industry Implementations</span>
          </div>
          <h2 className="text-2xl font-bold tracking-tight text-foreground">
            Real-World Architecture &amp; Scale
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
          {realWorld.map((rw: any, idx: number) => (
            <div
              key={idx}
              className="rounded-2xl border border-border bg-card p-5 shadow-xs flex flex-col justify-between"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs font-semibold text-primary">
                  <span>{rw.industry || "Enterprise"}</span>
                  <Server className="size-4" />
                </div>
                <h3 className="text-sm font-bold text-foreground">{rw.title}</h3>
                <p className="text-xs leading-relaxed text-muted-foreground">
                  {rw.company_context || rw.explanation}
                </p>
              </div>

              {rw.code && (
                <div className="mt-4 rounded-lg bg-muted/60 p-3 font-mono text-[11px] text-foreground">
                  <pre className="whitespace-pre-wrap">{rw.code}</pre>
                </div>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* 14. COMPREHENSIVE QUIZ BOOSTER */}
      <section
        id="quiz-booster"
        className="rounded-2xl border border-border bg-card p-6 shadow-sm space-y-6"
      >
        <div className="border-b border-border pb-3">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-primary">
              Section 14
            </span>
            <span className="text-muted-foreground">/</span>
            <span className="text-xs text-muted-foreground">Knowledge Verification</span>
          </div>
          <h2 className="text-2xl font-bold tracking-tight text-foreground flex items-center gap-2">
            <ListChecks className="size-6 text-primary" />
            Comprehensive Self-Check Quiz Booster
          </h2>
          <p className="text-xs text-muted-foreground mt-1">
            Test your understanding across all 16 conceptual, syntax, and output-prediction questions.
          </p>
        </div>

        <RevealNotice message={secrets.noticeFor(quizPath)} />
        <div className="space-y-6">
          {quizList.map((qItem: any, qIdx: number) => {
            const selectedOpt = quizAnswers[qIdx];
            const isAnswered = selectedOpt !== undefined;
            const quizAnswer = secrets.get<number>(`${quizPath}.${qIdx}.answer`);
            const isCorrect = selectedOpt === quizAnswer;
            const showExplanation = revealedExplanations[qIdx];

            return (
              <div
                key={qItem.id || qIdx}
                className="rounded-xl border border-border/80 bg-background/50 p-4 md:p-5 space-y-3"
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="space-y-1">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                      Question {qIdx + 1} of {quizList.length} • {qItem.kind || "concept"} ({qItem.difficulty || "medium"})
                    </span>
                    <div
                      className="text-sm font-semibold text-foreground prose-lesson"
                      dangerouslySetInnerHTML={{ __html: qItem.q }}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 pt-2">
                  {qItem.options.map((opt: string, optIdx: number) => {
                    const isCurrentSelected = selectedOpt === optIdx;
                    let optStyle = "border-border bg-card hover:bg-muted/50 text-foreground";
                    if (isAnswered) {
                      if (optIdx === quizAnswer) {
                        optStyle = "border-emerald-500 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 font-semibold";
                      } else if (isCurrentSelected) {
                        optStyle = "border-red-500 bg-red-500/10 text-red-700 dark:text-red-300";
                      }
                    }

                    return (
                      <button
                        key={optIdx}
                        type="button"
                        onClick={async () => {
                          if (!(await secrets.reveal(`${quizPath}.${qIdx}.answer`, `${quizPath}.${qIdx}.explain`))) return;
                          setQuizAnswers((prev) => ({ ...prev, [qIdx]: optIdx }));
                          setRevealedExplanations((prev) => ({ ...prev, [qIdx]: true }));
                        }}
                        className={`flex items-center justify-between rounded-lg border p-3 text-left text-xs transition-all ${optStyle} ${focusRing}`}
                      >
                        <span>{opt}</span>
                        {isAnswered && optIdx === quizAnswer && (
                          <CheckCircle2 className="size-4 shrink-0 text-emerald-500" />
                        )}
                      </button>
                    );
                  })}
                </div>

                {showExplanation && (
                  <div className={`mt-3 rounded-lg border p-3 text-xs leading-relaxed ${
                    isCorrect
                      ? "border-emerald-500/30 bg-emerald-500/5 text-emerald-800 dark:text-emerald-200"
                      : "border-red-500/30 bg-red-500/5 text-red-800 dark:text-red-200"
                  }`}>
                    <div className="font-bold mb-1">
                      {isCorrect ? "✓ Correct!" : "✗ Incorrect"}
                    </div>
                    {secrets.get<string>(`${quizPath}.${qIdx}.explain`)}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* 15. GUIDED EXERCISES & LABS */}
      <section id="guided-exercises" className="space-y-6">
        <div className="border-b border-border pb-3">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-primary">
              Section 15
            </span>
            <span className="text-muted-foreground">/</span>
            <span className="text-xs text-muted-foreground">Hands-On Practice</span>
          </div>
          <h2 className="text-2xl font-bold tracking-tight text-foreground">
            Guided Practice Challenge
          </h2>
        </div>

        {lessonData.exercise && (
          <div className="rounded-2xl border border-primary/30 bg-card p-6 shadow-sm space-y-4">
            <RevealNotice message={secrets.noticeFor(exercisePath)} />
            <div className="flex items-center justify-between border-b border-border/60 pb-3">
              <span className="text-xs font-bold uppercase tracking-wider text-primary flex items-center gap-1.5">
                <Terminal className="size-4" /> Official Lesson Challenge
              </span>
              {secrets.get<string>(`${exercisePath}.expectedOutput`) !== undefined && (
              <span className="text-xs font-medium text-muted-foreground">
                Target Output: <code className="font-mono text-foreground font-bold">{secrets.get<string>(`${exercisePath}.expectedOutput`)}</code>
              </span>
              )}
            </div>

            <div
              className="text-xs leading-relaxed text-muted-foreground prose-lesson"
              dangerouslySetInnerHTML={{ __html: lessonData.exercise.prompt }}
            />

            <div className="mt-2">
              <CodeCard
                code={lessonData.exercise.starter}
                expectedOutput={secrets.get<string>(`${exercisePath}.expectedOutput`)}
                runnable={true}
                lessonId={lesson.id}
                caption="Write your functional pipeline in the interactive editor."
              />
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                onClick={async () => {
                  if (!revealedHints[99] && !(await secrets.reveal(`${exercisePath}.hints`))) return;
                  setRevealedHints((prev) => ({ ...prev, [99]: !prev[99] }));
                }}
                className={`flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-xs font-semibold text-muted-foreground hover:bg-muted hover:text-foreground transition-all ${focusRing}`}
              >
                <Lightbulb className="size-3.5 text-amber-500" />
                {revealedHints[99] ? "Hide Hints" : "View Hints"}
              </button>

              <button
                type="button"
                onClick={async () => {
                  if (!revealedSolutions[99] && !(await secrets.reveal(`${exercisePath}.solution`, `${exercisePath}.expectedOutput`))) return;
                  setRevealedSolutions((prev) => ({
                    ...prev,
                    [99]: !prev[99],
                  }));
                }}
                className={`flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-xs font-semibold text-muted-foreground hover:bg-muted hover:text-foreground transition-all ${focusRing}`}
              >
                {revealedSolutions[99] ? (
                  <EyeOff className="size-3.5 text-red-500" />
                ) : (
                  <Eye className="size-3.5 text-emerald-500" />
                )}
                {revealedSolutions[99] ? "Hide Solution" : "Reveal Solution"}
              </button>
            </div>

            {revealedHints[99] && (
              <div className="rounded-xl border border-amber-500/20 bg-amber-500/5 p-4 text-xs space-y-1 text-muted-foreground">
                <span className="font-bold text-amber-600 dark:text-amber-400">Hints:</span>
                <ul className="list-disc pl-4 space-y-1">
                  {(secrets.get<string[]>(`${exercisePath}.hints`) ?? []).map((hint, hIdx) => (
                    <li key={hIdx}>{hint}</li>
                  ))}
                </ul>
              </div>
            )}

            {revealedSolutions[99] && (
              <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-4 space-y-2">
                <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400">
                  Model Solution:
                </span>
                <div className="font-mono text-xs text-foreground bg-background p-3 rounded-lg border border-border">
                  <pre className="whitespace-pre-wrap">{secrets.get<string>(`${exercisePath}.solution`)}</pre>
                </div>
              </div>
            )}
          </div>
        )}
      </section>

      {/* 16. PERFORMANCE BENCHMARKS & BIG-O COMPLEXITY */}
      <section id="performance-memory" className="space-y-6">
        <div className="border-b border-border pb-3">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-primary">
              Section 16
            </span>
            <span className="text-muted-foreground">/</span>
            <span className="text-xs text-muted-foreground">Complexity Engineering</span>
          </div>
          <h2 className="text-2xl font-bold tracking-tight text-foreground flex items-center gap-2">
            <Cpu className="size-6 text-primary" />
            Performance &amp; Big-O Complexity
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <div className="rounded-xl border border-border bg-card p-4 space-y-1.5">
            <span className="text-xs font-bold uppercase tracking-wider text-primary">map() / filter() Time</span>
            <div className="font-mono text-lg font-bold text-foreground">O(N)</div>
            <p className="text-xs text-muted-foreground">
              Single-pass linear traversal. Elements are evaluated on-demand as consumed by downstream consumers.
            </p>
          </div>

          <div className="rounded-xl border border-border bg-card p-4 space-y-1.5">
            <span className="text-xs font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
              map() / filter() Space
            </span>
            <div className="font-mono text-lg font-bold text-foreground">O(1)</div>
            <p className="text-xs text-muted-foreground">
              Fixed iterator memory overhead. Intermediate stream elements are never accumulated in memory.
            </p>
          </div>

          <div className="rounded-xl border border-border bg-card p-4 space-y-1.5">
            <span className="text-xs font-bold uppercase tracking-wider text-purple-600 dark:text-purple-400">
              functools.reduce() Space
            </span>
            <div className="font-mono text-lg font-bold text-foreground">O(1) Iterative</div>
            <p className="text-xs text-muted-foreground">
              Unlike recursive folds which risk Python recursion limit crashes, reduce() runs in an iterative C loop.
            </p>
          </div>
        </div>
      </section>

      {/* 17. KEY TAKEAWAYS, CHEATSHEET & NEXT LESSON BRIDGE */}
      <section
        id="takeaways-cheatsheet"
        className="rounded-2xl border border-border bg-gradient-to-br from-card via-card to-card/60 p-6 md:p-8 shadow-sm space-y-6"
      >
        <div className="border-b border-border pb-3">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-primary">
              Section 17
            </span>
            <span className="text-muted-foreground">/</span>
            <span className="text-xs text-muted-foreground">Summary &amp; Forward Path</span>
          </div>
          <h2 className="text-2xl font-bold tracking-tight text-foreground flex items-center gap-2">
            <FileText className="size-6 text-primary" />
            Key Takeaways &amp; Architectural Cheatsheet
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {lessonData.keyTakeaways.map((takeaway, idx) => (
            <div
              key={idx}
              className="flex items-start gap-2.5 rounded-xl border border-border/80 bg-background/50 p-3.5 text-xs text-muted-foreground"
            >
              <CheckCircle2 className="size-4 shrink-0 text-emerald-500 mt-0.5" />
              <span>{takeaway}</span>
            </div>
          ))}
        </div>

        {/* FORWARD LESSON BRIDGE */}
        <div className="mt-8 rounded-xl border border-primary/30 bg-primary/5 p-5 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="space-y-1 text-center sm:text-left">
            <span className="text-xs font-bold uppercase tracking-wider text-primary">
              Up Next in Module 06
            </span>
            <h3 className="text-base font-bold text-foreground">
              Lesson 03: Modules, Packages, and Namespaces
            </h3>
            <p className="text-xs text-muted-foreground">
              Master Python&apos;s module import resolution, __init__.py package structuring, and namespace isolation.
            </p>
          </div>
          <Link
            href="/lesson/modules-packages"
            className={`flex items-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-xs font-bold text-primary-foreground shadow-sm hover:bg-primary/90 transition-all shrink-0 ${focusRing}`}
          >
            <span>Continue to Modules &amp; Packages</span>
            <ArrowRight className="size-4" />
          </Link>
        </div>
      </section>
    </div>
  );
}
