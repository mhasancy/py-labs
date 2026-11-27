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
  Sparkles,
  ListChecks,
  Eye,
  EyeOff,
  Cpu,
  Boxes,
  FileText,
  ShieldCheck,
  Workflow,
  Split,
} from "lucide-react";
import { CodeCard } from "@/components/code";
import type { LessonSummary } from "@/lib/assessment-contract";
import lessonData from "@/content/lessons-public/recursion.json";
import { parseTierHeading } from "@/lib/level-tiers";
import { useLessonSecrets } from "./use-lesson-secrets";
import { focusRing, RevealNotice } from "./shared";

const NAV_ITEMS = [
  { id: "foundations", label: "01 / Foundations" },
  { id: "anatomy", label: "02 / Anatomy & Phases" },
  { id: "under-the-hood", label: "03 / CPython Call Stack" },
  { id: "comparison-matrix", label: "04 / Recursion Matrix" },
  { id: "syntax-reference", label: "05 / Syntax Reference" },
  { id: "walkthroughs", label: "06 / Walkthroughs" },
  { id: "call-stack-simulator", label: "07 / Stack Simulator" },
  { id: "tree-recursion-lab", label: "08 / Tree vs. Memoization" },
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

export function RecursionView({ lesson, signedIn = false }: { lesson: LessonSummary; signedIn?: boolean }) {
  const secrets = useLessonSecrets(lesson.id, signedIn);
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

  // Navigation scrollspy
  const [activeTab, setActiveTab] = useState<string>("foundations");
  const navTrackRef = useRef<HTMLDivElement>(null);

  // Section 07 Stack Simulator state
  const [selectedAlgo, setSelectedAlgo] = useState<"fact" | "sum" | "countdown">("fact");
  const [algoN, setAlgoN] = useState<number>(4);
  const [currentStep, setCurrentStep] = useState<number>(0);

  // Section 08 Tree vs Memoization state
  const [useMemoization, setUseMemoization] = useState<boolean>(false);
  const [fibInput, setFibInput] = useState<number>(5);

  // Quiz Booster state
  const quizList: any[] = (lessonData as any).interactive_quiz || [];
  const quizPath = "interactive_quiz";
  const labsPath = "practice_exercises";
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

  // Simulator steps calculation
  const totalSteps = selectedAlgo === "countdown" ? algoN + 1 : algoN * 2;
  const getSimulatedFrames = () => {
    const frames = [];
    if (selectedAlgo === "countdown") {
      const depth = Math.min(currentStep, algoN);
      for (let i = algoN; i >= algoN - depth; i--) {
        frames.push({
          call: `countdown(${i})`,
          state: i === 0 ? "Base Case Hit: 'Liftoff!'" : "Recursing...",
          n: i,
        });
      }
    } else if (selectedAlgo === "fact") {
      const depth = currentStep <= algoN ? currentStep : Math.max(0, algoN - (currentStep - algoN));
      for (let i = algoN; i >= algoN - depth + 1 && i >= 1; i--) {
        frames.push({
          call: `factorial(${i})`,
          state:
            currentStep > algoN && i === algoN - depth + 1
              ? `Unwinding: returning ${i === 1 ? 1 : i}`
              : i === 1 && currentStep === algoN
              ? "Base Case Hit: return 1"
              : "Waiting for sub-call",
          n: i,
        });
      }
    } else {
      // Sum digits (e.g. 456)
      const depth = currentStep <= algoN ? currentStep : Math.max(0, algoN - (currentStep - algoN));
      for (let i = 1; i <= depth; i++) {
        frames.push({
          call: `sum_to(${i})`,
          state:
            currentStep > algoN && i === depth
              ? `Unwinding: returning ${i}`
              : i === 1 && currentStep === algoN
              ? "Base Case: return 1"
              : "Waiting for sub-call",
          n: i,
        });
      }
    }
    return frames;
  };

  const activeFrames = getSimulatedFrames();

  // Tree vs memo metrics
  const getFibMetrics = (n: number, memo: boolean) => {
    if (memo) {
      return {
        totalCalls: n <= 1 ? 1 : n,
        stackDepth: n,
        complexity: "O(N) Linear Time",
        desc: "Each subproblem fib(k) is calculated exactly once and cached in functools.lru_cache.",
      };
    }
    // Naive recursive fib calls = 2 * fib(n+1) - 1
    const calls = [1, 1, 3, 5, 9, 15, 25, 41, 67, 109, 177];
    return {
      totalCalls: calls[n] || Math.pow(2, n),
      stackDepth: n,
      complexity: "O(2^N) Exponential Time",
      desc: "Redundant recalculations explode into an exponential binary tree without memoization.",
    };
  };

  const fibMetrics = getFibMetrics(fibInput, useMemoization);

  return (
    <article className="mx-auto max-w-[960px] space-y-12">
      {/* 00 / Sticky Horizontal Sub-Nav */}
      <nav
        aria-label="Lesson sections"
        className="sticky top-16 z-30 -mx-4 border-b border-border/70 bg-bg/90 px-4 py-2.5 backdrop-blur-md sm:-mx-6 sm:px-6"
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
                  ? "bg-primary text-primary-fg shadow-sm"
                  : "text-muted-fg hover:bg-muted/60 hover:text-fg"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </nav>

      {/* 01 / Foundations */}
      <section id="foundations" className="space-y-6 pt-2">
        <header className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-md bg-primary/10 px-2.5 py-0.5 text-xs font-semibold text-primary">
              Module 05 &bull; Lesson 05
            </span>
            <span className="rounded-md bg-secondary/15 px-2.5 py-0.5 text-xs font-semibold text-secondary-fg">
              {(lessonData as any).difficulty || "Intermediate"}
            </span>
            <span className="flex items-center gap-1 text-xs text-muted-fg">
              <Clock size={12} /> {lesson.minutes || 25} mins read
            </span>
          </div>
          <h1 className="text-3xl font-bold tracking-tight text-fg sm:text-4xl">
            {lessonData.title || "Recursion & the Call Stack"}
          </h1>
          <p className="text-base text-muted-fg sm:text-lg">
            {lessonData.summary ||
              "Solve self-referential problems with termination base cases, stack frame tracing, and recursion limits."}
          </p>
        </header>

        {/* Mental Model Russian Nesting Dolls */}
        <div className="rounded-2xl border border-border/80 bg-muted/20 p-5 sm:p-6">
          <div className="flex items-start gap-3">
            <div className="rounded-xl bg-primary/10 p-2.5 text-primary">
              <Layers size={22} />
            </div>
            <div className="space-y-2">
              <h2 className="text-lg font-semibold text-fg">
                The Russian Nesting Dolls (Matryoshka) Mental Model
              </h2>
              <p className="text-sm leading-relaxed text-muted-fg">
                {lessonData.mental_model ||
                  "Think of recursion as a stack of Russian nesting dolls (matryoshka) or a detective delegating a problem. A detective receives a large case (e.g. search a 10-story building). Instead of searching the whole building themselves, they inspect the 10th floor and hire a sub-detective to search the remaining 9 floors. This continues until reaching the ground floor (the base case), where there is nothing left to delegate. Results bubble all the way back up to the caller."}
              </p>
              <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                <div className="rounded-lg border border-primary/20 bg-primary/5 p-3 text-center">
                  <div className="text-xs font-semibold uppercase text-primary">1. Winding Phase</div>
                  <div className="text-xs text-muted-fg">Pushes pending sub-calls onto call stack</div>
                </div>
                <div className="rounded-lg border border-emerald-500/20 bg-emerald-500/5 p-3 text-center">
                  <div className="text-xs font-semibold uppercase text-emerald-400">2. Base Case</div>
                  <div className="text-xs text-muted-fg">Terminal halting condition reached</div>
                </div>
                <div className="rounded-lg border border-blue-500/20 bg-blue-500/5 p-3 text-center">
                  <div className="text-xs font-semibold uppercase text-blue-400">3. Unwinding Phase</div>
                  <div className="text-xs text-muted-fg">Pops frames, returns computed values up</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 02 / Anatomy & Phases */}
      <section id="anatomy" className="space-y-6">
        <div className="flex items-center gap-2 border-b border-border/70 pb-3">
          <Terminal className="text-primary" size={20} />
          <h2 className="text-xl font-bold tracking-tight text-fg">
            02 / Anatomy of Every Valid Recursive Function
          </h2>
        </div>
        <p className="text-sm text-muted-fg">
          Every recursive algorithm must combine two essential building blocks: a termination guard and a self-referential reduction step.
        </p>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="rounded-xl border border-border/80 bg-muted/10 p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-emerald-400">
                1. The Base Case (Stopping Rule)
              </span>
              <span className="rounded bg-emerald-500/10 px-2 py-0.5 text-[10px] font-medium text-emerald-400">
                Terminal Guard
              </span>
            </div>
            <pre className="mt-3 overflow-x-auto rounded-lg bg-black/40 p-3 font-mono text-xs text-fg">
              {`if n <= 1:
    return 1  # Terminal value, no more recursive calls`}
            </pre>
            <p className="mt-2 text-xs text-muted-fg">
              Guards against infinite loops. Without a reachable base case, Python exceeds <code>sys.getrecursionlimit()</code> and raises <code>RecursionError</code>.
            </p>
          </div>

          <div className="rounded-xl border border-border/80 bg-muted/10 p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-primary">
                2. The Recursive Step (Reduction)
              </span>
              <span className="rounded bg-primary/10 px-2 py-0.5 text-[10px] font-medium text-primary">
                Problem Shrink
              </span>
            </div>
            <pre className="mt-3 overflow-x-auto rounded-lg bg-black/40 p-3 font-mono text-xs text-fg">
              {`return n * factorial(n - 1)
# Reduces problem size strictly toward base case`}
            </pre>
            <p className="mt-2 text-xs text-muted-fg">
              The function calls itself with a strictly smaller or simpler input argument, combining the sub-result upon return.
            </p>
          </div>
        </div>
      </section>

      {/* 03 / CPython Call Stack Internals */}
      <section id="under-the-hood" className="space-y-6">
        <div className="flex items-center gap-2 border-b border-border/70 pb-3">
          <Cpu className="text-primary" size={20} />
          <h2 className="text-xl font-bold tracking-tight text-fg">
            03 / CPython Interpreter Frame Stack Internals
          </h2>
        </div>

        <div className="space-y-4 rounded-xl border border-border/80 bg-muted/15 p-5">
          <p className="text-sm leading-relaxed text-muted-fg">
            Under the hood, recursive execution in CPython is driven by linked <code>_PyInterpreterFrame</code> structures on the runtime stack:
          </p>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="rounded-lg border border-border/60 bg-bg p-3.5 space-y-1.5">
              <div className="text-xs font-semibold text-primary">1. Frame Allocation (Winding)</div>
              <p className="text-xs text-muted-fg">
                The <code>CALL</code> opcode allocates a new <code>_PyInterpreterFrame</code> containing private <code>fastlocals</code> slots, an evaluation stack, and a pointer linking back to the calling frame (<code>frame-&gt;previous</code>).
              </p>
            </div>
            <div className="rounded-lg border border-border/60 bg-bg p-3.5 space-y-1.5">
              <div className="text-xs font-semibold text-blue-400">2. Frame Teardown (Unwinding)</div>
              <p className="text-xs text-muted-fg">
                Upon encountering <code>RETURN_VALUE</code>, CPython pops the active frame, decrements reference counts of its locals, restores the caller frame, and pushes the return value onto the caller evaluation stack.
              </p>
            </div>
            <div className="rounded-lg border border-border/60 bg-bg p-3.5 space-y-1.5">
              <div className="text-xs font-semibold text-amber-400">3. The 1000-Frame Safeguard</div>
              <p className="text-xs text-muted-fg">
                CPython monitors active call frame depth. If depth exceeds <code>sys.getrecursionlimit()</code> (default 1000), it raises <code>RecursionError</code> to prevent OS C-stack overflow segfaults.
              </p>
            </div>
            <div className="rounded-lg border border-border/60 bg-bg p-3.5 space-y-1.5">
              <div className="text-xs font-semibold text-purple-400">4. Guido&apos;s Rejection of TCO</div>
              <p className="text-xs text-muted-fg">
                Tail Call Optimization (TCO) was intentionally omitted from Python so that full, pristine stack traces are preserved in all exception tracebacks.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 04 / Comparison Matrix: Recursion vs Iteration */}
      <section id="comparison-matrix" className="space-y-6">
        <div className="flex items-center gap-2 border-b border-border/70 pb-3">
          <Boxes className="text-primary" size={20} />
          <h2 className="text-xl font-bold tracking-tight text-fg">
            04 / Recursion vs. Iteration Technical Matrix
          </h2>
        </div>

        <div className="overflow-x-auto rounded-xl border border-border/80">
          <table className="w-full text-left text-xs">
            <thead className="bg-muted/40 font-semibold uppercase tracking-wider text-muted-fg">
              <tr>
                <th className="p-3">Dimension</th>
                <th className="p-3">Recursive Approach</th>
                <th className="p-3">Iterative Approach</th>
                <th className="p-3">Heap Stack Approach</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60 font-mono text-[11px]">
              <tr className="hover:bg-muted/10">
                <td className="p-3 font-sans font-medium text-fg">Memory Storage</td>
                <td className="p-3 text-red-400">Interpreter Stack Frames</td>
                <td className="p-3 text-emerald-400 font-bold">Single Frame (Zero extra)</td>
                <td className="p-3 text-blue-400">Heap-allocated List</td>
              </tr>
              <tr className="hover:bg-muted/10">
                <td className="p-3 font-sans font-medium text-fg">Depth Limit</td>
                <td className="p-3 text-amber-400">~1,000 frames</td>
                <td className="p-3 text-emerald-400 font-bold">Unlimited (RAM bounded)</td>
                <td className="p-3 text-emerald-400 font-bold">Millions of items</td>
              </tr>
              <tr className="hover:bg-muted/10">
                <td className="p-3 font-sans font-medium text-fg">Speed Overhead</td>
                <td className="p-3 text-muted-fg">Frame alloc &amp; pop overhead</td>
                <td className="p-3 text-emerald-400 font-bold">3-5x faster in tight loops</td>
                <td className="p-3 text-muted-fg">List append/pop overhead</td>
              </tr>
              <tr className="hover:bg-muted/10">
                <td className="p-3 font-sans font-medium text-fg">Code Elegance</td>
                <td className="p-3 text-primary font-bold">High for nested/tree data</td>
                <td className="p-3 text-muted-fg">Complex manual tracking</td>
                <td className="p-3 text-muted-fg">Moderate boilerplate</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      {/* 05 / Syntax Reference Table */}
      <section id="syntax-reference" className="space-y-6">
        <div className="flex items-center gap-2 border-b border-border/70 pb-3">
          <FileText className="text-primary" size={20} />
          <h2 className="text-xl font-bold tracking-tight text-fg">
            05 / Official Syntax &amp; Machinery Reference
          </h2>
        </div>

        <div className="space-y-3">
          {((lessonData as any).syntax_reference_table || []).map((row: any, idx: number) => (
            <div
              key={idx}
              className="flex flex-col gap-2 rounded-xl border border-border/80 bg-muted/10 p-4 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-fg">{row.component}</span>
                  <span className="rounded bg-primary/10 px-2 py-0.5 font-mono text-[10px] text-primary">
                    {row.syntax_structure}
                  </span>
                </div>
                <p className="text-xs text-muted-fg">{row.role}</p>
                <div className="text-[11px] text-amber-400">
                  <strong>Risk of omission: </strong>
                  {row.consequence_of_omission}
                </div>
              </div>
              <div className="font-mono text-xs text-muted-fg bg-black/30 px-3 py-1.5 rounded-lg border border-border/50">
                <code>{row.example}</code>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 06 / Walkthroughs */}
      <section id="walkthroughs" className="space-y-6">
        <div className="flex items-center gap-2 border-b border-border/70 pb-3">
          <Sparkles className="text-primary" size={20} />
          <h2 className="text-xl font-bold tracking-tight text-fg">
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
                className="space-y-3 rounded-2xl border border-border/80 bg-muted/10 p-5 sm:p-6"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    {tier && (
                      <span className={tier.className}>
                        {tier.label}
                      </span>
                    )}
                    <h3 className="text-base font-semibold text-fg">{cleanTitle}</h3>
                  </div>
                  <span className="text-xs font-medium text-muted-fg">
                    {example.difficulty || "Core"}
                  </span>
                </div>
                <p className="text-sm text-muted-fg">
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

      {/* 07 / Live Call Stack & Unwinding Simulator */}
      <section id="call-stack-simulator" className="space-y-6">
        <div className="flex items-center gap-2 border-b border-border/70 pb-3">
          <Workflow className="text-primary" size={20} />
          <h2 className="text-xl font-bold tracking-tight text-fg">
            07 / Live Call Stack &amp; Unwinding Simulator
          </h2>
        </div>
        <p className="text-sm text-muted-fg">
          Select an algorithm and step forward/backward to watch CPython push frames during winding and pop frames during unwinding.
        </p>

        <div className="rounded-2xl border border-border/80 bg-muted/15 p-5 sm:p-6 space-y-6">
          {/* Controls */}
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold text-fg">Algorithm:</span>
              <button
                onClick={() => {
                  setSelectedAlgo("fact");
                  setCurrentStep(0);
                }}
                className={`rounded-lg px-2.5 py-1 text-xs font-medium transition-all ${
                  selectedAlgo === "fact"
                    ? "bg-primary text-primary-fg shadow"
                    : "bg-muted/40 text-muted-fg hover:text-fg"
                }`}
              >
                factorial(n)
              </button>
              <button
                onClick={() => {
                  setSelectedAlgo("countdown");
                  setCurrentStep(0);
                }}
                className={`rounded-lg px-2.5 py-1 text-xs font-medium transition-all ${
                  selectedAlgo === "countdown"
                    ? "bg-primary text-primary-fg shadow"
                    : "bg-muted/40 text-muted-fg hover:text-fg"
                }`}
              >
                countdown(n)
              </button>
              <button
                onClick={() => {
                  setSelectedAlgo("sum");
                  setCurrentStep(0);
                }}
                className={`rounded-lg px-2.5 py-1 text-xs font-medium transition-all ${
                  selectedAlgo === "sum"
                    ? "bg-primary text-primary-fg shadow"
                    : "bg-muted/40 text-muted-fg hover:text-fg"
                }`}
              >
                sum_to(n)
              </button>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-fg">n:</span>
              {[2, 3, 4, 5].map((val) => (
                <button
                  key={val}
                  onClick={() => {
                    setAlgoN(val);
                    setCurrentStep(0);
                  }}
                  className={`rounded-lg px-2 py-0.5 text-xs font-semibold transition-all ${
                    algoN === val
                      ? "bg-primary text-primary-fg shadow"
                      : "bg-muted/40 text-muted-fg hover:text-fg"
                  }`}
                >
                  {val}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => setCurrentStep((prev) => Math.max(0, prev - 1))}
                disabled={currentStep === 0}
                className="rounded-lg border border-border px-3 py-1 text-xs font-medium text-fg disabled:opacity-40"
              >
                &larr; Prev Step
              </button>
              <span className="text-xs font-mono text-muted-fg">
                Step {currentStep} of {totalSteps}
              </span>
              <button
                onClick={() =>
                  setCurrentStep((prev) => Math.min(totalSteps, prev + 1))
                }
                disabled={currentStep === totalSteps}
                className="rounded-lg bg-primary px-3 py-1 text-xs font-medium text-primary-fg disabled:opacity-40"
              >
                Next Step &rarr;
              </button>
            </div>
          </div>

          {/* Call Stack Graphic */}
          <div className="rounded-xl border border-border/70 bg-black/40 p-4 space-y-3">
            <div className="flex items-center justify-between text-xs text-muted-fg border-b border-border/50 pb-2">
              <span className="font-semibold uppercase tracking-wider">
                Call Stack Frames (Top of stack = Active executing frame)
              </span>
              <span>Active Depth: {activeFrames.length}</span>
            </div>

            {activeFrames.length === 0 ? (
              <div className="py-8 text-center text-xs text-muted-fg">
                Execution not started. Click &ldquo;Next Step&rdquo; to begin winding frames onto the call stack.
              </div>
            ) : (
              <div className="space-y-2 flex flex-col-reverse">
                {activeFrames.map((frame, idx) => (
                  <div
                    key={idx}
                    className={`flex items-center justify-between rounded-lg border p-3 text-xs transition-all ${
                      idx === activeFrames.length - 1
                        ? "border-primary bg-primary/20 text-fg font-semibold shadow"
                        : "border-border/60 bg-muted/20 text-muted-fg"
                    }`}
                  >
                    <div className="flex items-center gap-2 font-mono">
                      <span className="rounded bg-black/60 px-1.5 py-0.5 text-[10px] text-primary">
                        Frame #{frame.n}
                      </span>
                      <span>{frame.call}</span>
                    </div>
                    <span className="text-xs">{frame.state}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* 08 / Tree Recursion vs. Memoization Lab */}
      <section id="tree-recursion-lab" className="space-y-6">
        <div className="flex items-center gap-2 border-b border-border/70 pb-3">
          <Split className="text-primary" size={20} />
          <h2 className="text-xl font-bold tracking-tight text-fg">
            08 / Tree Recursion vs. Memoization Lab (Fibonacci)
          </h2>
        </div>
        <p className="text-sm text-muted-fg">
          Compare the exponential cost of un-memoized tree recursion against cached O(N) linear memoization with <code>@functools.lru_cache</code>.
        </p>

        <div className="rounded-2xl border border-border/80 bg-muted/15 p-5 sm:p-6 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <label className="text-xs font-semibold text-fg">Input n:</label>
              <div className="flex items-center gap-1.5">
                {[3, 4, 5, 6, 7].map((val) => (
                  <button
                    key={val}
                    onClick={() => setFibInput(val)}
                    className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition-all ${
                      fibInput === val
                        ? "bg-primary text-primary-fg shadow"
                        : "bg-muted/40 text-muted-fg hover:text-fg"
                    }`}
                  >
                    n = {val}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-2">
              <label className="text-xs font-semibold text-fg">Optimization:</label>
              <button
                onClick={() => setUseMemoization(!useMemoization)}
                className={`rounded-lg px-3 py-1 text-xs font-semibold transition-all ${
                  useMemoization
                    ? "bg-emerald-500 text-white shadow"
                    : "bg-muted/40 text-muted-fg hover:text-fg"
                }`}
              >
                {useMemoization ? "✓ @lru_cache ENABLED" : "Naive Tree Recursion"}
              </button>
            </div>
          </div>

          {/* Metrics display */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="rounded-xl border border-border/70 bg-bg p-4 text-center">
              <div className="text-xs font-semibold text-muted-fg uppercase">Total Calls Emitted</div>
              <div className="mt-1 text-2xl font-bold text-fg font-mono">
                {fibMetrics.totalCalls}
              </div>
            </div>
            <div className="rounded-xl border border-border/70 bg-bg p-4 text-center">
              <div className="text-xs font-semibold text-muted-fg uppercase">Max Stack Depth</div>
              <div className="mt-1 text-2xl font-bold text-primary font-mono">
                {fibMetrics.stackDepth}
              </div>
            </div>
            <div className="rounded-xl border border-border/70 bg-bg p-4 text-center">
              <div className="text-xs font-semibold text-muted-fg uppercase">Time Complexity</div>
              <div className="mt-1 text-lg font-bold text-emerald-400 font-mono">
                {fibMetrics.complexity}
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-border/70 bg-black/30 p-4 text-xs text-muted-fg leading-relaxed">
            <strong>Architecture Note: </strong> {fibMetrics.desc}
          </div>
        </div>
      </section>

      {/* 09 / Anti-Patterns */}
      <section id="anti-patterns" className="space-y-6">
        <div className="flex items-center gap-2 border-b border-border/70 pb-3">
          <AlertTriangle className="text-amber-400" size={20} />
          <h2 className="text-xl font-bold tracking-tight text-fg">
            09 / Common Anti-Patterns &amp; Pitfalls
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          {pitfalls.map((pitfall: any, idx: number) => (
            <div
              key={idx}
              className="space-y-3 rounded-2xl border border-amber-500/20 bg-amber-500/5 p-5"
            >
              <div className="flex items-center gap-2 text-amber-400 font-semibold text-sm">
                <Bug size={16} />
                <span>{pitfall.name || pitfall.title}</span>
              </div>
              <p className="text-xs text-muted-fg leading-relaxed">
                {pitfall.explanation}
              </p>
              <div className="space-y-2">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-red-400">
                    Flawed Implementation
                  </span>
                  <pre className="mt-1 overflow-x-auto rounded-lg bg-black/40 p-2.5 font-mono text-[11px] text-red-300">
                    {pitfall.bad_code}
                  </pre>
                </div>
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-400">
                    Correct Pattern
                  </span>
                  <pre className="mt-1 overflow-x-auto rounded-lg bg-black/40 p-2.5 font-mono text-[11px] text-emerald-300">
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
        <div className="flex items-center gap-2 border-b border-border/70 pb-3">
          <ShieldCheck className="text-primary" size={20} />
          <h2 className="text-xl font-bold tracking-tight text-fg">
            10 / Compiler Edge Cases &amp; Quirks
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {edgeCases.map((ec: any, idx: number) => (
            <div
              key={idx}
              className="space-y-2 rounded-xl border border-border/80 bg-muted/15 p-4"
            >
              <div className="font-semibold text-sm text-fg">{ec.case}</div>
              <p className="text-xs text-muted-fg leading-relaxed">{ec.behavior}</p>
              <pre className="overflow-x-auto rounded-lg bg-black/40 p-2.5 font-mono text-[11px] text-fg">
                {ec.example}
              </pre>
              {ec.output && (
                <div className="text-[11px] text-muted-fg font-mono bg-black/20 p-2 rounded">
                  Output: {ec.output.trim()}
                </div>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* 11 / Memory & Performance Tradeoffs */}
      <section id="performance" className="space-y-6">
        <div className="flex items-center gap-2 border-b border-border/70 pb-3">
          <Zap className="text-primary" size={20} />
          <h2 className="text-xl font-bold tracking-tight text-fg">
            11 / Execution Performance &amp; Memory Tradeoffs
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {Object.entries((lessonData as any).memory_performance_tradeoffs || {}).map(
            ([key, desc]: [string, any], idx: number) => (
              <div
                key={idx}
                className="space-y-1.5 rounded-xl border border-border/70 bg-muted/10 p-4"
              >
                <div className="text-xs font-bold uppercase tracking-wider text-primary">
                  {key.replace(/_/g, " ")}
                </div>
                <p className="text-xs text-muted-fg leading-relaxed">{desc}</p>
              </div>
            ),
          )}
        </div>
      </section>

      {/* 12 / Production Workflow */}
      <section id="workflow" className="space-y-6">
        <div className="flex items-center gap-2 border-b border-border/70 pb-3">
          <Workflow className="text-primary" size={20} />
          <h2 className="text-xl font-bold tracking-tight text-fg">
            12 / Engineering Workflow: When to Use Recursion
          </h2>
        </div>

        <div className="space-y-3 rounded-2xl border border-border/80 bg-muted/15 p-5">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-border/60 bg-bg p-4 space-y-2">
              <span className="text-xs font-bold text-primary">Use Recursion For Trees</span>
              <p className="text-xs text-muted-fg">
                Nested data structures (ASTs, JSON documents, folder hierarchies, DOM trees) have naturally recursive shapes where recursive decomposition is cleanest.
              </p>
            </div>
            <div className="rounded-xl border border-border/60 bg-bg p-4 space-y-2">
              <span className="text-xs font-bold text-emerald-400">Memoize Overlapping Calls</span>
              <p className="text-xs text-muted-fg">
                Always decorate recursive algorithms with <code>@functools.lru_cache</code> if identical subproblems are solved repeatedly (dynamic programming).
              </p>
            </div>
            <div className="rounded-xl border border-border/60 bg-bg p-4 space-y-2">
              <span className="text-xs font-bold text-blue-400">Heap Stack for Unbounded Depth</span>
              <p className="text-xs text-muted-fg">
                If tree depth can exceed 1,000 levels, refactor to an iterative <code>while stack:</code> loop using a Python list to avoid hitting <code>sys.getrecursionlimit()</code>.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 13 / Real-World Applications */}
      <section id="real-world" className="space-y-6">
        <div className="flex items-center gap-2 border-b border-border/70 pb-3">
          <Server className="text-primary" size={20} />
          <h2 className="text-xl font-bold tracking-tight text-fg">
            13 / Real-World Production Architecture
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {realWorld.map((app: any, idx: number) => (
            <div
              key={idx}
              className="space-y-2 rounded-xl border border-border/80 bg-muted/10 p-4"
            >
              <span className="text-xs font-bold uppercase tracking-wider text-primary">
                {app.industry || "System Engineering"}
              </span>
              <h3 className="text-sm font-semibold text-fg">{app.title}</h3>
              <p className="text-xs text-muted-fg leading-relaxed">
                {app.description || app.company_context || app.explanation}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* 14 / Self-Check Quiz Booster */}
      <section id="quiz-booster" className="space-y-6">
        <div className="flex items-center justify-between border-b border-border/70 pb-3">
          <div className="flex items-center gap-2">
            <ListChecks className="text-primary" size={20} />
            <h2 className="text-xl font-bold tracking-tight text-fg">
              14 / Instant Self-Check Quiz Booster
            </h2>
          </div>
          <span className="rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-semibold text-primary">
            {quizList.length} Questions
          </span>
        </div>

        <RevealNotice message={secrets.noticeFor(quizPath)} />

        <div className="space-y-5">
          {quizList.map((qItem: any, idx: number) => {
            const selected = quizAnswers[idx];
            const isCorrect = selected === secrets.get<number>(`${quizPath}.${idx}.answer`);
            const isRevealed = revealedExplanations[idx];

            return (
              <div
                key={qItem.id || idx}
                className="space-y-3 rounded-2xl border border-border/80 bg-muted/10 p-5"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-primary">
                      Question {idx + 1} of {quizList.length} &bull; {qItem.difficulty || "Core"}
                    </span>
                    <div
                      className="text-sm font-medium text-fg"
                      dangerouslySetInnerHTML={{ __html: qItem.q }}
                    />
                  </div>
                  {selected !== undefined && (
                    <span
                      className={`shrink-0 rounded px-2 py-0.5 text-xs font-semibold ${
                        isCorrect
                          ? "bg-emerald-500/15 text-emerald-400"
                          : "bg-red-500/15 text-red-400"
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
                      "border-border/70 bg-bg text-muted-fg hover:border-primary/50 hover:text-fg";
                    if (isChosen) {
                      optStyle = isCorrect
                        ? "border-emerald-500 bg-emerald-500/15 text-emerald-300 font-semibold"
                        : "border-red-500 bg-red-500/15 text-red-300 font-semibold";
                    }

                    return (
                      <button
                        key={optIdx}
                        onClick={async () => {
                          if (!(await secrets.reveal(`${quizPath}.${idx}.answer`, `${quizPath}.${idx}.explain`))) return;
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
                        <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-current text-[10px]">
                          {String.fromCharCode(65 + optIdx)}
                        </span>
                        <span className="leading-snug">{opt}</span>
                      </button>
                    );
                  })}
                </div>

                {/* Explanation */}
                {isRevealed && (
                  <div className="rounded-xl border border-border/60 bg-black/30 p-3.5 text-xs text-muted-fg leading-relaxed">
                    <span className="font-semibold text-fg">Explanation: </span>
                    {secrets.get<string>(`${quizPath}.${idx}.explain`)}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* 15 / Guided Practice Labs */}
      <section id="guided-exercises" className="space-y-6">
        <div className="flex items-center gap-2 border-b border-border/70 pb-3">
          <Lightbulb className="text-primary" size={20} />
          <h2 className="text-xl font-bold tracking-tight text-fg">
            15 / Guided Practice Labs &amp; Test Suites
          </h2>
        </div>

        <RevealNotice message={secrets.noticeFor(labsPath)} />

        <div className="space-y-6">
          {((lessonData as any).practice_exercises || []).map((ex: any, idx: number) => {
            const isSolRevealed = revealedSolutions[idx];
            const isHintRevealed = revealedHints[idx];
            const labTests = secrets.get<string>(`${labsPath}.${idx}.tests`);

            return (
              <div
                key={ex.id || idx}
                className="space-y-4 rounded-2xl border border-border/80 bg-muted/10 p-5 sm:p-6"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="rounded bg-primary/10 px-2 py-0.5 text-xs font-semibold text-primary">
                      Lab {idx + 1}
                    </span>
                    <h3 className="text-base font-semibold text-fg">{ex.title}</h3>
                  </div>
                  <span className="text-xs font-medium text-muted-fg">
                    Difficulty: {ex.difficulty}
                  </span>
                </div>

                <p className="text-sm text-muted-fg leading-relaxed">{ex.problem}</p>

                {/* Starter Code */}
                <div>
                  <span className="text-xs font-bold uppercase tracking-wider text-muted-fg">
                    Starter Code
                  </span>
                  <pre className="mt-1 overflow-x-auto rounded-xl bg-black/40 p-3 font-mono text-xs text-fg">
                    {ex.starter_code}
                  </pre>
                </div>

                {/* Verification Suite */}
                {isSolRevealed && labTests && (
                <div>
                  <span className="text-xs font-bold uppercase tracking-wider text-muted-fg">
                    Automated Verification Assertions
                  </span>
                  <pre className="mt-1 overflow-x-auto rounded-xl bg-black/40 p-3 font-mono text-xs text-emerald-400">
                    {labTests}
                  </pre>
                </div>
                )}

                {/* Hint & Solution Toggles */}
                <div className="flex flex-wrap items-center gap-2 pt-1">
                                      <button
                      onClick={async () => {
                        if (!isHintRevealed && !(await secrets.reveal(`${labsPath}.${idx}.hint`))) return;
                        setRevealedHints((prev) => ({ ...prev, [idx]: !prev[idx] }));
                      }}
                      className="rounded-lg border border-border px-3 py-1 text-xs font-medium text-muted-fg hover:text-fg"
                    >
                      {isHintRevealed ? "Hide Hint" : "Need a Hint?"}
                    </button>
                  <button
                    onClick={async () => {
                      if (!isSolRevealed && !(await secrets.reveal(`${labsPath}.${idx}.solution_code`, `${labsPath}.${idx}.tests`))) return;
                      setRevealedSolutions((prev) => ({ ...prev, [idx]: !prev[idx] }));
                    }}
                    className="flex items-center gap-1 rounded-lg bg-primary/10 px-3 py-1 text-xs font-medium text-primary hover:bg-primary/20"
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
                  <div className="rounded-xl border border-amber-500/20 bg-amber-500/10 p-3 text-xs text-amber-300">
                    <strong>Hint: </strong>
                    {secrets.get<string>(`${labsPath}.${idx}.hint`)}
                  </div>
                )}

                {isSolRevealed && (
                  <div className="space-y-2 rounded-xl border border-emerald-500/30 bg-black/40 p-4">
                    <span className="text-xs font-bold uppercase tracking-wider text-emerald-400">
                      Official Reference Solution
                    </span>
                    <pre className="overflow-x-auto font-mono text-xs text-emerald-300">
                      {secrets.get<string>(`${labsPath}.${idx}.solution_code`)}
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
        <div className="flex items-center gap-2 border-b border-border/70 pb-3">
          <Bug className="text-primary" size={20} />
          <h2 className="text-xl font-bold tracking-tight text-fg">
            16 / Production Debugging Lab
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {((lessonData as any).debugging_scenarios || []).map((scenario: any, idx: number) => (
            <div
              key={idx}
              className="space-y-2 rounded-xl border border-border/80 bg-muted/15 p-4"
            >
              <span className="text-xs font-bold text-red-400">
                Issue: {scenario.scenario}
              </span>
              <div className="text-xs text-muted-fg">
                <strong>Symptom: </strong>
                <code>{scenario.symptom}</code>
              </div>
              <div className="text-xs text-muted-fg">
                <strong>Root Cause: </strong>
                {scenario.cause}
              </div>
              <div className="rounded-lg bg-emerald-500/10 p-2.5 text-xs text-emerald-300">
                <strong>Resolution: </strong>
                {scenario.resolution}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 17 / Cheatsheet & Key Takeaways */}
      <section id="takeaways-cheatsheet" className="space-y-6">
        <div className="flex items-center gap-2 border-b border-border/70 pb-3">
          <CheckCircle2 className="text-primary" size={20} />
          <h2 className="text-xl font-bold tracking-tight text-fg">
            17 / Key Takeaways &amp; Executive Summary
          </h2>
        </div>

        <div className="space-y-4 rounded-2xl border border-primary/20 bg-primary/5 p-5 sm:p-6">
          <ul className="space-y-2 text-xs text-muted-fg sm:text-sm">
            {((lessonData as any).key_takeaways || (lessonData as any).keyTakeaways || []).map(
              (point: string, idx: number) => (
                <li key={idx} className="flex items-start gap-2">
                  <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
                  <span className="text-fg">{point}</span>
                </li>
              ),
            )}
          </ul>
        </div>
      </section>
    </article>
  );
}
