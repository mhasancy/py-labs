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
import lessonData from "../../../../content/lessons/introspection.json";
import { parseTierHeading } from "@/lib/level-tiers";

const focusRing =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-border";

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

export function IntrospectionView({ lesson }: { lesson: LessonSummary }) {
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
              Module 05 &bull; Lesson 06 (Capstone)
            </span>
            <span className="rounded-md bg-secondary px-2.5 py-0.5 text-xs font-semibold text-secondary-fg">
              {(lessonData as any).difficulty || "Intermediate"}
            </span>
            <span className="flex items-center gap-1 text-xs text-muted-foreground">
              <Clock size={12} /> {lesson.minutes || 20} mins read
            </span>
          </div>
          <h1 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
            {lessonData.title || "Code Introspection & Metadata"}
          </h1>
          <p className="text-base text-muted-foreground sm:text-lg">
            {lessonData.summary ||
              "Inspect live objects, docstrings, annotations, and module namespaces at runtime using built-in reflection."}
          </p>
        </header>

        {/* Mental Model X-Ray Machine */}
        <div className="rounded-2xl border border-border bg-muted p-5 sm:p-6">
          <div className="flex items-start gap-3">
            <div className="rounded-xl bg-primary-subtle p-2.5 text-primary-text">
              <Layers size={22} />
            </div>
            <div className="space-y-2">
              <h2 className="text-lg font-semibold text-foreground">
                The Python X-Ray Machine Mental Model
              </h2>
              <p className="text-sm leading-relaxed text-muted-foreground">
                {lessonData.mental_model ||
                  "Think of Python as an x-ray machine for its own code. In rigid compiled languages, code is frozen into opaque machine instructions, and variable names, documentation, and types disappear after compilation. In Python, everything is a living, queryable object. A function carries its own birth certificate (__name__), its instruction manual (__doc__), its architectural blueprint (__annotations__), and its compiled bytecode machinery (__code__)."}
              </p>
              <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-4">
                <div className="rounded-lg border border-primary-border bg-primary-subtle p-3 text-center">
                  <div className="text-xs font-semibold uppercase text-primary-text">__name__</div>
                  <div className="text-xs text-muted-foreground">Birth Certificate</div>
                </div>
                <div className="rounded-lg border border-success-border bg-success-subtle p-3 text-center">
                  <div className="text-xs font-semibold uppercase text-success-text">__doc__</div>
                  <div className="text-xs text-muted-foreground">Instruction Manual</div>
                </div>
                <div className="rounded-lg border border-info-border bg-info-subtle p-3 text-center">
                  <div className="text-xs font-semibold uppercase text-info-text">__annotations__</div>
                  <div className="text-xs text-muted-foreground">Type Schema Blueprint</div>
                </div>
                <div className="rounded-lg border border-highlight-border bg-highlight-subtle p-3 text-center">
                  <div className="text-xs font-semibold uppercase text-highlight-text">__code__</div>
                  <div className="text-xs text-muted-foreground">Compiled Bytecode</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 02 / Core Built-ins */}
      <section id="core-builtins" className="space-y-6">
        <div className="flex items-center gap-2 border-b border-border pb-3">
          <Terminal className="text-primary-text" size={20} />
          <h2 className="text-xl font-bold tracking-tight text-foreground">
            02 / Core Introspection Built-in Functions
          </h2>
        </div>
        <p className="text-sm text-muted-foreground">
          Python provides five fundamental introspection built-ins that allow code to query types, test invocation capability, and dynamically inspect attributes safely.
        </p>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3">
          <div className="rounded-xl border border-border bg-muted p-4 space-y-2">
            <span className="font-mono text-xs font-bold text-primary-text">type(x) &amp; isinstance(x, cls)</span>
            <p className="text-xs text-muted-foreground leading-relaxed">
              <code>type()</code> checks exact class identity. <code>isinstance()</code> traverses the Method Resolution Order (MRO), respecting inheritance and polymorphism.
            </p>
          </div>
          <div className="rounded-xl border border-border bg-muted p-4 space-y-2">
            <span className="font-mono text-xs font-bold text-success-text">callable(obj)</span>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Tests if an object implements <code>__call__</code>. Returns <code>True</code> for functions, methods, classes, and instances with a call method.
            </p>
          </div>
          <div className="rounded-xl border border-border bg-muted p-4 space-y-2">
            <span className="font-mono text-xs font-bold text-info-text">getattr(obj, name, default)</span>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Dynamically retrieves attribute value by string name with safe fallback default, preventing unhandled <code>AttributeError</code> exceptions.
            </p>
          </div>
        </div>
      </section>

      {/* 03 / CPython PyObject Internals */}
      <section id="under-the-hood" className="space-y-6">
        <div className="flex items-center gap-2 border-b border-border pb-3">
          <Cpu className="text-primary-text" size={20} />
          <h2 className="text-xl font-bold tracking-tight text-foreground">
            03 / CPython PyObject Memory Structure &amp; Attribute Lookup
          </h2>
        </div>

        <div className="space-y-4 rounded-xl border border-border bg-muted p-5">
          <p className="text-sm leading-relaxed text-muted-foreground">
            Under the hood, introspection relies on CPython&apos;s uniform <code>PyObject</code> header and attribute lookup pipelines:
          </p>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="rounded-lg border border-border-subtle bg-background p-3.5 space-y-1.5">
              <div className="text-xs font-semibold text-primary-text">1. PyObject Header &amp; ob_type</div>
              <p className="text-xs text-muted-foreground">
                Every Python object begins with <code>ob_refcnt</code> and <code>ob_type</code> pointer. Calling <code>type(obj)</code> simply dereferences the <code>ob_type</code> pointer directly to return its <code>PyTypeObject</code>.
              </p>
            </div>
            <div className="rounded-lg border border-border-subtle bg-background p-3.5 space-y-1.5">
              <div className="text-xs font-semibold text-info-text">2. MRO Traversal (isinstance)</div>
              <p className="text-xs text-muted-foreground">
                <code>isinstance(obj, Class)</code> scans the object&apos;s class tuple in <code>__mro__</code> (Method Resolution Order). If <code>Class</code> appears anywhere in the hierarchy, it returns <code>True</code>.
              </p>
            </div>
            <div className="rounded-lg border border-border-subtle bg-background p-3.5 space-y-1.5">
              <div className="text-xs font-semibold text-warning-text">3. PyObject_GetAttr Pipeline</div>
              <p className="text-xs text-muted-foreground">
                <code>getattr()</code> invokes <code>PyObject_GetAttr</code>: checks class descriptors, checks instance <code>__dict__</code>, falls back to <code>__getattr__</code>, and returns fallback default on <code>AttributeError</code>.
              </p>
            </div>
            <div className="rounded-lg border border-border-subtle bg-background p-3.5 space-y-1.5">
              <div className="text-xs font-semibold text-highlight-text">4. Zero-Cost Runtime Annotations</div>
              <p className="text-xs text-muted-foreground">
                Function annotations are evaluated at compile time and stored in <code>__annotations__</code>. CPython performs zero runtime type enforcement, incurring 0ns CPU overhead during execution.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 04 / Reflection Matrix */}
      <section id="comparison-matrix" className="space-y-6">
        <div className="flex items-center gap-2 border-b border-border pb-3">
          <Boxes className="text-primary-text" size={20} />
          <h2 className="text-xl font-bold tracking-tight text-foreground">
            04 / Introspection Built-ins Comparison Matrix
          </h2>
        </div>

        <div className="overflow-x-auto rounded-xl border border-border">
          <table className="w-full text-left text-xs">
            <thead className="bg-muted font-semibold uppercase tracking-wider text-muted-foreground">
              <tr>
                <th className="p-3">Function</th>
                <th className="p-3">Syntax</th>
                <th className="p-3">Primary Purpose</th>
                <th className="p-3">Return Type</th>
                <th className="p-3">Behavior on Failure</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-subtle font-mono text-2xs">
              <tr className="hover:bg-muted">
                <td className="p-3 font-sans font-medium text-foreground">type()</td>
                <td className="p-3">type(obj)</td>
                <td className="p-3 font-sans text-muted-foreground">Exact class identification</td>
                <td className="p-3 text-primary-text">type</td>
                <td className="p-3 text-muted-foreground">Always returns type</td>
              </tr>
              <tr className="hover:bg-muted">
                <td className="p-3 font-sans font-medium text-foreground">isinstance()</td>
                <td className="p-3">isinstance(x, (A, B))</td>
                <td className="p-3 font-sans text-muted-foreground">Inheritance &amp; subclass validation</td>
                <td className="p-3 text-success-text">bool</td>
                <td className="p-3 text-muted-foreground">Returns False</td>
              </tr>
              <tr className="hover:bg-muted">
                <td className="p-3 font-sans font-medium text-foreground">callable()</td>
                <td className="p-3">callable(obj)</td>
                <td className="p-3 font-sans text-muted-foreground">Invocation capability check</td>
                <td className="p-3 text-success-text">bool</td>
                <td className="p-3 text-muted-foreground">Returns False</td>
              </tr>
              <tr className="hover:bg-muted">
                <td className="p-3 font-sans font-medium text-foreground">hasattr()</td>
                <td className="p-3">hasattr(obj, &apos;attr&apos;)</td>
                <td className="p-3 font-sans text-muted-foreground">Attribute existence query</td>
                <td className="p-3 text-success-text">bool</td>
                <td className="p-3 text-muted-foreground">Catches AttributeError &rarr; False</td>
              </tr>
              <tr className="hover:bg-muted">
                <td className="p-3 font-sans font-medium text-foreground">getattr()</td>
                <td className="p-3">getattr(obj, &apos;attr&apos;, default)</td>
                <td className="p-3 font-sans text-muted-foreground">Dynamic attribute retrieval</td>
                <td className="p-3 text-info-text">Any</td>
                <td className="p-3 text-warning-text">Returns default (or raises)</td>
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
            05 / Official Syntax &amp; Machinery Reference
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
                  <span className="font-semibold text-foreground">{row.tool}</span>
                  <span className="rounded bg-primary-subtle px-2 py-0.5 font-mono text-3xs text-primary-text">
                    {row.syntax}
                  </span>
                </div>
                <p className="text-xs text-muted-foreground">{row.purpose}</p>
                <div className="text-2xs text-muted-foreground">
                  <strong>Notes: </strong> {row.fallback}
                </div>
              </div>
              <div className="font-mono text-xs text-muted-foreground bg-muted px-3 py-1.5 rounded-lg border border-border-subtle">
                <code>Return: {row.return_type}</code>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 06 / Walkthroughs */}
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

      {/* 07 / Live Reflection Workbench */}
      <section id="introspection-lab" className="space-y-6">
        <div className="flex items-center gap-2 border-b border-border pb-3">
          <Cpu className="text-primary-text" size={20} />
          <h2 className="text-xl font-bold tracking-tight text-foreground">
            07 / Live Python Reflection Workbench
          </h2>
        </div>
        <p className="text-sm text-muted-foreground">
          Select different Python constructs (Function, Class, Instance, Built-in C function) to examine their runtime descriptors, metadata, and bytecode properties.
        </p>

        <div className="rounded-2xl border border-border bg-muted p-5 sm:p-6 space-y-6">
          {/* Target Selector */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-foreground">Select Query Target:</span>
            {(["function", "class", "instance", "builtin"] as const).map((t) => (
              <button
                key={t}
                onClick={() => setSelectedTarget(t)}
                className={`rounded-lg px-3 py-1 text-xs font-semibold uppercase tracking-wider transition-all ${
                  selectedTarget === t
                    ? "bg-primary text-primary-foreground shadow"
                    : "bg-muted text-muted-foreground hover:text-foreground"
                }`}
              >
                {t}
              </button>
            ))}
          </div>

          {/* Introspection Telemetry Board */}
          <div className="rounded-xl border border-border bg-muted p-4 space-y-4 font-mono text-xs">
            <div className="text-primary-text font-bold border-b border-border-subtle pb-2">
              TARGET: {currentSpec.label}
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <div>
                <span className="text-muted-foreground">type(target): </span>
                <span className="text-success-text">{currentSpec.type}</span>
              </div>
              <div>
                <span className="text-muted-foreground">callable(target): </span>
                <span className="text-primary-text">{currentSpec.isinstance_callable}</span>
              </div>
              <div>
                <span className="text-muted-foreground">target.__name__: </span>
                <span className="text-foreground">{currentSpec.name}</span>
              </div>
              <div>
                <span className="text-muted-foreground">target.__module__: </span>
                <span className="text-foreground">{currentSpec.module}</span>
              </div>
              <div>
                <span className="text-muted-foreground">target.__doc__: </span>
                <span className="text-warning-text">&quot;{currentSpec.docstring}&quot;</span>
              </div>
              <div>
                <span className="text-muted-foreground">hasattr(target, &apos;__code__&apos;): </span>
                <span className="text-highlight-text">{currentSpec.has_code}</span>
              </div>
            </div>

            {selectedTarget === "function" && (
              <div className="border-t border-border-subtle pt-3 space-y-1">
                <div>
                  <span className="text-muted-foreground">target.__annotations__: </span>
                  <span className="text-info-text">{currentSpec.annotations}</span>
                </div>
                <div>
                  <span className="text-muted-foreground">__code__.co_varnames: </span>
                  <span className="text-foreground">{currentSpec.code_co_varnames}</span>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* 08 / Dynamic Plugin Command Dispatcher */}
      <section id="dynamic-dispatch" className="space-y-6">
        <div className="flex items-center gap-2 border-b border-border pb-3">
          <Workflow className="text-primary-text" size={20} />
          <h2 className="text-xl font-bold tracking-tight text-foreground">
            08 / Dynamic Plugin Command Dispatcher (getattr in Action)
          </h2>
        </div>
        <p className="text-sm text-muted-foreground">
          Modern Python systems (CLI tools, bot frameworks, test runners) use <code>hasattr()</code> and <code>getattr()</code> to dynamically discover and invoke handlers by string name.
        </p>

        <div className="rounded-2xl border border-border bg-muted p-5 sm:p-6 space-y-6">
          <div className="flex flex-wrap items-center gap-3">
            <div>
              <label className="text-xs font-semibold text-foreground block mb-1">Command Action:</label>
              <select
                value={dispatchAction}
                onChange={(e) => setDispatchAction(e.target.value)}
                className="rounded-lg border border-border bg-background px-3 py-1.5 text-xs text-foreground focus:ring-primary"
              >
                <option value="start">start (do_start)</option>
                <option value="stop">stop (do_stop)</option>
                <option value="status">status (do_status)</option>
                <option value="reboot">reboot (unregistered / unknown)</option>
              </select>
            </div>

            <div>
              <label className="text-xs font-semibold text-foreground block mb-1">Target Service:</label>
              <input
                type="text"
                value={serviceName}
                onChange={(e) => setServiceName(e.target.value)}
                className="rounded-lg border border-border bg-background px-3 py-1.5 text-xs text-foreground focus:ring-primary"
              />
            </div>

            <div className="pt-5">
              <button
                onClick={handleDispatch}
                className="rounded-lg bg-primary px-4 py-1.5 text-xs font-semibold text-primary-foreground hover:opacity-90 transition-all shadow"
              >
                Dispatch via getattr() &rarr;
              </button>
            </div>
          </div>

          {/* Dispatch Log Terminal */}
          <div className="rounded-xl border border-border bg-muted p-4 space-y-2 font-mono text-xs">
            <div className="text-muted-foreground text-2xs uppercase tracking-wider border-b border-border-subtle pb-1">
              Dispatch Telemetry Log
            </div>
            {dispatchLog.length === 0 ? (
              <div className="text-muted-foreground py-2">
                Click &ldquo;Dispatch via getattr()&rdquo; to simulate dynamic routing.
              </div>
            ) : (
              dispatchLog.map((log, idx) => (
                <div
                  key={idx}
                  className={`p-2 rounded text-xs ${
                    log.includes("SUCCESS")
                      ? "bg-success-subtle text-success-text"
                      : "bg-danger-subtle text-danger-text"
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
            12 / Engineering Workflow: Building Dynamic Architectures
          </h2>
        </div>

        <div className="space-y-3 rounded-2xl border border-border bg-muted p-5">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-border-subtle bg-background p-4 space-y-2">
              <span className="text-xs font-bold text-primary-text">Rule 1: Always Supply Defaults</span>
              <p className="text-xs text-muted-foreground">
                Never call <code>getattr(obj, name)</code> without a default fallback unless you explicitly want an unhandled <code>AttributeError</code> to crash.
              </p>
            </div>
            <div className="rounded-xl border border-border-subtle bg-background p-4 space-y-2">
              <span className="text-xs font-bold text-success-text">Rule 2: Cache Signatures</span>
              <p className="text-xs text-muted-foreground">
                <code>inspect.signature()</code> is computationally expensive. Cache parsed parameter signatures on startup if building an API router or dependency injector.
              </p>
            </div>
            <div className="rounded-xl border border-border-subtle bg-background p-4 space-y-2">
              <span className="text-xs font-bold text-info-text">Rule 3: Trust Type Checkers</span>
              <p className="text-xs text-muted-foreground">
                Use type hints for static analysis with <code>mypy</code> and IDE autocompletion rather than writing manual runtime <code>isinstance()</code> checks on every argument.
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
                {app.industry || "Framework Engineering"}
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

      {/* 17 / Milestone Capstone: Module 05 Completed */}
      <section id="milestone-capstone" className="space-y-6">
        <div className="flex items-center gap-2 border-b border-border pb-3">
          <CheckCircle2 className="text-primary-text" size={20} />
          <h2 className="text-xl font-bold tracking-tight text-foreground">
            17 / Key Takeaways &amp; Module 05 Milestone Achieved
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

        {/* Capstone Milestone Banner */}
        <div className="relative overflow-hidden rounded-2xl border border-warning-border bg-gradient-to-r from-warning-subtle via-primary-subtle to-transparent p-6 sm:p-8">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-warning-text font-bold text-sm uppercase tracking-wider">
                <Trophy size={18} />
                <span>Module 05 Milestone Achieved</span>
              </div>
              <h3 className="text-xl font-bold text-foreground sm:text-2xl">
                Functions &amp; Scopes Mastered!
              </h3>
              <p className="text-xs text-muted-foreground sm:text-sm max-w-xl">
                You have completed all 6 lessons in Functions &amp; Scopes, mastering first-class functions, parameter mechanics, variadic arguments (*args &amp; **kwargs), lexical closures, CPython stack frame recursion, and runtime object introspection.
              </p>
            </div>
            <Link
              href="/module/functional-python"
              className="inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground shadow hover:bg-primary transition-all shrink-0"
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
