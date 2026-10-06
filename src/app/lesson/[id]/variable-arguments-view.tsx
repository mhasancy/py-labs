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
  ShieldCheck,
  Database,
  GitFork,
  Workflow,
  HelpCircle,
} from "lucide-react";
import { CodeCard } from "@/components/code";
import type { LessonSummary } from "@/lib/assessment-contract";
import lessonData from "@/content/lessons-public/variable-arguments.json";
import { useLessonSecrets } from "./use-lesson-secrets";
import { parseTierHeading } from "@/lib/level-tiers";
import { focusRing, RevealNotice } from "./shared";

const NAV_ITEMS = [
  { id: "foundations", label: "01 / Foundations" },
  { id: "syntax-anatomy", label: "02 / Syntax Anatomy" },
  { id: "under-the-hood", label: "03 / CPython Vectorcall" },
  { id: "comparison-matrix", label: "04 / Variadic Matrix" },
  { id: "syntax-reference", label: "05 / Syntax Reference" },
  { id: "walkthroughs", label: "06 / Walkthroughs" },
  { id: "playground", label: "07 / Playground" },
  { id: "anti-patterns", label: "08 / Anti-Patterns" },
  { id: "edge-cases", label: "09 / Edge Cases" },
  { id: "performance", label: "10 / Performance" },
  { id: "workflow", label: "11 / Workflow" },
  { id: "real-world", label: "12 / Real-World" },
  { id: "quiz-booster", label: "13 / Quiz Booster" },
  { id: "guided-exercises", label: "14 / Guided Labs" },
  { id: "debugging-lab", label: "15 / Debugging Lab" },
  { id: "takeaways-cheatsheet", label: "16 / Cheatsheet & FAQ" },
];

