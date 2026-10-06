"use client";

/* eslint-disable @typescript-eslint/no-explicit-any */
import Link from "next/link";
import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Clock,
  Terminal,
  CheckCircle2,
  AlertTriangle,
  Server,
  Bug,
  Lightbulb,
  Sparkles,
  ListChecks,
  Eye,
  EyeOff,
  Cpu,
  FileText,
  Workflow,
  ArrowRight,
  Sparkle,
  Sliders,
} from "lucide-react";
import { CodeCard } from "@/components/code";
import type { LessonSummary } from "@/lib/assessment-contract";
import lessonData from "@/content/lessons-public/decorators.json";
import { parseTierHeading } from "@/lib/level-tiers";
import { useLessonSecrets } from "./use-lesson-secrets";
import { focusRing, RevealNotice } from "./shared";

const NAV_ITEMS = [
  { id: "foundations", label: "01 / Foundations" },
  { id: "core-concept", label: "02 / Closure & @ Sugar" },
  { id: "generic-wrappers", label: "03 / *args & **kwargs" },
  { id: "metadata-wraps", label: "04 / functools.wraps" },
  { id: "decorator-stacking", label: "05 / Stacking Order" },
  { id: "stack-visualizer", label: "06 / Stack Visualizer" },
  { id: "decorator-factories", label: "07 / 3-Tier Factories" },
  { id: "factory-sandbox", label: "08 / Factory Sandbox" },
  { id: "class-decorators", label: "09 / Class Decorators" },
  { id: "callable-builtin", label: "10 / callable() Check" },
  { id: "code-walkthroughs", label: "11 / Tiered Walkthroughs" },
  { id: "pitfalls-antipatterns", label: "12 / Common Pitfalls" },
  { id: "real-world", label: "13 / Production Patterns" },
  { id: "quiz-booster", label: "14 / Quiz Booster" },
  { id: "guided-exercises", label: "15 / Guided Labs" },
  { id: "performance-memory", label: "16 / Performance & Overhead" },
  { id: "takeaways-cheatsheet", label: "17 / Cheatsheet & Next" },
];

