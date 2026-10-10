"use client";

/* eslint-disable @typescript-eslint/no-explicit-any */
import React, { useCallback, useEffect, useRef, useState } from "react";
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
  Cpu,
  Boxes,
  FileText,
  ShieldCheck,
  Workflow,
} from "lucide-react";
import { CodeCard } from "@/components/code";
import type { LessonSummary } from "@/lib/assessment-contract";
import lessonData from "../../../../content/lessons/scope-recursion.json";
import { parseTierHeading } from "@/lib/level-tiers";

const focusRing =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-border";

const NAV_ITEMS = [
  { id: "foundations", label: "01 / Foundations" },
  { id: "syntax-anatomy", label: "02 / LEGB Anatomy" },
  { id: "under-the-hood", label: "03 / CPython Internals" },
  { id: "comparison-matrix", label: "04 / Scope Matrix" },
  { id: "syntax-reference", label: "05 / Syntax Reference" },
  { id: "walkthroughs", label: "06 / Walkthroughs" },
  { id: "interactive-legb", label: "07 / LEGB Visualizer" },
  { id: "interactive-recursion", label: "08 / Call Stack Lab" },
  { id: "anti-patterns", label: "09 / Anti-Patterns" },
  { id: "edge-cases", label: "10 / Edge Cases" },
  { id: "performance", label: "11 / Performance" },
  { id: "workflow", label: "12 / Workflow" },
  { id: "real-world", label: "13 / Real-World" },
  { id: "quiz-booster", label: "14 / Quiz Booster" },
  { id: "guided-exercises", label: "15 / Guided Labs" },
  { id: "debugging-lab", label: "16 / Debugging Lab" },
  { id: "takeaways-cheatsheet", label: "17 / Cheatsheet & FAQ" },
];

