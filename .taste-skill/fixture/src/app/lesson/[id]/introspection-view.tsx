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
  Sparkles,
  ListChecks,
  Eye,
  EyeOff,
  Cpu,
  Boxes,
  FileText,
  ShieldCheck,
  Workflow,
  Trophy,
  ArrowRight,
} from "lucide-react";
import { CodeCard } from "@/components/code";
import type { LessonSummary } from "@/lib/assessment-contract";
import lessonData from "@/content/lessons-public/introspection.json";
import { parseTierHeading } from "@/lib/level-tiers";
import { useLessonSecrets } from "./use-lesson-secrets";
import { focusRing, RevealNotice } from "./shared";

const NAV_ITEMS = [
  { id: "foundations", label: "01 / Foundations" },
  { id: "core-builtins", label: "02 / Core Built-ins" },
  { id: "under-the-hood", label: "03 / CPython PyObject" },
  { id: "comparison-matrix", label: "04 / Reflection Matrix" },
  { id: "syntax-reference", label: "05 / Syntax Reference" },
  { id: "walkthroughs", label: "06 / Walkthroughs" },
  { id: "introspection-lab", label: "07 / Reflection Workbench" },
  { id: "dynamic-dispatch", label: "08 / Plugin Dispatcher" },
  { id: "anti-patterns", label: "09 / Anti-Patterns" },
  { id: "edge-cases", label: "10 / Edge Cases" },
  { id: "performance", label: "11 / Performance" },
  { id: "workflow", label: "12 / Workflow" },
  { id: "real-world", label: "13 / Real-World" },
  { id: "quiz-booster", label: "14 / Quiz Booster" },
  { id: "guided-exercises", label: "15 / Guided Labs" },
  { id: "debugging-lab", label: "16 / Debugging Lab" },
  { id: "milestone-capstone", label: "17 / Module 05 Milestone" },
];

