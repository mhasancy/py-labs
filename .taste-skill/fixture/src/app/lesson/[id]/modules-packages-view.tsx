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
  Boxes,
  FileText,
  Workflow,
  ArrowRight,
  FolderTree,
  FileCode,
  Folder,
  Search,
} from "lucide-react";
import { CodeCard } from "@/components/code";
import type { LessonSummary } from "@/lib/assessment-contract";
import lessonData from "@/content/lessons-public/modules-packages.json";
import { parseTierHeading } from "@/lib/level-tiers";
import { useLessonSecrets } from "./use-lesson-secrets";
import { focusRing, RevealNotice } from "./shared";

const NAV_ITEMS = [
  { id: "foundations", label: "01 / Foundations" },
  { id: "import-machinery", label: "02 / Import Machinery" },
  { id: "import-varieties", label: "03 / Import Styles" },
  { id: "introspection", label: "04 / dir(), vars(), help()" },
  { id: "stdlib-tour", label: "05 / math & random" },
  { id: "import-lab", label: "06 / Namespace Lab" },
  { id: "package-tree", label: "07 / Package Hierarchy" },
  { id: "export-control", label: "08 / __all__ API Control" },
  { id: "name-main-guard", label: "09 / __name__ == '__main__'" },
  { id: "circular-imports", label: "10 / Circular Imports" },
  { id: "code-walkthroughs", label: "11 / Tiered Walkthroughs" },
  { id: "pitfalls-antipatterns", label: "12 / Common Pitfalls" },
  { id: "enterprise-packaging", label: "13 / Production Architecture" },
  { id: "real-world", label: "14 / Real-World Patterns" },
  { id: "quiz-booster", label: "15 / Quiz Booster" },
  { id: "guided-exercises", label: "16 / Guided Labs" },
  { id: "takeaways-cheatsheet", label: "17 / Cheatsheet & Next" },
];