export function VariableArgumentsView({ lesson, signedIn = false }: { lesson: LessonSummary; signedIn?: boolean }) {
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
  const guidedExercises =
    (lessonData as any).practice_exercises || enriched.exercises || [];
  const additionalQuizzes =
    (lessonData as any).interactive_quiz || enriched.quiz_questions || [];
  // Secret paths mirror the arrays rendered above.
  const labsPath = (lessonData as any).practice_exercises ? "practice_exercises" : "enriched_content.exercises";
  const quizPath = (lessonData as any).interactive_quiz ? "interactive_quiz" : "enriched_content.quiz_questions";
  const bestPractices = (lessonData as any).best_practices || [];
  const keyTakeaways =
    (lessonData as any).key_takeaways || enriched.key_takeaways || [];
  const debugScenarios = (lessonData as any).debugging_scenarios || [];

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

  // Section 01 Mental Model Tab
  const [mentalModelTab, setMentalModelTab] = useState<
    "funnel-and-bin" | "call-site-unpack" | "signature-hierarchy"
  >("funnel-and-bin");

  // Section 03 CPython Internals Stepper
  const [cpythonStep, setCpythonStep] = useState(0);

  // Section 04 Matrix Tab
  const [matrixTab, setMatrixTab] = useState<
    "args-vs-kwargs" | "single-vs-double-star" | "bare-star" | "unpack-iterable-vs-dict"
  >("args-vs-kwargs");

  // Section 06 Code Example Tab
  const [exampleTab, setExampleTab] = useState(0);

  // Section 11 Workflow Step
  const [workflowStep, setWorkflowStep] = useState(0);

  // Section 13 Interactive Quiz State
  const [selectedAnswers, setSelectedAnswers] = useState<
    Record<number, number>
  >({});
  const [revealedExplanations, setRevealedExplanations] = useState<
    Record<number, boolean>
  >({});

  const handleQuizSelect = async (qIdx: number, optIdx: number) => {
    if (selectedAnswers[qIdx] !== undefined) return;
    if (!(await secrets.reveal(`${quizPath}.${qIdx}.answer`, `${quizPath}.${qIdx}.explain`))) return;
    setSelectedAnswers((prev) => ({ ...prev, [qIdx]: optIdx }));
    setRevealedExplanations((prev) => ({ ...prev, [qIdx]: true }));
  };

  const resetQuiz = () => {
    setSelectedAnswers({});
    setRevealedExplanations({});
  };

  const quizScore = Object.entries(selectedAnswers).filter(
    ([qIdx, ans]) => secrets.get<number>(`${quizPath}.${qIdx}.answer`) === ans
  ).length;

  // Section 14 Guided Exercises Revealed Solutions
  const [revealedSolutions, setRevealedSolutions] = useState<
    Record<number, boolean>
  >({});
  const toggleSolution = async (idx: number) => {
    if (!revealedSolutions[idx] && !(await secrets.reveal(`${labsPath}.${idx}.solution_code`, `${labsPath}.${idx}.tests`))) return;
    setRevealedSolutions((prev) => ({ ...prev, [idx]: !prev[idx] }));
  };
  const [revealedHints, setRevealedHints] = useState<Record<number, boolean>>({});
  const toggleHint = async (idx: number) => {
    if (!revealedHints[idx] && !(await secrets.reveal(`${labsPath}.${idx}.hint`))) return;
    setRevealedHints((prev) => ({ ...prev, [idx]: !prev[idx] }));
  };

  // Section 16 FAQ State
  const [openFaq, setOpenFaq] = useState<Record<number, boolean>>({});
  const toggleFaq = (idx: number) => {
    setOpenFaq((prev) => ({ ...prev, [idx]: !prev[idx] }));
  };

  const parsedHeader = parseTierHeading(
    lesson.title || "Variadic Arguments (*args & **kwargs)"
  );

  return (
    <div className="space-y-12">
      {/* STICKY SUB-NAVIGATION */}
      <nav
        aria-label="Lesson Sub-navigation"
        className="sticky top-16 z-30 -mx-4 border-b border-border/80 bg-background/95 px-4 py-2 backdrop-blur-md supports-backdrop-filter:bg-background/80 sm:-mx-6 sm:px-6"
      >
        <div className="relative flex items-center">
          <button
            type="button"
            onClick={() => handleNavScroll("left")}
            aria-label="Scroll navigation left"
            className={`hidden h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-border/80 bg-card text-muted-foreground hover:bg-bg-subtle hover:text-foreground md:flex ${focusRing}`}
          >
            <ChevronLeft className="h-4 w-4" />
          </button>

          <div
            ref={navContainerRef}
            className="flex flex-1 items-center gap-2 overflow-x-auto [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden px-1 py-1"
          >
            {NAV_ITEMS.map((item) => {
              const isActive = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => scrollToSection(item.id)}
                  className={`shrink-0 rounded-lg px-3 py-1.5 font-mono text-xs font-semibold transition-all ${
                    isActive
                      ? "bg-primary text-primary-foreground shadow-xs"
                      : "text-muted-foreground hover:bg-bg-subtle hover:text-foreground"
                  } ${focusRing}`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => handleNavScroll("right")}
            aria-label="Scroll navigation right"
            className={`hidden h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-border/80 bg-card text-muted-foreground hover:bg-bg-subtle hover:text-foreground md:flex ${focusRing}`}
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </nav>

      {/* HEADER SECTION */}
      <header className="space-y-4 border-b border-border/80 pb-6">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-md border border-primary/30 bg-primary/10 px-2.5 py-1 font-mono text-xs font-bold text-primary">
            Module 05 / Lesson 03
          </span>
          <span className="rounded-md border border-border/80 bg-bg-subtle/80 px-2.5 py-1 font-mono text-xs text-muted-foreground">
            {(lessonData as any).difficulty || "Intermediate"}
          </span>
          <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
            <Clock className="h-3.5 w-3.5" />
            <span>{lesson.minutes || 25} min read</span>
          </span>
          {parsedHeader.tier && (
            <span
              className={`rounded-md px-2 py-0.5 font-mono text-xs font-semibold ${parsedHeader.tier.className}`}
            >
              {parsedHeader.tier.label}
            </span>
          )}
        </div>

        <h1 className="text-3xl font-extrabold tracking-tight text-foreground sm:text-4xl">
          {parsedHeader.cleanTitle || "Variadic Arguments (*args & **kwargs)"}
        </h1>

        <p className="text-base text-muted-foreground sm:text-lg">
          {lesson.summary ||
            "Accept arbitrary positional and keyword parameters, unpack iterables, and enforce keyword-only boundaries."}
        </p>

        <div className="flex flex-wrap items-center gap-4 pt-2 text-xs text-muted-foreground">
          <div className="flex items-center gap-1.5">
            <CheckCircle2 className="h-4 w-4 text-emerald-500" />
            <span>
              Prerequisites: <strong>function-arguments</strong>
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <Boxes className="h-4 w-4 text-primary" />
            <span>Architecture: Vectorcall Protocol &amp; Dynamic Packaging</span>
          </div>
        </div>
      </header>

      {/* 01: FOUNDATIONS & MENTAL MODEL */}
      <section id="foundations" className="space-y-6 pt-4">
        <div className="flex items-center gap-2 border-b border-border/80 pb-2">
          <Layers className="h-5 w-5 text-primary" />
          <h2 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
            01 / Mental Model: Universal Adapters &amp; Unpacking Levers
          </h2>
        </div>

        <p className="text-sm leading-relaxed text-muted-foreground">
          Think of variadic arguments as universal adapters on a function&apos;s
          intake manifold. When you do not know in advance how many inputs a
          caller will supply, <code className="text-foreground">*args</code> acts
          as a funnel scooping up surplus unnamed positional arguments into an
          immutable <strong>tuple</strong>. Simultaneously,{" "}
          <code className="text-foreground">**kwargs</code> acts as a labeled
          sorting bin collecting arbitrary named arguments into a mutable{" "}
          <strong>dictionary</strong>. At call sites, the asterisk acts in
          reverse as an <strong>unpacking lever</strong>, scattering elements
          across parameters.
        </p>

        {/* Tabbed Visualizer */}
        <div className="rounded-xl border border-border/80 bg-card p-4 shadow-xs sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/70 pb-3">
            <span className="font-mono text-xs font-bold uppercase tracking-wider text-primary">
              Interactive Variadic Visualizer
            </span>
            <div className="flex gap-1.5">
              {(
                [
                  { id: "funnel-and-bin", label: "Intake Funnel & Sorting Bin" },
                  { id: "call-site-unpack", label: "Call-Site Unpacking (* & **)" },
                  { id: "signature-hierarchy", label: "Parameter Hierarchy" },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setMentalModelTab(tab.id)}
                  className={`rounded-md px-3 py-1 font-mono text-xs font-medium transition-all ${
                    mentalModelTab === tab.id
                      ? "bg-primary text-primary-foreground shadow-xs"
                      : "border border-border/70 bg-bg-subtle text-muted-foreground hover:text-foreground"
                  } ${focusRing}`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="pt-4 font-mono text-xs">
            {mentalModelTab === "funnel-and-bin" && (
              <div className="space-y-3">
                <div className="rounded-lg border border-border/80 bg-bg-subtle/50 p-4">
                  <pre className="overflow-x-auto text-[11px] text-foreground">
{`Caller: log_metrics('server_1', 42.1, 98.4, 15.0, region='us-east', env='prod')

Function Intake Processing:
  1. 'server_1'                 ─────────► target_id (fixed positional)
  2. 42.1, 98.4, 15.0           ──*args──► args = (42.1, 98.4, 15.0) [PyTupleObject]
  3. region='us-east', env='prod' ─**kwargs─► kwargs = {'region': 'us-east', 'env': 'prod'} [PyDictObject]`}
                  </pre>
                </div>
                <p className="text-xs text-muted-foreground">
                  <code className="text-foreground">*args</code> gathers all
                  leftover positional arguments into a tuple.{" "}
                  <code className="text-foreground">**kwargs</code> collects
                  all keyword arguments not matched by fixed parameters into a
                  dictionary.
                </p>
              </div>
            )}

            {mentalModelTab === "call-site-unpack" && (
              <div className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="rounded-lg border border-border/80 bg-bg-subtle/60 p-3">
                    <span className="font-bold text-primary">
                      *sequence Unpacking
                    </span>
                    <pre className="mt-1 text-[11px] text-foreground">
{`params = [10, 20, 30]
calculate_volume(*params)
# Scatters: calculate_volume(10, 20, 30)`}
                    </pre>
                  </div>
                  <div className="rounded-lg border border-border/80 bg-bg-subtle/60 p-3">
                    <span className="font-bold text-primary">
                      **mapping Unpacking
                    </span>
                    <pre className="mt-1 text-[11px] text-foreground">
{`opts = {'timeout': 5, 'retries': 2}
request_api('/data', **opts)
# Broadcasts: request_api('/data', timeout=5, retries=2)`}
                    </pre>
                  </div>
                </div>
              </div>
            )}

            {mentalModelTab === "signature-hierarchy" && (
              <div className="space-y-2">
                <div className="rounded-lg border border-primary/30 bg-primary/10 p-3">
                  <span className="font-bold text-primary">
                    Strict Parameter Declaration Order:
                  </span>
                  <p className="mt-1 text-[11px] text-foreground font-mono">
                    def fn(pos_only, /, standard, default=val, *args, kw_only, **kwargs):
                  </p>
                  <p className="mt-1.5 text-[11px] text-muted-foreground">
                    Violating this order (such as placing standard arguments after
                    <code className="text-foreground">**kwargs</code>) produces
                    immediate compile-time <code className="text-foreground">SyntaxError</code>.
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* 02: SYNTAX ANATOMY */}
      <section id="syntax-anatomy" className="space-y-6 pt-4">
        <div className="flex items-center gap-2 border-b border-border/80 pb-2">
          <Workflow className="h-5 w-5 text-primary" />
          <h2 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
            02 / Syntax Anatomy: Variadics, Keyword-Only Delimiters &amp; Forwarding
          </h2>
        </div>

        <div className="rounded-xl border border-border/80 bg-card p-5 shadow-xs">
          <pre className="rounded-lg bg-bg-subtle p-4 font-mono text-xs text-foreground overflow-x-auto border border-border/70">
{`#   [1]          [2]       [3]           [4]
    def execute(command, *arguments, verbose=False, **env_vars):
        """Execute system command with dynamic flags and environment mapping."""
        # arguments is tuple ()
        # env_vars is dict {}`}
          </pre>

          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4 font-mono text-xs">
            <div className="rounded-lg border border-border/70 bg-bg-subtle/50 p-2.5">
              <span className="font-bold text-primary">[1] command:</span>
              <p className="mt-1 text-[11px] text-muted-foreground">
                Mandatory leading positional parameter.
              </p>
            </div>
            <div className="rounded-lg border border-border/70 bg-bg-subtle/50 p-2.5">
              <span className="font-bold text-primary">[2] *arguments:</span>
              <p className="mt-1 text-[11px] text-muted-foreground">
                Packs arbitrary surplus positional parameters into an immutable tuple.
              </p>
            </div>
            <div className="rounded-lg border border-border/70 bg-bg-subtle/50 p-2.5">
              <span className="font-bold text-primary">[3] verbose=False:</span>
              <p className="mt-1 text-[11px] text-muted-foreground">
                Keyword-only parameter (follows *arguments). Must be passed by name.
              </p>
            </div>
            <div className="rounded-lg border border-border/70 bg-bg-subtle/50 p-2.5">
              <span className="font-bold text-primary">[4] **env_vars:</span>
              <p className="mt-1 text-[11px] text-muted-foreground">
                Captures all remaining keyword arguments into a mutable dictionary.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 03: UNDER THE HOOD: CPYTHON VECTORCALL & BINDING PROTOCOL */}
      <section id="under-the-hood" className="space-y-6 pt-4">
        <div className="flex items-center gap-2 border-b border-border/80 pb-2">
          <Cpu className="h-5 w-5 text-primary" />
          <h2 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
            03 / Under the Hood: CPython Flags (CO_VARARGS) &amp; Vectorcall Protocol
          </h2>
        </div>

        <div className="rounded-xl border border-border/80 bg-card p-4 shadow-xs sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/70 pb-3">
            <span className="font-mono text-xs font-bold uppercase tracking-wider text-primary">
              CPython Execution Sequence
            </span>
            <div className="flex gap-1.5">
              {[0, 1, 2, 3].map((stepIdx) => (
                <button
                  key={stepIdx}
                  onClick={() => setCpythonStep(stepIdx)}
                  className={`h-7 px-3 rounded-md font-mono text-xs font-semibold transition-all ${
                    cpythonStep === stepIdx
                      ? "bg-primary text-primary-foreground shadow-xs"
                      : "border border-border/70 bg-bg-subtle text-muted-foreground hover:text-foreground"
                  } ${focusRing}`}
                >
                  Stage {stepIdx + 1}
                </button>
              ))}
            </div>
          </div>

          <div className="pt-4 font-mono text-xs">
            {cpythonStep === 0 && (
              <div className="space-y-2">
                <span className="font-bold text-primary uppercase">
                  Stage 1: Bytecode Code Object Flags (co_flags)
                </span>
                <p className="text-muted-foreground">
                  When CPython compiles a function containing{" "}
                  <code className="text-foreground">*args</code>, it activates
                  the bit flag <code className="text-foreground">CO_VARARGS (0x0004)</code>{" "}
                  in <code className="text-foreground">func.__code__.co_flags</code>.
                  When it encounters <code className="text-foreground">**kwargs</code>
                  , it sets <code className="text-foreground">CO_VARKEYWORDS (0x0008)</code>.
                  These flags signal to the frame allocator that dynamic argument
                  packaging is enabled.
                </p>
                <pre className="rounded bg-bg-subtle p-3 text-foreground border border-border/70 overflow-x-auto">
{`flags = func.__code__.co_flags
is_varargs = bool(flags & 0x0004)       # CO_VARARGS
is_varkeywords = bool(flags & 0x0008)   # CO_VARKEYWORDS`}
                </pre>
              </div>
            )}

            {cpythonStep === 1 && (
              <div className="space-y-2">
                <span className="font-bold text-primary uppercase">
                  Stage 2: PyTupleObject Packaging for *args
                </span>
                <p className="text-muted-foreground">
                  During function invocation, CPython reads the positional
                  arguments provided beyond <code className="text-foreground">co_argcount</code>.
                  It allocates a new <code className="text-foreground">PyTupleObject</code>{" "}
                  on the heap, copies the remaining pointers into the tuple&apos;s
                  internal array, and binds that tuple pointer directly into the
                  frame&apos;s fastlocals slot for <code className="text-foreground">args</code>.
                </p>
                <pre className="rounded bg-bg-subtle p-3 text-foreground border border-border/70 overflow-x-auto">
{`// CPython Objects/call.c
fastlocals[args_idx] = PyTuple_FromArray(surplus_ptrs, surplus_count);`}
                </pre>
              </div>
            )}

            {cpythonStep === 2 && (
              <div className="space-y-2">
                <span className="font-bold text-primary uppercase">
                  Stage 3: PyDictObject Packaging for **kwargs
                </span>
                <p className="text-muted-foreground">
                  For keyword arguments that do not match any explicit variable
                  name in <code className="text-foreground">co_varnames</code>,
                  CPython allocates a fresh{" "}
                  <code className="text-foreground">PyDictObject</code>. It
                  populates the dictionary with string keys and argument value
                  pointers, then stores the dictionary in the fastlocals slot
                  designated for <code className="text-foreground">kwargs</code>.
                </p>
                <pre className="rounded bg-bg-subtle p-3 text-foreground border border-border/70 overflow-x-auto">
{`fastlocals[kwargs_idx] = PyDict_New();
// For each surplus keyword:
PyDict_SetItem(fastlocals[kwargs_idx], kw_name, kw_val);`}
                </pre>
              </div>
            )}

            {cpythonStep === 3 && (
              <div className="space-y-2">
                <span className="font-bold text-primary uppercase">
                  Stage 4: Call-Site Unpacking via Vectorcall Protocol
                </span>
                <p className="text-muted-foreground">
                  In Python 3.12, calling a function with{" "}
                  <code className="text-foreground">fn(*seq, **mapping)</code>{" "}
                  uses the <strong>vectorcall protocol</strong>. CPython evaluates
                  the unpacked sequences, flattens them into a C-level stack
                  buffer, and executes <code className="text-foreground">CALL</code>{" "}
                  without intermediate Python-level list allocations whenever
                  possible.
                </p>
                <pre className="rounded bg-bg-subtle p-3 text-foreground border border-border/70 overflow-x-auto">
{`0 BUILD_TUPLE_UNPACK  ...
2 CALL                 ...`}
                </pre>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* 04: COMPARISON MATRIX */}
      <section id="comparison-matrix" className="space-y-6 pt-4">
        <div className="flex items-center gap-2 border-b border-border/80 pb-2">
          <Sliders className="h-5 w-5 text-primary" />
          <h2 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
            04 / Comparison Matrix: Variadic Forms &amp; Unpacking Behaviors
          </h2>
        </div>

        <div className="flex flex-wrap gap-2">
          {[
            { id: "args-vs-kwargs", label: "*args vs. **kwargs" },
            { id: "single-vs-double-star", label: "*dict vs. **dict Unpacking" },
            { id: "bare-star", label: "Bare * vs. *args" },
            { id: "unpack-iterable-vs-dict", label: "Iterable vs. Mapping Unpacking" },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setMatrixTab(tab.id as any)}
              className={`rounded-lg px-3.5 py-1.5 font-mono text-xs font-semibold transition-all ${
                matrixTab === tab.id
                  ? "bg-primary text-primary-foreground shadow-xs"
                  : "border border-border/70 bg-bg-subtle/60 text-muted-foreground hover:text-foreground"
              } ${focusRing}`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="overflow-x-auto rounded-xl border border-border/80 bg-card p-4 shadow-xs">
          {matrixTab === "args-vs-kwargs" && (
            <table className="w-full text-left font-mono text-xs">
              <thead>
                <tr className="border-b border-border/80 text-muted-foreground">
                  <th className="pb-2">Parameter</th>
                  <th className="pb-2">Captured Type</th>
                  <th className="pb-2">Mutability</th>
                  <th className="pb-2">Order Constraint</th>
                  <th className="pb-2">Empty Call Value</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60 text-foreground">
                <tr>
                  <td className="py-2.5 font-bold text-primary">*args</td>
                  <td className="py-2.5 text-emerald-500">tuple</td>
                  <td className="py-2.5 text-amber-500">Immutable</td>
                  <td className="py-2.5">Precedes keyword-only &amp; **kwargs</td>
                  <td className="py-2.5 font-mono">()</td>
                </tr>
                <tr>
                  <td className="py-2.5 font-bold text-primary">**kwargs</td>
                  <td className="py-2.5 text-emerald-500">dict</td>
                  <td className="py-2.5 text-emerald-500">Mutable</td>
                  <td className="py-2.5 text-red-500">Must be absolute last</td>
                  <td className="py-2.5 font-mono">&#123;&#125;</td>
                </tr>
              </tbody>
            </table>
          )}

          {matrixTab === "single-vs-double-star" && (
            <table className="w-full text-left font-mono text-xs">
              <thead>
                <tr className="border-b border-border/80 text-muted-foreground">
                  <th className="pb-2">Unpacking Syntax</th>
                  <th className="pb-2">Target Container</th>
                  <th className="pb-2">What Is Unpacked</th>
                  <th className="pb-2">Destination Slots</th>
                  <th className="pb-2">Common Trap</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60 text-foreground">
                <tr>
                  <td className="py-2.5 font-bold text-amber-500">*dict</td>
                  <td className="py-2.5">Mapping (dict)</td>
                  <td className="py-2.5 text-red-500">Keys ONLY</td>
                  <td className="py-2.5">Positional arguments</td>
                  <td className="py-2.5 text-red-500">
                    Passes strings like &apos;host&apos; instead of values!
                  </td>
                </tr>
                <tr>
                  <td className="py-2.5 font-bold text-emerald-500">**dict</td>
                  <td className="py-2.5">Mapping (dict)</td>
                  <td className="py-2.5 text-emerald-500">Key-Value pairs</td>
                  <td className="py-2.5">Named keyword arguments</td>
                  <td className="py-2.5 text-amber-500">
                    Raises TypeError if keys are not strings
                  </td>
                </tr>
              </tbody>
            </table>
          )}

          {matrixTab === "bare-star" && (
            <table className="w-full text-left font-mono text-xs">
              <thead>
                <tr className="border-b border-border/80 text-muted-foreground">
                  <th className="pb-2">Syntax Element</th>
                  <th className="pb-2">Variable Bound</th>
                  <th className="pb-2">Positional Intake</th>
                  <th className="pb-2">Subsequent Parameters</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60 text-foreground">
                <tr>
                  <td className="py-2.5 font-bold text-primary">Bare *</td>
                  <td className="py-2.5 text-muted-foreground">None (delimiter only)</td>
                  <td className="py-2.5 text-red-500">Rejects extra positionals</td>
                  <td className="py-2.5 text-emerald-500">Must be keyword-only</td>
                </tr>
                <tr>
                  <td className="py-2.5 font-bold text-primary">*args</td>
                  <td className="py-2.5 text-emerald-500">args (tuple)</td>
                  <td className="py-2.5 text-emerald-500">Collects all surplus</td>
                  <td className="py-2.5 text-emerald-500">Must be keyword-only</td>
                </tr>
              </tbody>
            </table>
          )}

          {matrixTab === "unpack-iterable-vs-dict" && (
            <table className="w-full text-left font-mono text-xs">
              <thead>
                <tr className="border-b border-border/80 text-muted-foreground">
                  <th className="pb-2">Form</th>
                  <th className="pb-2">Supported Iterables</th>
                  <th className="pb-2">Order Guarantee</th>
                  <th className="pb-2">Overlapping Keys</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60 text-foreground">
                <tr>
                  <td className="py-2.5 font-bold text-primary">*iterable</td>
                  <td className="py-2.5">list, tuple, set, generator, range</td>
                  <td className="py-2.5">Iteration sequence order</td>
                  <td className="py-2.5 text-muted-foreground">N/A (positional)</td>
                </tr>
                <tr>
                  <td className="py-2.5 font-bold text-primary">**mapping</td>
                  <td className="py-2.5">dict, collections.UserDict</td>
                  <td className="py-2.5">Insertion order (Python 3.7+)</td>
                  <td className="py-2.5 text-emerald-500">
                    Later dictionary overrides earlier dictionary
                  </td>
                </tr>
              </tbody>
            </table>
          )}
        </div>
      </section>

      {/* 05: SYNTAX REFERENCE TABLE */}
      <section id="syntax-reference" className="space-y-6 pt-4">
        <div className="flex items-center gap-2 border-b border-border/80 pb-2">
          <FileText className="h-5 w-5 text-primary" />
          <h2 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
            05 / Syntax Reference: Variadic Signatures &amp; Call Unpacking
          </h2>
        </div>

        <div className="overflow-x-auto rounded-xl border border-border/80 bg-card p-4 shadow-xs">
          <table className="w-full text-left font-mono text-xs">
            <thead>
              <tr className="border-b border-border/80 text-muted-foreground">
                <th className="pb-2">Syntax Form</th>
                <th className="pb-2">Context</th>
                <th className="pb-2">Type Received / Sent</th>
                <th className="pb-2">Constraints</th>
                <th className="pb-2">Example</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60 text-foreground">
              {(lessonData as any).syntax_reference_table?.map(
                (row: any, idx: number) => (
                  <tr key={idx} className="hover:bg-bg-subtle/50">
                    <td className="py-2.5 font-bold text-primary">
                      {row.syntax_form}
                    </td>
                    <td className="py-2.5 font-semibold text-emerald-500">
                      {row.context}
                    </td>
                    <td className="py-2.5 text-muted-foreground">
                      {row.type_received_sent}
                    </td>
                    <td className="py-2.5">{row.constraints}</td>
                    <td className="py-2.5 text-[11px] text-muted-foreground font-semibold">
                      {row.example}
                    </td>
                  </tr>
                )
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* 06: CORE CODE EXAMPLES (WALKTHROUGHS) */}
      <section id="walkthroughs" className="space-y-6 pt-4">
        <div className="flex items-center gap-2 border-b border-border/80 pb-2">
          <Terminal className="h-5 w-5 text-primary" />
          <h2 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
            06 / Core Code Walkthroughs: 7 Variadic Design Patterns
          </h2>
        </div>

        {/* Tab Buttons */}
        <div className="flex flex-wrap gap-2">
          {workedExamples.map((ex: any, idx: number) => (
            <button
              key={idx}
              onClick={() => setExampleTab(idx)}
              className={`rounded-lg px-3 py-1.5 font-mono text-xs font-semibold transition-all ${
                exampleTab === idx
                  ? "bg-primary text-primary-foreground shadow-xs"
                  : "border border-border/70 bg-bg-subtle/60 text-muted-foreground hover:text-foreground"
              } ${focusRing}`}
            >
              Ex 0{idx + 1}: {ex.title?.split(":")[0] || `Pattern ${idx + 1}`}
            </button>
          ))}
        </div>

        {/* Active Example Card */}
        {workedExamples[exampleTab] && (
          <div className="space-y-4 rounded-xl border border-border/80 bg-card p-5 shadow-xs">
            <div>
              <h3 className="text-base font-bold text-foreground sm:text-lg">
                {workedExamples[exampleTab].title}
              </h3>
              <p className="mt-1 text-xs text-muted-foreground">
                {workedExamples[exampleTab].description ||
                  workedExamples[exampleTab].explanation ||
                  workedExamples[exampleTab].problem}
              </p>
            </div>

            <CodeCard
              code={
                workedExamples[exampleTab].code ||
                workedExamples[exampleTab].solution ||
                ""
              }
              caption={workedExamples[exampleTab].title}
              expectedOutput={workedExamples[exampleTab].output}
              runnable={true}
              lessonId={lesson.id}
              isWorkedExample={true}
            />
          </div>
        )}
      </section>

      {/* 07: INTERACTIVE PLAYGROUND & SANDBOX */}
      <section id="playground" className="space-y-6 pt-4">
        <div className="flex items-center gap-2 border-b border-border/80 pb-2">
          <Zap className="h-5 w-5 text-primary" />
          <h2 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
            07 / Interactive Playground: Universal Decorator Forwarding
          </h2>
        </div>

        <p className="text-sm text-muted-foreground">
          Modify the code below to see how universal argument forwarding (
          <code className="text-foreground">*args, **kwargs</code>) intercepts
          calls without altering the original function&apos;s signature.
        </p>

        <CodeCard
          code={`import time

def log_execution(func):
    """Universal decorator wrapping arbitrary signatures seamlessly."""
    def wrapper(*args, **kwargs):
        print(f"-> Calling {func.__name__} with:")
        print(f"   Positional args ({len(args)}): {args}")
        print(f"   Keyword args ({len(kwargs)}): {kwargs}")
        start = time.perf_counter()
        result = func(*args, **kwargs)
        elapsed = (time.perf_counter() - start) * 1000
        print(f"<- {func.__name__} returned {result} in {elapsed:.3f}ms")
        return result
    return wrapper

@log_execution
def calculate_tax(subtotal, *, rate=0.08, discount=0.0):
    effective = max(0.0, subtotal - discount)
    return round(effective * (1 + rate), 2)

final_bill = calculate_tax(100.0, discount=10.0, rate=0.10)
print("Final Bill:", final_bill)`}
          caption="Run & Experiment with *args, **kwargs Forwarding"
          expectedOutput={`-> Calling calculate_tax with:
   Positional args (1): (100.0,)
   Keyword args (2): {'discount': 10.0, 'rate': 0.1}
<- calculate_tax returned 99.0 in 0.005ms
Final Bill: 99.0`}
          runnable={true}
          lessonId={lesson.id}
          suggestedChange="Try passing an extra positional argument and observe Python's keyword-only signature guard!"
        />
      </section>

      {/* 08: COMMON PITFALLS & ANTI-PATTERNS */}
      <section id="anti-patterns" className="space-y-6 pt-4">
        <div className="flex items-center gap-2 border-b border-border/80 pb-2">
          <Bug className="h-5 w-5 text-primary" />
          <h2 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
            08 / Common Pitfalls &amp; Anti-Patterns
          </h2>
        </div>

        <div className="grid gap-6 sm:grid-cols-2">
          {pitfalls.map((pitfall: any, idx: number) => (
            <div
              key={idx}
              className="space-y-3 rounded-xl border border-border/80 bg-card p-5 shadow-xs"
            >
              <div className="flex items-start gap-2">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
                <h3 className="text-sm font-bold text-foreground">
                  {pitfall.name || pitfall.title}
                </h3>
              </div>

              <p className="text-xs leading-relaxed text-muted-foreground">
                {pitfall.explanation}
              </p>

              {pitfall.bad_code && (
                <div className="space-y-1">
                  <span className="font-mono text-[11px] font-bold text-red-500">
                    ❌ Anti-Pattern:
                  </span>
                  <pre className="rounded bg-red-500/10 p-2.5 font-mono text-[11px] text-foreground border border-red-500/30 overflow-x-auto">
                    {pitfall.bad_code}
                  </pre>
                </div>
              )}

              {pitfall.good_code && (
                <div className="space-y-1">
                  <span className="font-mono text-[11px] font-bold text-emerald-500">
                    ✅ Idiomatic Solution:
                  </span>
                  <pre className="rounded bg-emerald-500/10 p-2.5 font-mono text-[11px] text-foreground border border-emerald-500/30 overflow-x-auto">
                    {pitfall.good_code}
                  </pre>
                </div>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* 09: EDGE CASES & BOUNDARY CONDITIONS */}
      <section id="edge-cases" className="space-y-6 pt-4">
        <div className="flex items-center gap-2 border-b border-border/80 pb-2">
          <ShieldCheck className="h-5 w-5 text-primary" />
          <h2 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
            09 / Edge Cases: Generators, Overlapping Dictionaries &amp; Non-String Keys
          </h2>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          {edgeCases.map((ec: any, idx: number) => (
            <div
              key={idx}
              className="space-y-3 rounded-xl border border-border/80 bg-card p-5 shadow-xs"
            >
              <div className="flex items-center gap-2">
                <div className="flex h-6 w-6 items-center justify-center rounded-full bg-primary/20 text-xs font-bold text-primary">
                  {idx + 1}
                </div>
                <h3 className="text-sm font-bold text-foreground">{ec.case}</h3>
              </div>

              <p className="text-xs leading-relaxed text-muted-foreground">
                {ec.behavior}
              </p>

              {ec.example && (
                <pre className="rounded bg-bg-subtle p-3 font-mono text-[11px] text-foreground border border-border/70 overflow-x-auto">
                  {ec.example}
                </pre>
              )}

              {ec.output && (
                <div className="rounded bg-card/60 p-2 font-mono text-[10px] text-muted-foreground border border-border/50">
                  <span className="font-semibold text-primary">Output: </span>
                  {ec.output.trim()}
                </div>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* 10: MEMORY & PERFORMANCE TRADE-OFFS */}
      <section id="performance" className="space-y-6 pt-4">
        <div className="flex items-center gap-2 border-b border-border/80 pb-2">
          <Server className="h-5 w-5 text-primary" />
          <h2 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
            10 / Memory &amp; Performance Trade-Offs
          </h2>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          {[
            {
              title: "Tuple & Dict Heap Allocation Costs",
              desc: (lessonData as any).memory_performance_tradeoffs
                ?.tuple_and_dict_heap_allocation,
              badge: "Heap Churn",
              icon: Cpu,
            },
            {
              title: "Vectorcall Call-Site Optimization (Python 3.12)",
              desc: (lessonData as any).memory_performance_tradeoffs
                ?.vectorcall_unpacking,
              badge: "Fast Stack Array",
              icon: Zap,
            },
            {
              title: "Universal Decorator Wrapper Overhead",
              desc: (lessonData as any).memory_performance_tradeoffs
                ?.wrapper_overhead,
              badge: "Invocation Latency",
              icon: Server,
            },
            {
              title: "Keyword Hashing in **kwargs Prologue",
              desc: (lessonData as any).memory_performance_tradeoffs
                ?.keyword_hashing,
              badge: "String Hash Cost",
              icon: Database,
            },
          ].map((item, idx) => {
            const Icon = item.icon;
            return (
              <div
                key={idx}
                className="space-y-2 rounded-xl border border-border/80 bg-card p-4 shadow-xs"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Icon className="h-4 w-4 text-primary" />
                    <h3 className="font-mono text-xs font-bold text-foreground">
                      {item.title}
                    </h3>
                  </div>
                  <span className="rounded bg-bg-subtle px-2 py-0.5 font-mono text-[10px] font-semibold text-muted-foreground">
                    {item.badge}
                  </span>
                </div>
                <p className="text-xs leading-relaxed text-muted-foreground">
                  {item.desc}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* 11: STEP-BY-STEP PROBLEM SOLVING WORKFLOW */}
      <section id="workflow" className="space-y-6 pt-4">
        <div className="flex items-center gap-2 border-b border-border/80 pb-2">
          <GitFork className="h-5 w-5 text-primary" />
          <h2 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
            11 / Step-by-Step Problem Solving: Structuring Variadic Functions
          </h2>
        </div>

        <div className="rounded-xl border border-border/80 bg-card p-5 shadow-xs">
          <div className="flex flex-wrap gap-2 border-b border-border/70 pb-3">
            {[
              "1. Anchor Required Positional",
              "2. Establish *args Intake",
              "3. Declare Keyword-Only Options",
              "4. Terminate with **kwargs",
            ].map((stepLabel, idx) => (
              <button
                key={idx}
                onClick={() => setWorkflowStep(idx)}
                className={`rounded-lg px-3 py-1.5 font-mono text-xs font-semibold transition-all ${
                  workflowStep === idx
                    ? "bg-primary text-primary-foreground shadow-xs"
                    : "border border-border/70 bg-bg-subtle text-muted-foreground hover:text-foreground"
                } ${focusRing}`}
              >
                {stepLabel}
              </button>
            ))}
          </div>

          <div className="pt-4 font-mono text-xs">
            {workflowStep === 0 && (
              <div className="space-y-2">
                <span className="font-bold text-primary uppercase">
                  Step 1: Anchor Mandatory Parameters
                </span>
                <p className="text-muted-foreground">
                  Every robust function begins with explicit parameters for its
                  core non-negotiable inputs. Never swallow required parameters
                  inside <code className="text-foreground">*args</code>.
                </p>
                <pre className="rounded bg-bg-subtle p-3 text-foreground border border-border/70 overflow-x-auto">
{`def emit_metric(metric_name: str):
    pass`}
                </pre>
              </div>
            )}

            {workflowStep === 1 && (
              <div className="space-y-2">
                <span className="font-bold text-primary uppercase">
                  Step 2: Collect Variable Payloads with *args
                </span>
                <p className="text-muted-foreground">
                  If the function operates on a variable number of data points
                  (e.g. coordinates, measurements, operands), add{" "}
                  <code className="text-foreground">*data_points</code> to capture
                  them as a tuple.
                </p>
                <pre className="rounded bg-bg-subtle p-3 text-foreground border border-border/70 overflow-x-auto">
{`def emit_metric(metric_name: str, *values: float):
    avg = sum(values) / len(values) if values else 0.0`}
                </pre>
              </div>
            )}

            {workflowStep === 2 && (
              <div className="space-y-2">
                <span className="font-bold text-primary uppercase">
                  Step 3: Define Explicit Keyword-Only Configurations
                </span>
                <p className="text-muted-foreground">
                  Place important configuration parameters (like timeouts,
                  flags, tags) after{" "}
                  <code className="text-foreground">*args</code> or a bare{" "}
                  <code className="text-foreground">*</code> so callers must
                  provide them explicitly by name.
                </p>
                <pre className="rounded bg-bg-subtle p-3 text-foreground border border-border/70 overflow-x-auto">
{`def emit_metric(metric_name: str, *values: float, sample_rate: float = 1.0):
    pass`}
                </pre>
              </div>
            )}

            {workflowStep === 3 && (
              <div className="space-y-2">
                <span className="font-bold text-primary uppercase">
                  Step 4: Terminate with **kwargs for Pass-Through Extensibility
                </span>
                <p className="text-muted-foreground">
                  Always place <code className="text-foreground">**kwargs</code>{" "}
                  as the final parameter. This allows decorators or telemetry
                  pipelines to attach arbitrary metadata dictionaries without
                  breaking the method signature.
                </p>
                <pre className="rounded bg-bg-subtle p-3 text-foreground border border-border/70 overflow-x-auto">
{`def emit_metric(metric_name: str, *values: float, sample_rate: float = 1.0, **metadata):
    return {'metric': metric_name, 'values': values, 'meta': metadata}`}
                </pre>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* 12: REAL-WORLD APPLICATIONS & INDUSTRY ARCHITECTURE */}
      <section id="real-world" className="space-y-6 pt-4">
        <div className="flex items-center gap-2 border-b border-border/80 pb-2">
          <Database className="h-5 w-5 text-primary" />
          <h2 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
            12 / Real-World Applications &amp; Production Architecture
          </h2>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          {realWorld.map((rw: any, idx: number) => (
            <div
              key={idx}
              className="space-y-2 rounded-xl border border-border/80 bg-card p-4 shadow-xs"
            >
              <div className="flex items-center gap-2">
                <span className="flex h-6 w-6 items-center justify-center rounded-md bg-primary/20 font-mono text-xs font-bold text-primary">
                  0{idx + 1}
                </span>
                <h3 className="font-mono text-xs font-bold text-foreground">
                  {rw.title}
                </h3>
              </div>
              <p className="text-xs leading-relaxed text-muted-foreground">
                {rw.description || rw.company_context || rw.explanation}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* 13: INTERACTIVE QUIZ BOOSTER */}
      <section id="quiz-booster" className="space-y-6 pt-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/80 pb-2">
          <div className="flex items-center gap-2">
            <ListChecks className="h-5 w-5 text-primary" />
            <h2 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
              13 / Interactive Quiz Booster ({additionalQuizzes.length} Questions)
            </h2>
          </div>
          <div className="flex items-center gap-3">
            <span className="font-mono text-xs font-bold text-muted-foreground">
              Score:{" "}
              <strong className="text-primary font-extrabold">{quizScore}</strong>{" "}
              / {additionalQuizzes.length}
            </span>
            <button
              onClick={resetQuiz}
              className={`rounded-md border border-border/80 bg-bg-subtle px-3 py-1 font-mono text-xs font-semibold text-foreground hover:bg-card ${focusRing}`}
            >
              Reset Quiz
            </button>
          </div>
        </div>

        <RevealNotice message={secrets.noticeFor(quizPath)} />

        <div className="space-y-4">
          {additionalQuizzes.map((quizItem: any, qIdx: number) => {
            const userChoice = selectedAnswers[qIdx];
            const isAnswered = userChoice !== undefined;
            const answerKey = secrets.get<number>(`${quizPath}.${qIdx}.answer`);
            const isCorrect = userChoice === answerKey;

            return (
              <div
                key={quizItem.id || qIdx}
                className="space-y-3 rounded-xl border border-border/80 bg-card p-4 shadow-xs sm:p-5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="space-y-1">
                    <span className="font-mono text-xs font-bold text-primary">
                      Question {qIdx + 1} of {additionalQuizzes.length}
                    </span>
                    <div
                      className="text-sm font-semibold text-foreground [&_pre]:mt-1.5 [&_pre]:rounded [&_pre]:bg-bg-subtle [&_pre]:p-2.5 [&_pre]:font-mono [&_pre]:text-xs [&_pre]:border [&_pre]:border-border/70"
                      dangerouslySetInnerHTML={{ __html: quizItem.q }}
                    />
                  </div>
                  {quizItem.difficulty && (
                    <span className="rounded bg-bg-subtle px-2 py-0.5 font-mono text-[10px] text-muted-foreground">
                      {quizItem.difficulty}
                    </span>
                  )}
                </div>

                <div className="grid gap-2 pt-1 sm:grid-cols-2">
                  {quizItem.options.map((opt: string, optIdx: number) => {
                    let optStyle =
                      "border-border/70 bg-bg-subtle/50 text-foreground hover:bg-bg-subtle";
                    if (isAnswered) {
                      if (optIdx === answerKey) {
                        optStyle =
                          "border-emerald-500 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 font-semibold";
                      } else if (optIdx === userChoice) {
                        optStyle =
                          "border-red-500 bg-red-500/10 text-red-600 dark:text-red-400 font-semibold";
                      } else {
                        optStyle = "opacity-40 border-border/50";
                      }
                    }

                    return (
                      <button
                        key={optIdx}
                        disabled={isAnswered}
                        onClick={() => handleQuizSelect(qIdx, optIdx)}
                        className={`flex items-center justify-between rounded-lg border p-3 text-left font-mono text-xs transition-all ${optStyle} ${focusRing}`}
                      >
                        <span>{opt}</span>
                        {isAnswered && optIdx === answerKey && (
                          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500" />
                        )}
                        {isAnswered &&
                          optIdx === userChoice &&
                          optIdx !== answerKey && (
                            <AlertTriangle className="h-4 w-4 shrink-0 text-red-500" />
                          )}
                      </button>
                    );
                  })}
                </div>

                {revealedExplanations[qIdx] && (
                  <div
                    className={`mt-2 rounded-lg p-3 text-xs leading-relaxed border ${
                      isCorrect
                        ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                        : "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300"
                    }`}
                  >
                    <strong>{isCorrect ? "Correct!" : "Explanation:"}</strong>{" "}
                    {secrets.get<string>(`${quizPath}.${qIdx}.explain`)}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* 14: GUIDED PRACTICE LABS */}
      <section id="guided-exercises" className="space-y-6 pt-4">
        <div className="flex items-center gap-2 border-b border-border/80 pb-2">
          <Sparkles className="h-5 w-5 text-primary" />
          <h2 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
            14 / Guided Practice Labs &amp; Test Suites
          </h2>
        </div>

        <RevealNotice message={secrets.noticeFor(labsPath)} />

        <div className="space-y-6">
          {guidedExercises.map((exercise: any, idx: number) => {
            const isRevealed = revealedSolutions[idx];
            const labTests = secrets.get<string>(`${labsPath}.${idx}.tests`);
            return (
              <div
                key={exercise.id || idx}
                className="space-y-4 rounded-xl border border-border/80 bg-card p-5 shadow-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/70 pb-3">
                  <div className="flex items-center gap-2">
                    <span className="flex h-6 w-6 items-center justify-center rounded-md bg-primary/20 font-mono text-xs font-bold text-primary">
                      Lab {idx + 1}
                    </span>
                    <h3 className="font-bold text-foreground">
                      {exercise.title}
                    </h3>
                  </div>
                  <span className="rounded bg-bg-subtle px-2.5 py-0.5 font-mono text-xs font-semibold text-muted-foreground">
                    {exercise.difficulty || "Practice"}
                  </span>
                </div>

                <p className="text-xs leading-relaxed text-muted-foreground">
                  {exercise.problem}
                </p>

                <button

                  onClick={() => toggleHint(idx)}

                  className={`flex items-center gap-1.5 rounded-md border border-border/80 bg-bg-subtle px-3 py-1 font-mono text-xs font-semibold text-foreground hover:bg-card ${focusRing}`}

                >

                  <Lightbulb className="h-3.5 w-3.5 text-amber-500" />

                  <span>{revealedHints[idx] ? "Hide Hint" : "Show Hint"}</span>

                </button>

                {revealedHints[idx] && secrets.get<string>(`${labsPath}.${idx}.hint`) && (
                  <div className="flex items-start gap-2 rounded-lg bg-bg-subtle/80 p-3 text-xs text-muted-foreground border border-border/70">
                    <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
                    <span>
                      <strong>Hint: </strong>
                      {secrets.get<string>(`${labsPath}.${idx}.hint`)}
                    </span>
                  </div>
                )}

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs font-bold text-foreground">
                      Starter Workspace:
                    </span>
                    <button
                      onClick={() => toggleSolution(idx)}
                      className={`flex items-center gap-1.5 rounded-md border border-border/80 bg-bg-subtle px-3 py-1 font-mono text-xs font-semibold text-foreground hover:bg-card ${focusRing}`}
                    >
                      {isRevealed ? (
                        <>
                          <EyeOff className="h-3.5 w-3.5" />
                          <span>Hide Solution</span>
                        </>
                      ) : (
                        <>
                          <Eye className="h-3.5 w-3.5" />
                          <span>Reveal Solution</span>
                        </>
                      )}
                    </button>
                  </div>

                  <CodeCard
                    code={
                      isRevealed
                        ? secrets.get<string>(`${labsPath}.${idx}.solution_code`) || ""
                        : exercise.starter_code || ""
                    }
                    caption={
                      isRevealed
                        ? `Solution: ${exercise.title}`
                        : `Starter: ${exercise.title}`
                    }
                    runnable={true}
                    lessonId={lesson.id}
                  />
                </div>

                {isRevealed && labTests && (
                  <div className="space-y-1">
                    <span className="font-mono text-[11px] font-bold text-muted-foreground">
                      Verification Test Assertions:
                    </span>
                    <pre className="rounded bg-bg-subtle p-2.5 font-mono text-[11px] text-foreground border border-border/70 overflow-x-auto">
                      {labTests}
                    </pre>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* 15: DEBUGGING SCENARIOS */}
      <section id="debugging-lab" className="space-y-6 pt-4">
        <div className="flex items-center gap-2 border-b border-border/80 pb-2">
          <Bug className="h-5 w-5 text-primary" />
          <h2 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
            15 / Debugging Scenarios: Production Post-Mortems
          </h2>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          {debugScenarios.map((scenario: any, idx: number) => (
            <div
              key={idx}
              className="space-y-3 rounded-xl border border-border/80 bg-card p-5 shadow-xs"
            >
              <div className="flex items-center gap-2">
                <span className="flex h-6 w-6 items-center justify-center rounded-md bg-red-500/20 font-mono text-xs font-bold text-red-500">
                  Case 0{idx + 1}
                </span>
                <h3 className="font-mono text-xs font-bold text-foreground">
                  {scenario.scenario}
                </h3>
              </div>

              <div className="space-y-1 text-xs">
                <span className="font-bold text-red-500">Symptom:</span>
                <p className="text-muted-foreground">{scenario.symptom}</p>
              </div>

              <div className="space-y-1 text-xs">
                <span className="font-bold text-amber-500">Root Cause:</span>
                <p className="text-muted-foreground">{scenario.cause}</p>
              </div>

              <div className="space-y-1 text-xs">
                <span className="font-bold text-emerald-500">Resolution:</span>
                <p className="text-muted-foreground">{scenario.resolution}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 16: BEST PRACTICES, KEY TAKEAWAYS, CHEATSHEET & FAQ */}
      <section id="takeaways-cheatsheet" className="space-y-6 pt-4">
        <div className="flex items-center gap-2 border-b border-border/80 pb-2">
          <ListChecks className="h-5 w-5 text-primary" />
          <h2 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
            16 / Best Practices, Key Takeaways &amp; Quick Cheatsheet
          </h2>
        </div>

        {/* Best Practices Checklist */}
        <div className="space-y-3 rounded-xl border border-border/80 bg-card p-5 shadow-xs">
          <h3 className="text-sm font-bold uppercase tracking-wider text-primary">
            Engineering Best Practices
          </h3>
          <div className="grid gap-2 sm:grid-cols-2">
            {bestPractices.map((bp: string, idx: number) => (
              <div key={idx} className="flex items-start gap-2 text-xs">
                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-500" />
                <span className="text-muted-foreground">{bp}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Key Takeaways */}
        <div className="space-y-3 rounded-xl border border-border/80 bg-card p-5 shadow-xs">
          <h3 className="text-sm font-bold uppercase tracking-wider text-primary">
            Core Mental Pillars
          </h3>
          <div className="grid gap-2 sm:grid-cols-2">
            {keyTakeaways.map((kt: string, idx: number) => (
              <div
                key={idx}
                className="rounded-lg border border-border/70 bg-bg-subtle/50 p-3 text-xs text-muted-foreground"
              >
                <span className="font-bold text-foreground">Pillar {idx + 1}: </span>
                {kt}
              </div>
            ))}
          </div>
        </div>

        {/* Quick API Cheatsheet */}
        <div className="space-y-3">
          <h3 className="text-sm font-bold uppercase tracking-wider text-foreground">
            Quick Reference Cheatsheet
          </h3>
          <div className="grid gap-3 sm:grid-cols-4">
            {[
              {
                name: "Variadic Positional",
                syntax: "def fn(*args):",
                desc: "Gathers surplus positional arguments into an immutable tuple.",
              },
              {
                name: "Variadic Keyword",
                syntax: "def fn(**kwargs):",
                desc: "Captures surplus keyword arguments into a mutable dictionary.",
              },
              {
                name: "Call-Site * Unpack",
                syntax: "fn(*items)",
                desc: "Scatters sequence elements across positional parameter slots.",
              },
              {
                name: "Call-Site ** Unpack",
                syntax: "fn(**mapping)",
                desc: "Broadcasts dictionary key-value pairs into keyword arguments.",
              },
            ].map((card, idx) => (
              <div
                key={idx}
                className="space-y-1 rounded-lg border border-border/80 bg-card p-3 shadow-2xs"
              >
                <span className="font-mono text-xs font-bold text-primary">
                  {card.name}
                </span>
                <code className="block font-mono text-[10px] text-muted-foreground">
                  {card.syntax}
                </code>
                <p className="text-xs text-muted-foreground">{card.desc}</p>
              </div>
            ))}
          </div>
        </div>

        {/* FAQ Accordion */}
        <div className="space-y-3 pt-4">
          <h3 className="text-sm font-bold uppercase tracking-wider text-foreground flex items-center gap-2">
            <HelpCircle className="h-4 w-4 text-primary" />
            Frequently Asked Questions
          </h3>
          <div className="divide-y divide-border/60 rounded-xl border border-border/80 bg-card shadow-xs">
            {[
              {
                q: "Why does *dict unpack keys instead of values?",
                a: "In Python, iterating over a dictionary yields its keys. The single asterisk unpacks items from the iterator, so *dict passes dictionary keys as positional arguments. Use **dict to unpack key-value pairs as keyword arguments.",
              },
              {
                q: "Can I place parameters after **kwargs in a function signature?",
                a: "No. Python syntax strictly requires **kwargs to be the final parameter in any function header. Placing any parameter after **kwargs raises a SyntaxError.",
              },
              {
                q: "Can I modify the args tuple inside a function defined with *args?",
                a: "No. *args is packed as an immutable tuple (PyTupleObject). Attempting item assignment raises a TypeError. Cast it to a list using list(args) if mutation is needed.",
              },
              {
                q: "What happens when multiple dictionaries unpacked with ** have duplicate keys?",
                a: "When unpacking multiple dictionaries like fn(**base, **override), later dictionaries silently overwrite duplicate keys from earlier dictionaries, matching dict.update() semantics.",
              },
            ].map((faqItem, idx) => {
              const isOpen = openFaq[idx];
              return (
                <div key={idx} className="p-4">
                  <button
                    onClick={() => toggleFaq(idx)}
                    className={`flex w-full items-center justify-between text-left font-medium text-foreground ${focusRing}`}
                  >
                    <span className="text-sm font-semibold">{faqItem.q}</span>
                    <span className="font-mono text-xs text-muted-foreground">
                      {isOpen ? "−" : "+"}
                    </span>
                  </button>
                  {isOpen && (
                    <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                      {faqItem.a}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* FOOTER NAVIGATION */}
      <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-border/80 pt-6">
        <Link
          href="/lesson/function-arguments"
          className={`inline-flex items-center gap-1.5 rounded-lg border border-border/80 bg-card px-4 py-2 font-mono text-xs font-semibold text-foreground hover:bg-bg-subtle ${focusRing}`}
        >
          <ChevronLeft className="h-4 w-4" />
          <span>Previous: Positional &amp; Keyword Arguments</span>
        </Link>
        <Link
          href="/lesson/scope-recursion"
          className={`inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 font-mono text-xs font-semibold text-primary-foreground hover:bg-primary/90 ${focusRing}`}
        >
          <span>Next: Variable Scope &amp; the LEGB Rule</span>
          <ArrowRight className="h-4 w-4" />
        </Link>
      </footer>
    </div>
  );
}