export function DecoratorsView({ lesson, signedIn = false }: { lesson: LessonSummary; signedIn?: boolean }) {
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

  // Section 06 Stacking Visualizer state
  const [enableLogger, setEnableLogger] = useState<boolean>(true);
  const [enableTimer, setEnableTimer] = useState<boolean>(true);
  const [enableBold, setEnableBold] = useState<boolean>(false);
  const [stackOrderTop, setStackOrderTop] = useState<"logger" | "timer">("logger");

  // Section 08 Factory Sandbox state
  const [repeatCount, setRepeatCount] = useState<number>(3);
  const [tagPrefix, setTagPrefix] = useState<string>("AUDIT");

  // Quiz Booster state
  const quizList: any[] = (lessonData as any).quiz || [];
  // Hints, solutions, expected output and quiz answers are not in the public JSON; they come from revealLessonSecret.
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

  const exerciseHints = secrets.get<string[]>(`${exercisePath}.hints`) ?? [];
  const exerciseSolution = secrets.get<string>(`${exercisePath}.solution`);
  const exerciseExpected = secrets.get<string>(`${exercisePath}.expectedOutput`);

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

  return (
    <div className="space-y-12">
      {/* 01. HERO & METADATA */}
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
                Lesson 04
              </span>
              <span className="rounded-md bg-purple-500/10 px-2.5 py-1 text-xs font-semibold text-purple-600 dark:text-purple-400">
                {(lessonData as any).difficulty || "Intermediate / Advanced"}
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
              <Sparkle className="size-4 text-emerald-500" />
              17 Deep Sections
            </span>
          </div>
        </div>

        <p className="mt-4 text-base leading-relaxed text-muted-foreground md:text-lg">
          {lessonData.description}
        </p>

        {/* PREREQUISITES & OBJECTIVES */}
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

      {/* 02. CLOSURES & THE @ SYNTAX DESUGARING */}
      <section id="core-concept" className="space-y-6">
        <div className="border-b border-border pb-3">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-primary">
              Section 02
            </span>
            <span className="text-muted-foreground">/</span>
            <span className="text-xs text-muted-foreground">Foundations</span>
          </div>
          <h2 className="text-2xl font-bold tracking-tight text-foreground">
            First-Class Functions, Closures, and the @ Syntax Desugaring
          </h2>
        </div>

        <div className="prose-lesson text-muted-foreground">
          <p>
            In Python, functions are first-class citizens: they can be passed as arguments, assigned to variables,
            and returned from other functions. A <strong className="text-foreground">closure</strong> is an inner
            function that retains access to variables from its enclosing lexical scope even after the outer function has finished executing.
          </p>
        </div>

        <div className="rounded-xl border border-primary/20 bg-primary/5 p-4 font-mono text-xs text-foreground">
          <span className="text-muted-foreground font-sans text-[11px] uppercase font-bold tracking-wider">
            Syntactic Equivalence:
          </span>
          <div className="mt-2 grid grid-cols-1 gap-3 md:grid-cols-2">
            <div className="rounded-lg bg-background p-3 border border-border">
              <span className="text-muted-foreground font-sans text-[10px]"># Sugar Syntax:</span>
              <div className="text-primary font-bold">@announce</div>
              <div>def task(): pass</div>
            </div>
            <div className="rounded-lg bg-background p-3 border border-border">
              <span className="text-muted-foreground font-sans text-[10px]"># Exact Desugared Equivalent:</span>
              <div>def task(): pass</div>
              <div className="text-emerald-600 dark:text-emerald-400 font-bold">task = announce(task)</div>
            </div>
          </div>
        </div>

        <div className="mt-4">
          <CodeCard
            code={`def announce(func):\n    def wrapper():\n        print(">> [PRE] Execution started")\n        result = func()\n        print(">> [POST] Execution completed")\n        return result\n    return wrapper\n\n@announce\ndef execute_task():\n    print("Processing batch records...")\n    return "SUCCESS"\n\nstatus = execute_task()\nprint("Final status:", status)`}
            expectedOutput=">> [PRE] Execution started&#10;Processing batch records...&#10;>> [POST] Execution completed&#10;Final status: SUCCESS"
            runnable={true}
            lessonId={lesson.id}
          />
        </div>
      </section>

      {/* 03. GENERIC WRAPPERS WITH *ARGS & **KWARGS */}
      <section id="generic-wrappers" className="space-y-6">
        <div className="border-b border-border pb-3">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-primary">
              Section 03
            </span>
            <span className="text-muted-foreground">/</span>
            <span className="text-xs text-muted-foreground">Universal Signatures</span>
          </div>
          <h2 className="text-2xl font-bold tracking-tight text-foreground">
            Signature-Agnostic Wrappers with *args and **kwargs
          </h2>
        </div>

        <div className="prose-lesson text-muted-foreground">
          <p>
            Real-world decorators must wrap any function regardless of its positional and keyword parameters.
            Always define the inner wrapper as <code className="text-primary font-mono font-semibold">def wrapper(*args, **kwargs):</code>,
            forward those arguments when calling <code className="font-mono">func(*args, **kwargs)</code>, and explicitly
            return the computed result.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <div className="rounded-xl border border-border bg-card p-4 space-y-1">
            <div className="text-xs font-bold text-primary font-mono">*args</div>
            <p className="text-xs text-muted-foreground">
              Captures all arbitrary positional arguments into a tuple, forwarding them positionally to the target.
            </p>
          </div>
          <div className="rounded-xl border border-border bg-card p-4 space-y-1">
            <div className="text-xs font-bold text-primary font-mono">**kwargs</div>
            <p className="text-xs text-muted-foreground">
              Captures all arbitrary keyword arguments into a dictionary, forwarding them unpacked to the target.
            </p>
          </div>
          <div className="rounded-xl border border-border bg-card p-4 space-y-1">
            <div className="text-xs font-bold text-emerald-500 font-mono">return result</div>
            <p className="text-xs text-muted-foreground">
              Never swallow the return value! Always store and return what <code>func()</code> produces.
            </p>
          </div>
        </div>
      </section>

      {/* 04. METADATA PRESERVATION WITH FUNCTOOLS.WRAPS */}
      <section id="metadata-wraps" className="space-y-6">
        <div className="border-b border-border pb-3">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-primary">
              Section 04
            </span>
            <span className="text-muted-foreground">/</span>
            <span className="text-xs text-muted-foreground">Introspection Safety</span>
          </div>
          <h2 className="text-2xl font-bold tracking-tight text-foreground">
            Preserving Function Identity with functools.wraps
          </h2>
        </div>

        <div className="prose-lesson text-muted-foreground">
          <p>
            When a function is wrapped, the variable name now points to the inner <code>wrapper</code> function.
            Without intervention, critical introspection attributes (like <code>__name__</code> and <code>__doc__</code>)
            are wiped out, breaking Sphinx doc generators, unit test runners, and IDE autocompletion.
          </p>
        </div>

        <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-4 text-xs text-muted-foreground space-y-1">
          <div className="flex items-center gap-1.5 font-bold text-emerald-600 dark:text-emerald-400 text-sm">
            <CheckCircle2 className="size-4" /> The @functools.wraps Fix:
          </div>
          <p>
            Placing <code>@functools.wraps(func)</code> above the inner wrapper copies <code>__name__</code>, <code>__doc__</code>,
            <code>__module__</code>, and <code>__annotations__</code>, while also attaching a <code>__wrapped__</code> attribute
            that allows programmatic retrieval of the original function for unit testing!
          </p>
        </div>

        <div className="mt-4">
          <CodeCard
            code={`import functools\n\ndef logger(func):\n    @functools.wraps(func)\n    def wrapper(*args, **kwargs):\n        print(f"[LOG] Calling {func.__name__} with args={args}, kwargs={kwargs}")\n        result = func(*args, **kwargs)\n        print(f"[LOG] {func.__name__} returned {result}")\n        return result\n    return wrapper\n\n@logger\ndef calculate_discount(price: float, discount_pct: float = 0.1) -> float:\n    """Compute discounted price rounded to 2 decimals."""\n    return round(price * (1.0 - discount_pct), 2)\n\nfinal_price = calculate_discount(100.0, discount_pct=0.15)\nprint("Final price:", final_price)\nprint("Function name preserved:", calculate_discount.__name__)\nprint("Docstring preserved:", calculate_discount.__doc__)\nprint("Original unwrapped function exists:", hasattr(calculate_discount, '__wrapped__'))`}
            expectedOutput="[LOG] Calling calculate_discount with args=(100.0,), kwargs={'discount_pct': 0.15}&#10;[LOG] calculate_discount returned 85.0&#10;Final price: 85.0&#10;Function name preserved: calculate_discount&#10;Docstring preserved: Compute discounted price rounded to 2 decimals.&#10;Original unwrapped function exists: True"
            runnable={true}
            lessonId={lesson.id}
          />
        </div>
      </section>

      {/* 05. DECORATOR STACKING ORDER */}
      <section id="decorator-stacking" className="space-y-6">
        <div className="border-b border-border pb-3">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-primary">
              Section 05
            </span>
            <span className="text-muted-foreground">/</span>
            <span className="text-xs text-muted-foreground">Pipeline Execution</span>
          </div>
          <h2 className="text-2xl font-bold tracking-tight text-foreground">
            Decorator Stacking: Definition-Time vs Call-Time Order
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          <div className="rounded-xl border border-blue-500/20 bg-blue-500/5 p-4 space-y-2">
            <span className="text-xs font-bold text-blue-600 dark:text-blue-400 uppercase tracking-wider">
              1. Definition Phase (Bottom-Up)
            </span>
            <p className="text-xs text-muted-foreground">
              Decorators are applied from the inside out:
              <br />
              <code className="text-foreground font-mono font-bold">compute = dec1(dec2(compute))</code>
              <br />
              <code>dec2</code> wraps the core target first, then <code>dec1</code> wraps <code>dec2</code>.
            </p>
          </div>

          <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-4 space-y-2">
            <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider">
              2. Call Phase (Top-Down)
            </span>
            <p className="text-xs text-muted-foreground">
              When <code>compute()</code> is invoked:
              <br />
              <code>dec1</code> runs first, calls <code>dec2</code>, which runs and calls the core function.
              Return values bubble back up in reverse!
            </p>
          </div>
        </div>

        <div className="mt-4">
          <CodeCard
            code={`import functools\n\ndef make_bold(func):\n    @functools.wraps(func)\n    def wrapper(*args, **kwargs):\n        return f"<b>{func(*args, **kwargs)}</b>"\n    return wrapper\n\ndef make_italic(func):\n    @functools.wraps(func)\n    def wrapper(*args, **kwargs):\n        return f"<i>{func(*args, **kwargs)}</i>"\n    return wrapper\n\n@make_bold\n@make_italic\ndef format_message(msg: str) -> str:\n    return msg\n\nprint(format_message("System Operational"))`}
            expectedOutput="<b><i>System Operational</i></b>"
            runnable={true}
            lessonId={lesson.id}
          />
        </div>
      </section>

      {/* 06. INTERACTIVE STACKING VISUALIZER */}
      <section
        id="stack-visualizer"
        className="rounded-2xl border border-primary/30 bg-primary/[0.02] p-6 shadow-sm space-y-6"
      >
        <div className="border-b border-border pb-3">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-primary">
              Section 06
            </span>
            <span className="text-muted-foreground">/</span>
            <span className="text-xs text-muted-foreground">Interactive Simulator</span>
          </div>
          <h2 className="text-2xl font-bold tracking-tight text-foreground flex items-center gap-2">
            <Workflow className="size-6 text-primary" />
            Interactive Decorator Stacking Call-Stack Visualizer
          </h2>
          <p className="text-xs text-muted-foreground mt-1">
            Toggle and reorder decorators to inspect the exact nested execution layers and output string wrapping.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          {/* CONTROLS */}
          <div className="space-y-4">
            <span className="text-xs font-bold text-foreground">Configure Decorator Stack:</span>
            <div className="space-y-2">
              <label className="flex items-center gap-2 text-xs text-foreground cursor-pointer">
                <input
                  type="checkbox"
                  checked={enableLogger}
                  onChange={(e) => setEnableLogger(e.target.checked)}
                  className="rounded text-primary"
                />
                <span>Include @logger (prints entry/exit markers)</span>
              </label>

              <label className="flex items-center gap-2 text-xs text-foreground cursor-pointer">
                <input
                  type="checkbox"
                  checked={enableTimer}
                  onChange={(e) => setEnableTimer(e.target.checked)}
                  className="rounded text-primary"
                />
                <span>Include @timer (measures execution elapsed)</span>
              </label>

              <label className="flex items-center gap-2 text-xs text-foreground cursor-pointer">
                <input
                  type="checkbox"
                  checked={enableBold}
                  onChange={(e) => setEnableBold(e.target.checked)}
                  className="rounded text-primary"
                />
                <span>Include @bold_html (wraps in &lt;b&gt;...&lt;/b&gt;)</span>
              </label>
            </div>

            <div className="pt-2">
              <span className="text-xs font-bold text-foreground">Top-Level Decorator:</span>
              <div className="mt-1 flex gap-2">
                <button
                  type="button"
                  onClick={() => setStackOrderTop("logger")}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-semibold ${
                    stackOrderTop === "logger"
                      ? "bg-primary text-primary-foreground"
                      : "bg-card text-muted-foreground hover:bg-muted"
                  } ${focusRing}`}
                >
                  @logger outer
                </button>
                <button
                  type="button"
                  onClick={() => setStackOrderTop("timer")}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-semibold ${
                    stackOrderTop === "timer"
                      ? "bg-primary text-primary-foreground"
                      : "bg-card text-muted-foreground hover:bg-muted"
                  } ${focusRing}`}
                >
                  @timer outer
                </button>
              </div>
            </div>
          </div>

          {/* VISUAL LAYERS */}
          <div className="rounded-xl border border-border bg-card p-4 space-y-2">
            <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
              Call Frame Propagation (Top to Bottom):
            </span>

            <div className="space-y-1.5 font-mono text-xs">
              <div className="rounded-lg border border-primary/40 bg-primary/10 p-2 text-primary">
                1. Call invoked: {stackOrderTop === "logger" ? "@logger wrapper" : "@timer wrapper"} begins
              </div>

              <div className="rounded-lg border border-purple-500/40 bg-purple-500/10 p-2 text-purple-600 dark:text-purple-400 pl-4">
                2. Calls next wrapper: {stackOrderTop === "logger" ? "@timer wrapper" : "@logger wrapper"} begins
              </div>

              {enableBold && (
                <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-2 text-amber-600 dark:text-amber-400 pl-6">
                  3. Calls @bold_html wrapper
                </div>
              )}

              <div className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 p-2 text-emerald-600 dark:text-emerald-400 pl-8 font-bold">
                {enableBold ? "4" : "3"}. Core Target Function: calculate_total() executes
              </div>

              <div className="rounded-lg border border-border bg-muted/60 p-2 text-[11px] text-muted-foreground pl-4">
                ↺ Return values propagate back up the stack in reverse order
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 07. PARAMETERIZED DECORATOR FACTORIES */}
      <section id="decorator-factories" className="space-y-6">
        <div className="border-b border-border pb-3">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-primary">
              Section 07
            </span>
            <span className="text-muted-foreground">/</span>
            <span className="text-xs text-muted-foreground">Advanced Pattern</span>
          </div>
          <h2 className="text-2xl font-bold tracking-tight text-foreground">
            Parameterized Decorators (The 3-Tier Factory Architecture)
          </h2>
        </div>

        <div className="prose-lesson text-muted-foreground">
          <p>
            When a decorator needs configuration arguments (e.g. <code>@repeat(num_times=3)</code>),
            the standard two-layer decorator signature cannot accept them. You must construct a{" "}
            <strong className="text-foreground">decorator factory</strong> consisting of three nested closures.
          </p>
        </div>

        {/* 3-TIER ARCHITECTURE CARDS */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <div className="rounded-xl border border-primary/40 bg-primary/5 p-4 space-y-1">
            <div className="text-xs font-bold text-primary font-mono">Tier 1: Factory(config)</div>
            <p className="text-xs text-muted-foreground">
              Accepts custom parameters (e.g. <code>repeat(3)</code>) and returns the actual decorator callable.
            </p>
          </div>
          <div className="rounded-xl border border-purple-500/40 bg-purple-500/5 p-4 space-y-1">
            <div className="text-xs font-bold text-purple-600 dark:text-purple-400 font-mono">Tier 2: Decorator(func)</div>
            <p className="text-xs text-muted-foreground">
              Receives the target function to decorate, applying <code>@functools.wraps(func)</code>.
            </p>
          </div>
          <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/5 p-4 space-y-1">
            <div className="text-xs font-bold text-emerald-600 dark:text-emerald-400 font-mono">Tier 3: Wrapper(*args)</div>
            <p className="text-xs text-muted-foreground">
              Intercepts calls at runtime, using both <code>config</code> and <code>func</code> from outer closure scopes.
            </p>
          </div>
        </div>

        <div className="mt-4">
          <CodeCard
            code={`import functools\n\ndef repeat(num_times: int):\n    """Decorator factory that repeats function execution N times."""\n    def decorator(func):\n        @functools.wraps(func)\n        def wrapper(*args, **kwargs):\n            results = [func(*args, **kwargs) for _ in range(num_times)]\n            return results\n        return wrapper\n    return decorator\n\n@repeat(num_times=3)\ndef roll_dice():\n    import random\n    return random.randint(1, 6)\n\nimport random; random.seed(42)\nprint("Repeated roll results:", roll_dice())`}
            expectedOutput="Repeated roll results: [2, 1, 3]"
            runnable={true}
            lessonId={lesson.id}
          />
        </div>
      </section>

      {/* 08. INTERACTIVE FACTORY SANDBOX */}
      <section
        id="factory-sandbox"
        className="rounded-2xl border border-border bg-card p-6 shadow-sm space-y-6"
      >
        <div className="border-b border-border pb-3">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-primary">
              Section 08
            </span>
            <span className="text-muted-foreground">/</span>
            <span className="text-xs text-muted-foreground">Interactive Sandbox</span>
          </div>
          <h2 className="text-2xl font-bold tracking-tight text-foreground flex items-center gap-2">
            <Sliders className="size-6 text-primary" />
            Configurable Decorator Factory Sandbox
          </h2>
          <p className="text-xs text-muted-foreground mt-1">
            Modify factory arguments dynamically to observe how configuration propagates through closures into output logs.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          <div className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-foreground">
                1. Repeat Multiplier (num_times): {repeatCount}
              </label>
              <input
                type="range"
                min={1}
                max={5}
                value={repeatCount}
                onChange={(e) => setRepeatCount(parseInt(e.target.value))}
                className="w-full cursor-pointer accent-primary"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-foreground">
                2. Audit Prefix Tag:
              </label>
              <input
                type="text"
                value={tagPrefix}
                onChange={(e) => setTagPrefix(e.target.value)}
                className={`w-full rounded-lg border border-border bg-card px-3 py-2 text-xs font-mono text-foreground ${focusRing}`}
                placeholder="AUDIT"
              />
            </div>
          </div>

          <div className="rounded-xl border border-border bg-muted/40 p-4 font-mono text-xs space-y-2">
            <div className="text-muted-foreground font-sans text-[11px] font-bold">Generated Decorator Invocation:</div>
            <div className="text-primary font-bold">
              @audit_log(tag=&quot;{tagPrefix}&quot;, times={repeatCount})
            </div>
            <div>def process_event(event_id): ...</div>
            <div className="border-t border-border pt-2 text-[11px] text-emerald-600 dark:text-emerald-400 space-y-0.5">
              {Array.from({ length: repeatCount }).map((_, i) => (
                <div key={i}>[{tagPrefix}] Run #{i + 1}: Event #9921 recorded.</div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 09. CLASS-BASED DECORATORS */}
      <section id="class-decorators" className="space-y-6">
        <div className="border-b border-border pb-3">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-primary">
              Section 09
            </span>
            <span className="text-muted-foreground">/</span>
            <span className="text-xs text-muted-foreground">Stateful Wrapping</span>
          </div>
          <h2 className="text-2xl font-bold tracking-tight text-foreground">
            Class-Based Decorators &amp; State Management
          </h2>
        </div>

        <div className="prose-lesson text-muted-foreground">
          <p>
            When a decorator needs to maintain internal state across multiple calls (such as hit counts, caches, or circuit breakers),
            writing a Python class implementing the <code className="text-primary font-mono font-semibold">__call__</code> dunder method
            is cleaner and more object-oriented than function closures.
          </p>
        </div>

        <div className="mt-4">
          <CodeCard
            code={`import functools\n\nclass CallCounter:\n    def __init__(self, func):\n        functools.update_wrapper(self, func)\n        self.func = func\n        self.call_count = 0\n\n    def __call__(self, *args, **kwargs):\n        self.call_count += 1\n        print(f"[METRICS] {self.func.__name__} invocation #{self.call_count}")\n        return self.func(*args, **kwargs)\n\n@CallCounter\ndef process_transaction(amount: float):\n    return f"Processed $\${amount:.2f}"\n\nprint(process_transaction(45.0))\nprint(process_transaction(99.5))\nprint("Total tracked calls:", process_transaction.call_count)`}
            expectedOutput="[METRICS] process_transaction invocation #1&#10;Processed $45.00&#10;[METRICS] process_transaction invocation #2&#10;Processed $99.50&#10;Total tracked calls: 2"
            runnable={true}
            lessonId={lesson.id}
          />
        </div>
      </section>

      {/* 10. CALLABLE BUILT-IN & PROTOCOL */}
      <section id="callable-builtin" className="space-y-6">
        <div className="border-b border-border pb-3">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-primary">
              Section 10
            </span>
            <span className="text-muted-foreground">/</span>
            <span className="text-xs text-muted-foreground">Callable Protocol</span>
          </div>
          <h2 className="text-2xl font-bold tracking-tight text-foreground">
            The callable() Built-In &amp; Type Verification
          </h2>
        </div>

        <div className="prose-lesson text-muted-foreground">
          <p>
            The built-in <code className="text-primary font-mono font-semibold">callable(object)</code> returns <code>True</code> if
            the object supports the call syntax <code>()</code>. This includes functions, lambdas, classes, and class instances defining <code>__call__</code>.
          </p>
        </div>

        <div className="mt-4">
          <CodeCard
            code={`class Action:\n    def __call__(self):\n        return "Action performed"\n\nitem1 = lambda x: x * 2\nitem2 = Action()\nitem3 = [1, 2, 3]\n\nprint("Is lambda callable?", callable(item1))\nprint("Is Action instance callable?", callable(item2))\nprint("Is list callable?", callable(item3))`}
            expectedOutput="Is lambda callable? True&#10;Is Action instance callable? True&#10;Is list callable? False"
            runnable={true}
            lessonId={lesson.id}
          />
        </div>
      </section>

      {/* 11. TIERED CODE WALKTHROUGHS */}
      <section id="code-walkthroughs" className="space-y-6">
        <div className="border-b border-border pb-3">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-primary">
              Section 11
            </span>
            <span className="text-muted-foreground">/</span>
            <span className="text-xs text-muted-foreground">Graduated Examples</span>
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

      {/* 12. PITFALLS & DEFENSIVE ENGINEERING */}
      <section id="pitfalls-antipatterns" className="space-y-6">
        <div className="border-b border-border pb-3">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-primary">
              Section 12
            </span>
            <span className="text-muted-foreground">/</span>
            <span className="text-xs text-muted-foreground">Defensive Architecture</span>
          </div>
          <h2 className="text-2xl font-bold tracking-tight text-foreground">
            Common Traps &amp; Decorator Anti-Patterns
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
                      <strong>Expected:</strong> {pitfall.error_behavior || "Safe predictable decorator"}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 13. REAL-WORLD PRODUCTION PATTERNS */}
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
            const quizExplain = secrets.get<string>(`${quizPath}.${qIdx}.explain`);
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
                    {quizExplain}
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
            <div className="flex items-center justify-between border-b border-border/60 pb-3">
              <span className="text-xs font-bold uppercase tracking-wider text-primary flex items-center gap-1.5">
                <Terminal className="size-4" /> Official Lesson Challenge
              </span>
              <span className="text-xs font-medium text-muted-foreground">
                Target Output: <code className="font-mono text-foreground font-bold">{exerciseExpected}</code>
              </span>
            </div>

            <div
              className="text-xs leading-relaxed text-muted-foreground prose-lesson"
              dangerouslySetInnerHTML={{ __html: lessonData.exercise.prompt }}
            />

            <div className="mt-2">
              <CodeCard
                code={lessonData.exercise.starter}
                expectedOutput={exerciseExpected}
                runnable={true}
                lessonId={lesson.id}
                caption="Write your uppercase_result decorator in the interactive editor."
              />
            </div>

            <RevealNotice message={secrets.noticeFor(exercisePath)} />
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
                  setRevealedSolutions((prev) => ({ ...prev, [99]: !prev[99] }));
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
                  {exerciseHints.map((hint, hIdx) => (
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
                  <pre className="whitespace-pre-wrap">{exerciseSolution}</pre>
                </div>
              </div>
            )}
          </div>
        )}
      </section>

      {/* 16. PERFORMANCE BENCHMARKS & CALL OVERHEAD */}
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
            Decorator Overhead &amp; Stack Depth
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <div className="rounded-xl border border-border bg-card p-4 space-y-1.5">
            <span className="text-xs font-bold uppercase tracking-wider text-primary">Call Frame Cost</span>
            <div className="font-mono text-lg font-bold text-foreground">+1 Frame / Dec</div>
            <p className="text-xs text-muted-foreground">
              Each decorator adds exactly one Python call frame to the call stack during execution.
            </p>
          </div>

          <div className="rounded-xl border border-border bg-card p-4 space-y-1.5">
            <span className="text-xs font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
              Definition Overhead
            </span>
            <div className="font-mono text-lg font-bold text-foreground">O(1) Once</div>
            <p className="text-xs text-muted-foreground">
              The wrapper function is instantiated only once when the module loads, not on every function call.
            </p>
          </div>

          <div className="rounded-xl border border-border bg-card p-4 space-y-1.5">
            <span className="text-xs font-bold uppercase tracking-wider text-purple-600 dark:text-purple-400">
              LRU Cache Optimization
            </span>
            <div className="font-mono text-lg font-bold text-foreground">O(1) Lookup</div>
            <p className="text-xs text-muted-foreground">
              <code>@functools.lru_cache</code> turns exponential recursive algorithms into instant hash lookups.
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

        {/* FORWARD LESSON BRIDGE TO CAPSTONE */}
        <div className="mt-8 rounded-xl border border-primary/30 bg-primary/5 p-5 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="space-y-1 text-center sm:text-left">
            <span className="text-xs font-bold uppercase tracking-wider text-primary">
              Up Next: Module 06 Capstone
            </span>
            <h3 className="text-base font-bold text-foreground">
              Lesson 05: Generators, Iterators &amp; Yield Expressions
            </h3>
            <p className="text-xs text-muted-foreground">
              Master the Python iterator protocol (__iter__, __next__), infinite streams, and memory-efficient streaming pipelines.
            </p>
          </div>
          <Link
            href="/lesson/generator-expressions"
            className={`flex items-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-xs font-bold text-primary-foreground shadow-sm hover:bg-primary/90 transition-all shrink-0 ${focusRing}`}
          >
            <span>Continue to Capstone</span>
            <ArrowRight className="size-4" />
          </Link>
        </div>
      </section>
    </div>
  );
}