export function ModulesPackagesView({ lesson, signedIn = false }: { lesson: LessonSummary; signedIn?: boolean }) {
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

  // Section 06 Namespace Lab state
  const [importStyle, setImportStyle] = useState<"direct" | "specific" | "alias" | "wildcard">("direct");

  // Section 07 Package Tree Explorer state
  const [selectedFile, setSelectedFile] = useState<"init" | "core" | "models" | "utils">("init");

  // Section 09 Execution Guard Simulator state
  const [executionMode, setExecutionMode] = useState<"direct" | "imported">("direct");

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
                Lesson 03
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
              <FolderTree className="size-4 text-emerald-500" />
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

      {/* 02. IMPORT MACHINERY & SYS.MODULES */}
      <section id="import-machinery" className="space-y-6">
        <div className="border-b border-border pb-3">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-primary">
              Section 02
            </span>
            <span className="text-muted-foreground">/</span>
            <span className="text-xs text-muted-foreground">Runtime Mechanics</span>
          </div>
          <h2 className="text-2xl font-bold tracking-tight text-foreground">
            Module Architecture &amp; The Python Import Machinery
          </h2>
        </div>

        <div className="prose-lesson text-muted-foreground">
          <p>
            In Python, every single <code>.py</code> source file is an independent <strong className="text-foreground">module</strong>.
            Modules encapsulate variables, functions, and classes within their own isolated global namespace, preventing name
            collisions across applications.
          </p>
        </div>

        {/* 4-STEP IMPORT LIFECYCLE */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
          <div className="rounded-xl border border-border bg-card p-4 space-y-2">
            <div className="flex items-center gap-2 text-xs font-bold text-primary">
              <span className="rounded-full bg-primary/10 px-2 py-0.5">1</span>
              <span>sys.modules Cache</span>
            </div>
            <p className="text-xs text-muted-foreground">
              Python inspects <code>sys.modules</code>. If already loaded, it immediately returns the cached module in <code>O(1)</code> time.
            </p>
          </div>

          <div className="rounded-xl border border-border bg-card p-4 space-y-2">
            <div className="flex items-center gap-2 text-xs font-bold text-amber-500">
              <span className="rounded-full bg-amber-500/10 px-2 py-0.5">2</span>
              <span>sys.path Search</span>
            </div>
            <p className="text-xs text-muted-foreground">
              If not cached, Python searches directories in <code>sys.path</code>: script directory, standard library, and site-packages.
            </p>
          </div>

          <div className="rounded-xl border border-border bg-card p-4 space-y-2">
            <div className="flex items-center gap-2 text-xs font-bold text-blue-500">
              <span className="rounded-full bg-blue-500/10 px-2 py-0.5">3</span>
              <span>Bytecode .pyc</span>
            </div>
            <p className="text-xs text-muted-foreground">
              Source is compiled to CPython bytecode and cached inside <code>__pycache__/*.pyc</code> for fast restarts.
            </p>
          </div>

          <div className="rounded-xl border border-border bg-card p-4 space-y-2">
            <div className="flex items-center gap-2 text-xs font-bold text-emerald-500">
              <span className="rounded-full bg-emerald-500/10 px-2 py-0.5">4</span>
              <span>Execution &amp; Binding</span>
            </div>
            <p className="text-xs text-muted-foreground">
              Executes top-level code once, creates <code>__dict__</code>, inserts into <code>sys.modules</code>, and binds symbol in scope.
            </p>
          </div>
        </div>

        <div className="mt-4">
          <CodeCard
            code={`import sys\nimport math\n\n# Verify that math is recorded in sys.modules\nprint("Is math cached?", 'math' in sys.modules)\nprint("Cached object identity matches:", sys.modules['math'] is math)\nprint("Total loaded modules in runtime:", len(sys.modules))`}
            expectedOutput="Is math cached? True&#10;Cached object identity matches: True&#10;Total loaded modules in runtime: 78"
            runnable={true}
            lessonId={lesson.id}
            caption="Demonstrating sys.modules caching and singleton module instance reuse."
          />
        </div>
      </section>

      {/* 03. IMPORT STYLES & NAMESPACE HYGIENE */}
      <section id="import-varieties" className="space-y-6">
        <div className="border-b border-border pb-3">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-primary">
              Section 03
            </span>
            <span className="text-muted-foreground">/</span>
            <span className="text-xs text-muted-foreground">Syntax &amp; Scope</span>
          </div>
          <h2 className="text-2xl font-bold tracking-tight text-foreground">
            Import Syntax Variations &amp; Namespace Hygiene
          </h2>
        </div>

        <div className="overflow-x-auto rounded-xl border border-border">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-border bg-muted/50 font-semibold text-foreground">
              <tr>
                <th className="p-3">Import Style</th>
                <th className="p-3">Syntax Pattern</th>
                <th className="p-3">Namespace Impact</th>
                <th className="p-3">Production Recommendation</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border text-muted-foreground">
              <tr>
                <td className="p-3 font-semibold text-foreground">Direct Module</td>
                <td className="p-3 font-mono text-primary">import math</td>
                <td className="p-3">Binds `math`. Access via `math.sqrt()`</td>
                <td className="p-3 text-emerald-600 dark:text-emerald-400 font-semibold">Recommended (clear provenance)</td>
              </tr>
              <tr>
                <td className="p-3 font-semibold text-foreground">Specific Names</td>
                <td className="p-3 font-mono text-primary">from math import sqrt, pi</td>
                <td className="p-3">Binds only `sqrt` and `pi` directly in local scope</td>
                <td className="p-3">Excellent for frequently called functions</td>
              </tr>
              <tr>
                <td className="p-3 font-semibold text-foreground">Aliased</td>
                <td className="p-3 font-mono text-primary">import numpy as np</td>
                <td className="p-3">Binds alias to module or function</td>
                <td className="p-3">Standard for ecosystem conventions (np, pd, plt)</td>
              </tr>
              <tr>
                <td className="p-3 font-semibold text-foreground">Wildcard (Star)</td>
                <td className="p-3 font-mono text-red-500">from math import *</td>
                <td className="p-3 text-red-500">Dumps all public symbols into local scope</td>
                <td className="p-3 text-red-500 font-bold">Anti-pattern! Pollutes scope and shadows variables</td>
              </tr>
            </tbody>
          </table>
        </div>

        <div className="mt-4">
          <CodeCard
            code={`import math\nfrom math import ceil as round_up, floor as round_down\n\nprint("Square root of 81:", math.sqrt(81))\nprint("Pi constant:", round(math.pi, 4))\nprint("Ceiling with alias:", round_up(4.2))\nprint("Floor with alias:", round_down(6.9))`}
            expectedOutput="Square root of 81: 9.0&#10;Pi constant: 3.1416&#10;Ceiling with alias: 5&#10;Floor with alias: 6"
            runnable={true}
            lessonId={lesson.id}
          />
        </div>
      </section>

      {/* 04. MODULE INTROSPECTION */}
      <section id="introspection" className="space-y-6">
        <div className="border-b border-border pb-3">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-primary">
              Section 04
            </span>
            <span className="text-muted-foreground">/</span>
            <span className="text-xs text-muted-foreground">Reflection Tools</span>
          </div>
          <h2 className="text-2xl font-bold tracking-tight text-foreground">
            Inspecting Modules: dir(), help(), and vars()
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <div className="rounded-xl border border-border bg-card p-4 space-y-2">
            <div className="flex items-center gap-2 text-xs font-bold text-primary font-mono">
              <Search className="size-4" /> dir(module)
            </div>
            <p className="text-xs text-muted-foreground">
              Returns an alphabetically sorted list of attribute and method names defined on the module object.
            </p>
          </div>

          <div className="rounded-xl border border-border bg-card p-4 space-y-2">
            <div className="flex items-center gap-2 text-xs font-bold text-emerald-500 font-mono">
              <FileText className="size-4" /> help(module)
            </div>
            <p className="text-xs text-muted-foreground">
              Launches interactive or rendered documentation strings, signatures, and module docstrings.
            </p>
          </div>

          <div className="rounded-xl border border-border bg-card p-4 space-y-2">
            <div className="flex items-center gap-2 text-xs font-bold text-purple-500 font-mono">
              <Boxes className="size-4" /> vars(module)
            </div>
            <p className="text-xs text-muted-foreground">
              Exposes <code>module.__dict__</code>, the actual hash table dictionary holding all live bindings.
            </p>
          </div>
        </div>

        <div className="mt-4">
          <CodeCard
            code={`import math\n\n# 1. dir() lists exported symbols and metadata\nmath_attrs = dir(math)\nprint("First 5 math attributes:", math_attrs[:5])\nprint("Is 'sqrt' present?", 'sqrt' in math_attrs)\n\n# 2. vars() retrieves the module's namespace mapping\nmath_ns = vars(math)\nprint("math.__name__:", math_ns['__name__'])\nprint("math.pi via vars():", math_ns['pi'])\nprint("vars(math) is math.__dict__:", math_ns is math.__dict__)`}
            expectedOutput="First 5 math attributes: ['__doc__', '__loader__', '__name__', '__package__', '__spec__']&#10;Is 'sqrt' present? True&#10;math.__name__: math&#10;math.pi via vars(): 3.141592653589793&#10;vars(math) is math.__dict__: True"
            runnable={true}
            lessonId={lesson.id}
          />
        </div>
      </section>

      {/* 05. STANDARD LIBRARY NUMERICAL TOUR */}
      <section id="stdlib-tour" className="space-y-6">
        <div className="border-b border-border pb-3">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-primary">
              Section 05
            </span>
            <span className="text-muted-foreground">/</span>
            <span className="text-xs text-muted-foreground">Batteries Included</span>
          </div>
          <h2 className="text-2xl font-bold tracking-tight text-foreground">
            Essential Standard Library: math &amp; random with seed()
          </h2>
        </div>

        <div className="prose-lesson text-muted-foreground">
          <p>
            The standard library numerical modules provide rock-solid C-level math and pseudo-random numbers.
            Using <code className="text-primary font-mono">random.seed()</code> sets the internal Mersenne Twister state,
            making pseudo-random outputs 100% deterministic and repeatable for unit tests.
          </p>
        </div>

        <div className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-4 text-xs text-muted-foreground">
          <strong className="text-amber-600 dark:text-amber-400">Security Invariant:</strong> Never use <code>random</code> for passwords,
          cryptographic keys, auth tokens, or session IDs! The Mersenne Twister PRNG can be reversed from 624 observed outputs.
          Always use Python&apos;s cryptographically secure <code className="text-primary font-mono">secrets</code> module instead.
        </div>

        <div className="mt-4">
          <CodeCard
            code={`import random\n\n# Seed ensures identical sequences across runs\nrandom.seed(42)\nprint("Roll 1:", random.randint(1, 10))\nprint("Roll 2:", random.randint(1, 10))\n\noptions = ["rock", "paper", "scissors"]\nprint("Random choice:", random.choice(options))\n\n# Reseeding with 42 reproduces the exact same output\nrandom.seed(42)\nprint("Reseeded Roll 1:", random.randint(1, 10))`}
            expectedOutput="Roll 1: 2&#10;Roll 2: 1&#10;Random choice: rock&#10;Reseeded Roll 1: 2"
            runnable={true}
            lessonId={lesson.id}
          />
        </div>
      </section>

      {/* 06. INTERACTIVE IMPORT & NAMESPACE LAB */}
      <section
        id="import-lab"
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
            Interactive Import &amp; Namespace Visualizer
          </h2>
          <p className="text-xs text-muted-foreground mt-1">
            Toggle import styles to see how symbols enter caller scope and identify namespace pollution hazards.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="space-y-3">
            <label className="text-xs font-bold text-foreground">Select Import Syntax:</label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setImportStyle("direct")}
                className={`rounded-lg border p-2.5 text-xs text-left font-medium transition-all ${
                  importStyle === "direct"
                    ? "border-primary bg-primary/10 text-primary font-bold"
                    : "border-border bg-card text-muted-foreground hover:bg-muted"
                } ${focusRing}`}
              >
                1. Direct: import math
              </button>

              <button
                type="button"
                onClick={() => setImportStyle("specific")}
                className={`rounded-lg border p-2.5 text-xs text-left font-medium transition-all ${
                  importStyle === "specific"
                    ? "border-primary bg-primary/10 text-primary font-bold"
                    : "border-border bg-card text-muted-foreground hover:bg-muted"
                } ${focusRing}`}
              >
                2. from math import sqrt
              </button>

              <button
                type="button"
                onClick={() => setImportStyle("alias")}
                className={`rounded-lg border p-2.5 text-xs text-left font-medium transition-all ${
                  importStyle === "alias"
                    ? "border-primary bg-primary/10 text-primary font-bold"
                    : "border-border bg-card text-muted-foreground hover:bg-muted"
                } ${focusRing}`}
              >
                3. import math as m
              </button>

              <button
                type="button"
                onClick={() => setImportStyle("wildcard")}
                className={`rounded-lg border p-2.5 text-xs text-left font-medium transition-all ${
                  importStyle === "wildcard"
                    ? "border-red-500 bg-red-500/10 text-red-600 dark:text-red-400 font-bold"
                    : "border-border bg-card text-muted-foreground hover:bg-muted"
                } ${focusRing}`}
              >
                4. from math import * ⚠️
              </button>
            </div>
          </div>

          <div className="rounded-xl border border-border bg-card p-4 space-y-3">
            <div className="flex items-center justify-between text-xs font-bold text-foreground">
              <span>Caller Scope (globals() dictionary):</span>
              <span className="font-mono text-[10px] text-muted-foreground">
                {importStyle === "wildcard" ? "75+ Symbols Injected" : "1 Symbol Injected"}
              </span>
            </div>

            <div className="rounded-lg bg-muted/50 p-3 font-mono text-xs space-y-1">
              {importStyle === "direct" && (
                <>
                  <div className="text-emerald-600 dark:text-emerald-400 font-bold">&quot;math&quot;: &lt;module &apos;math&apos; (built-in)&gt;</div>
                  <div className="text-[11px] text-muted-foreground">Access: math.sqrt(25), math.pi, math.sin(0)</div>
                </>
              )}
              {importStyle === "specific" && (
                <>
                  <div className="text-emerald-600 dark:text-emerald-400 font-bold">&quot;sqrt&quot;: &lt;built-in function sqrt&gt;</div>
                  <div className="text-[11px] text-muted-foreground">Access: sqrt(25) directly. &apos;math&apos; is NOT in scope!</div>
                </>
              )}
              {importStyle === "alias" && (
                <>
                  <div className="text-emerald-600 dark:text-emerald-400 font-bold">&quot;m&quot;: &lt;module &apos;math&apos; (built-in)&gt;</div>
                  <div className="text-[11px] text-muted-foreground">Access: m.sqrt(25). &apos;math&apos; is NOT bound!</div>
                </>
              )}
              {importStyle === "wildcard" && (
                <div className="space-y-1 text-red-600 dark:text-red-400">
                  <div className="font-bold flex items-center gap-1">
                    <AlertTriangle className="size-3.5" /> Scope Flooded with 75 Symbols:
                  </div>
                  <div className="text-[11px] text-muted-foreground">
                    &apos;acos&apos;, &apos;asin&apos;, &apos;atan&apos;, &apos;ceil&apos;, &apos;cos&apos;, &apos;degrees&apos;, &apos;e&apos;, &apos;exp&apos;, &apos;pi&apos;, &apos;sin&apos;, &apos;sqrt&apos;, ...
                  </div>
                  <div className="text-[10px] text-red-500 italic mt-1">
                    ⚠️ Hazard: If your script already defined `pi = 3.14` or `def sin(): pass`, it is silently overwritten!
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* 07. PACKAGE HIERARCHY & __INIT__.PY */}
      <section
        id="package-tree"
        className="rounded-2xl border border-border bg-card p-6 shadow-sm space-y-6"
      >
        <div className="border-b border-border pb-3">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-primary">
              Section 07
            </span>
            <span className="text-muted-foreground">/</span>
            <span className="text-xs text-muted-foreground">Filesystem Architecture</span>
          </div>
          <h2 className="text-2xl font-bold tracking-tight text-foreground flex items-center gap-2">
            <FolderTree className="size-6 text-primary" />
            Structuring Hierarchical Packages with __init__.py
          </h2>
          <p className="text-xs text-muted-foreground mt-1">
            Packages are directories of modules. Explore the file tree to see how <code>__init__.py</code> organizes clean sub-namespaces.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
          {/* FILE TREE SELECTOR */}
          <div className="space-y-2 rounded-xl border border-border bg-background p-4">
            <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
              Package Filesystem
            </span>
            <div className="space-y-1 text-xs font-mono">
              <div className="flex items-center gap-1.5 text-foreground font-bold">
                <Folder className="size-3.5 text-amber-500" /> my_app/
              </div>
              <div className="pl-4 space-y-1">
                <button
                  type="button"
                  onClick={() => setSelectedFile("init")}
                  className={`flex w-full items-center gap-1.5 rounded px-2 py-1 text-left ${
                    selectedFile === "init"
                      ? "bg-primary text-primary-foreground font-bold"
                      : "text-muted-foreground hover:bg-muted"
                  }`}
                >
                  <FileCode className="size-3" /> __init__.py
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedFile("core")}
                  className={`flex w-full items-center gap-1.5 rounded px-2 py-1 text-left ${
                    selectedFile === "core"
                      ? "bg-primary text-primary-foreground font-bold"
                      : "text-muted-foreground hover:bg-muted"
                  }`}
                >
                  <FileCode className="size-3" /> core.py
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedFile("models")}
                  className={`flex w-full items-center gap-1.5 rounded px-2 py-1 text-left ${
                    selectedFile === "models"
                      ? "bg-primary text-primary-foreground font-bold"
                      : "text-muted-foreground hover:bg-muted"
                  }`}
                >
                  <FileCode className="size-3" /> models.py
                </button>
                <div className="flex items-center gap-1.5 text-foreground font-bold pt-1">
                  <Folder className="size-3 text-amber-500" /> utils/
                </div>
                <div className="pl-4">
                  <button
                    type="button"
                    onClick={() => setSelectedFile("utils")}
                    className={`flex w-full items-center gap-1.5 rounded px-2 py-1 text-left ${
                      selectedFile === "utils"
                        ? "bg-primary text-primary-foreground font-bold"
                        : "text-muted-foreground hover:bg-muted"
                    }`}
                  >
                    <FileCode className="size-3" /> helpers.py
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* CODE VIEWER FOR SELECTED FILE */}
          <div className="md:col-span-2 space-y-2">
            <div className="flex items-center justify-between text-xs font-bold text-foreground border-b border-border pb-2">
              <span className="font-mono text-primary">
                my_app/{selectedFile === "init" ? "__init__.py" : selectedFile === "core" ? "core.py" : selectedFile === "models" ? "models.py" : "utils/helpers.py"}
              </span>
              <span className="text-muted-foreground">Source Inspection</span>
            </div>

            <div className="rounded-xl border border-border bg-muted/40 p-4 font-mono text-xs">
              {selectedFile === "init" && (
                <pre className="whitespace-pre-wrap">{`# my_app/__init__.py\n"""Top-level package initialization and public API exposure."""\nfrom .core import Engine\nfrom .models import UserAccount\n\n__all__ = ["Engine", "UserAccount"]\n__version__ = "1.0.0"\nprint("my_app package initialized!")`}</pre>
              )}
              {selectedFile === "core" && (
                <pre className="whitespace-pre-wrap">{`# my_app/core.py\nclass Engine:\n    def start(self):\n        return "Engine running at full speed."`}</pre>
              )}
              {selectedFile === "models" && (
                <pre className="whitespace-pre-wrap">{`# my_app/models.py\nclass UserAccount:\n    def __init__(self, username: str):\n        self.username = username`}</pre>
              )}
              {selectedFile === "utils" && (
                <pre className="whitespace-pre-wrap">{`# my_app/utils/helpers.py\ndef format_currency(cents: int) -> str:\n    return f"$\${cents / 100:.2f}"`}</pre>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* 08. CONTROLLING EXPORTS WITH __ALL__ */}
      <section id="export-control" className="space-y-6">
        <div className="border-b border-border pb-3">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-primary">
              Section 08
            </span>
            <span className="text-muted-foreground">/</span>
            <span className="text-xs text-muted-foreground">API Contracts</span>
          </div>
          <h2 className="text-2xl font-bold tracking-tight text-foreground">
            Controlling Public API Surfaces with __all__
          </h2>
        </div>

        <div className="prose-lesson text-muted-foreground">
          <p>
            Inside a module or package, defining <code className="text-primary font-mono font-semibold">__all__ = [&apos;sym1&apos;, &apos;sym2&apos;]</code> dictates
            the exact explicit list of symbols exported when another module executes <code>from my_package import *</code>.
            Internal helper functions and private variables (prefixed with <code>_</code>) are automatically excluded.
          </p>
        </div>

        <div className="mt-4">
          <CodeCard
            code={`# Example module: geometry.py\n__all__ = ['calculate_circle_area', 'PI']\n\nPI = 3.14159\n_PRIVATE_CONSTANT = 42\n\ndef calculate_circle_area(radius: float) -> float:\n    """Calculate the area of a circle given its radius."""\n    return PI * (radius ** 2)\n\ndef _internal_helper():\n    """Internal calculation routine not exported in __all__."""\n    return True\n\nprint("Public exports:", __all__)\nprint("Area of radius 5:", round(calculate_circle_area(5), 2))`}
            expectedOutput="Public exports: ['calculate_circle_area', 'PI']&#10;Area of radius 5: 78.54"
            runnable={true}
            lessonId={lesson.id}
          />
        </div>
      </section>

      {/* 09. THE IF __NAME__ == '__MAIN__' EXECUTION GUARD */}
      <section
        id="name-main-guard"
        className="rounded-2xl border border-border bg-card p-6 shadow-sm space-y-6"
      >
        <div className="border-b border-border pb-3">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-primary">
              Section 09
            </span>
            <span className="text-muted-foreground">/</span>
            <span className="text-xs text-muted-foreground">CLI vs Library Pattern</span>
          </div>
          <h2 className="text-2xl font-bold tracking-tight text-foreground flex items-center gap-2">
            <Terminal className="size-6 text-primary" />
            The if __name__ == &apos;__main__&apos; Execution Guard
          </h2>
          <p className="text-xs text-muted-foreground mt-1">
            Toggle execution context to see how Python dynamically switches <code>__name__</code> between script and module modes.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-foreground">Test Execution Context:</span>
              <div className="flex rounded-lg border border-border p-1 bg-background">
                <button
                  type="button"
                  onClick={() => setExecutionMode("direct")}
                  className={`rounded-md px-3 py-1 text-xs font-semibold transition-all ${
                    executionMode === "direct"
                      ? "bg-primary text-primary-foreground shadow-xs"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  Direct CLI: python script.py
                </button>
                <button
                  type="button"
                  onClick={() => setExecutionMode("imported")}
                  className={`rounded-md px-3 py-1 text-xs font-semibold transition-all ${
                    executionMode === "imported"
                      ? "bg-primary text-primary-foreground shadow-xs"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  Imported: import script
                </button>
              </div>
            </div>

            <div className="rounded-xl border border-border bg-muted/40 p-4 font-mono text-xs space-y-1">
              <div className="text-muted-foreground"># Inside script.py:</div>
              <div>def calculate_area(w, h): return w * h</div>
              <div className="text-primary font-bold mt-2">if __name__ == &quot;__main__&quot;:</div>
              <div className="pl-4 text-emerald-600 dark:text-emerald-400">print(&quot;Executing standalone CLI run...&quot;)</div>
              <div className="pl-4 text-emerald-600 dark:text-emerald-400">print(&quot;Area:&quot;, calculate_area(10, 5))</div>
            </div>
          </div>

          <div className="rounded-xl border border-border bg-background p-4 space-y-3">
            <div className="flex justify-between text-xs font-bold text-foreground">
              <span>Interpreter Variable Value:</span>
              <span className="font-mono text-primary">
                __name__ = &quot;{executionMode === "direct" ? "__main__" : "script"}&quot;
              </span>
            </div>

            <div className="rounded-lg bg-muted/60 p-3 font-mono text-xs">
              <div className="text-[11px] text-muted-foreground uppercase font-bold mb-1">Standard Output:</div>
              {executionMode === "direct" ? (
                <div className="text-emerald-600 dark:text-emerald-400 space-y-0.5">
                  <div>Executing standalone CLI run...</div>
                  <div>Area: 50</div>
                </div>
              ) : (
                <div className="text-muted-foreground italic">
                  [Clean import: zero stdout produced. Functions loaded cleanly into memory.]
                </div>
              )}
            </div>

            <p className="text-xs text-muted-foreground">
              {executionMode === "direct"
                ? "Because the script was executed as the root program, __name__ evaluates to '__main__', triggering the CLI test block."
                : "Because another file invoked 'import script', __name__ is 'script', safely skipping the execution block."}
            </p>
          </div>
        </div>
      </section>

      {/* 10. CIRCULAR IMPORTS & SOLUTIONS */}
      <section id="circular-imports" className="space-y-6">
        <div className="border-b border-border pb-3">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-primary">
              Section 10
            </span>
            <span className="text-muted-foreground">/</span>
            <span className="text-xs text-muted-foreground">Architectural Deadlocks</span>
          </div>
          <h2 className="text-2xl font-bold tracking-tight text-foreground">
            Circular Imports &amp; 3 Architectural Remedies
          </h2>
        </div>

        <div className="prose-lesson text-muted-foreground">
          <p>
            A <strong className="text-foreground">circular import</strong> occurs when Module A imports Module B, and Module B
            simultaneously imports Module A. Because Python creates the module object in <code>sys.modules</code> before its top-level
            code has completed, one module will attempt to access attributes that do not yet exist, raising:
            <code className="text-red-500 font-mono ml-1 font-bold">ImportError: cannot import name ... from partially initialized module</code>.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-4 space-y-1.5">
            <div className="text-xs font-bold text-emerald-600 dark:text-emerald-400">
              1. Extract Shared Leaf Module
            </div>
            <p className="text-xs text-muted-foreground">
              Best practice. Move shared data structures, interfaces, or models into a third module (e.g. <code>models.py</code>)
              which both A and B import downstream.
            </p>
          </div>

          <div className="rounded-xl border border-blue-500/20 bg-blue-500/5 p-4 space-y-1.5">
            <div className="text-xs font-bold text-blue-600 dark:text-blue-400">
              2. Deferred In-Function Import
            </div>
            <p className="text-xs text-muted-foreground">
              Move the <code>import b</code> inside the specific function that uses it. Resolves circularity because all files
              are already loaded when the function runs.
            </p>
          </div>

          <div className="rounded-xl border border-purple-500/20 bg-purple-500/5 p-4 space-y-1.5">
            <div className="text-xs font-bold text-purple-600 dark:text-purple-400">
              3. Import Module Object Directly
            </div>
            <p className="text-xs text-muted-foreground">
              Write <code>import b</code> instead of <code>from b import func</code>. Access via <code>b.func()</code> at runtime
              once module initialization finishes.
            </p>
          </div>
        </div>

        <div className="mt-4">
          <CodeCard
            code={`# Demonstrating deferred import pattern within a function\ndef process_report_data(data):\n    # Deferred import prevents circular import deadlock at file loading time\n    import json\n    return json.dumps({"processed": len(data)})\n\nprint(process_report_data([10, 20, 30]))`}
            expectedOutput='{"processed": 3}'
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
            <span className="text-xs text-muted-foreground">Hands-On Code</span>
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
            Common Traps &amp; Import Anti-Patterns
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
                      <strong>Expected:</strong> {pitfall.error_behavior || "Clean modular execution"}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 13. ENTERPRISE PACKAGING ARCHITECTURE */}
      <section id="enterprise-packaging" className="space-y-6">
        <div className="border-b border-border pb-3">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-primary">
              Section 13
            </span>
            <span className="text-muted-foreground">/</span>
            <span className="text-xs text-muted-foreground">System Design</span>
          </div>
          <h2 className="text-2xl font-bold tracking-tight text-foreground">
            Enterprise Scale: Microservice Package Boundaries
          </h2>
        </div>

        <div className="prose-lesson text-muted-foreground">
          <p>
            In large distributed systems, strict package boundaries isolate business logic, database connectors,
            and HTTP controllers. Modules never import across horizontal boundaries (e.g. controllers never directly
            import database drivers); they communicate through clean dependency-injected interfaces defined in package root <code>__init__.py</code>.
          </p>
        </div>

        <div className="rounded-xl border border-border bg-card p-4 space-y-2">
          <div className="flex items-center gap-2 text-xs font-bold text-primary">
            <Server className="size-4" /> Standard Production Layout
          </div>
          <div className="font-mono text-xs text-muted-foreground bg-muted/40 p-3 rounded-lg">
            <div>project_root/</div>
            <div className="pl-4">├── src/</div>
            <div className="pl-8">└── service_name/</div>
            <div className="pl-12">├── __init__.py          # Exports public client &amp; domain models</div>
            <div className="pl-12">├── api/                 # REST / GraphQL routes</div>
            <div className="pl-12">├── domain/              # Pure business logic (no side effects)</div>
            <div className="pl-12">└── storage/             # D1 / SQL database adapters</div>
            <div className="pl-4">└── tests/                # Mirror unit and integration suites</div>
          </div>
        </div>
      </section>

      {/* 14. REAL-WORLD PRODUCTION EXAMPLES */}
      <section id="real-world" className="space-y-6">
        <div className="border-b border-border pb-3">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-primary">
              Section 14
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

      {/* 15. COMPREHENSIVE QUIZ BOOSTER */}
      <section
        id="quiz-booster"
        className="rounded-2xl border border-border bg-card p-6 shadow-sm space-y-6"
      >
        <div className="border-b border-border pb-3">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-primary">
              Section 15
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

      {/* 16. GUIDED EXERCISES & LABS */}
      <section id="guided-exercises" className="space-y-6">
        <div className="border-b border-border pb-3">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-primary">
              Section 16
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
                caption="Write your import and function call in the interactive editor."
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
              Lesson 04: Decorators &amp; Function Wrapping
            </h3>
            <p className="text-xs text-muted-foreground">
              Master higher-order decorators, closure scopes, functools.wraps metadata preservation, and parametrized decorators.
            </p>
          </div>
          <Link
            href="/lesson/decorators"
            className={`flex items-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-xs font-bold text-primary-foreground shadow-sm hover:bg-primary/90 transition-all shrink-0 ${focusRing}`}
          >
            <span>Continue to Decorators</span>
            <ArrowRight className="size-4" />
          </Link>
        </div>
      </section>
    </div>
  );
}