export function IntrospectionView({ lesson, signedIn = false }: { lesson: LessonSummary; signedIn?: boolean }) {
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

  // Section 07 Reflection Workbench state
  const [selectedTarget, setSelectedTarget] = useState<"function" | "class" | "instance" | "builtin">("function");

  // Section 08 Dynamic Dispatcher state
  const [dispatchAction, setDispatchAction] = useState<string>("start");
  const [serviceName, setServiceName] = useState<string>("auth-worker");
  const [dispatchLog, setDispatchLog] = useState<string[]>([]);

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

  // Reflection Workbench Target Specs
  const targetSpecs = {
    function: {
      label: "process_payment(sender, amount, currency='USD') -> bool",
      type: "<class 'function'>",
      isinstance_callable: "True",
      isinstance_type: "False",
      docstring: "Debit sender account and credit merchant vault with atomic locks.",
      name: "process_payment",
      module: "__main__",
      annotations: "{'sender': <class 'str'>, 'amount': <class 'float'>, 'currency': <class 'str'>, 'return': <class 'bool'>}",
      code_co_argcount: "3",
      code_co_varnames: "('sender', 'amount', 'currency', 'tx_id')",
      has_code: "True (Python Bytecode)",
    },
    class: {
      label: "class PaymentGateway(BaseService): ...",
      type: "<class 'type'>",
      isinstance_callable: "True (Calling instantiates an object)",
      isinstance_type: "True",
      docstring: "Enterprise gateway orchestrating multi-region merchant settlement.",
      name: "PaymentGateway",
      module: "billing.gateway",
      annotations: "{'version': <class 'str'>}",
      code_co_argcount: "N/A",
      code_co_varnames: "N/A",
      has_code: "False (Class definition, not bytecode function)",
    },
    instance: {
      label: "gateway = PaymentGateway(region='eu-west-1')",
      type: "<class 'billing.gateway.PaymentGateway'>",
      isinstance_callable: "False (unless __call__ implemented)",
      isinstance_type: "False",
      docstring: "Enterprise gateway orchestrating multi-region merchant settlement.",
      name: "None (Instances don't have __name__)",
      module: "None",
      annotations: "N/A",
      code_co_argcount: "N/A",
      code_co_varnames: "N/A",
      has_code: "False",
    },
    builtin: {
      label: "len",
      type: "<class 'builtin_function_or_method'>",
      isinstance_callable: "True",
      isinstance_type: "False",
      docstring: "Return the number of items in a container.",
      name: "len",
      module: "builtins",
      annotations: "{}",
      code_co_argcount: "N/A (Native C execution)",
      code_co_varnames: "N/A",
      has_code: "False (Compiled native C, no PyCodeObject)",
    },
  };

  const currentSpec = targetSpecs[selectedTarget];

  // Dynamic Dispatch simulation
  const handleDispatch = () => {
    const validHandlers: Record<string, string> = {
      start: `do_start('${serviceName}') -> Service ${serviceName} started with PID 4120.`,
      stop: `do_stop('${serviceName}') -> Service ${serviceName} gracefully shut down.`,
      status: `do_status('${serviceName}') -> Service ${serviceName} is HEALTHY (99.98% uptime).`,
    };

    const handlerKey = `do_${dispatchAction}`;
    let result = "";
    if (validHandlers[dispatchAction]) {
      result = `[DISPATCH SUCCESS] hasattr(self, '${handlerKey}') == True -> Invoking getattr(self, '${handlerKey}')('${serviceName}') -> ${validHandlers[dispatchAction]}`;
    } else {
      result = `[DISPATCH ERROR] hasattr(self, '${handlerKey}') == False -> Unknown command '${dispatchAction}'. Safe fallback triggered.`;
    }

    setDispatchLog((prev) => [result, ...prev.slice(0, 4)]);
  };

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
              Module 05 &bull; Lesson 06 (Capstone)
            </span>
            <span className="rounded-md bg-secondary/15 px-2.5 py-0.5 text-xs font-semibold text-secondary-fg">
              {(lessonData as any).difficulty || "Intermediate"}
            </span>
            <span className="flex items-center gap-1 text-xs text-muted-fg">
              <Clock size={12} /> {lesson.minutes || 20} mins read
            </span>
          </div>
          <h1 className="text-3xl font-bold tracking-tight text-fg sm:text-4xl">
            {lessonData.title || "Code Introspection & Metadata"}
          </h1>
          <p className="text-base text-muted-fg sm:text-lg">
            {lessonData.summary ||
              "Inspect live objects, docstrings, annotations, and module namespaces at runtime using built-in reflection."}
          </p>
        </header>

        {/* Mental Model X-Ray Machine */}
        <div className="rounded-2xl border border-border/80 bg-muted/20 p-5 sm:p-6">
          <div className="flex items-start gap-3">
            <div className="rounded-xl bg-primary/10 p-2.5 text-primary">
              <Layers size={22} />
            </div>
            <div className="space-y-2">
              <h2 className="text-lg font-semibold text-fg">
                The Python X-Ray Machine Mental Model
              </h2>
              <p className="text-sm leading-relaxed text-muted-fg">
                {lessonData.mental_model ||
                  "Think of Python as an x-ray machine for its own code. In rigid compiled languages, code is frozen into opaque machine instructions, and variable names, documentation, and types disappear after compilation. In Python, everything is a living, queryable object. A function carries its own birth certificate (__name__), its instruction manual (__doc__), its architectural blueprint (__annotations__), and its compiled bytecode machinery (__code__)."}
              </p>
              <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-4">
                <div className="rounded-lg border border-primary/20 bg-primary/5 p-3 text-center">
                  <div className="text-xs font-semibold uppercase text-primary">__name__</div>
                  <div className="text-xs text-muted-fg">Birth Certificate</div>
                </div>
                <div className="rounded-lg border border-emerald-500/20 bg-emerald-500/5 p-3 text-center">
                  <div className="text-xs font-semibold uppercase text-emerald-400">__doc__</div>
                  <div className="text-xs text-muted-fg">Instruction Manual</div>
                </div>
                <div className="rounded-lg border border-blue-500/20 bg-blue-500/5 p-3 text-center">
                  <div className="text-xs font-semibold uppercase text-blue-400">__annotations__</div>
                  <div className="text-xs text-muted-fg">Type Schema Blueprint</div>
                </div>
                <div className="rounded-lg border border-purple-500/20 bg-purple-500/5 p-3 text-center">
                  <div className="text-xs font-semibold uppercase text-purple-400">__code__</div>
                  <div className="text-xs text-muted-fg">Compiled Bytecode</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 02 / Core Built-ins */}
      <section id="core-builtins" className="space-y-6">
        <div className="flex items-center gap-2 border-b border-border/70 pb-3">
          <Terminal className="text-primary" size={20} />
          <h2 className="text-xl font-bold tracking-tight text-fg">
            02 / Core Introspection Built-in Functions
          </h2>
        </div>
        <p className="text-sm text-muted-fg">
          Python provides five fundamental introspection built-ins that allow code to query types, test invocation capability, and dynamically inspect attributes safely.
        </p>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3">
          <div className="rounded-xl border border-border/80 bg-muted/10 p-4 space-y-2">
            <span className="font-mono text-xs font-bold text-primary">type(x) &amp; isinstance(x, cls)</span>
            <p className="text-xs text-muted-fg leading-relaxed">
              <code>type()</code> checks exact class identity. <code>isinstance()</code> traverses the Method Resolution Order (MRO), respecting inheritance and polymorphism.
            </p>
          </div>
          <div className="rounded-xl border border-border/80 bg-muted/10 p-4 space-y-2">
            <span className="font-mono text-xs font-bold text-emerald-400">callable(obj)</span>
            <p className="text-xs text-muted-fg leading-relaxed">
              Tests if an object implements <code>__call__</code>. Returns <code>True</code> for functions, methods, classes, and instances with a call method.
            </p>
          </div>
          <div className="rounded-xl border border-border/80 bg-muted/10 p-4 space-y-2">
            <span className="font-mono text-xs font-bold text-blue-400">getattr(obj, name, default)</span>
            <p className="text-xs text-muted-fg leading-relaxed">
              Dynamically retrieves attribute value by string name with safe fallback default, preventing unhandled <code>AttributeError</code> exceptions.
            </p>
          </div>
        </div>
      </section>

      {/* 03 / CPython PyObject Internals */}
      <section id="under-the-hood" className="space-y-6">
        <div className="flex items-center gap-2 border-b border-border/70 pb-3">
          <Cpu className="text-primary" size={20} />
          <h2 className="text-xl font-bold tracking-tight text-fg">
            03 / CPython PyObject Memory Structure &amp; Attribute Lookup
          </h2>
        </div>

        <div className="space-y-4 rounded-xl border border-border/80 bg-muted/15 p-5">
          <p className="text-sm leading-relaxed text-muted-fg">
            Under the hood, introspection relies on CPython&apos;s uniform <code>PyObject</code> header and attribute lookup pipelines:
          </p>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="rounded-lg border border-border/60 bg-bg p-3.5 space-y-1.5">
              <div className="text-xs font-semibold text-primary">1. PyObject Header &amp; ob_type</div>
              <p className="text-xs text-muted-fg">
                Every Python object begins with <code>ob_refcnt</code> and <code>ob_type</code> pointer. Calling <code>type(obj)</code> simply dereferences the <code>ob_type</code> pointer directly to return its <code>PyTypeObject</code>.
              </p>
            </div>
            <div className="rounded-lg border border-border/60 bg-bg p-3.5 space-y-1.5">
              <div className="text-xs font-semibold text-blue-400">2. MRO Traversal (isinstance)</div>
              <p className="text-xs text-muted-fg">
                <code>isinstance(obj, Class)</code> scans the object&apos;s class tuple in <code>__mro__</code> (Method Resolution Order). If <code>Class</code> appears anywhere in the hierarchy, it returns <code>True</code>.
              </p>
            </div>
            <div className="rounded-lg border border-border/60 bg-bg p-3.5 space-y-1.5">
              <div className="text-xs font-semibold text-amber-400">3. PyObject_GetAttr Pipeline</div>
              <p className="text-xs text-muted-fg">
                <code>getattr()</code> invokes <code>PyObject_GetAttr</code>: checks class descriptors, checks instance <code>__dict__</code>, falls back to <code>__getattr__</code>, and returns fallback default on <code>AttributeError</code>.
              </p>
            </div>
            <div className="rounded-lg border border-border/60 bg-bg p-3.5 space-y-1.5">
              <div className="text-xs font-semibold text-purple-400">4. Zero-Cost Runtime Annotations</div>
              <p className="text-xs text-muted-fg">
                Function annotations are evaluated at compile time and stored in <code>__annotations__</code>. CPython performs zero runtime type enforcement, incurring 0ns CPU overhead during execution.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 04 / Reflection Matrix */}
      <section id="comparison-matrix" className="space-y-6">
        <div className="flex items-center gap-2 border-b border-border/70 pb-3">
          <Boxes className="text-primary" size={20} />
          <h2 className="text-xl font-bold tracking-tight text-fg">
            04 / Introspection Built-ins Comparison Matrix
          </h2>
        </div>

        <div className="overflow-x-auto rounded-xl border border-border/80">
          <table className="w-full text-left text-xs">
            <thead className="bg-muted/40 font-semibold uppercase tracking-wider text-muted-fg">
              <tr>
                <th className="p-3">Function</th>
                <th className="p-3">Syntax</th>
                <th className="p-3">Primary Purpose</th>
                <th className="p-3">Return Type</th>
                <th className="p-3">Behavior on Failure</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60 font-mono text-[11px]">
              <tr className="hover:bg-muted/10">
                <td className="p-3 font-sans font-medium text-fg">type()</td>
                <td className="p-3">type(obj)</td>
                <td className="p-3 font-sans text-muted-fg">Exact class identification</td>
                <td className="p-3 text-primary">type</td>
                <td className="p-3 text-muted-fg">Always returns type</td>
              </tr>
              <tr className="hover:bg-muted/10">
                <td className="p-3 font-sans font-medium text-fg">isinstance()</td>
                <td className="p-3">isinstance(x, (A, B))</td>
                <td className="p-3 font-sans text-muted-fg">Inheritance &amp; subclass validation</td>
                <td className="p-3 text-emerald-400">bool</td>
                <td className="p-3 text-muted-fg">Returns False</td>
              </tr>
              <tr className="hover:bg-muted/10">
                <td className="p-3 font-sans font-medium text-fg">callable()</td>
                <td className="p-3">callable(obj)</td>
                <td className="p-3 font-sans text-muted-fg">Invocation capability check</td>
                <td className="p-3 text-emerald-400">bool</td>
                <td className="p-3 text-muted-fg">Returns False</td>
              </tr>
              <tr className="hover:bg-muted/10">
                <td className="p-3 font-sans font-medium text-fg">hasattr()</td>
                <td className="p-3">hasattr(obj, &apos;attr&apos;)</td>
                <td className="p-3 font-sans text-muted-fg">Attribute existence query</td>
                <td className="p-3 text-emerald-400">bool</td>
                <td className="p-3 text-muted-fg">Catches AttributeError &rarr; False</td>
              </tr>
              <tr className="hover:bg-muted/10">
                <td className="p-3 font-sans font-medium text-fg">getattr()</td>
                <td className="p-3">getattr(obj, &apos;attr&apos;, default)</td>
                <td className="p-3 font-sans text-muted-fg">Dynamic attribute retrieval</td>
                <td className="p-3 text-blue-400">Any</td>
                <td className="p-3 text-amber-400">Returns default (or raises)</td>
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
                  <span className="font-semibold text-fg">{row.tool}</span>
                  <span className="rounded bg-primary/10 px-2 py-0.5 font-mono text-[10px] text-primary">
                    {row.syntax}
                  </span>
                </div>
                <p className="text-xs text-muted-fg">{row.purpose}</p>
                <div className="text-[11px] text-muted-fg">
                  <strong>Notes: </strong> {row.fallback}
                </div>
              </div>
              <div className="font-mono text-xs text-muted-fg bg-black/30 px-3 py-1.5 rounded-lg border border-border/50">
                <code>Return: {row.return_type}</code>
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

      {/* 07 / Live Reflection Workbench */}
      <section id="introspection-lab" className="space-y-6">
        <div className="flex items-center gap-2 border-b border-border/70 pb-3">
          <Cpu className="text-primary" size={20} />
          <h2 className="text-xl font-bold tracking-tight text-fg">
            07 / Live Python Reflection Workbench
          </h2>
        </div>
        <p className="text-sm text-muted-fg">
          Select different Python constructs (Function, Class, Instance, Built-in C function) to examine their runtime descriptors, metadata, and bytecode properties.
        </p>

        <div className="rounded-2xl border border-border/80 bg-muted/15 p-5 sm:p-6 space-y-6">
          {/* Target Selector */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-fg">Select Query Target:</span>
            {(["function", "class", "instance", "builtin"] as const).map((t) => (
              <button
                key={t}
                onClick={() => setSelectedTarget(t)}
                className={`rounded-lg px-3 py-1 text-xs font-semibold uppercase tracking-wider transition-all ${
                  selectedTarget === t
                    ? "bg-primary text-primary-fg shadow"
                    : "bg-muted/40 text-muted-fg hover:text-fg"
                }`}
              >
                {t}
              </button>
            ))}
          </div>

          {/* Introspection Telemetry Board */}
          <div className="rounded-xl border border-border/70 bg-black/40 p-4 space-y-4 font-mono text-xs">
            <div className="text-primary font-bold border-b border-border/50 pb-2">
              TARGET: {currentSpec.label}
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <div>
                <span className="text-muted-fg">type(target): </span>
                <span className="text-emerald-400">{currentSpec.type}</span>
              </div>
              <div>
                <span className="text-muted-fg">callable(target): </span>
                <span className="text-primary">{currentSpec.isinstance_callable}</span>
              </div>
              <div>
                <span className="text-muted-fg">target.__name__: </span>
                <span className="text-fg">{currentSpec.name}</span>
              </div>
              <div>
                <span className="text-muted-fg">target.__module__: </span>
                <span className="text-fg">{currentSpec.module}</span>
              </div>
              <div>
                <span className="text-muted-fg">target.__doc__: </span>
                <span className="text-amber-300">&quot;{currentSpec.docstring}&quot;</span>
              </div>
              <div>
                <span className="text-muted-fg">hasattr(target, &apos;__code__&apos;): </span>
                <span className="text-purple-400">{currentSpec.has_code}</span>
              </div>
            </div>

            {selectedTarget === "function" && (
              <div className="border-t border-border/50 pt-3 space-y-1">
                <div>
                  <span className="text-muted-fg">target.__annotations__: </span>
                  <span className="text-blue-300">{currentSpec.annotations}</span>
                </div>
                <div>
                  <span className="text-muted-fg">__code__.co_varnames: </span>
                  <span className="text-fg">{currentSpec.code_co_varnames}</span>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* 08 / Dynamic Plugin Command Dispatcher */}
      <section id="dynamic-dispatch" className="space-y-6">
        <div className="flex items-center gap-2 border-b border-border/70 pb-3">
          <Workflow className="text-primary" size={20} />
          <h2 className="text-xl font-bold tracking-tight text-fg">
            08 / Dynamic Plugin Command Dispatcher (getattr in Action)
          </h2>
        </div>
        <p className="text-sm text-muted-fg">
          Modern Python systems (CLI tools, bot frameworks, test runners) use <code>hasattr()</code> and <code>getattr()</code> to dynamically discover and invoke handlers by string name.
        </p>

        <div className="rounded-2xl border border-border/80 bg-muted/15 p-5 sm:p-6 space-y-6">
          <div className="flex flex-wrap items-center gap-3">
            <div>
              <label className="text-xs font-semibold text-fg block mb-1">Command Action:</label>
              <select
                value={dispatchAction}
                onChange={(e) => setDispatchAction(e.target.value)}
                className="rounded-lg border border-border bg-bg px-3 py-1.5 text-xs text-fg focus:ring-primary"
              >
                <option value="start">start (do_start)</option>
                <option value="stop">stop (do_stop)</option>
                <option value="status">status (do_status)</option>
                <option value="reboot">reboot (unregistered / unknown)</option>
              </select>
            </div>

            <div>
              <label className="text-xs font-semibold text-fg block mb-1">Target Service:</label>
              <input
                type="text"
                value={serviceName}
                onChange={(e) => setServiceName(e.target.value)}
                className="rounded-lg border border-border bg-bg px-3 py-1.5 text-xs text-fg focus:ring-primary"
              />
            </div>

            <div className="pt-5">
              <button
                onClick={handleDispatch}
                className="rounded-lg bg-primary px-4 py-1.5 text-xs font-semibold text-primary-fg hover:opacity-90 transition-all shadow"
              >
                Dispatch via getattr() &rarr;
              </button>
            </div>
          </div>

          {/* Dispatch Log Terminal */}
          <div className="rounded-xl border border-border/70 bg-black/40 p-4 space-y-2 font-mono text-xs">
            <div className="text-muted-fg text-[11px] uppercase tracking-wider border-b border-border/50 pb-1">
              Dispatch Telemetry Log
            </div>
            {dispatchLog.length === 0 ? (
              <div className="text-muted-fg py-2">
                Click &ldquo;Dispatch via getattr()&rdquo; to simulate dynamic routing.
              </div>
            ) : (
              dispatchLog.map((log, idx) => (
                <div
                  key={idx}
                  className={`p-2 rounded text-xs ${
                    log.includes("SUCCESS")
                      ? "bg-emerald-500/10 text-emerald-300"
                      : "bg-red-500/10 text-red-300"
                  }`}
                >
                  {log}
                </div>
              ))
            )}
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
            12 / Engineering Workflow: Building Dynamic Architectures
          </h2>
        </div>

        <div className="space-y-3 rounded-2xl border border-border/80 bg-muted/15 p-5">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-border/60 bg-bg p-4 space-y-2">
              <span className="text-xs font-bold text-primary">Rule 1: Always Supply Defaults</span>
              <p className="text-xs text-muted-fg">
                Never call <code>getattr(obj, name)</code> without a default fallback unless you explicitly want an unhandled <code>AttributeError</code> to crash.
              </p>
            </div>
            <div className="rounded-xl border border-border/60 bg-bg p-4 space-y-2">
              <span className="text-xs font-bold text-emerald-400">Rule 2: Cache Signatures</span>
              <p className="text-xs text-muted-fg">
                <code>inspect.signature()</code> is computationally expensive. Cache parsed parameter signatures on startup if building an API router or dependency injector.
              </p>
            </div>
            <div className="rounded-xl border border-border/60 bg-bg p-4 space-y-2">
              <span className="text-xs font-bold text-blue-400">Rule 3: Trust Type Checkers</span>
              <p className="text-xs text-muted-fg">
                Use type hints for static analysis with <code>mypy</code> and IDE autocompletion rather than writing manual runtime <code>isinstance()</code> checks on every argument.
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
                {app.industry || "Framework Engineering"}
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

      {/* 17 / Milestone Capstone: Module 05 Completed */}
      <section id="milestone-capstone" className="space-y-6">
        <div className="flex items-center gap-2 border-b border-border/70 pb-3">
          <CheckCircle2 className="text-primary" size={20} />
          <h2 className="text-xl font-bold tracking-tight text-fg">
            17 / Key Takeaways &amp; Module 05 Milestone Achieved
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

        {/* Capstone Milestone Banner */}
        <div className="relative overflow-hidden rounded-2xl border border-amber-500/30 bg-gradient-to-r from-amber-500/10 via-primary/10 to-transparent p-6 sm:p-8">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-amber-400 font-bold text-sm uppercase tracking-wider">
                <Trophy size={18} />
                <span>Module 05 Milestone Achieved</span>
              </div>
              <h3 className="text-xl font-bold text-fg sm:text-2xl">
                Functions &amp; Scopes Mastered!
              </h3>
              <p className="text-xs text-muted-fg sm:text-sm max-w-xl">
                You have completed all 6 lessons in Functions &amp; Scopes, mastering first-class functions, parameter mechanics, variadic arguments (*args &amp; **kwargs), lexical closures, CPython stack frame recursion, and runtime object introspection.
              </p>
            </div>
            <Link
              href="/module/functional-python"
              className="inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-primary px-5 py-3 text-sm font-semibold text-primary-fg shadow hover:bg-primary/90 transition-all shrink-0"
            >
              <span>Advance to Module 06</span>
              <ArrowRight size={16} />
            </Link>
          </div>
        </div>
      </section>
    </article>
  );
}
