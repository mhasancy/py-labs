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
} from "lucide-react";
import { CodeCard } from "@/components/code";
import type { LessonSummary } from "@/lib/assessment-contract";
import lessonData from "@/content/lessons-public/lambda-builtins.json";
import { parseTierHeading } from "@/lib/level-tiers";
import { useLessonSecrets } from "./use-lesson-secrets";
import { focusRing, RevealNotice } from "./shared";

const NAV_ITEMS = [
  { id: "foundations", label: "01 / Foundations" },
  { id: "anatomy", label: "02 / Lambda Anatomy" },
  { id: "under-the-hood", label: "03 / CPython Bytecode" },
  { id: "comparison-matrix", label: "04 / Built-ins Matrix" },
  { id: "syntax-reference", label: "05 / Syntax Reference" },
  { id: "walkthroughs", label: "06 / Walkthroughs" },
  { id: "lambda-tester", label: "07 / Lambda Sandbox" },
  { id: "pipeline-visualizer", label: "08 / Pipeline Visualizer" },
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

export function LambdaBuiltinsView({ lesson, signedIn = false }: { lesson: LessonSummary; signedIn?: boolean }) {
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

  // Section 07 Lambda Sandbox state
  const [lambdaPreset, setLambdaPreset] = useState<"square" | "hypot" | "upper" | "score">("square");
  const [testArg1, setTestArg1] = useState<string>("6");
  const [testArg2, setTestArg2] = useState<string>("8");

  // Section 08 Pipeline Visualizer state
  const [pipelineOp, setPipelineOp] = useState<"sorted" | "map" | "filter" | "zip" | "all">("sorted");

  // Quiz Booster state
  const quizList: any[] = (lessonData as any).interactive_quiz || [];
  // Hints and quiz answers are not in the public JSON; they come from revealLessonSecret.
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

  // Compute lambda sandbox execution
  const evaluateSandboxLambda = () => {
    try {
      const num1 = parseFloat(testArg1);
      const num2 = parseFloat(testArg2);

      switch (lambdaPreset) {
        case "square":
          return {
            expr: "lambda x: x ** 2",
            input: `x = ${num1}`,
            result: isNaN(num1) ? "Error: Invalid number" : `${num1 ** 2}`,
            fnName: "<lambda>",
            isCallable: "True",
          };
        case "hypot":
          return {
            expr: "lambda a, b: (a**2 + b**2) ** 0.5",
            input: `a = ${num1}, b = ${num2}`,
            result:
              isNaN(num1) || isNaN(num2)
                ? "Error: Invalid numbers"
                : `${Math.hypot(num1, num2)}`,
            fnName: "<lambda>",
            isCallable: "True",
          };
        case "upper":
          return {
            expr: "lambda s: s.strip().upper()",
            input: `s = "${testArg1}"`,
            result: `"${testArg1.trim().toUpperCase()}"`,
            fnName: "<lambda>",
            isCallable: "True",
          };
        case "score":
          return {
            expr: "lambda player: (player['points'], player['assists'])",
            input: `player = {'name': 'LeBron', 'points': ${num1 || 30}, 'assists': ${num2 || 9}}`,
            result: `(${num1 || 30}, ${num2 || 9})`,
            fnName: "<lambda>",
            isCallable: "True",
          };
      }
    } catch (err: any) {
      return {
        expr: "lambda ...",
        input: "Invalid input",
        result: `Error: ${err.message}`,
        fnName: "<lambda>",
        isCallable: "False",
      };
    }
  };

  const sandboxResult = evaluateSandboxLambda();

  // Pipeline simulation data
  const pipelineData = {
    sorted: {
      title: "sorted(candidates, key=lambda c: (-c['years'], -c['score']))",
      input: "[{Charlie: 5y, 92}, {Alice: 8y, 88}, {Bob: 5y, 96}, {Diana: 8y, 95}]",
      action: "TimSort extracts key (-years, -score) once per candidate via Schwartzian transform.",
      output: "[Diana (8y, 95), Alice (8y, 88), Bob (5y, 96), Charlie (5y, 92)]",
      type: "Eager Evaluation (returns new list)",
    },
    map: {
      title: "map(lambda c: round((c * 9/5) + 32, 1), [0.0, 10.0, 25.0])",
      input: "[0.0, 10.0, 25.0] (Celsius readings)",
      action: "Yields transformed elements on-demand via PyMap_Type.__next__() in O(1) memory.",
      output: "<map object at 0x...> -> [32.0, 50.0, 77.0]",
      type: "Lazy Iterator (evaluated upon consumption)",
    },
    filter: {
      title: "filter(lambda r: r > 0, [-4.5, 0.0, 12.3, -1.2, 25.8])",
      input: "[-4.5, 0.0, 12.3, -1.2, 25.8]",
      action: "Retains only elements where predicate lambda returns True.",
      output: "<filter object at 0x...> -> [12.3, 25.8]",
      type: "Lazy Iterator (evaluated upon consumption)",
    },
    zip: {
      title: "zip(['id', 'username', 'role'], [1001, 'mhasan', 'admin'], strict=True)",
      input: "Parallel lists of length 3",
      action: "Pairs corresponding elements into tuples. strict=True raises ValueError on length mismatch.",
      output: "<zip object at 0x...> -> [('id', 1001), ('username', 'mhasan'), ('role', 'admin')]",
      type: "Lazy Iterator (yields paired tuples)",
    },
    all: {
      title: "all(score >= 70 for score in [85, 92, 64, 90])",
      input: "[85, 92, 64, 90]",
      action: "Short-circuits immediately at index 2 (64 < 70) and returns False without evaluating index 3.",
      output: "False (Short-circuit halted after 3 evaluations)",
      type: "Eager Short-Circuiting Boolean Check",
    },
  };

  const currentPipe = pipelineData[pipelineOp];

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

      {/* 01 / Foundations: Architectural Overview & Mental Model */}
      <section id="foundations" className="space-y-6 pt-2">
        <header className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-md bg-primary/10 px-2.5 py-0.5 text-xs font-semibold text-primary">
              Module 06 &bull; Lesson 01
            </span>
            <span className="rounded-md bg-secondary/15 px-2.5 py-0.5 text-xs font-semibold text-secondary-fg">
              {(lessonData as any).difficulty || "Intermediate"}
            </span>
            <span className="flex items-center gap-1 text-xs text-muted-fg">
              <Clock size={12} /> {lesson.minutes || 15} mins read
            </span>
          </div>
          <h1 className="text-3xl font-bold tracking-tight text-fg sm:text-4xl">
            {lessonData.title || "Lambda Functions & Higher-Order Builtins"}
          </h1>
          <p className="text-base text-muted-fg sm:text-lg">
            {lessonData.summary ||
              "Write inline anonymous expressions and combine them with map(), filter(), zip(), and sorted()."}
          </p>
        </header>

        {/* Mental Model Sticky Note */}
        <div className="rounded-2xl border border-border/80 bg-muted/20 p-5 sm:p-6">
          <div className="flex items-start gap-3">
            <div className="rounded-xl bg-primary/10 p-2.5 text-primary">
              <Layers size={22} />
            </div>
            <div className="space-y-2">
              <h2 className="text-lg font-semibold text-fg">
                The Disposable Sticky Note Mental Model
              </h2>
              <p className="text-sm leading-relaxed text-muted-fg">
                {lessonData.mental_model ||
                  "Think of a lambda expression as a disposable, pocket-sized calculation rule. While def establishes a full permanent workstation with a nameplate, docstrings, and multiple lines of instructions, a lambda is an index card carrying exactly one formula (input -> output). Lambdas shine brightest when passed directly into Python's built-in higher-order functions: acting as the steering wheel for sorted() to determine priority, the transformation recipe for map(), or the sieve criteria for filter()."}
              </p>
              <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-4">
                <div className="rounded-lg border border-primary/20 bg-primary/5 p-3 text-center">
                  <div className="text-xs font-semibold uppercase text-primary">sorted(..., key)</div>
                  <div className="text-xs text-muted-fg">Priority steering wheel</div>
                </div>
                <div className="rounded-lg border border-emerald-500/20 bg-emerald-500/5 p-3 text-center">
                  <div className="text-xs font-semibold uppercase text-emerald-400">map(fn, it)</div>
                  <div className="text-xs text-muted-fg">Transformation stream</div>
                </div>
                <div className="rounded-lg border border-blue-500/20 bg-blue-500/5 p-3 text-center">
                  <div className="text-xs font-semibold uppercase text-blue-400">filter(fn, it)</div>
                  <div className="text-xs text-muted-fg">Predicate sieve</div>
                </div>
                <div className="rounded-lg border border-purple-500/20 bg-purple-500/5 p-3 text-center">
                  <div className="text-xs font-semibold uppercase text-purple-400">zip / any / all</div>
                  <div className="text-xs text-muted-fg">Declarative orchestration</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 02 / Syntax Anatomy */}
      <section id="anatomy" className="space-y-6">
        <div className="flex items-center gap-2 border-b border-border/70 pb-3">
          <Terminal className="text-primary" size={20} />
          <h2 className="text-xl font-bold tracking-tight text-fg">
            02 / Lambda Expression Syntax Anatomy
          </h2>
        </div>
        <p className="text-sm text-muted-fg">
          A lambda in Python consists strictly of the <code>lambda</code> keyword, an optional comma-separated parameter list, a colon <code>:</code>, and a single expression.
        </p>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="rounded-xl border border-border/80 bg-muted/10 p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-primary">
                Single Expression Grammar
              </span>
              <span className="rounded bg-primary/10 px-2 py-0.5 text-[10px] font-medium text-primary">
                Expression Only
              </span>
            </div>
            <pre className="mt-3 overflow-x-auto rounded-lg bg-black/40 p-3 font-mono text-xs text-fg">
              {`# Syntax: lambda [params]: expression
double = lambda x: x * 2

# Equivalent def form:
def double(x):
    return x * 2`}
            </pre>
            <p className="mt-2 text-xs text-muted-fg">
              The expression result is implicitly emitted as the return value. Statements (<code>return</code>, <code>pass</code>, <code>raise</code>, <code>=</code>) are syntactically illegal inside a lambda.
            </p>
          </div>

          <div className="rounded-xl border border-border/80 bg-muted/10 p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-emerald-400">
                Multiple Arguments &amp; Defaults
              </span>
              <span className="rounded bg-emerald-500/10 px-2 py-0.5 text-[10px] font-medium text-emerald-400">
                Full Parameter Signature
              </span>
            </div>
            <pre className="mt-3 overflow-x-auto rounded-lg bg-black/40 p-3 font-mono text-xs text-fg">
              {`# Multiple parameters and default arguments:
calc_total = lambda price, tax=0.08: round(price * (1 + tax), 2)

print(calc_total(100))        # 108.0
print(calc_total(100, 0.15))   # 115.0`}
            </pre>
            <p className="mt-2 text-xs text-muted-fg">
              Lambdas support positional arguments, keyword arguments, <code>*args</code>, <code>**kwargs</code>, and parameter defaults just like standard functions.
            </p>
          </div>
        </div>
      </section>

      {/* 03 / CPython Bytecode Internals */}
      <section id="under-the-hood" className="space-y-6">
        <div className="flex items-center gap-2 border-b border-border/70 pb-3">
          <Cpu className="text-primary" size={20} />
          <h2 className="text-xl font-bold tracking-tight text-fg">
            03 / CPython Virtual Machine Bytecode &amp; TimSort Internals
          </h2>
        </div>

        <div className="space-y-4 rounded-xl border border-border/80 bg-muted/15 p-5">
          <p className="text-sm leading-relaxed text-muted-fg">
            Under the hood, lambdas and higher-order built-ins operate through optimized C execution paths:
          </p>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="rounded-lg border border-border/60 bg-bg p-3.5 space-y-1.5">
              <div className="text-xs font-semibold text-primary">1. MAKE_FUNCTION Opcode</div>
              <p className="text-xs text-muted-fg">
                CPython compiles lambdas using the exact same <code>MAKE_FUNCTION</code> opcode as <code>def</code>. The resulting object is a genuine <code>FunctionType</code>, with <code>__name__</code> set to <code>&apos;&lt;lambda&gt;&apos;</code>.
              </p>
            </div>
            <div className="rounded-lg border border-border/60 bg-bg p-3.5 space-y-1.5">
              <div className="text-xs font-semibold text-blue-400">2. TimSort &amp; Schwartzian Transform</div>
              <p className="text-xs text-muted-fg">
                <code>sorted(it, key=fn)</code> evaluates the key function exactly ONCE per item into an internal C array of <code>(key, item)</code> pairs. Pairwise comparisons run in native C without repeated Python call overhead.
              </p>
            </div>
            <div className="rounded-lg border border-border/60 bg-bg p-3.5 space-y-1.5">
              <div className="text-xs font-semibold text-emerald-400">3. O(1) Memory Lazy Iterators</div>
              <p className="text-xs text-muted-fg">
                <code>map()</code> and <code>filter()</code> return <code>PyMap_Type</code> and <code>PyFilter_Type</code> iterators. They allocate zero intermediate lists, yielding items on demand via <code>__next__()</code>.
              </p>
            </div>
            <div className="rounded-lg border border-border/60 bg-bg p-3.5 space-y-1.5">
              <div className="text-xs font-semibold text-purple-400">4. Short-Circuiting Bytecode</div>
              <p className="text-xs text-muted-fg">
                <code>all()</code> stops iterating immediately at the first falsy element; <code>any()</code> halts immediately at the first truthy element, preventing wasted downstream computations.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 04 / Comparison Matrix */}
      <section id="comparison-matrix" className="space-y-6">
        <div className="flex items-center gap-2 border-b border-border/70 pb-3">
          <Boxes className="text-primary" size={20} />
          <h2 className="text-xl font-bold tracking-tight text-fg">
            04 / Higher-Order Built-ins Technical Matrix
          </h2>
        </div>

        <div className="overflow-x-auto rounded-xl border border-border/80">
          <table className="w-full text-left text-xs">
            <thead className="bg-muted/40 font-semibold uppercase tracking-wider text-muted-fg">
              <tr>
                <th className="p-3">Built-in</th>
                <th className="p-3">Signature</th>
                <th className="p-3">Evaluation Mode</th>
                <th className="p-3">Memory Complexity</th>
                <th className="p-3">Primary Role</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60 font-mono text-[11px]">
              <tr className="hover:bg-muted/10">
                <td className="p-3 font-sans font-medium text-fg">sorted()</td>
                <td className="p-3">sorted(it, key=fn, reverse=bool)</td>
                <td className="p-3 text-primary">Eager (new list)</td>
                <td className="p-3 text-amber-400">O(N) new list</td>
                <td className="p-3 font-sans text-muted-fg">Stable TimSort with Schwartzian key transform</td>
              </tr>
              <tr className="hover:bg-muted/10">
                <td className="p-3 font-sans font-medium text-fg">map()</td>
                <td className="p-3">map(fn, *iterables)</td>
                <td className="p-3 text-emerald-400">Lazy (iterator)</td>
                <td className="p-3 text-emerald-400 font-bold">O(1) auxiliary</td>
                <td className="p-3 font-sans text-muted-fg">Stream element transformation</td>
              </tr>
              <tr className="hover:bg-muted/10">
                <td className="p-3 font-sans font-medium text-fg">filter()</td>
                <td className="p-3">filter(pred, iterable)</td>
                <td className="p-3 text-emerald-400">Lazy (iterator)</td>
                <td className="p-3 text-emerald-400 font-bold">O(1) auxiliary</td>
                <td className="p-3 font-sans text-muted-fg">Predicate screening (keeps truthy elements)</td>
              </tr>
              <tr className="hover:bg-muted/10">
                <td className="p-3 font-sans font-medium text-fg">zip()</td>
                <td className="p-3">zip(*iterables, strict=False)</td>
                <td className="p-3 text-emerald-400">Lazy (iterator)</td>
                <td className="p-3 text-emerald-400 font-bold">O(1) auxiliary</td>
                <td className="p-3 font-sans text-muted-fg">Parallel tuple pairing; strict length check</td>
              </tr>
              <tr className="hover:bg-muted/10">
                <td className="p-3 font-sans font-medium text-fg">all() / any()</td>
                <td className="p-3">all(it) / any(it)</td>
                <td className="p-3 text-blue-400">Eager / Short-circuit</td>
                <td className="p-3 text-emerald-400 font-bold">O(1)</td>
                <td className="p-3 font-sans text-muted-fg">Universal truth / existential validation</td>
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
                  <span className="font-semibold text-fg">{row.builtin_syntax}</span>
                  <span className="rounded bg-primary/10 px-2 py-0.5 font-mono text-[10px] text-primary">
                    {row.return_type}
                  </span>
                </div>
                <p className="text-xs text-muted-fg">{row.signature_pattern}</p>
                <div className="text-[11px] text-muted-fg">
                  <strong>Evaluation: </strong> {row.evaluation}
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

      {/* 07 / Live Lambda Sandbox */}
      <section id="lambda-tester" className="space-y-6">
        <div className="flex items-center gap-2 border-b border-border/70 pb-3">
          <Terminal className="text-primary" size={20} />
          <h2 className="text-xl font-bold tracking-tight text-fg">
            07 / Live Lambda Expression Sandbox &amp; Inspector
          </h2>
        </div>
        <p className="text-sm text-muted-fg">
          Test inline anonymous lambda rules. Adjust input arguments and inspect the evaluated result, internal <code>__name__</code>, and execution properties.
        </p>

        <div className="rounded-2xl border border-border/80 bg-muted/15 p-5 sm:p-6 space-y-6">
          {/* Preset Buttons */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-fg">Select Preset:</span>
            {[
              { id: "square", label: "Single Arg: lambda x: x**2" },
              { id: "hypot", label: "Multi Arg: lambda a, b: hypot" },
              { id: "upper", label: "String Clean: lambda s: s.upper()" },
              { id: "score", label: "Dict Key: lambda p: (p.pts, p.ast)" },
            ].map((p) => (
              <button
                key={p.id}
                onClick={() => setLambdaPreset(p.id as any)}
                className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition-all ${
                  lambdaPreset === p.id
                    ? "bg-primary text-primary-fg shadow"
                    : "bg-muted/40 text-muted-fg hover:text-fg"
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          {/* Argument Inputs */}
          <div className="flex flex-wrap items-center gap-3">
            <div>
              <label className="text-xs font-semibold text-fg block mb-1">
                {lambdaPreset === "upper" ? "String Input:" : "Argument 1 (a or x):"}
              </label>
              <input
                type="text"
                value={testArg1}
                onChange={(e) => setTestArg1(e.target.value)}
                className="rounded-lg border border-border bg-bg px-3 py-1.5 text-xs text-fg focus:ring-primary"
              />
            </div>

            {(lambdaPreset === "hypot" || lambdaPreset === "score") && (
              <div>
                <label className="text-xs font-semibold text-fg block mb-1">
                  Argument 2 (b or assists):
                </label>
                <input
                  type="text"
                  value={testArg2}
                  onChange={(e) => setTestArg2(e.target.value)}
                  className="rounded-lg border border-border bg-bg px-3 py-1.5 text-xs text-fg focus:ring-primary"
                />
              </div>
            )}
          </div>

          {/* Telemetry Output Board */}
          <div className="rounded-xl border border-border/70 bg-black/40 p-4 space-y-3 font-mono text-xs">
            <div className="text-primary font-bold border-b border-border/50 pb-2">
              Formula: {sandboxResult.expr}
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <div>
                <span className="text-muted-fg">Evaluation Input: </span>
                <span className="text-fg">{sandboxResult.input}</span>
              </div>
              <div>
                <span className="text-muted-fg">Evaluated Output: </span>
                <span className="text-emerald-400 font-bold">{sandboxResult.result}</span>
              </div>
              <div>
                <span className="text-muted-fg">fn.__name__: </span>
                <span className="text-amber-300">{sandboxResult.fnName}</span>
              </div>
              <div>
                <span className="text-muted-fg">callable(fn): </span>
                <span className="text-primary">{sandboxResult.isCallable}</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 08 / Pipeline Visualizer */}
      <section id="pipeline-visualizer" className="space-y-6">
        <div className="flex items-center gap-2 border-b border-border/70 pb-3">
          <Workflow className="text-primary" size={20} />
          <h2 className="text-xl font-bold tracking-tight text-fg">
            08 / Higher-Order Pipeline Visualizer
          </h2>
        </div>
        <p className="text-sm text-muted-fg">
          Inspect how Python built-ins (<code>sorted</code>, <code>map</code>, <code>filter</code>, <code>zip</code>, <code>all</code>) process streams under the hood.
        </p>

        <div className="rounded-2xl border border-border/80 bg-muted/15 p-5 sm:p-6 space-y-6">
          {/* Operation Selector */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-fg">Operation:</span>
            {(["sorted", "map", "filter", "zip", "all"] as const).map((op) => (
              <button
                key={op}
                onClick={() => setPipelineOp(op)}
                className={`rounded-lg px-3 py-1 text-xs font-semibold uppercase tracking-wider transition-all ${
                  pipelineOp === op
                    ? "bg-primary text-primary-fg shadow"
                    : "bg-muted/40 text-muted-fg hover:text-fg"
                }`}
              >
                {op}()
              </button>
            ))}
          </div>

          {/* Pipeline Card */}
          <div className="rounded-xl border border-border/70 bg-black/40 p-4 space-y-3 font-mono text-xs">
            <div className="text-primary font-bold border-b border-border/50 pb-2">
              {currentPipe.title}
            </div>
            <div className="space-y-2">
              <div>
                <span className="text-muted-fg">Input Collection: </span>
                <span className="text-fg">{currentPipe.input}</span>
              </div>
              <div>
                <span className="text-muted-fg">Engine Mechanism: </span>
                <span className="text-blue-300">{currentPipe.action}</span>
              </div>
              <div>
                <span className="text-muted-fg">Result: </span>
                <span className="text-emerald-400 font-bold">{currentPipe.output}</span>
              </div>
              <div>
                <span className="text-muted-fg">Mode: </span>
                <span className="text-amber-300">{currentPipe.type}</span>
              </div>
            </div>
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
            12 / Engineering Workflow: Lambdas vs. Comprehensions vs. Def
          </h2>
        </div>

        <div className="space-y-3 rounded-2xl border border-border/80 bg-muted/15 p-5">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-border/60 bg-bg p-4 space-y-2">
              <span className="text-xs font-bold text-primary">Use Lambdas For Sort Keys</span>
              <p className="text-xs text-muted-fg">
                Use lambdas when passing inline transformation rules into higher-order functions like <code>sorted()</code>, <code>min()</code>, and <code>max()</code>.
              </p>
            </div>
            <div className="rounded-xl border border-border/60 bg-bg p-4 space-y-2">
              <span className="text-xs font-bold text-emerald-400">Comprehensions For Lists</span>
              <p className="text-xs text-muted-fg">
                If the goal is to create a list, prefer <code>[f(x) for x in it]</code> over <code>list(map(f, it))</code>—it is 15% faster and more readable.
              </p>
            </div>
            <div className="rounded-xl border border-border/60 bg-bg p-4 space-y-2">
              <span className="text-xs font-bold text-blue-400">Use def For Complex Logic</span>
              <p className="text-xs text-muted-fg">
                If the logic requires multiple statements, error handling, type annotations, or a docstring, write a standard <code>def</code> function instead.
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
                {app.industry || "Data Streaming"}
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
                      setRevealedHints((prev) => ({
                        ...prev,
                        [idx]: !prev[idx],
                      }));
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
