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
import lessonData from "@/content/lessons-public/function-arguments.json";
import { useLessonSecrets } from "./use-lesson-secrets";
import { parseTierHeading } from "@/lib/level-tiers";
import { focusRing, RevealNotice } from "./shared";

const NAV_ITEMS = [
  { id: "foundations", label: "01 / Foundations" },
  { id: "syntax-anatomy", label: "02 / Syntax Anatomy" },
  { id: "under-the-hood", label: "03 / CPython Binding Engine" },
  { id: "comparison-matrix", label: "04 / Argument Matrix" },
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

export function FunctionArgumentsView({ lesson, signedIn = false }: { lesson: LessonSummary; signedIn?: boolean }) {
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
    "mail-slots" | "mutable-trap" | "unpacking"
  >("mail-slots");

  // Section 03 CPython Internals Stepper
  const [cpythonStep, setCpythonStep] = useState(0);

  // Section 04 Matrix Tab
  const [matrixTab, setMatrixTab] = useState<
    "pos-vs-kw" | "default-vs-sentinel" | "args-vs-kwargs" | "posonly-vs-kwonly"
  >("pos-vs-kw");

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
    lesson.title || "Positional & Keyword Arguments"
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
            Module 05 / Lesson 02
          </span>
          <span className="rounded-md border border-border/80 bg-bg-subtle/80 px-2.5 py-1 font-mono text-xs text-muted-foreground">
            {(lessonData as any).difficulty || "Intermediate"}
          </span>
          <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
            <Clock className="h-3.5 w-3.5" />
            <span>{lesson.minutes || 15} min read</span>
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
          {parsedHeader.cleanTitle || "Positional & Keyword Arguments"}
        </h1>

        <p className="text-base text-muted-foreground sm:text-lg">
          {lesson.summary ||
            "Configure required parameters, named keyword calls, default values, and avoid the mutable default trap."}
        </p>

        <div className="flex flex-wrap items-center gap-4 pt-2 text-xs text-muted-foreground">
          <div className="flex items-center gap-1.5">
            <CheckCircle2 className="h-4 w-4 text-emerald-500" />
            <span>
              Prerequisites: <strong>functions</strong>
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <Boxes className="h-4 w-4 text-primary" />
            <span>Architecture: Parameter Binding Protocol &amp; Sentinel Defenses</span>
          </div>
        </div>
      </header>

      {/* 01: FOUNDATIONS & MENTAL MODEL */}
      <section id="foundations" className="space-y-6 pt-4">
        <div className="flex items-center gap-2 border-b border-border/80 pb-2">
          <Layers className="h-5 w-5 text-primary" />
          <h2 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
            01 / Mental Model: Mail Slots, Named Tags &amp; The Mutable Trap
          </h2>
        </div>

        <p className="text-sm leading-relaxed text-muted-foreground">
          Think of a function&apos;s parameter signature as a contract specifying
          incoming mail delivery slots. <strong>Positional arguments</strong> are
          like packages delivered strictly by slot order (slot 1, slot 2).{" "}
          <strong>Keyword arguments</strong> are packages addressed with
          explicit recipient tags (e.g. <code className="text-foreground">to: &apos;port&apos;</code>
          ), allowing them to arrive in any sequence. Default values provide
          pre-filled package contents if a slot is left vacant.
        </p>

        {/* Tabbed Visualizer */}
        <div className="rounded-xl border border-border/80 bg-card p-4 shadow-xs sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/70 pb-3">
            <span className="font-mono text-xs font-bold uppercase tracking-wider text-primary">
              Interactive Parameter Visualizer
            </span>
            <div className="flex gap-1.5">
              {(
                [
                  { id: "mail-slots", label: "Mail Slots Architecture" },
                  { id: "mutable-trap", label: "The Mutable Default Trap" },
                  { id: "unpacking", label: "Unpacking (* and **)" },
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
            {mentalModelTab === "mail-slots" && (
              <div className="space-y-3">
                <div className="rounded-lg border border-border/80 bg-bg-subtle/50 p-4">
                  <pre className="overflow-x-auto text-[11px] text-foreground">
{`Function Signature: def configure(host, port=80, *, ssl=True):
                                  ▲      ▲          ▲
                                  │      │          └─ Keyword-Only (must be named)
                                  │      └─ Optional with Default (80)
                                  └─ Required Positional

Call 1: configure('api.internal')            => host='api.internal', port=80, ssl=True
Call 2: configure('api.internal', 443)       => host='api.internal', port=443, ssl=True
Call 3: configure('api.internal', ssl=False) => host='api.internal', port=80, ssl=False
Call 4: configure(port=8080, host='10.0.0.1') => host='10.0.0.1', port=8080, ssl=True`}
                  </pre>
                </div>
                <p className="text-xs text-muted-foreground">
                  At the call site, positional arguments must strictly precede
                  any keyword arguments. Keyword arguments can be reordered
                  freely.
                </p>
              </div>
            )}

            {mentalModelTab === "mutable-trap" && (
              <div className="space-y-3">
                <div className="rounded-lg border border-red-500/30 bg-red-500/10 p-3">
                  <span className="font-bold text-red-500">
                    The Danger: def log(event, items=[])
                  </span>
                  <p className="mt-1 text-[11px] text-muted-foreground">
                    Python evaluates <code className="text-foreground">[]</code>{" "}
                    ONCE when compiling the function definition into{" "}
                    <code className="text-foreground">func.__defaults__</code>.
                    All calls omitting <code className="text-foreground">items</code>{" "}
                    share and mutate that exact same list in memory!
                  </p>
                </div>
                <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3">
                  <span className="font-bold text-emerald-500">
                    The Fix: def log(event, items=None)
                  </span>
                  <p className="mt-1 text-[11px] text-muted-foreground">
                    Use <code className="text-foreground">None</code> as an
                    immutable sentinel. If{" "}
                    <code className="text-foreground">items is None</code>,
                    allocate a fresh <code className="text-foreground">[]</code>{" "}
                    inside the active call frame.
                  </p>
                </div>
              </div>
            )}

            {mentalModelTab === "unpacking" && (
              <div className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="rounded-lg border border-border/80 bg-bg-subtle/60 p-3">
                    <span className="font-bold text-primary">
                      *iterable Unpacking
                    </span>
                    <pre className="mt-1 text-[11px] text-foreground">
{`coords = [37.77, -122.41]
plot_point(*coords)
# Equivalent to: plot_point(37.77, -122.41)`}
                    </pre>
                  </div>
                  <div className="rounded-lg border border-border/80 bg-bg-subtle/60 p-3">
                    <span className="font-bold text-primary">
                      **dict Unpacking
                    </span>
                    <pre className="mt-1 text-[11px] text-foreground">
{`opts = {'timeout': 10, 'retries': 3}
fetch_data('url', **opts)
# Equivalent to: fetch_data('url', timeout=10, retries=3)`}
                    </pre>
                  </div>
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
            02 / Syntax Anatomy: Positional-Only, Defaults, *args &amp; **kwargs
          </h2>
        </div>

        <div className="rounded-xl border border-border/80 bg-card p-5 shadow-xs">
          <pre className="rounded-lg bg-bg-subtle p-4 font-mono text-xs text-foreground overflow-x-auto border border-border/70">
{`#   [1]         [2]   [3]         [4]      [5]    [6]          [7]
    def request(verb, /, timeout=30, *headers, auth, debug=False, **extra):
        """Standard HTTP request dispatcher with structured signature."""`}
          </pre>

          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4 font-mono text-xs">
            <div className="rounded-lg border border-border/70 bg-bg-subtle/50 p-2.5">
              <span className="font-bold text-primary">[1] verb:</span>
              <p className="mt-1 text-[11px] text-muted-foreground">
                Positional-only parameter (preceding /). Cannot be called as{" "}
                <code className="text-foreground">verb=&apos;GET&apos;</code>.
              </p>
            </div>
            <div className="rounded-lg border border-border/70 bg-bg-subtle/50 p-2.5">
              <span className="font-bold text-primary">[2] / delimiter:</span>
              <p className="mt-1 text-[11px] text-muted-foreground">
                PEP 570 positional boundary. All prior parameters are positional-only.
              </p>
            </div>
            <div className="rounded-lg border border-border/70 bg-bg-subtle/50 p-2.5">
              <span className="font-bold text-primary">[3] timeout=30:</span>
              <p className="mt-1 text-[11px] text-muted-foreground">
                Standard parameter with default value stored in{" "}
                <code className="text-foreground">__defaults__</code>.
              </p>
            </div>
            <div className="rounded-lg border border-border/70 bg-bg-subtle/50 p-2.5">
              <span className="font-bold text-primary">[4] *headers:</span>
              <p className="mt-1 text-[11px] text-muted-foreground">
                Variadic positional arguments gathered into an immutable tuple.
              </p>
            </div>
            <div className="rounded-lg border border-border/70 bg-bg-subtle/50 p-2.5">
              <span className="font-bold text-primary">[5] auth:</span>
              <p className="mt-1 text-[11px] text-muted-foreground">
                Required keyword-only argument (following *headers). Must be named.
              </p>
            </div>
            <div className="rounded-lg border border-border/70 bg-bg-subtle/50 p-2.5">
              <span className="font-bold text-primary">[6] debug=False:</span>
              <p className="mt-1 text-[11px] text-muted-foreground">
                Keyword-only with default stored in{" "}
                <code className="text-foreground">__kwdefaults__</code>.
              </p>
            </div>
            <div className="rounded-lg border border-border/70 bg-bg-subtle/50 p-2.5">
              <span className="font-bold text-primary">[7] **extra:</span>
              <p className="mt-1 text-[11px] text-muted-foreground">
                Variadic keyword arguments collected into a mutable dict.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 03: UNDER THE HOOD: CPYTHON BINDING PROTOCOL */}
      <section id="under-the-hood" className="space-y-6 pt-4">
        <div className="flex items-center gap-2 border-b border-border/80 pb-2">
          <Cpu className="h-5 w-5 text-primary" />
          <h2 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
            03 / Under the Hood: CPython Argument Binding Protocol (Objects/call.c)
          </h2>
        </div>

        <div className="rounded-xl border border-border/80 bg-card p-4 shadow-xs sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/70 pb-3">
            <span className="font-mono text-xs font-bold uppercase tracking-wider text-primary">
              CPython Binding Stages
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
                  Stage 1: Positional Argument Placement
                </span>
                <p className="text-muted-foreground">
                  CPython inspects <code className="text-foreground">co_argcount</code>{" "}
                  and maps positional arguments sequentially into the newly
                  provisioned frame&apos;s fastlocals array (
                  <code className="text-foreground">fastlocals[0 .. N-1]</code>
                  ). Positional-only parameters (<code className="text-foreground">co_posonlyargcount</code>
                  ) are validated to ensure no keyword name attempts to bind to
                  them.
                </p>
                <pre className="rounded bg-bg-subtle p-3 text-foreground border border-border/70 overflow-x-auto">
{`fastlocals[0] = evaluated_arg_0
fastlocals[1] = evaluated_arg_1`}
                </pre>
              </div>
            )}

            {cpythonStep === 1 && (
              <div className="space-y-2">
                <span className="font-bold text-primary uppercase">
                  Stage 2: Keyword Argument Resolution &amp; Conflict Checks
                </span>
                <p className="text-muted-foreground">
                  Keyword argument names are checked against{" "}
                  <code className="text-foreground">co_varnames</code>. If a slot
                  was already populated by a positional argument, CPython halts
                  immediately with:
                  <code className="text-foreground">
                    TypeError: function() got multiple values for argument
                  </code>
                  . Keyword-only parameters are populated from the remaining
                  keywords.
                </p>
                <pre className="rounded bg-bg-subtle p-3 text-foreground border border-border/70 overflow-x-auto">
{`if (fastlocals[target_idx] != NULL) {
    PyErr_Format(PyExc_TypeError, "%s() got multiple values for argument '%s'", ...);
}`}
                </pre>
              </div>
            )}

            {cpythonStep === 2 && (
              <div className="space-y-2">
                <span className="font-bold text-primary uppercase">
                  Stage 3: Default Argument Injection (__defaults__ &amp; __kwdefaults__)
                </span>
                <p className="text-muted-foreground">
                  Any unassigned parameter slots are populated with pointers
                  from the function object&apos;s heap attributes:{" "}
                  <code className="text-foreground">__defaults__</code> (tuple
                  for positional parameters) and{" "}
                  <code className="text-foreground">__kwdefaults__</code> (dict
                  for keyword-only parameters). These objects are NOT cloned—the
                  exact same pointer is copied into fastlocals!
                </p>
                <pre className="rounded bg-bg-subtle p-3 text-foreground border border-border/70 overflow-x-auto">
{`fastlocals[missing_idx] = func->__defaults__[offset];
Py_INCREF(fastlocals[missing_idx]);`}
                </pre>
              </div>
            )}

            {cpythonStep === 3 && (
              <div className="space-y-2">
                <span className="font-bold text-primary uppercase">
                  Stage 4: Surplus Collection (*args &amp; **kwargs)
                </span>
                <p className="text-muted-foreground">
                  If <code className="text-foreground">CO_VARARGS</code> is set,
                  any extra positional arguments are packaged into a newly
                  allocated <code className="text-foreground">PyTupleObject</code>.
                  If <code className="text-foreground">CO_VARKEYWORDS</code> is
                  set, any unmatched keyword arguments are stored in a new{" "}
                  <code className="text-foreground">PyDictObject</code>.
                </p>
                <pre className="rounded bg-bg-subtle p-3 text-foreground border border-border/70 overflow-x-auto">
{`fastlocals[args_idx] = PyTuple_FromArray(surplus_args, surplus_count);
fastlocals[kwargs_idx] = surplus_kw_dict;`}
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
            04 / Comparison Matrix: Parameter Flavors &amp; Call Strategies
          </h2>
        </div>

        <div className="flex flex-wrap gap-2">
          {[
            { id: "pos-vs-kw", label: "Positional vs. Keyword" },
            { id: "default-vs-sentinel", label: "Mutable Default vs. Sentinel" },
            { id: "args-vs-kwargs", label: "*args vs. **kwargs" },
            { id: "posonly-vs-kwonly", label: "Positional-Only vs. Keyword-Only" },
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
          {matrixTab === "pos-vs-kw" && (
            <table className="w-full text-left font-mono text-xs">
              <thead>
                <tr className="border-b border-border/80 text-muted-foreground">
                  <th className="pb-2">Parameter Type</th>
                  <th className="pb-2">Matching Mechanism</th>
                  <th className="pb-2">Call Syntax</th>
                  <th className="pb-2">Order Dependency</th>
                  <th className="pb-2">Primary Advantage</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60 text-foreground">
                <tr>
                  <td className="py-2.5 font-bold text-primary">Positional</td>
                  <td className="py-2.5">Index order in argument list</td>
                  <td className="py-2.5 font-semibold text-emerald-500">
                    fn(1, 2)
                  </td>
                  <td className="py-2.5 text-amber-500">Strictly ordered</td>
                  <td className="py-2.5">Fastest CPU execution; concise</td>
                </tr>
                <tr>
                  <td className="py-2.5 font-bold text-primary">Keyword</td>
                  <td className="py-2.5">Parameter name lookup</td>
                  <td className="py-2.5 font-semibold text-emerald-500">
                    fn(b=2, a=1)
                  </td>
                  <td className="py-2.5 text-emerald-500">Order-independent</td>
                  <td className="py-2.5">Self-documenting; safe refactoring</td>
                </tr>
              </tbody>
            </table>
          )}

          {matrixTab === "default-vs-sentinel" && (
            <table className="w-full text-left font-mono text-xs">
              <thead>
                <tr className="border-b border-border/80 text-muted-foreground">
                  <th className="pb-2">Approach</th>
                  <th className="pb-2">Definition Syntax</th>
                  <th className="pb-2">Evaluation Timing</th>
                  <th className="pb-2">State Isolation</th>
                  <th className="pb-2">Safety Verdict</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60 text-foreground">
                <tr>
                  <td className="py-2.5 font-bold text-red-500">
                    Mutable Default
                  </td>
                  <td className="py-2.5">
                    <code className="text-foreground">def f(x=[])</code>
                  </td>
                  <td className="py-2.5">Once at compile/definition</td>
                  <td className="py-2.5 text-red-500">
                    Shared across all calls!
                  </td>
                  <td className="py-2.5 text-red-500">Severe bug hazard</td>
                </tr>
                <tr>
                  <td className="py-2.5 font-bold text-emerald-500">
                    None Sentinel
                  </td>
                  <td className="py-2.5">
                    <code className="text-foreground">def f(x=None)</code>
                  </td>
                  <td className="py-2.5">Instantiated per invocation</td>
                  <td className="py-2.5 text-emerald-500">
                    Independent per call
                  </td>
                  <td className="py-2.5 text-emerald-500">Production idiomatic</td>
                </tr>
              </tbody>
            </table>
          )}

          {matrixTab === "args-vs-kwargs" && (
            <table className="w-full text-left font-mono text-xs">
              <thead>
                <tr className="border-b border-border/80 text-muted-foreground">
                  <th className="pb-2">Variadic Parameter</th>
                  <th className="pb-2">Data Structure</th>
                  <th className="pb-2">Mutability</th>
                  <th className="pb-2">Empty Call Value</th>
                  <th className="pb-2">Primary Use Case</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60 text-foreground">
                <tr>
                  <td className="py-2.5 font-bold text-primary">*args</td>
                  <td className="py-2.5">tuple</td>
                  <td className="py-2.5 text-amber-500">Immutable</td>
                  <td className="py-2.5">() (empty tuple)</td>
                  <td className="py-2.5">
                    Math operators, aggregation (sum, max)
                  </td>
                </tr>
                <tr>
                  <td className="py-2.5 font-bold text-primary">**kwargs</td>
                  <td className="py-2.5">dict</td>
                  <td className="py-2.5 text-emerald-500">Mutable</td>
                  <td className="py-2.5">&#123;&#125; (empty dict)</td>
                  <td className="py-2.5">
                    Config options, wrapper forwarding, ORMs
                  </td>
                </tr>
              </tbody>
            </table>
          )}

          {matrixTab === "posonly-vs-kwonly" && (
            <table className="w-full text-left font-mono text-xs">
              <thead>
                <tr className="border-b border-border/80 text-muted-foreground">
                  <th className="pb-2">Constraint</th>
                  <th className="pb-2">Delimiter</th>
                  <th className="pb-2">PEP Reference</th>
                  <th className="pb-2">Caller Restriction</th>
                  <th className="pb-2">API Benefit</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60 text-foreground">
                <tr>
                  <td className="py-2.5 font-bold text-primary">
                    Positional-Only
                  </td>
                  <td className="py-2.5 font-bold text-foreground">/</td>
                  <td className="py-2.5">PEP 570 (Python 3.8)</td>
                  <td className="py-2.5 text-amber-500">
                    Cannot use keyword names
                  </td>
                  <td className="py-2.5">
                    Permits parameter renaming without breaking callers
                  </td>
                </tr>
                <tr>
                  <td className="py-2.5 font-bold text-primary">Keyword-Only</td>
                  <td className="py-2.5 font-bold text-foreground">*</td>
                  <td className="py-2.5">PEP 3102 (Python 3.0)</td>
                  <td className="py-2.5 text-emerald-500">
                    Must use keyword names
                  </td>
                  <td className="py-2.5">
                    Prevents ambiguous boolean flags like{" "}
                    <code className="text-foreground">f(1, True, False)</code>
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
            05 / Syntax Reference: Parameter Signatures &amp; Constraints
          </h2>
        </div>

        <div className="overflow-x-auto rounded-xl border border-border/80 bg-card p-4 shadow-xs">
          <table className="w-full text-left font-mono text-xs">
            <thead>
              <tr className="border-b border-border/80 text-muted-foreground">
                <th className="pb-2">Parameter Type</th>
                <th className="pb-2">Syntax</th>
                <th className="pb-2">Definition Order</th>
                <th className="pb-2">Call Syntax</th>
                <th className="pb-2">Notes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60 text-foreground">
              {(lessonData as any).syntax_reference_table?.map(
                (row: any, idx: number) => (
                  <tr key={idx} className="hover:bg-bg-subtle/50">
                    <td className="py-2.5 font-bold text-primary">
                      {row.parameter_type}
                    </td>
                    <td className="py-2.5 font-semibold text-emerald-500">
                      {row.syntax}
                    </td>
                    <td className="py-2.5 text-muted-foreground">
                      {row.definition_order}
                    </td>
                    <td className="py-2.5 font-semibold">{row.call_syntax}</td>
                    <td className="py-2.5 text-[11px] text-muted-foreground">
                      {row.notes}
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
            06 / Core Code Walkthroughs: 7 Argument Design Patterns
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
            07 / Interactive Playground: Keyword Arguments &amp; Sentinel Isolation
          </h2>
        </div>

        <p className="text-sm text-muted-foreground">
          Run and modify the code below to see the difference between shared
          mutable default arguments and fresh sentinel allocations.
        </p>

        <CodeCard
          code={`# 1. Test Sentinel Pattern vs Shared Default
def register_student(name, grades=None):
    if grades is None:
        grades = []
    grades.append(100)
    return {"name": name, "grades": grades}

s1 = register_student("Zara")
s2 = register_student("Kabir")
print("Student 1:", s1)
print("Student 2 (cleanly isolated!):", s2)

# 2. Test Argument Unpacking (*args, **kwargs)
def send_notification(user, message, *, priority="normal", **metadata):
    return {
        "to": user,
        "body": message,
        "priority": priority,
        "meta": metadata
    }

user_data = {"priority": "urgent", "channel": "sms", "retry": True}
notif = send_notification("alice@py.io", "Server down", **user_data)
print("Notification payload:", notif)`}
          caption="Run & Experiment with Function Arguments & Sentinels"
          expectedOutput={`Student 1: {'name': 'Zara', 'grades': [100]}
Student 2 (cleanly isolated!): {'name': 'Kabir', 'grades': [100]}
Notification payload: {'to': 'alice@py.io', 'body': 'Server down', 'priority': 'urgent', 'meta': {'channel': 'sms', 'retry': True}}`}
          runnable={true}
          lessonId={lesson.id}
          suggestedChange="Try replacing grades=None with grades=[] and observe how Student 2 receives Student 1's grade!"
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
            09 / Edge Cases: Empty Variadics, Non-String Kwargs &amp; Bare Asterisks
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
              title: "Positional vs. Keyword Resolution Speed",
              desc: (lessonData as any).memory_performance_tradeoffs
                ?.positional_vs_keyword_speed,
              badge: "fastlocals Direct Offsets",
              icon: Zap,
            },
            {
              title: "Variadic Allocation Overhead (*args & **kwargs)",
              desc: (lessonData as any).memory_performance_tradeoffs
                ?.variadic_allocation_overhead,
              badge: "Heap Allocation",
              icon: Cpu,
            },
            {
              title: "Default Values Storage Efficiency",
              desc: (lessonData as any).memory_performance_tradeoffs
                ?.defaults_memory,
              badge: "__defaults__ Tuple",
              icon: Database,
            },
            {
              title: "PEP 570 Positional-Only Throughput",
              desc: (lessonData as any).memory_performance_tradeoffs
                ?.pep570_positional_only_speed,
              badge: "Vectorcall Protocol",
              icon: Server,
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
            11 / Step-by-Step Problem Solving: Designing Clean Public APIs
          </h2>
        </div>

        <div className="rounded-xl border border-border/80 bg-card p-5 shadow-xs">
          <div className="flex flex-wrap gap-2 border-b border-border/70 pb-3">
            {[
              "1. Group Required First",
              "2. Apply Sentinel Defaults",
              "3. Enforce Keyword-Only Flags",
              "4. Accept Pass-Through Kwargs",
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
                  Step 1: Order Required Positional Arguments First
                </span>
                <p className="text-muted-foreground">
                  Never place parameters with defaults before required parameters.
                  Anchor your function&apos;s core inputs (e.g.{" "}
                  <code className="text-foreground">url</code>,{" "}
                  <code className="text-foreground">query</code>) as leading
                  positional arguments.
                </p>
                <pre className="rounded bg-bg-subtle p-3 text-foreground border border-border/70 overflow-x-auto">
{`def fetch_resource(endpoint: str, key: str):
    pass`}
                </pre>
              </div>
            )}

            {workflowStep === 1 && (
              <div className="space-y-2">
                <span className="font-bold text-primary uppercase">
                  Step 2: Use None Sentinels for Mutable Defaults
                </span>
                <p className="text-muted-foreground">
                  If your function accepts a list, dictionary, or custom object
                  as an optional default, declare it as{" "}
                  <code className="text-foreground">param=None</code> and
                  instantiate fresh instances inside the body.
                </p>
                <pre className="rounded bg-bg-subtle p-3 text-foreground border border-border/70 overflow-x-auto">
{`def fetch_resource(endpoint: str, headers: dict = None):
    if headers is None:
        headers = {}`}
                </pre>
              </div>
            )}

            {workflowStep === 2 && (
              <div className="space-y-2">
                <span className="font-bold text-primary uppercase">
                  Step 3: Enforce Keyword-Only Delimiters for Boolean Flags
                </span>
                <p className="text-muted-foreground">
                  Prevent ambiguous call sites like{" "}
                  <code className="text-foreground">fetch(&apos;/api&apos;, True, False)</code>
                  . Insert a bare <code className="text-foreground">*</code> so
                  callers are forced to write{" "}
                  <code className="text-foreground">cache=True, verify_tls=False</code>.
                </p>
                <pre className="rounded bg-bg-subtle p-3 text-foreground border border-border/70 overflow-x-auto">
{`def fetch_resource(endpoint: str, *, cache: bool = True, verify_tls: bool = True):
    pass`}
                </pre>
              </div>
            )}

            {workflowStep === 3 && (
              <div className="space-y-2">
                <span className="font-bold text-primary uppercase">
                  Step 4: Transparently Pass Forward with **kwargs
                </span>
                <p className="text-muted-foreground">
                  If writing a wrapper or client extending an underlying engine,
                  append <code className="text-foreground">**kwargs</code> to
                  forward unhandled options to downstream libraries without
                  brittle parameter copying.
                </p>
                <pre className="rounded bg-bg-subtle p-3 text-foreground border border-border/70 overflow-x-auto">
{`def fetch_resource(endpoint: str, *, timeout: int = 30, **engine_kwargs):
    return session.get(endpoint, timeout=timeout, **engine_kwargs)`}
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
                name: "Keyword Call",
                syntax: "fn(a=1, b=2)",
                desc: "Matches arguments by explicit parameter name in any order.",
              },
              {
                name: "Sentinel Default",
                syntax: "def f(items=None):",
                desc: "Prevents shared memory state bug across multiple calls.",
              },
              {
                name: "Positional Unpack",
                syntax: "fn(*coords)",
                desc: "Unpacks elements from list/tuple into positional slots.",
              },
              {
                name: "Keyword Unpack",
                syntax: "fn(**config)",
                desc: "Unpacks key-value pairs into matching named parameters.",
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
                q: "Why does Python disallow positional arguments after keyword arguments?",
                a: "Once a parameter is specified by name, positional alignment becomes ambiguous. Python requires all positional arguments first to ensure predictable 1-to-1 mapping into fastlocals array slots.",
              },
              {
                q: "Why are default argument expressions only evaluated once at definition time?",
                a: "CPython evaluates default expressions when the def line compiles and attaches them to the PyFunctionObject's __defaults__ attribute. This avoids re-evaluating expressions on every function call.",
              },
              {
                q: "What is the difference between *args and a bare * in parameter signatures?",
                a: "*args captures all surplus positional arguments into a tuple. A bare * does not bind to a variable; it acts purely as a delimiter indicating all subsequent parameters must be keyword-only.",
              },
              {
                q: "Can dictionary keys be integers when unpacking with **kwargs?",
                a: "No. Python parameter names must be valid string identifiers. Unpacking a dictionary with integer or non-string keys via **kwargs raises a TypeError: function() keywords must be strings.",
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
          href="/lesson/functions"
          className={`inline-flex items-center gap-1.5 rounded-lg border border-border/80 bg-card px-4 py-2 font-mono text-xs font-semibold text-foreground hover:bg-bg-subtle ${focusRing}`}
        >
          <ChevronLeft className="h-4 w-4" />
          <span>Previous: Functions &amp; Modular Code</span>
        </Link>
        <Link
          href="/lesson/variable-arguments"
          className={`inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 font-mono text-xs font-semibold text-primary-foreground hover:bg-primary/90 ${focusRing}`}
        >
          <span>Next: Variadic Arguments (*args &amp; **kwargs)</span>
          <ArrowRight className="h-4 w-4" />
        </Link>
      </footer>
    </div>
  );
}