export function ScopeRecursionView({ lesson }: { lesson: LessonSummary }) {
  const enriched = (lessonData as any).enriched_content || {};
  const workedExamples =
    (lessonData as any).code_examples || enriched.worked_examples || [];
  const pitfalls =
    (lessonData as any).common_pitfalls || enriched.common_pitfalls || [];
  const edgeCases = (lessonData as any).edge_cases || [];
  const realWorld =
    (lessonData as any).real_world_applications ||
    enriched.real_world_examples ||
    [];

  // Navigation state
  const [activeTab, setActiveTab] = useState<string>("foundations");
  const navTrackRef = useRef<HTMLDivElement>(null);

  // Section 07 LEGB Visualizer state
  const [hasLocal, setHasLocal] = useState<boolean>(true);
  const [hasEnclosing, setHasEnclosing] = useState<boolean>(true);
  const [hasGlobal, setHasGlobal] = useState<boolean>(true);
  const [hasBuiltin, setHasBuiltin] = useState<boolean>(true);
  const [scopeDirective, setScopeDirective] = useState<"none" | "global" | "nonlocal">("none");
  const [hasUnboundAssignment, setHasUnboundAssignment] = useState<boolean>(false);

  // Section 08 Call Stack Visualizer state
  const [recursionN, setRecursionN] = useState<number>(3);
  const [unwindingStep, setUnwindingStep] = useState<number>(0);

  // Quiz Booster state
  const quizList: any[] = (lessonData as any).interactive_quiz || [];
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

  // Scrollspy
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

  // Compute LEGB Resolution
  const resolveLEGB = () => {
    if (scopeDirective === "global") {
      if (hasGlobal) {
        return {
          resolvedIn: "Global",
          bytecode: "LOAD_GLOBAL",
          status: "success",
          desc: "Declared 'global x'. Bypasses Local and Enclosing scopes to directly bind and read from module globals.",
        };
      }
      return {
        resolvedIn: "Error",
        bytecode: "LOAD_GLOBAL -> Error",
        status: "error",
        desc: "Declared 'global x' but x is not defined in globals! NameError: name 'x' is not defined.",
      };
    }

    if (scopeDirective === "nonlocal") {
      if (hasEnclosing) {
        return {
          resolvedIn: "Enclosing",
          bytecode: "LOAD_DEREF",
          status: "success",
          desc: "Declared 'nonlocal x'. Binds to the heap-allocated PyCellObject in the nearest enclosing outer function.",
        };
      }
      return {
        resolvedIn: "SyntaxError",
        bytecode: "Compilation Failure",
        status: "error",
        desc: "SyntaxError: no binding for nonlocal 'x' found. nonlocal requires an existing enclosing lexical scope variable.",
      };
    }

    if (hasUnboundAssignment) {
      return {
        resolvedIn: "UnboundLocalError",
        bytecode: "LOAD_FAST (uninitialized)",
        status: "error",
        desc: "UnboundLocalError! Assignment 'x = ...' exists later in function body. CPython flagged x as LOCAL at compile time, so reading it prior to assignment crashes.",
      };
    }

    if (hasLocal) {
      return {
        resolvedIn: "Local (L)",
        bytecode: "LOAD_FAST",
        status: "success",
        desc: "Resolved in Local frame fastlocals array via LOAD_FAST in nanosecond O(1) time.",
      };
    }
    if (hasEnclosing) {
      return {
        resolvedIn: "Enclosing (E)",
        bytecode: "LOAD_DEREF",
        status: "success",
        desc: "Local slot empty. Resolved from Enclosing function scope PyCellObject via LOAD_DEREF.",
      };
    }
    if (hasGlobal) {
      return {
        resolvedIn: "Global (G)",
        bytecode: "LOAD_GLOBAL",
        status: "success",
        desc: "Enclosing slots empty. Resolved from Module namespace dictionary (__dict__) via LOAD_GLOBAL.",
      };
    }
    if (hasBuiltin) {
      return {
        resolvedIn: "Built-in (B)",
        bytecode: "LOAD_GLOBAL (fallback)",
        status: "success",
        desc: "Not found in Local, Enclosing, or Global. Resolved from the builtins module dictionary (e.g. len, range, print).",
      };
    }
    return {
      resolvedIn: "NameError",
      bytecode: "Lookup Failed",
      status: "error",
      desc: "Identifier not found in any LEGB tier. Python raises NameError: name 'x' is not defined.",
    };
  };

  const legbResult = resolveLEGB();

  // Recursion steps generator
  const maxUnwindSteps = recursionN * 2;
  const getCallStackFrames = () => {
    const frames = [];
    const currentDepth =
      unwindingStep <= recursionN
        ? unwindingStep
        : Math.max(0, recursionN - (unwindingStep - recursionN));

    for (let i = 1; i <= currentDepth; i++) {
      frames.push({
        call: `factorial(${i})`,
        n: i,
        status:
          i === currentDepth && unwindingStep > recursionN
            ? `Returning ${i === 1 ? 1 : i}`
            : i === 1 && unwindingStep === recursionN
            ? "Base Case Hit: return 1"
            : "Waiting for child frame",
      });
    }
    return frames;
  };

  const currentFrames = getCallStackFrames();

  return (
    <article className="mx-auto max-w-[960px] space-y-12">
      {/* 00 / Sticky Horizontal Sub-Nav */}
      <nav
        aria-label="Lesson sections"
        className="sticky top-16 z-30 -mx-4 border-b border-border bg-background px-4 py-2.5 backdrop-blur-md sm:-mx-6 sm:px-6"
      >
        <div
          ref={navTrackRef}
          className="flex items-center gap-1.5 overflow-x-auto [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden"
        >
          {NAV_ITEMS.map((item) => (
            <button
              key={item.id}
              onClick={() => scrollTo(item.id)}
              className={`whitespace-nowrap rounded-lg px-2.5 py-1 text-xs font-medium transition-all ${focusRing} ${
                activeTab === item.id
                  ? "bg-primary text-primary-foreground shadow-sm"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </nav>

      {/* 01 / Foundations: Architectural Overview & Mental Model */}
      <section id="foundations" className="space-y-6 pt-2">
        <header className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-md bg-primary-subtle px-2.5 py-0.5 text-xs font-semibold text-primary-text">
              Module 05 &bull; Lesson 04
            </span>
            <span className="rounded-md bg-secondary px-2.5 py-0.5 text-xs font-semibold text-secondary-fg">
              {(lessonData as any).difficulty || "Intermediate"}
            </span>
            <span className="flex items-center gap-1 text-xs text-muted-foreground">
              <Clock size={12} /> {lesson.minutes || 15} mins read
            </span>
          </div>
          <h1 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
            {lessonData.title || "Variable Scope & the LEGB Rule"}
          </h1>
          <p className="text-base text-muted-foreground sm:text-lg">
            {lessonData.summary ||
              "Navigate Local, Enclosing, Global, and Built-in namespaces, closures, and the nonlocal keyword."}
          </p>
        </header>

        {/* Mental Model Glass Domes */}
        <div className="rounded-2xl border border-border bg-muted p-5 sm:p-6">
          <div className="flex items-start gap-3">
            <div className="rounded-xl bg-primary-subtle p-2.5 text-primary-text">
              <Layers size={22} />
            </div>
            <div className="space-y-2">
              <h2 className="text-lg font-semibold text-foreground">
                The Concentric Glass Domes Mental Model
              </h2>
              <p className="text-sm leading-relaxed text-muted-foreground">
                {lessonData.mental_model ||
                  "Think of variable scope as a series of concentric glass domes. When Python looks for a variable name, it starts inside your innermost local dome (the currently running function). If it finds the name there, it uses it immediately. If not, it looks out into any enclosing domes (nested functions), then through the module-level global dome, and finally out into the planetary built-in universe."}
              </p>
              <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-4">
                <div className="rounded-lg border border-primary-border bg-primary-subtle p-3 text-center">
                  <div className="text-xs font-semibold uppercase text-primary-text">L - Local</div>
                  <div className="text-xs text-muted-foreground">Current function frame</div>
                </div>
                <div className="rounded-lg border border-info-border bg-info-subtle p-3 text-center">
                  <div className="text-xs font-semibold uppercase text-info-text">E - Enclosing</div>
                  <div className="text-xs text-muted-foreground">Outer nested functions</div>
                </div>
                <div className="rounded-lg border border-warning-border bg-warning-subtle p-3 text-center">
                  <div className="text-xs font-semibold uppercase text-warning-text">G - Global</div>
                  <div className="text-xs text-muted-foreground">Module namespace</div>
                </div>
                <div className="rounded-lg border border-success-border bg-success-subtle p-3 text-center">
                  <div className="text-xs font-semibold uppercase text-success-text">B - Built-in</div>
                  <div className="text-xs text-muted-foreground">Universal Python built-ins</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 02 / Syntax Anatomy */}
      <section id="syntax-anatomy" className="space-y-6">
        <div className="flex items-center gap-2 border-b border-border pb-3">
          <Terminal className="text-primary-text" size={20} />
          <h2 className="text-xl font-bold tracking-tight text-foreground">
            02 / Scope Directives &amp; Syntax Anatomy
          </h2>
        </div>
        <p className="text-sm text-muted-foreground">
          Python looks outward automatically to read variables, but modifying or reassigning an outer variable requires explicit declaration keywords.
        </p>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="rounded-xl border border-border bg-muted p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-primary-text">
                The global Keyword
              </span>
              <span className="rounded bg-primary-subtle px-2 py-0.5 text-3xs font-medium text-primary-text">
                Module Rebinding
              </span>
            </div>
            <pre className="mt-3 overflow-x-auto rounded-lg bg-muted p-3 font-mono text-xs text-foreground">
              {`total_requests = 0  # Global scope

def handle_request():
    global total_requests
    total_requests += 1  # Reassigns module variable`}
            </pre>
            <p className="mt-2 text-xs text-muted-foreground">
              Instructs the compiler that assignments to <code>total_requests</code> target the module&apos;s global <code>__dict__</code>, not a new local variable.
            </p>
          </div>

          <div className="rounded-xl border border-border bg-muted p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-info-text">
                The nonlocal Keyword
              </span>
              <span className="rounded bg-info-subtle px-2 py-0.5 text-3xs font-medium text-info-text">
                Lexical Closures
              </span>
            </div>
            <pre className="mt-3 overflow-x-auto rounded-lg bg-muted p-3 font-mono text-xs text-foreground">
              {`def make_counter():
    count = 0  # Enclosing scope
    def increment():
        nonlocal count
        count += 1
        return count
    return increment`}
            </pre>
            <p className="mt-2 text-xs text-muted-foreground">
              Binds the variable to the nearest enclosing non-global function scope using a heap-allocated closure cell.
            </p>
          </div>
        </div>
      </section>

      {/* 03 / CPython Internals */}
      <section id="under-the-hood" className="space-y-6">
        <div className="flex items-center gap-2 border-b border-border pb-3">
          <Cpu className="text-primary-text" size={20} />
          <h2 className="text-xl font-bold tracking-tight text-foreground">
            03 / CPython Virtual Machine Internals &amp; Frame Stacks
          </h2>
        </div>

        <div className="space-y-4 rounded-xl border border-border bg-muted p-5">
          <p className="text-sm leading-relaxed text-muted-foreground">
            Under the hood, CPython resolves scopes using statically compiled symbol tables, specialized bytecode instructions, and heap-allocated cell objects:
          </p>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="rounded-lg border border-border-subtle bg-background p-3.5 space-y-1.5">
              <div className="text-xs font-semibold text-primary-text">1. Fastlocals &amp; LOAD_FAST</div>
              <p className="text-xs text-muted-foreground">
                Local function variables bypass hash lookups. CPython compiler assigns them to indexed slots in the frame&apos;s <code>fastlocals</code> C array, accessed in single nanoseconds via <code>LOAD_FAST</code>.
              </p>
            </div>
            <div className="rounded-lg border border-border-subtle bg-background p-3.5 space-y-1.5">
              <div className="text-xs font-semibold text-info-text">2. Closures &amp; PyCellObject</div>
              <p className="text-xs text-muted-foreground">
                Enclosing variables survive outer function termination because CPython allocates a <code>PyCellObject</code> on the heap. Both outer and inner functions hold pointers to this cell via <code>LOAD_DEREF</code>.
              </p>
            </div>
            <div className="rounded-lg border border-border-subtle bg-background p-3.5 space-y-1.5">
              <div className="text-xs font-semibold text-warning-text">3. Compile-Time Assignment Flag</div>
              <p className="text-xs text-muted-foreground">
                If an assignment (<code>x = 10</code>) appears anywhere in a function body, CPython statically flags <code>x</code> as local for the <em>entire</em> function. Reading it before that line raises <code>UnboundLocalError</code>.
              </p>
            </div>
            <div className="rounded-lg border border-border-subtle bg-background p-3.5 space-y-1.5">
              <div className="text-xs font-semibold text-success-text">4. Recursion &amp; No TCO</div>
              <p className="text-xs text-muted-foreground">
                Python deliberately omits Tail Call Optimization (TCO) to preserve pristine stack traces. Each call pushes a new <code>_PyInterpreterFrame</code>, guarded by <code>sys.getrecursionlimit()</code> (default 1000).
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 04 / Scope Comparison Matrix */}
      <section id="comparison-matrix" className="space-y-6">
        <div className="flex items-center gap-2 border-b border-border pb-3">
          <Boxes className="text-primary-text" size={20} />
          <h2 className="text-xl font-bold tracking-tight text-foreground">
            04 / Scope Layer Comparison Matrix
          </h2>
        </div>

        <div className="overflow-x-auto rounded-xl border border-border">
          <table className="w-full text-left text-xs">
            <thead className="bg-muted font-semibold uppercase tracking-wider text-muted-foreground">
              <tr>
                <th className="p-3">Layer / Keyword</th>
                <th className="p-3">Search Order</th>
                <th className="p-3">Storage Mechanism</th>
                <th className="p-3">Rebinding Syntax</th>
                <th className="p-3">CPython Bytecode</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-subtle font-mono text-2xs">
              <tr className="hover:bg-muted">
                <td className="p-3 font-sans font-medium text-foreground">Local (L)</td>
                <td className="p-3 text-primary-text font-bold">1st</td>
                <td className="p-3 font-sans text-muted-foreground">Frame fastlocals array</td>
                <td className="p-3">x = val</td>
                <td className="p-3 text-success-text">LOAD_FAST</td>
              </tr>
              <tr className="hover:bg-muted">
                <td className="p-3 font-sans font-medium text-foreground">Enclosing (E)</td>
                <td className="p-3 text-info-text font-bold">2nd</td>
                <td className="p-3 font-sans text-muted-foreground">Heap PyCellObject</td>
                <td className="p-3">nonlocal x</td>
                <td className="p-3 text-info-text">LOAD_DEREF</td>
              </tr>
              <tr className="hover:bg-muted">
                <td className="p-3 font-sans font-medium text-foreground">Global (G)</td>
                <td className="p-3 text-warning-text font-bold">3rd</td>
                <td className="p-3 font-sans text-muted-foreground">Module __dict__ hash table</td>
                <td className="p-3">global x</td>
                <td className="p-3 text-warning-text">LOAD_GLOBAL</td>
              </tr>
              <tr className="hover:bg-muted">
                <td className="p-3 font-sans font-medium text-foreground">Built-in (B)</td>
                <td className="p-3 text-highlight-text font-bold">4th</td>
                <td className="p-3 font-sans text-muted-foreground">builtins module dict</td>
                <td className="p-3 text-muted-foreground">Read-only</td>
                <td className="p-3 text-highlight-text">LOAD_GLOBAL (fallback)</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      {/* 05 / Syntax Reference Table */}
      <section id="syntax-reference" className="space-y-6">
        <div className="flex items-center gap-2 border-b border-border pb-3">
          <FileText className="text-primary-text" size={20} />
          <h2 className="text-xl font-bold tracking-tight text-foreground">
            05 / Official Syntax Reference
          </h2>
        </div>

        <div className="space-y-3">
          {((lessonData as any).syntax_reference_table || []).map((row: any, idx: number) => (
            <div
              key={idx}
              className="flex flex-col gap-2 rounded-xl border border-border bg-muted p-4 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-foreground">{row.scope_layer_keyword}</span>
                  <span className="rounded bg-primary-subtle px-2 py-0.5 font-mono text-3xs text-primary-text">
                    {row.search_precedence}
                  </span>
                </div>
                <p className="text-xs text-muted-foreground">{row.lifetime_behavior}</p>
              </div>
              <div className="font-mono text-xs text-muted-foreground bg-muted px-3 py-1.5 rounded-lg border border-border-subtle">
                <code>{row.example}</code>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 06 / Code Walkthroughs */}
      <section id="walkthroughs" className="space-y-6">
        <div className="flex items-center gap-2 border-b border-border pb-3">
          <Sparkles className="text-primary-text" size={20} />
          <h2 className="text-xl font-bold tracking-tight text-foreground">
            06 / Tiered Code Walkthroughs &amp; Worked Examples
          </h2>
        </div>

        <div className="space-y-6">
          {workedExamples.map((example: any, idx: number) => {
            const rawTitle = example.title || `Example ${idx + 1}`;
            const { tier, cleanTitle } = parseTierHeading(rawTitle);
            return (
              <div
                key={idx}
                className="space-y-3 rounded-2xl border border-border bg-muted p-5 sm:p-6"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    {tier && (
                      <span className={tier.className}>
                        {tier.label}
                      </span>
                    )}
                    <h3 className="text-base font-semibold text-foreground">{cleanTitle}</h3>
                  </div>
                  <span className="text-xs font-medium text-muted-foreground">
                    {example.difficulty || "Core"}
                  </span>
                </div>
                <p className="text-sm text-muted-foreground">
                  {example.description || example.problem || example.explanation}
                </p>
                <CodeCard
                  code={example.code || example.solution || ""}
                  caption={cleanTitle}
                  expectedOutput={example.output}
                  runnable={true}
                  lessonId={lesson.id}
                  isWorkedExample={true}
                />
              </div>
            );
          })}
        </div>
      </section>

      {/* 07 / Interactive LEGB Scope Simulator */}
      <section id="interactive-legb" className="space-y-6">
        <div className="flex items-center gap-2 border-b border-border pb-3">
          <Sliders className="text-primary-text" size={20} />
          <h2 className="text-xl font-bold tracking-tight text-foreground">
            07 / Interactive LEGB Scope Resolution Simulator
          </h2>
        </div>
        <p className="text-sm text-muted-foreground">
          Toggle which scopes contain variable <code>x</code> or apply scope keywords. Observe CPython&apos;s exact name resolution priority and bytecode generation.
        </p>

        <div className="rounded-2xl border border-border bg-muted p-5 sm:p-6 space-y-6">
          {/* Controls */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3">
            <div className="space-y-2 rounded-xl border border-border-subtle bg-background p-3.5">
              <span className="text-xs font-semibold text-foreground">Active Scopes Defining &apos;x&apos;</span>
              <div className="space-y-1.5 text-xs">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={hasLocal}
                    onChange={(e) => setHasLocal(e.target.checked)}
                    className="rounded border-border text-primary-text focus:ring-primary"
                  />
                  <span>Local (L): <code>x = &apos;local_val&apos;</code></span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={hasEnclosing}
                    onChange={(e) => setHasEnclosing(e.target.checked)}
                    className="rounded border-border text-primary-text focus:ring-primary"
                  />
                  <span>Enclosing (E): <code>x = &apos;outer_val&apos;</code></span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={hasGlobal}
                    onChange={(e) => setHasGlobal(e.target.checked)}
                    className="rounded border-border text-primary-text focus:ring-primary"
                  />
                  <span>Global (G): <code>x = &apos;global_val&apos;</code></span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={hasBuiltin}
                    onChange={(e) => setHasBuiltin(e.target.checked)}
                    className="rounded border-border text-primary-text focus:ring-primary"
                  />
                  <span>Built-in (B): <code>x = &apos;builtin_val&apos;</code></span>
                </label>
              </div>
            </div>

            <div className="space-y-2 rounded-xl border border-border-subtle bg-background p-3.5">
              <span className="text-xs font-semibold text-foreground">Scope Directive Keyword</span>
              <div className="space-y-1.5 text-xs">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="radio"
                    name="directive"
                    value="none"
                    checked={scopeDirective === "none"}
                    onChange={() => setScopeDirective("none")}
                    className="text-primary-text focus:ring-primary"
                  />
                  <span>None (standard LEGB)</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="radio"
                    name="directive"
                    value="global"
                    checked={scopeDirective === "global"}
                    onChange={() => setScopeDirective("global")}
                    className="text-primary-text focus:ring-primary"
                  />
                  <span><code>global x</code> (rebind module)</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="radio"
                    name="directive"
                    value="nonlocal"
                    checked={scopeDirective === "nonlocal"}
                    onChange={() => setScopeDirective("nonlocal")}
                    className="text-primary-text focus:ring-primary"
                  />
                  <span><code>nonlocal x</code> (rebind outer)</span>
                </label>
              </div>
            </div>

            <div className="space-y-2 rounded-xl border border-border-subtle bg-background p-3.5">
              <span className="text-xs font-semibold text-foreground">Compiler Edge Scenario</span>
              <div className="space-y-2 text-xs">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={hasUnboundAssignment}
                    onChange={(e) => setHasUnboundAssignment(e.target.checked)}
                    disabled={scopeDirective !== "none"}
                    className="rounded border-border text-primary-text focus:ring-primary"
                  />
                  <span>Later assignment in body (<code>x = 99</code>)</span>
                </label>
                <p className="text-2xs text-muted-foreground">
                  Simulates reading <code>x</code> before its assignment inside the same function body.
                </p>
              </div>
            </div>
          </div>

          {/* Visual Step Trace */}
          <div className="space-y-3">
            <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
              Resolution Pipeline
            </span>
            <div className="grid grid-cols-4 gap-2 text-center text-xs">
              <div
                className={`rounded-lg p-2.5 border transition-all ${
                  legbResult.resolvedIn.startsWith("Local")
                    ? "border-primary bg-primary-subtle font-bold text-primary-text shadow"
                    : "border-border-subtle bg-muted text-muted-foreground opacity-60"
                }`}
              >
                1. Local (L)
              </div>
              <div
                className={`rounded-lg p-2.5 border transition-all ${
                  legbResult.resolvedIn.startsWith("Enclosing")
                    ? "border-info bg-info-subtle font-bold text-info-text shadow"
                    : "border-border-subtle bg-muted text-muted-foreground opacity-60"
                }`}
              >
                2. Enclosing (E)
              </div>
              <div
                className={`rounded-lg p-2.5 border transition-all ${
                  legbResult.resolvedIn.startsWith("Global")
                    ? "border-warning bg-warning-subtle font-bold text-warning-text shadow"
                    : "border-border-subtle bg-muted text-muted-foreground opacity-60"
                }`}
              >
                3. Global (G)
              </div>
              <div
                className={`rounded-lg p-2.5 border transition-all ${
                  legbResult.resolvedIn.startsWith("Built-in")
                    ? "border-highlight bg-highlight-subtle font-bold text-highlight-text shadow"
                    : "border-border-subtle bg-muted text-muted-foreground opacity-60"
                }`}
              >
                4. Built-in (B)
              </div>
            </div>
          </div>

          {/* Verdict Box */}
          <div
            className={`rounded-xl border p-4 space-y-2 ${
              legbResult.status === "success"
                ? "border-primary-border bg-primary-subtle"
                : "border-danger-border bg-danger-subtle"
            }`}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                {legbResult.status === "success" ? (
                  <CheckCircle2 size={18} className="text-primary-text" />
                ) : (
                  <AlertTriangle size={18} className="text-danger-text" />
                )}
                <span className="font-semibold text-sm text-foreground">
                  Resolution: {legbResult.resolvedIn}
                </span>
              </div>
              <span className="font-mono text-xs rounded bg-muted px-2 py-0.5 text-muted-foreground">
                Bytecode: {legbResult.bytecode}
              </span>
            </div>
            <p className="text-xs text-muted-foreground leading-relaxed">{legbResult.desc}</p>
          </div>
        </div>
      </section>

      {/* 08 / Interactive Call Stack & Recursion Lab */}
      <section id="interactive-recursion" className="space-y-6">
        <div className="flex items-center gap-2 border-b border-border pb-3">
          <Workflow className="text-primary-text" size={20} />
          <h2 className="text-xl font-bold tracking-tight text-foreground">
            08 / Interactive Recursion &amp; Call Stack Unwinding Lab
          </h2>
        </div>
        <p className="text-sm text-muted-foreground">
          Step through a recursive <code>factorial(n)</code> invocation. Watch the call stack push independent interpreter frames and then unwind as results return.
        </p>

        <div className="rounded-2xl border border-border bg-muted p-5 sm:p-6 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <label className="text-xs font-semibold text-foreground">Select Input n:</label>
              <div className="flex items-center gap-1.5">
                {[1, 2, 3, 4, 5].map((val) => (
                  <button
                    key={val}
                    onClick={() => {
                      setRecursionN(val);
                      setUnwindingStep(0);
                    }}
                    className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition-all ${
                      recursionN === val
                        ? "bg-primary text-primary-foreground shadow"
                        : "bg-muted text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    n = {val}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => setUnwindingStep((prev) => Math.max(0, prev - 1))}
                disabled={unwindingStep === 0}
                className="rounded-lg border border-border px-3 py-1 text-xs font-medium text-foreground disabled:opacity-40"
              >
                &larr; Previous Step
              </button>
              <span className="text-xs font-mono text-muted-foreground">
                Step {unwindingStep} of {maxUnwindSteps}
              </span>
              <button
                onClick={() =>
                  setUnwindingStep((prev) => Math.min(maxUnwindSteps, prev + 1))
                }
                disabled={unwindingStep === maxUnwindSteps}
                className="rounded-lg bg-primary px-3 py-1 text-xs font-medium text-primary-foreground disabled:opacity-40"
              >
                Next Step &rarr;
              </button>
            </div>
          </div>

          {/* Call Stack Graphic */}
          <div className="rounded-xl border border-border bg-muted p-4 space-y-3">
            <div className="flex items-center justify-between text-xs text-muted-foreground border-b border-border-subtle pb-2">
              <span className="font-semibold uppercase tracking-wider">
                _PyInterpreterFrame Stack (Top = Active Frame)
              </span>
              <span>Total Stack Depth: {currentFrames.length}</span>
            </div>

            {currentFrames.length === 0 ? (
              <div className="py-6 text-center text-xs text-muted-foreground">
                Click &ldquo;Next Step&rdquo; to begin pushing frames onto the call stack.
              </div>
            ) : (
              <div className="space-y-2 flex flex-col-reverse">
                {currentFrames.map((frame, idx) => (
                  <div
                    key={idx}
                    className={`flex items-center justify-between rounded-lg border p-3 text-xs transition-all ${
                      idx === currentFrames.length - 1
                        ? "border-primary bg-primary-subtle text-foreground font-semibold shadow"
                        : "border-border-subtle bg-muted text-muted-foreground"
                    }`}
                  >
                    <div className="flex items-center gap-2 font-mono">
                      <span className="rounded bg-scrim/60 px-1.5 py-0.5 text-3xs text-primary-text">
                        Frame #{frame.n}
                      </span>
                      <span>{frame.call}</span>
                    </div>
                    <span className="text-xs">{frame.status}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* 09 / Common Anti-Patterns & Pitfalls */}
      <section id="anti-patterns" className="space-y-6">
        <div className="flex items-center gap-2 border-b border-border pb-3">
          <AlertTriangle className="text-warning-text" size={20} />
          <h2 className="text-xl font-bold tracking-tight text-foreground">
            09 / Common Anti-Patterns &amp; Pitfalls
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          {pitfalls.map((pitfall: any, idx: number) => (
            <div
              key={idx}
              className="space-y-3 rounded-2xl border border-warning-border bg-warning-subtle p-5"
            >
              <div className="flex items-center gap-2 text-warning-text font-semibold text-sm">
                <Bug size={16} />
                <span>{pitfall.name || pitfall.title}</span>
              </div>
              <p className="text-xs text-muted-foreground leading-relaxed">
                {pitfall.explanation}
              </p>
              <div className="space-y-2">
                <div>
                  <span className="text-3xs font-bold uppercase tracking-wider text-danger-text">
                    Flawed Implementation
                  </span>
                  <pre className="mt-1 overflow-x-auto rounded-lg bg-muted p-2.5 font-mono text-2xs text-danger-text">
                    {pitfall.bad_code}
                  </pre>
                </div>
                <div>
                  <span className="text-3xs font-bold uppercase tracking-wider text-success-text">
                    Correct Pattern
                  </span>
                  <pre className="mt-1 overflow-x-auto rounded-lg bg-muted p-2.5 font-mono text-2xs text-success-text">
                    {pitfall.good_code}
                  </pre>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 10 / Edge Cases */}
      <section id="edge-cases" className="space-y-6">
        <div className="flex items-center gap-2 border-b border-border pb-3">
          <ShieldCheck className="text-primary-text" size={20} />
          <h2 className="text-xl font-bold tracking-tight text-foreground">
            10 / Compiler Edge Cases &amp; Quirks
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {edgeCases.map((ec: any, idx: number) => (
            <div
              key={idx}
              className="space-y-2 rounded-xl border border-border bg-muted p-4"
            >
              <div className="font-semibold text-sm text-foreground">{ec.case}</div>
              <p className="text-xs text-muted-foreground leading-relaxed">{ec.behavior}</p>
              <pre className="overflow-x-auto rounded-lg bg-muted p-2.5 font-mono text-2xs text-foreground">
                {ec.example}
              </pre>
              {ec.output && (
                <div className="text-2xs text-muted-foreground font-mono bg-muted p-2 rounded">
                  Output: {ec.output.trim()}
                </div>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* 11 / Memory & Performance Tradeoffs */}
      <section id="performance" className="space-y-6">
        <div className="flex items-center gap-2 border-b border-border pb-3">
          <Zap className="text-primary-text" size={20} />
          <h2 className="text-xl font-bold tracking-tight text-foreground">
            11 / Execution Performance &amp; Memory Tradeoffs
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {Object.entries((lessonData as any).memory_performance_tradeoffs || {}).map(
            ([key, desc]: [string, any], idx: number) => (
              <div
                key={idx}
                className="space-y-1.5 rounded-xl border border-border bg-muted p-4"
              >
                <div className="text-xs font-bold uppercase tracking-wider text-primary-text">
                  {key.replace(/_/g, " ")}
                </div>
                <p className="text-xs text-muted-foreground leading-relaxed">{desc}</p>
              </div>
            ),
          )}
        </div>
      </section>

      {/* 12 / Production Workflow */}
      <section id="workflow" className="space-y-6">
        <div className="flex items-center gap-2 border-b border-border pb-3">
          <Workflow className="text-primary-text" size={20} />
          <h2 className="text-xl font-bold tracking-tight text-foreground">
            12 / Engineering Workflow: Choosing Scope Patterns
          </h2>
        </div>

        <div className="space-y-3 rounded-2xl border border-border bg-muted p-5">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-border-subtle bg-background p-4 space-y-2">
              <span className="text-xs font-bold text-primary-text">Rule 1: Pure Functions First</span>
              <p className="text-xs text-muted-foreground">
                Always pass parameters in and return values out. Avoid mutating module globals or using <code>global</code> unless managing singleton lifecycle state.
              </p>
            </div>
            <div className="rounded-xl border border-border-subtle bg-background p-4 space-y-2">
              <span className="text-xs font-bold text-info-text">Rule 2: Closures for Factories</span>
              <p className="text-xs text-muted-foreground">
                Use <code>nonlocal</code> inside nested function factories (e.g. rate limiters, caching decorators) where persistent private state is required without building a class.
              </p>
            </div>
            <div className="rounded-xl border border-border-subtle bg-background p-4 space-y-2">
              <span className="text-xs font-bold text-success-text">Rule 3: Tail Loops &gt; Deep Recursion</span>
              <p className="text-xs text-muted-foreground">
                Python has no TCO. For tree traversals with unbounded depth (&gt; 1000 items), convert recursion into an iterative loop with an explicit list stack.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 13 / Real-World Applications */}
      <section id="real-world" className="space-y-6">
        <div className="flex items-center gap-2 border-b border-border pb-3">
          <Server className="text-primary-text" size={20} />
          <h2 className="text-xl font-bold tracking-tight text-foreground">
            13 / Real-World Production Architecture
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {realWorld.map((app: any, idx: number) => (
            <div
              key={idx}
              className="space-y-2 rounded-xl border border-border bg-muted p-4"
            >
              <span className="text-xs font-bold uppercase tracking-wider text-primary-text">
                {app.industry || "System Engineering"}
              </span>
              <h3 className="text-sm font-semibold text-foreground">{app.title}</h3>
              <p className="text-xs text-muted-foreground leading-relaxed">
                {app.description || app.company_context || app.explanation}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* 14 / Self-Check Quiz Booster */}
      <section id="quiz-booster" className="space-y-6">
        <div className="flex items-center justify-between border-b border-border pb-3">
          <div className="flex items-center gap-2">
            <ListChecks className="text-primary-text" size={20} />
            <h2 className="text-xl font-bold tracking-tight text-foreground">
              14 / Instant Self-Check Quiz Booster
            </h2>
          </div>
          <span className="rounded-full bg-primary-subtle px-2.5 py-0.5 text-xs font-semibold text-primary-text">
            {quizList.length} Questions
          </span>
        </div>

        <div className="space-y-5">
          {quizList.map((qItem: any, idx: number) => {
            const selected = quizAnswers[idx];
            const isCorrect = selected === qItem.answer;
            const isRevealed = revealedExplanations[idx];

            return (
              <div
                key={qItem.id || idx}
                className="space-y-3 rounded-2xl border border-border bg-muted p-5"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1">
                    <span className="text-3xs font-bold uppercase tracking-wider text-primary-text">
                      Question {idx + 1} of {quizList.length} &bull; {qItem.difficulty || "Core"}
                    </span>
                    <div
                      className="text-sm font-medium text-foreground"
                      dangerouslySetInnerHTML={{ __html: qItem.q }}
                    />
                  </div>
                  {selected !== undefined && (
                    <span
                      className={`shrink-0 rounded px-2 py-0.5 text-xs font-semibold ${
                        isCorrect
                          ? "bg-success-subtle text-success-text"
                          : "bg-danger-subtle text-danger-text"
                      }`}
                    >
                      {isCorrect ? "Correct" : "Try Again"}
                    </span>
                  )}
                </div>

                {/* Options */}
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {qItem.options.map((opt: string, optIdx: number) => {
                    const isChosen = selected === optIdx;
                    let optStyle =
                      "border-border bg-background text-muted-foreground hover:border-primary-border hover:text-foreground";
                    if (isChosen) {
                      optStyle = isCorrect
                        ? "border-success bg-success-subtle text-success-text font-semibold"
                        : "border-danger bg-danger-subtle text-danger-text font-semibold";
                    }

                    return (
                      <button
                        key={optIdx}
                        onClick={() => {
                          setQuizAnswers((prev) => ({
                            ...prev,
                            [idx]: optIdx,
                          }));
                          setRevealedExplanations((prev) => ({
                            ...prev,
                            [idx]: true,
                          }));
                        }}
                        className={`flex items-center gap-2 rounded-xl border p-3 text-left text-xs transition-all ${focusRing} ${optStyle}`}
                      >
                        <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-current text-3xs">
                          {String.fromCharCode(65 + optIdx)}
                        </span>
                        <span className="leading-snug">{opt}</span>
                      </button>
                    );
                  })}
                </div>

                {/* Explanation */}
                {isRevealed && (
                  <div className="rounded-xl border border-border-subtle bg-muted p-3.5 text-xs text-muted-foreground leading-relaxed">
                    <span className="font-semibold text-foreground">Explanation: </span>
                    {qItem.explain}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* 15 / Guided Practice Labs */}
      <section id="guided-exercises" className="space-y-6">
        <div className="flex items-center gap-2 border-b border-border pb-3">
          <Lightbulb className="text-primary-text" size={20} />
          <h2 className="text-xl font-bold tracking-tight text-foreground">
            15 / Guided Practice Labs &amp; Test Suites
          </h2>
        </div>

        <div className="space-y-6">
          {((lessonData as any).practice_exercises || []).map((ex: any, idx: number) => {
            const isSolRevealed = revealedSolutions[idx];
            const isHintRevealed = revealedHints[idx];

            return (
              <div
                key={ex.id || idx}
                className="space-y-4 rounded-2xl border border-border bg-muted p-5 sm:p-6"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="rounded bg-primary-subtle px-2 py-0.5 text-xs font-semibold text-primary-text">
                      Lab {idx + 1}
                    </span>
                    <h3 className="text-base font-semibold text-foreground">{ex.title}</h3>
                  </div>
                  <span className="text-xs font-medium text-muted-foreground">
                    Difficulty: {ex.difficulty}
                  </span>
                </div>

                <p className="text-sm text-muted-foreground leading-relaxed">{ex.problem}</p>

                {/* Starter Code */}
                <div>
                  <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                    Starter Code
                  </span>
                  <pre className="mt-1 overflow-x-auto rounded-xl bg-muted p-3 font-mono text-xs text-foreground">
                    {ex.starter_code}
                  </pre>
                </div>

                {/* Verification Suite */}
                <div>
                  <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                    Automated Verification Assertions
                  </span>
                  <pre className="mt-1 overflow-x-auto rounded-xl bg-muted p-3 font-mono text-xs text-success-text">
                    {ex.tests}
                  </pre>
                </div>

                {/* Hint & Solution Toggles */}
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  {ex.hint && (
                    <button
                      onClick={() =>
                        setRevealedHints((prev) => ({
                          ...prev,
                          [idx]: !prev[idx],
                        }))
                      }
                      className="rounded-lg border border-border px-3 py-1 text-xs font-medium text-muted-foreground hover:text-foreground"
                    >
                      {isHintRevealed ? "Hide Hint" : "Need a Hint?"}
                    </button>
                  )}
                  <button
                    onClick={() =>
                      setRevealedSolutions((prev) => ({
                        ...prev,
                        [idx]: !prev[idx],
                      }))
                    }
                    className="flex items-center gap-1 rounded-lg bg-primary-subtle px-3 py-1 text-xs font-medium text-primary-text hover:bg-primary-subtle"
                  >
                    {isSolRevealed ? (
                      <>
                        <EyeOff size={13} /> Hide Solution
                      </>
                    ) : (
                      <>
                        <Eye size={13} /> Reveal Verified Solution
                      </>
                    )}
                  </button>
                </div>

                {isHintRevealed && (
                  <div className="rounded-xl border border-warning-border bg-warning-subtle p-3 text-xs text-warning-text">
                    <strong>Hint: </strong>
                    {ex.hint}
                  </div>
                )}

                {isSolRevealed && (
                  <div className="space-y-2 rounded-xl border border-success-border bg-muted p-4">
                    <span className="text-xs font-bold uppercase tracking-wider text-success-text">
                      Official Reference Solution
                    </span>
                    <pre className="overflow-x-auto font-mono text-xs text-success-text">
                      {ex.solution_code}
                    </pre>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* 16 / Debugging Lab */}
      <section id="debugging-lab" className="space-y-6">
        <div className="flex items-center gap-2 border-b border-border pb-3">
          <Bug className="text-primary-text" size={20} />
          <h2 className="text-xl font-bold tracking-tight text-foreground">
            16 / Production Debugging Lab
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {((lessonData as any).debugging_scenarios || []).map((scenario: any, idx: number) => (
            <div
              key={idx}
              className="space-y-2 rounded-xl border border-border bg-muted p-4"
            >
              <span className="text-xs font-bold text-danger-text">
                Issue: {scenario.scenario}
              </span>
              <div className="text-xs text-muted-foreground">
                <strong>Symptom: </strong>
                <code>{scenario.symptom}</code>
              </div>
              <div className="text-xs text-muted-foreground">
                <strong>Root Cause: </strong>
                {scenario.cause}
              </div>
              <div className="rounded-lg bg-success-subtle p-2.5 text-xs text-success-text">
                <strong>Resolution: </strong>
                {scenario.resolution}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 17 / Cheatsheet & Key Takeaways */}
      <section id="takeaways-cheatsheet" className="space-y-6">
        <div className="flex items-center gap-2 border-b border-border pb-3">
          <CheckCircle2 className="text-primary-text" size={20} />
          <h2 className="text-xl font-bold tracking-tight text-foreground">
            17 / Key Takeaways &amp; Executive Summary
          </h2>
        </div>

        <div className="space-y-4 rounded-2xl border border-primary-border bg-primary-subtle p-5 sm:p-6">
          <ul className="space-y-2 text-xs text-muted-foreground sm:text-sm">
            {((lessonData as any).key_takeaways || (lessonData as any).keyTakeaways || []).map(
              (point: string, idx: number) => (
                <li key={idx} className="flex items-start gap-2">
                  <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
                  <span className="text-foreground">{point}</span>
                </li>
              ),
            )}
          </ul>
        </div>
      </section>
    </article>
  );
}
