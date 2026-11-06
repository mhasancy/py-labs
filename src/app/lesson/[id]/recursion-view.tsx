"use client";

/* eslint-disable @typescript-eslint/no-explicit-any */
import React, { useState } from "react";
import {
  AlertTriangle,
  BookOpen,
  Boxes,
  Bug,
  CheckCircle2,
  Cpu,
  Eye,
  EyeOff,
  FileText,
  Layers,
  Lightbulb,
  ListChecks,
  Server,
  ShieldCheck,
  Split,
  Terminal,
  Workflow,
  Zap,
} from "lucide-react";
import { CodeCard } from "@/components/code";
import type { LessonSummary } from "@/lib/assessment-contract";
import lessonData from "@/content/lessons-public/recursion.json";
import { parseTierHeading } from "@/lib/level-tiers";
import { LessonHeader } from "@/components/lesson-frame";
import { useLessonSecrets } from "./use-lesson-secrets";
import { focusRing, RevealNotice } from "./shared";

const NAV_ITEMS = [
  { id: "foundations", label: "Foundations" },
  { id: "anatomy", label: "Anatomy & Phases" },
  { id: "under-the-hood", label: "CPython Call Stack" },
  { id: "comparison-matrix", label: "Recursion Matrix" },
  { id: "syntax-reference", label: "Syntax Reference" },
  { id: "walkthroughs", label: "Walkthroughs" },
  { id: "call-stack-simulator", label: "Stack Simulator" },
  { id: "tree-recursion-lab", label: "Tree vs. Memoization" },
  { id: "anti-patterns", label: "Anti-Patterns" },
  { id: "edge-cases", label: "Edge Cases" },
  { id: "performance", label: "Performance" },
  { id: "workflow", label: "Workflow" },
  { id: "real-world", label: "Real-World" },
  { id: "quiz-booster", label: "Quiz Booster" },
  { id: "guided-exercises", label: "Guided Labs" },
  { id: "debugging-lab", label: "Debugging Lab" },
  { id: "takeaways-cheatsheet", label: "Cheatsheet & FAQ" },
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
      <LessonHeader lesson={lesson} sections={NAV_ITEMS} />

      {/* 01 / Foundations */}
      <section id="foundations" className="space-y-6 pt-2">

        {/* Mental Model Russian Nesting Dolls */}
        <div className="rounded-2xl border border-border bg-muted p-5 sm:p-6">
          <div className="flex items-start gap-3">
            <div className="rounded-xl bg-primary-subtle p-2.5 text-primary-text">
              <Layers size={22} />
            </div>
            <div className="space-y-2">
              <h2 className="text-lg font-semibold text-foreground">
                The Russian Nesting Dolls (Matryoshka) Mental Model
              </h2>
              <p className="text-sm leading-relaxed text-muted-foreground">
                {lessonData.mental_model ||
                  "Think of recursion as a stack of Russian nesting dolls (matryoshka) or a detective delegating a problem. A detective receives a large case (e.g. search a 10-story building). Instead of searching the whole building themselves, they inspect the 10th floor and hire a sub-detective to search the remaining 9 floors. This continues until reaching the ground floor (the base case), where there is nothing left to delegate. Results bubble all the way back up to the caller."}
              </p>
              <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                <div className="rounded-lg border border-primary-border bg-primary-subtle p-3 text-center">
                  <div className="text-xs font-semibold uppercase text-primary-text">1. Winding Phase</div>
                  <div className="text-xs text-muted-foreground">Pushes pending sub-calls onto call stack</div>
                </div>
                <div className="rounded-lg border border-success-border bg-success-subtle p-3 text-center">
                  <div className="text-xs font-semibold uppercase text-success-text">2. Base Case</div>
                  <div className="text-xs text-muted-foreground">Terminal halting condition reached</div>
                </div>
                <div className="rounded-lg border border-info-border bg-info-subtle p-3 text-center">
                  <div className="text-xs font-semibold uppercase text-info-text">3. Unwinding Phase</div>
                  <div className="text-xs text-muted-foreground">Pops frames, returns computed values up</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 02 / Anatomy & Phases */}
      <section id="anatomy" className="space-y-6">
        <div className="flex items-center gap-2 border-b border-border pb-3">
          <Terminal className="text-primary-text" size={20} />
          <h2 className="text-xl font-bold tracking-tight text-foreground">
            Anatomy of Every Valid Recursive Function
          </h2>
        </div>
        <p className="text-sm text-muted-foreground">
          Every recursive algorithm must combine two essential building blocks: a termination guard and a self-referential reduction step.
        </p>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="rounded-xl border border-border bg-muted p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-success-text">
                1. The Base Case (Stopping Rule)
              </span>
              <span className="rounded bg-success-subtle px-2 py-0.5 text-3xs font-medium text-success-text">
                Terminal Guard
              </span>
            </div>
            <pre className="mt-3 overflow-x-auto rounded-lg bg-muted p-3 font-mono text-xs text-foreground">
              {`if n <= 1:
    return 1  # Terminal value, no more recursive calls`}
            </pre>
            <p className="mt-2 text-xs text-muted-foreground">
              Guards against infinite loops. Without a reachable base case, Python exceeds <code>sys.getrecursionlimit()</code> and raises <code>RecursionError</code>.
            </p>
          </div>

          <div className="rounded-xl border border-border bg-muted p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-primary-text">
                2. The Recursive Step (Reduction)
              </span>
              <span className="rounded bg-primary-subtle px-2 py-0.5 text-3xs font-medium text-primary-text">
                Problem Shrink
              </span>
            </div>
            <pre className="mt-3 overflow-x-auto rounded-lg bg-muted p-3 font-mono text-xs text-foreground">
              {`return n * factorial(n - 1)
# Reduces problem size strictly toward base case`}
            </pre>
            <p className="mt-2 text-xs text-muted-foreground">
              The function calls itself with a strictly smaller or simpler input argument, combining the sub-result upon return.
            </p>
          </div>
        </div>
      </section>

      {/* 03 / CPython Call Stack Internals */}
      <section id="under-the-hood" className="space-y-6">
        <div className="flex items-center gap-2 border-b border-border pb-3">
          <Cpu className="text-primary-text" size={20} />
          <h2 className="text-xl font-bold tracking-tight text-foreground">
            CPython Interpreter Frame Stack Internals
          </h2>
        </div>

        <div className="space-y-4 rounded-xl border border-border bg-muted p-5">
          <p className="text-sm leading-relaxed text-muted-foreground">
            Under the hood, recursive execution in CPython is driven by linked <code>_PyInterpreterFrame</code> structures on the runtime stack:
          </p>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="rounded-lg border border-border-subtle bg-background p-3.5 space-y-1.5">
              <div className="text-xs font-semibold text-primary-text">1. Frame Allocation (Winding)</div>
              <p className="text-xs text-muted-foreground">
                The <code>CALL</code> opcode allocates a new <code>_PyInterpreterFrame</code> containing private <code>fastlocals</code> slots, an evaluation stack, and a pointer linking back to the calling frame (<code>frame-&gt;previous</code>).
              </p>
            </div>
            <div className="rounded-lg border border-border-subtle bg-background p-3.5 space-y-1.5">
              <div className="text-xs font-semibold text-info-text">2. Frame Teardown (Unwinding)</div>
              <p className="text-xs text-muted-foreground">
                Upon encountering <code>RETURN_VALUE</code>, CPython pops the active frame, decrements reference counts of its locals, restores the caller frame, and pushes the return value onto the caller evaluation stack.
              </p>
            </div>
            <div className="rounded-lg border border-border-subtle bg-background p-3.5 space-y-1.5">
              <div className="text-xs font-semibold text-warning-text">3. The 1000-Frame Safeguard</div>
              <p className="text-xs text-muted-foreground">
                CPython monitors active call frame depth. If depth exceeds <code>sys.getrecursionlimit()</code> (default 1000), it raises <code>RecursionError</code> to prevent OS C-stack overflow segfaults.
              </p>
            </div>
            <div className="rounded-lg border border-border-subtle bg-background p-3.5 space-y-1.5">
              <div className="text-xs font-semibold text-highlight-text">4. Guido&apos;s Rejection of TCO</div>
              <p className="text-xs text-muted-foreground">
                Tail Call Optimization (TCO) was intentionally omitted from Python so that full, pristine stack traces are preserved in all exception tracebacks.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 04 / Comparison Matrix: Recursion vs Iteration */}
      <section id="comparison-matrix" className="space-y-6">
        <div className="flex items-center gap-2 border-b border-border pb-3">
          <Boxes className="text-primary-text" size={20} />
          <h2 className="text-xl font-bold tracking-tight text-foreground">
            Recursion vs. Iteration Technical Matrix
          </h2>
        </div>

        <div className="overflow-x-auto rounded-xl border border-border">
          <table className="w-full text-left text-xs">
            <thead className="bg-muted font-semibold uppercase tracking-wider text-muted-foreground">
              <tr>
                <th className="p-3">Dimension</th>
                <th className="p-3">Recursive Approach</th>
                <th className="p-3">Iterative Approach</th>
                <th className="p-3">Heap Stack Approach</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-subtle font-mono text-2xs">
              <tr className="hover:bg-muted">
                <td className="p-3 font-sans font-medium text-foreground">Memory Storage</td>
                <td className="p-3 text-danger-text">Interpreter Stack Frames</td>
                <td className="p-3 text-success-text font-bold">Single Frame (Zero extra)</td>
                <td className="p-3 text-info-text">Heap-allocated List</td>
              </tr>
              <tr className="hover:bg-muted">
                <td className="p-3 font-sans font-medium text-foreground">Depth Limit</td>
                <td className="p-3 text-warning-text">~1,000 frames</td>
                <td className="p-3 text-success-text font-bold">Unlimited (RAM bounded)</td>
                <td className="p-3 text-success-text font-bold">Millions of items</td>
              </tr>
              <tr className="hover:bg-muted">
                <td className="p-3 font-sans font-medium text-foreground">Speed Overhead</td>
                <td className="p-3 text-muted-foreground">Frame alloc &amp; pop overhead</td>
                <td className="p-3 text-success-text font-bold">3-5x faster in tight loops</td>
                <td className="p-3 text-muted-foreground">List append/pop overhead</td>
              </tr>
              <tr className="hover:bg-muted">
                <td className="p-3 font-sans font-medium text-foreground">Code Elegance</td>
                <td className="p-3 text-primary-text font-bold">High for nested/tree data</td>
                <td className="p-3 text-muted-foreground">Complex manual tracking</td>
                <td className="p-3 text-muted-foreground">Moderate boilerplate</td>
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
            Official Syntax &amp; Machinery Reference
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
                  <span className="font-semibold text-foreground">{row.component}</span>
                  <span className="rounded bg-primary-subtle px-2 py-0.5 font-mono text-3xs text-primary-text">
                    {row.syntax_structure}
                  </span>
                </div>
                <p className="text-xs text-muted-foreground">{row.role}</p>
                <div className="text-2xs text-warning-text">
                  <strong>Risk of omission: </strong>
                  {row.consequence_of_omission}
                </div>
              </div>
              <div className="font-mono text-xs text-muted-foreground bg-muted px-3 py-1.5 rounded-lg border border-border-subtle">
                <code>{row.example}</code>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 06 / Walkthroughs */}
      <section id="walkthroughs" className="space-y-6">
        <div className="flex items-center gap-2 border-b border-border pb-3">
          <BookOpen className="text-primary-text" size={20} />
          <h2 className="text-xl font-bold tracking-tight text-foreground">
            Tiered Code Walkthroughs &amp; Worked Examples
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

      {/* 07 / Live Call Stack & Unwinding Simulator */}
      <section id="call-stack-simulator" className="space-y-6">
        <div className="flex items-center gap-2 border-b border-border pb-3">
          <Workflow className="text-primary-text" size={20} />
          <h2 className="text-xl font-bold tracking-tight text-foreground">
            Live Call Stack &amp; Unwinding Simulator
          </h2>
        </div>
        <p className="text-sm text-muted-foreground">
          Select an algorithm and step forward/backward to watch CPython push frames during winding and pop frames during unwinding.
        </p>

        <div className="rounded-2xl border border-border bg-muted p-5 sm:p-6 space-y-6">
          {/* Controls */}
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold text-foreground">Algorithm:</span>
              <button
                onClick={() => {
                  setSelectedAlgo("fact");
                  setCurrentStep(0);
                }}
                className={`rounded-lg px-2.5 py-1 text-xs font-medium transition-all ${
                  selectedAlgo === "fact"
                    ? "bg-primary text-primary-foreground shadow"
                    : "bg-muted text-muted-foreground hover:text-foreground"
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
                    ? "bg-primary text-primary-foreground shadow"
                    : "bg-muted text-muted-foreground hover:text-foreground"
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
                    ? "bg-primary text-primary-foreground shadow"
                    : "bg-muted text-muted-foreground hover:text-foreground"
                }`}
              >
                sum_to(n)
              </button>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-foreground">n:</span>
              {[2, 3, 4, 5].map((val) => (
                <button
                  key={val}
                  onClick={() => {
                    setAlgoN(val);
                    setCurrentStep(0);
                  }}
                  className={`rounded-lg px-2 py-0.5 text-xs font-semibold transition-all ${
                    algoN === val
                      ? "bg-primary text-primary-foreground shadow"
                      : "bg-muted text-muted-foreground hover:text-foreground"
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
                className="rounded-lg border border-border px-3 py-1 text-xs font-medium text-foreground disabled:opacity-40"
              >
                &larr; Prev Step
              </button>
              <span className="text-xs font-mono text-muted-foreground">
                Step {currentStep} of {totalSteps}
              </span>
              <button
                onClick={() =>
                  setCurrentStep((prev) => Math.min(totalSteps, prev + 1))
                }
                disabled={currentStep === totalSteps}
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
                Call Stack Frames (Top of stack = Active executing frame)
              </span>
              <span>Active Depth: {activeFrames.length}</span>
            </div>

            {activeFrames.length === 0 ? (
              <div className="py-8 text-center text-xs text-muted-foreground">
                Execution not started. Click &ldquo;Next Step&rdquo; to begin winding frames onto the call stack.
              </div>
            ) : (
              <div className="space-y-2 flex flex-col-reverse">
                {activeFrames.map((frame, idx) => (
                  <div
                    key={idx}
                    className={`flex items-center justify-between rounded-lg border p-3 text-xs transition-all ${
                      idx === activeFrames.length - 1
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
        <div className="flex items-center gap-2 border-b border-border pb-3">
          <Split className="text-primary-text" size={20} />
          <h2 className="text-xl font-bold tracking-tight text-foreground">
            Tree Recursion vs. Memoization Lab (Fibonacci)
          </h2>
        </div>
        <p className="text-sm text-muted-foreground">
          Compare the exponential cost of un-memoized tree recursion against cached O(N) linear memoization with <code>@functools.lru_cache</code>.
        </p>

        <div className="rounded-2xl border border-border bg-muted p-5 sm:p-6 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <label className="text-xs font-semibold text-foreground">Input n:</label>
              <div className="flex items-center gap-1.5">
                {[3, 4, 5, 6, 7].map((val) => (
                  <button
                    key={val}
                    onClick={() => setFibInput(val)}
                    className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition-all ${
                      fibInput === val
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
              <label className="text-xs font-semibold text-foreground">Optimization:</label>
              <button
                onClick={() => setUseMemoization(!useMemoization)}
                className={`rounded-lg px-3 py-1 text-xs font-semibold transition-all ${
                  useMemoization
                    ? "bg-success text-success-foreground shadow"
                    : "bg-muted text-muted-foreground hover:text-foreground"
                }`}
              >
                {useMemoization ? "✓ @lru_cache ENABLED" : "Naive Tree Recursion"}
              </button>
            </div>
          </div>

          {/* Metrics display */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="rounded-xl border border-border bg-background p-4 text-center">
              <div className="text-xs font-semibold text-muted-foreground uppercase">Total Calls Emitted</div>
              <div className="mt-1 text-2xl font-bold text-foreground font-mono">
                {fibMetrics.totalCalls}
              </div>
            </div>
            <div className="rounded-xl border border-border bg-background p-4 text-center">
              <div className="text-xs font-semibold text-muted-foreground uppercase">Max Stack Depth</div>
              <div className="mt-1 text-2xl font-bold text-primary-text font-mono">
                {fibMetrics.stackDepth}
              </div>
            </div>
            <div className="rounded-xl border border-border bg-background p-4 text-center">
              <div className="text-xs font-semibold text-muted-foreground uppercase">Time Complexity</div>
              <div className="mt-1 text-lg font-bold text-success-text font-mono">
                {fibMetrics.complexity}
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-border bg-muted p-4 text-xs text-muted-foreground leading-relaxed">
            <strong>Architecture Note: </strong> {fibMetrics.desc}
          </div>
        </div>
      </section>

      {/* 09 / Anti-Patterns */}
      <section id="anti-patterns" className="space-y-6">
        <div className="flex items-center gap-2 border-b border-border pb-3">
          <AlertTriangle className="text-warning-text" size={20} />
          <h2 className="text-xl font-bold tracking-tight text-foreground">
            Common Anti-Patterns &amp; Pitfalls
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
            Compiler Edge Cases &amp; Quirks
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
            Execution Performance &amp; Memory Tradeoffs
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
            Engineering Workflow: When to Use Recursion
          </h2>
        </div>

        <div className="space-y-3 rounded-2xl border border-border bg-muted p-5">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-border-subtle bg-background p-4 space-y-2">
              <span className="text-xs font-bold text-primary-text">Use Recursion For Trees</span>
              <p className="text-xs text-muted-foreground">
                Nested data structures (ASTs, JSON documents, folder hierarchies, DOM trees) have naturally recursive shapes where recursive decomposition is cleanest.
              </p>
            </div>
            <div className="rounded-xl border border-border-subtle bg-background p-4 space-y-2">
              <span className="text-xs font-bold text-success-text">Memoize Overlapping Calls</span>
              <p className="text-xs text-muted-foreground">
                Always decorate recursive algorithms with <code>@functools.lru_cache</code> if identical subproblems are solved repeatedly (dynamic programming).
              </p>
            </div>
            <div className="rounded-xl border border-border-subtle bg-background p-4 space-y-2">
              <span className="text-xs font-bold text-info-text">Heap Stack for Unbounded Depth</span>
              <p className="text-xs text-muted-foreground">
                If tree depth can exceed 1,000 levels, refactor to an iterative <code>while stack:</code> loop using a Python list to avoid hitting <code>sys.getrecursionlimit()</code>.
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
            Real-World Production Architecture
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
              Instant Self-Check Quiz Booster
            </h2>
          </div>
          <span className="rounded-full bg-primary-subtle px-2.5 py-0.5 text-xs font-semibold text-primary-text">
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
        <div className="flex items-center gap-2 border-b border-border pb-3">
          <Lightbulb className="text-primary-text" size={20} />
          <h2 className="text-xl font-bold tracking-tight text-foreground">
            Guided Practice Labs &amp; Test Suites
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
                {isSolRevealed && labTests && (
                <div>
                  <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                    Automated Verification Assertions
                  </span>
                  <pre className="mt-1 overflow-x-auto rounded-xl bg-muted p-3 font-mono text-xs text-success-text">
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
                      className="rounded-lg border border-border px-3 py-1 text-xs font-medium text-muted-foreground hover:text-foreground"
                    >
                      {isHintRevealed ? "Hide Hint" : "Need a Hint?"}
                    </button>
                  <button
                    onClick={async () => {
                      if (!isSolRevealed && !(await secrets.reveal(`${labsPath}.${idx}.solution_code`, `${labsPath}.${idx}.tests`))) return;
                      setRevealedSolutions((prev) => ({ ...prev, [idx]: !prev[idx] }));
                    }}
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
                    {secrets.get<string>(`${labsPath}.${idx}.hint`)}
                  </div>
                )}

                {isSolRevealed && (
                  <div className="space-y-2 rounded-xl border border-success-border bg-muted p-4">
                    <span className="text-xs font-bold uppercase tracking-wider text-success-text">
                      Official Reference Solution
                    </span>
                    <pre className="overflow-x-auto font-mono text-xs text-success-text">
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
        <div className="flex items-center gap-2 border-b border-border pb-3">
          <Bug className="text-primary-text" size={20} />
          <h2 className="text-xl font-bold tracking-tight text-foreground">
            Production Debugging Lab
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
            Key Takeaways &amp; Executive Summary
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
