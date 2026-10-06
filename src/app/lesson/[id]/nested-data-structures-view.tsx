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
  Award,
  GitFork,
  Workflow,
} from "lucide-react";
import { CodeCard } from "@/components/code";
import type { LessonSummary } from "@/lib/assessment-contract";
import lessonData from "@/content/lessons-public/nested-data-structures.json";
import { parseTierHeading } from "@/lib/level-tiers";
import { useLessonSecrets } from "./use-lesson-secrets";
import { focusRing, RevealNotice } from "./shared";

const NAV_ITEMS = [
  { id: "foundations", label: "01 / Foundations" },
  { id: "syntax-anatomy", label: "02 / Syntax Anatomy" },
  { id: "under-the-hood", label: "03 / CPython Pointers" },
  { id: "comparison-matrix", label: "04 / Copying Matrix" },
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
  { id: "milestone-banner", label: "17 / Milestone Banner" },
];

export function NestedDataStructuresView({ lesson, signedIn = false }: { lesson: LessonSummary; signedIn?: boolean }) {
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
  // Hints and quiz answers are not in the public JSON; they come from revealLessonSecret.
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
    "tree-graph" | "pointer-chain" | "matrix-alloc"
  >("tree-graph");

  // Section 03 CPython Internals Stepper
  const [cpythonStep, setCpythonStep] = useState(0);

  // Section 04 Matrix Tab
  const [matrixTab, setMatrixTab] = useState<
    "shallow-deep" | "direct-safe" | "json-roundtrip" | "storage-cost"
  >("shallow-deep");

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
    lesson.title || "Nested Data Structures"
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
            Module 04 / Lesson 06 (Capstone)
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
          {parsedHeader.cleanTitle || "Nested Data Structures & JSON Modeling"}
        </h1>

        <p className="text-base text-muted-foreground sm:text-lg">
          {lesson.summary ||
            "Navigate, transform, and construct multi-layered JSON trees, nested lists, and deep copying workflows."}
        </p>

        <div className="flex flex-wrap items-center gap-4 pt-2 text-xs text-muted-foreground">
          <div className="flex items-center gap-1.5">
            <CheckCircle2 className="h-4 w-4 text-emerald-500" />
            <span>
              Prerequisites: <strong>dictionaries</strong>,{" "}
              <strong>specialized-collections</strong>
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <Boxes className="h-4 w-4 text-primary" />
            <span>Architecture: Pointer Graphs &amp; JSON Serialization</span>
          </div>
        </div>
      </header>

      {/* 01: FOUNDATIONS & MENTAL MODEL */}
      <section id="foundations" className="space-y-6 pt-4">
        <div className="flex items-center gap-2 border-b border-border/80 pb-2">
          <Layers className="h-5 w-5 text-primary" />
          <h2 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
            01 / Mental Model: Hierarchical Object Trees &amp; Pointer Chains
          </h2>
        </div>

        <p className="text-sm leading-relaxed text-muted-foreground">
          In real software systems, data is rarely flat. Application states,
          HTTP API payloads, database records, and configuration trees are
          almost universally modeled as nested hierarchies—trees composed of
          dictionaries, lists, sets, and primitives. In Python, a nested data
          structure is an <strong>object directed graph</strong>: each container
          holds memory addresses (pointers) pointing to child containers. No
          child container is stored inline inside its parent.
        </p>

        {/* Tabbed Visualizer */}
        <div className="rounded-xl border border-border/80 bg-card p-4 shadow-xs sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/70 pb-3">
            <span className="font-mono text-xs font-bold uppercase tracking-wider text-primary">
              Interactive Architecture Visualizer
            </span>
            <div className="flex gap-1.5">
              {(
                [
                  { id: "tree-graph", label: "JSON Tree Graph" },
                  { id: "pointer-chain", label: "Pointer Reference Chain" },
                  { id: "matrix-alloc", label: "2D Matrix Memory Layout" },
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
            {mentalModelTab === "tree-graph" && (
              <div className="space-y-3">
                <div className="rounded-lg border border-border/80 bg-bg-subtle/50 p-4">
                  <div className="text-xs text-muted-foreground">
                    <span className="font-bold text-foreground">
                      Root API Response Tree:
                    </span>
                    <pre className="mt-2 overflow-x-auto text-[11px] text-foreground">
{`response (dict: 0x7fa10)
├── 'status': "success"
└── 'data' (dict: 0x7fa28)
    ├── 'organization': "FinTech Corp"
    └── 'teams' (list: 0x7fa50)
        └── [0] (dict: 0x7fa90)
            ├── 'name': "Core Banking"
            ├── 'services': ["ledger", "payments"] (list: 0x7fac8)
            └── 'lead' (dict: 0x7fb10)
                ├── 'name': "Fatima"
                └── 'email': "fatima@fintech.io"`}
                    </pre>
                  </div>
                </div>
                <p className="text-xs text-muted-foreground">
                  Navigating to Fatima&apos;s email requires following 4
                  consecutive pointer dereferences:{" "}
                  <code className="text-foreground">
                    response[&apos;data&apos;][&apos;teams&apos;][0][&apos;lead&apos;][&apos;email&apos;]
                  </code>
                  . If any intermediary pointer is missing or{" "}
                  <code className="text-foreground">None</code>, execution halts
                  immediately.
                </p>
              </div>
            )}

            {mentalModelTab === "pointer-chain" && (
              <div className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-3">
                  <div className="rounded-lg border border-border/80 bg-bg-subtle/60 p-3">
                    <span className="font-bold text-primary">
                      1. Outer PyDictObject
                    </span>
                    <p className="mt-1 text-[11px] text-muted-foreground">
                      Stores hash entries: keys point to PyUnicodeObject, values
                      point to heap memory of child lists/dicts.
                    </p>
                  </div>
                  <div className="rounded-lg border border-border/80 bg-bg-subtle/60 p-3">
                    <span className="font-bold text-primary">
                      2. Inner PyListObject
                    </span>
                    <p className="mt-1 text-[11px] text-muted-foreground">
                      Stores an array of 64-bit pointers (
                      <code className="text-foreground">PyObject** ob_item</code>
                      ). Each slot points to an independent heap object.
                    </p>
                  </div>
                  <div className="rounded-lg border border-border/80 bg-bg-subtle/60 p-3">
                    <span className="font-bold text-primary">
                      3. Reference Counts
                    </span>
                    <p className="mt-1 text-[11px] text-muted-foreground">
                      Child containers increment their{" "}
                      <code className="text-foreground">ob_refcnt</code> when
                      referenced. If multiple parents point to it, mutating one
                      affects all!
                    </p>
                  </div>
                </div>
              </div>
            )}

            {mentalModelTab === "matrix-alloc" && (
              <div className="space-y-3">
                <div className="rounded-lg border border-red-500/30 bg-red-500/10 p-3">
                  <span className="font-bold text-red-500">
                    Flawed Matrix: [[0] * 3] * 3
                  </span>
                  <p className="mt-1 text-[11px] text-muted-foreground">
                    Allocates 1 inner list, then repeats 3 pointers to that same
                    list! Mutating row 0 mutates rows 1 and 2 simultaneously!
                  </p>
                </div>
                <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3">
                  <span className="font-bold text-emerald-500">
                    Clean Matrix: [[0] * 3 for _ in range(3)]
                  </span>
                  <p className="mt-1 text-[11px] text-muted-foreground">
                    Evaluates the inner comprehension on every iteration of the
                    outer loop, allocating 3 distinct, independent
                    PyListObjects on the heap.
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* 02: SYNTAX ANATOMY & SAFE ACCESS PATTERNS */}
      <section id="syntax-anatomy" className="space-y-6 pt-4">
        <div className="flex items-center gap-2 border-b border-border/80 pb-2">
          <Workflow className="h-5 w-5 text-primary" />
          <h2 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
            02 / Syntax Anatomy: Direct Subscripting vs. Defensive Chaining
          </h2>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-3 rounded-xl border border-border/80 bg-card p-4 shadow-xs">
            <div className="flex items-center gap-2 font-mono text-xs font-bold text-amber-500">
              <AlertTriangle className="h-4 w-4" />
              <span>Direct Subscript Navigation (Fragile)</span>
            </div>
            <pre className="rounded-lg bg-bg-subtle p-3 font-mono text-xs text-foreground overflow-x-auto">
{`# Crashes with KeyError if 'user' or 'address' missing!
# Crashes with TypeError if payload['user'] is None!
city = payload['user']['address']['city']`}
            </pre>
            <p className="text-xs text-muted-foreground">
              Direct access assumes schema completeness. In microservices and
              third-party webhooks, missing or null attributes cause unhandled
              production outages.
            </p>
          </div>

          <div className="space-y-3 rounded-xl border border-border/80 bg-card p-4 shadow-xs">
            <div className="flex items-center gap-2 font-mono text-xs font-bold text-emerald-500">
              <ShieldCheck className="h-4 w-4" />
              <span>Idiomatic Defensive Chaining (Resilient)</span>
            </div>
            <pre className="rounded-lg bg-bg-subtle p-3 font-mono text-xs text-foreground overflow-x-auto">
{`# (x or {}) handles explicit None values gracefully!
user_data = payload.get('user') or {}
address = user_data.get('address') or {}
city = address.get('city', 'Unknown')`}
            </pre>
            <p className="text-xs text-muted-foreground">
              Using the <code className="text-foreground">(d.get(k) or {})</code>{" "}
              pattern ensures that both absent keys and explicit{" "}
              <code className="text-foreground">None</code> values fall back to
              safe empty containers.
            </p>
          </div>
        </div>
      </section>

      {/* 03: UNDER THE HOOD: CPYTHON POINTERS & MEMORY GRAPH */}
      <section id="under-the-hood" className="space-y-6 pt-4">
        <div className="flex items-center gap-2 border-b border-border/80 pb-2">
          <Cpu className="h-5 w-5 text-primary" />
          <h2 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
            03 / Under the Hood: CPython Internals &amp; Deep Copy Memoization
          </h2>
        </div>

        <div className="rounded-xl border border-border/80 bg-card p-4 shadow-xs sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/70 pb-3">
            <span className="font-mono text-xs font-bold uppercase tracking-wider text-primary">
              CPython Execution Stages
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
                  Stage 1: Heap Allocation &amp; Pointer Graph
                </span>
                <p className="text-muted-foreground">
                  In CPython, every object is represented by a{" "}
                  <code className="text-foreground">PyObject</code> struct on
                  the heap. An outer dictionary allocated via{" "}
                  <code className="text-foreground">PyDictObject</code> stores
                  hash table entries containing pointers to key and value
                  objects. The child list or dictionary does not reside inside
                  the parent&apos;s memory buffer—only an 8-byte memory address
                  pointer does.
                </p>
                <pre className="rounded bg-bg-subtle p-3 text-foreground border border-border/70 overflow-x-auto">
{`data = {'scores': [80, 90]}
PyDictObject at 0x1000
  ├── key: PyUnicodeObject "scores" (0x2000)
  └── val: PyListObject* -> (0x3000) [PyLong(80), PyLong(90)]`}
                </pre>
              </div>
            )}

            {cpythonStep === 1 && (
              <div className="space-y-2">
                <span className="font-bold text-primary uppercase">
                  Stage 2: Shallow Copy Mechanics (dict.copy / slice [:])
                </span>
                <p className="text-muted-foreground">
                  When you execute{" "}
                  <code className="text-foreground">clone = original.copy()</code>
                  , CPython allocates a new{" "}
                  <code className="text-foreground">PyDictObject</code> with a
                  new hash table, but fills each slot with the exact same
                  pointer addresses as the original. Each child object has its
                  reference count incremented via{" "}
                  <code className="text-foreground">Py_INCREF</code>. Both{" "}
                  <code className="text-foreground">original[&apos;scores&apos;]</code>{" "}
                  and{" "}
                  <code className="text-foreground">clone[&apos;scores&apos;]</code>{" "}
                  point to <code className="text-foreground">0x3000</code>!
                </p>
                <pre className="rounded bg-bg-subtle p-3 text-foreground border border-border/70 overflow-x-auto">
{`clone = original.copy()
id(original) != id(clone)           # True (outer dicts differ)
id(original['scores']) == id(clone['scores'])  # True (inner list shared!)`}
                </pre>
              </div>
            )}

            {cpythonStep === 2 && (
              <div className="space-y-2">
                <span className="font-bold text-primary uppercase">
                  Stage 3: Deep Copy &amp; the Memo Dictionary (copy.deepcopy)
                </span>
                <p className="text-muted-foreground">
                  <code className="text-foreground">copy.deepcopy()</code>{" "}
                  recursively traverses the object graph. To prevent infinite
                  recursion when encountering cyclic references (an object that
                  contains a pointer to itself), it passes an internal{" "}
                  <code className="text-foreground">memo = {}</code> dictionary
                  mapping{" "}
                  <code className="text-foreground">
                    id(original_object) -&gt; copied_object
                  </code>
                  . If an object ID is already in the memo, the existing clone is
                  returned immediately.
                </p>
                <pre className="rounded bg-bg-subtle p-3 text-foreground border border-border/70 overflow-x-auto">
{`def deepcopy(x, memo=None):
    if memo is None: memo = {}
    d = id(x)
    if d in memo:
        return memo[d] # Cycle resolved!
    y = _clone_type(x)
    memo[d] = y
    # recursively clone attributes/children...
    return y`}
                </pre>
              </div>
            )}

            {cpythonStep === 3 && (
              <div className="space-y-2">
                <span className="font-bold text-primary uppercase">
                  Stage 4: JSON Serialization Mapping &amp; C Extension
                </span>
                <p className="text-muted-foreground">
                  The <code className="text-foreground">_json</code> C extension
                  translates Python structures into standard RFC 8259 JSON.
                  Because JSON defines only arrays (
                  <code className="text-foreground">[]</code>) and string keys,
                  Python tuples become lists upon round-trip deserialization, and
                  numeric dictionary keys are coerced to strings. Non-standard
                  types like <code className="text-foreground">set</code> raise{" "}
                  <code className="text-foreground">TypeError</code> unless
                  passed a custom serialization hook.
                </p>
                <pre className="rounded bg-bg-subtle p-3 text-foreground border border-border/70 overflow-x-auto">
{`Python dict   -> JSON object {}
Python tuple  -> JSON array [] (Deserializes as Python list!)
Python set    -> TypeError: Object of type set is not JSON serializable`}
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
            04 / Comparison Matrix: Copying Strategies &amp; Access Paradigms
          </h2>
        </div>

        <div className="flex flex-wrap gap-2">
          {[
            { id: "shallow-deep", label: "Shallow vs. Deep Copy" },
            { id: "direct-safe", label: "Direct vs. Safe .get()" },
            { id: "json-roundtrip", label: "json.loads vs. deepcopy" },
            { id: "storage-cost", label: "Pointer Indirection Overhead" },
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
          {matrixTab === "shallow-deep" && (
            <table className="w-full text-left font-mono text-xs">
              <thead>
                <tr className="border-b border-border/80 text-muted-foreground">
                  <th className="pb-2">Operation</th>
                  <th className="pb-2">Outer Container</th>
                  <th className="pb-2">Nested Elements</th>
                  <th className="pb-2">Time Complexity</th>
                  <th className="pb-2">Memory Overhead</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60 text-foreground">
                <tr>
                  <td className="py-2.5 font-bold text-primary">
                    dict.copy() / list[:]
                  </td>
                  <td className="py-2.5 text-emerald-500">Newly allocated</td>
                  <td className="py-2.5 text-red-500">Shared references</td>
                  <td className="py-2.5">O(N) top-level keys</td>
                  <td className="py-2.5">Low (~hash table only)</td>
                </tr>
                <tr>
                  <td className="py-2.5 font-bold text-primary">
                    copy.deepcopy(x)
                  </td>
                  <td className="py-2.5 text-emerald-500">Newly allocated</td>
                  <td className="py-2.5 text-emerald-500">
                    Completely duplicated
                  </td>
                  <td className="py-2.5">O(V + E) full graph</td>
                  <td className="py-2.5">High (allocates all nodes + memo)</td>
                </tr>
              </tbody>
            </table>
          )}

          {matrixTab === "direct-safe" && (
            <table className="w-full text-left font-mono text-xs">
              <thead>
                <tr className="border-b border-border/80 text-muted-foreground">
                  <th className="pb-2">Pattern</th>
                  <th className="pb-2">Missing Key</th>
                  <th className="pb-2">None Value</th>
                  <th className="pb-2">Readability</th>
                  <th className="pb-2">Production Safety</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60 text-foreground">
                <tr>
                  <td className="py-2.5 font-bold text-red-500">
                    d[&apos;a&apos;][&apos;b&apos;]
                  </td>
                  <td className="py-2.5">Raises KeyError</td>
                  <td className="py-2.5">Raises TypeError</td>
                  <td className="py-2.5">High</td>
                  <td className="py-2.5 text-red-500">Unsafe without schema</td>
                </tr>
                <tr>
                  <td className="py-2.5 font-bold text-amber-500">
                    d.get(&apos;a&apos;, &#123;&#125;).get(&apos;b&apos;)
                  </td>
                  <td className="py-2.5">Returns None</td>
                  <td className="py-2.5">Raises AttributeError</td>
                  <td className="py-2.5">Medium</td>
                  <td className="py-2.5 text-amber-500">Moderate</td>
                </tr>
                <tr>
                  <td className="py-2.5 font-bold text-emerald-500">
                    (d.get(&apos;a&apos;) or &#123;&#125;).get(&apos;b&apos;)
                  </td>
                  <td className="py-2.5">Returns None</td>
                  <td className="py-2.5">Returns None</td>
                  <td className="py-2.5">Medium</td>
                  <td className="py-2.5 text-emerald-500">High resilience</td>
                </tr>
              </tbody>
            </table>
          )}

          {matrixTab === "json-roundtrip" && (
            <table className="w-full text-left font-mono text-xs">
              <thead>
                <tr className="border-b border-border/80 text-muted-foreground">
                  <th className="pb-2">Dimension</th>
                  <th className="pb-2">copy.deepcopy(obj)</th>
                  <th className="pb-2">json.loads(json.dumps(obj))</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60 text-foreground">
                <tr>
                  <td className="py-2.5 font-bold text-primary">Tuple Support</td>
                  <td className="py-2.5 text-emerald-500">Preserved as tuples</td>
                  <td className="py-2.5 text-red-500">Coerced to lists</td>
                </tr>
                <tr>
                  <td className="py-2.5 font-bold text-primary">Key Types</td>
                  <td className="py-2.5 text-emerald-500">Any hashable object</td>
                  <td className="py-2.5 text-amber-500">
                    Forced to strings (&quot;1&quot;)
                  </td>
                </tr>
                <tr>
                  <td className="py-2.5 font-bold text-primary">Sets &amp; Dates</td>
                  <td className="py-2.5 text-emerald-500">Supported natively</td>
                  <td className="py-2.5 text-red-500">Raises TypeError</td>
                </tr>
                <tr>
                  <td className="py-2.5 font-bold text-primary">Circular References</td>
                  <td className="py-2.5 text-emerald-500">
                    Handled safely via memo
                  </td>
                  <td className="py-2.5 text-red-500">Raises ValueError</td>
                </tr>
              </tbody>
            </table>
          )}

          {matrixTab === "storage-cost" && (
            <table className="w-full text-left font-mono text-xs">
              <thead>
                <tr className="border-b border-border/80 text-muted-foreground">
                  <th className="pb-2">Data Shape</th>
                  <th className="pb-2">Pointer Overhead</th>
                  <th className="pb-2">Cache Locality</th>
                  <th className="pb-2">Recommended Architecture</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60 text-foreground">
                <tr>
                  <td className="py-2.5 font-bold text-primary">
                    List of Dicts (JSON)
                  </td>
                  <td className="py-2.5 text-amber-500">High (64-bit per field)</td>
                  <td className="py-2.5 text-amber-500">Poor (scattered heap)</td>
                  <td className="py-2.5">Pydantic / Dataclasses / Slots</td>
                </tr>
                <tr>
                  <td className="py-2.5 font-bold text-primary">
                    2D List of Ints
                  </td>
                  <td className="py-2.5 text-red-500">
                    Very High (PyLong + pointer)
                  </td>
                  <td className="py-2.5 text-red-500">Low cache hit rate</td>
                  <td className="py-2.5">NumPy array or Python array.array</td>
                </tr>
                <tr>
                  <td className="py-2.5 font-bold text-primary">
                    Flat Config Dict
                  </td>
                  <td className="py-2.5 text-emerald-500">Minimal</td>
                  <td className="py-2.5 text-emerald-500">Compact table</td>
                  <td className="py-2.5">Native dict with dot flattening</td>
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
            05 / Syntax Reference: Navigation &amp; JSON APIs
          </h2>
        </div>

        <div className="overflow-x-auto rounded-xl border border-border/80 bg-card p-4 shadow-xs">
          <table className="w-full text-left font-mono text-xs">
            <thead>
              <tr className="border-b border-border/80 text-muted-foreground">
                <th className="pb-2">Operation</th>
                <th className="pb-2">Syntax</th>
                <th className="pb-2">Safety Behavior</th>
                <th className="pb-2">Time Complexity</th>
                <th className="pb-2">Notes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60 text-foreground">
              {(lessonData as any).syntax_reference_table?.map(
                (row: any, idx: number) => (
                  <tr key={idx} className="hover:bg-bg-subtle/50">
                    <td className="py-2.5 font-bold text-primary">
                      {row.operation}
                    </td>
                    <td className="py-2.5 font-semibold text-emerald-500">
                      {row.syntax}
                    </td>
                    <td className="py-2.5 text-muted-foreground">
                      {row.safety_behavior}
                    </td>
                    <td className="py-2.5">{row.time_complexity}</td>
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
            06 / Core Code Walkthroughs: 7 Deep Industry Patterns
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
            07 / Interactive Playground: Tree Traversal &amp; Deep Copying
          </h2>
        </div>

        <p className="text-sm text-muted-foreground">
          Modify the code below to practice safely navigating missing keys,
          serializing sets with custom encoders, and preventing shallow copy
          pointer leaks.
        </p>

        <CodeCard
          code={`import copy
import json

# Multi-layered application config
config = {
    "server": {
        "ports": [80, 443],
        "tls": {"enabled": True, "cert": "ssl.crt"}
    },
    "rate_limits": {"api": 1000, "auth": 20}
}

# 1. Test shallow copy vs deep copy
shallow_cfg = config.copy()
deep_cfg = copy.deepcopy(config)

shallow_cfg["server"]["ports"].append(8080)
print("Original ports after shallow mutation:", config["server"]["ports"])

deep_cfg["server"]["ports"].append(9000)
print("Original ports after deep mutation:", config["server"]["ports"])
print("Deep ports:", deep_cfg["server"]["ports"])`}
          caption="Run & Experiment with Nested Data Structures"
          expectedOutput={`Original ports after shallow mutation: [80, 443, 8080]
Original ports after deep mutation: [80, 443, 8080]
Deep ports: [80, 443, 8080, 9000]`}
          runnable={true}
          lessonId={lesson.id}
          suggestedChange="Try adding a set to the dictionary and using json.dumps(default=...) to serialize it!"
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
            09 / Edge Cases: Cycles, Tuples, Key Types &amp; Empty Leaves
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
              title: "copy.deepcopy() Overhead",
              desc: (lessonData as any).memory_performance_tradeoffs
                ?.deepcopy_overhead,
              badge: "CPU & Allocations",
              icon: Cpu,
            },
            {
              title: "json.loads(json.dumps()) Cloning Risks",
              desc: (lessonData as any).memory_performance_tradeoffs
                ?.json_roundtrip_clone,
              badge: "Data Loss Trap",
              icon: AlertTriangle,
            },
            {
              title: "Nested Pointer Locality & Cache Misses",
              desc: (lessonData as any).memory_performance_tradeoffs
                ?.nested_pointer_locality,
              badge: "Hardware Bottleneck",
              icon: Server,
            },
            {
              title: "Structural Sharing with Immutable Records",
              desc: (lessonData as any).memory_performance_tradeoffs
                ?.structural_sharing,
              badge: "Memory Optimization",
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
            11 / Step-by-Step Problem Solving: Handling Nested API Payloads
          </h2>
        </div>

        <div className="rounded-xl border border-border/80 bg-card p-5 shadow-xs">
          <div className="flex flex-wrap gap-2 border-b border-border/70 pb-3">
            {[
              "1. Inspect & Validate",
              "2. Defensive Extraction",
              "3. Safe Mutation / Cloning",
              "4. Re-Serialization",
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
                  Step 1: Inspect &amp; Validate Structure
                </span>
                <p className="text-muted-foreground">
                  Always verify payload types before deep traversal. In JSON
                  APIs, top-level objects may be empty, or optional fields may
                  contain explicit <code className="text-foreground">None</code>{" "}
                  instead of missing keys.
                </p>
                <pre className="rounded bg-bg-subtle p-3 text-foreground border border-border/70 overflow-x-auto">
{`if not isinstance(payload, dict):
    raise ValueError("Expected root JSON object")`}
                </pre>
              </div>
            )}

            {workflowStep === 1 && (
              <div className="space-y-2">
                <span className="font-bold text-primary uppercase">
                  Step 2: Defensive Extraction with Fallbacks
                </span>
                <p className="text-muted-foreground">
                  Chain lookups using the idiom{" "}
                  <code className="text-foreground">
                    (data.get(&apos;sub&apos;) or &#123;&#125;).get(&apos;key&apos;)
                  </code>
                  . This gracefully absorbs both absent keys and explicit{" "}
                  <code className="text-foreground">None</code> entries without
                  raising KeyError or TypeError.
                </p>
                <pre className="rounded bg-bg-subtle p-3 text-foreground border border-border/70 overflow-x-auto">
{`user = payload.get("user") or {}
address = user.get("address") or {}
city = address.get("city", "Unknown")`}
                </pre>
              </div>
            )}

            {workflowStep === 2 && (
              <div className="space-y-2">
                <span className="font-bold text-primary uppercase">
                  Step 3: Safe Mutation or Cloning
                </span>
                <p className="text-muted-foreground">
                  If mutating sub-structures, decide whether mutations should
                  affect the original dataset. If tenant isolation or state
                  history is required, invoke{" "}
                  <code className="text-foreground">copy.deepcopy()</code>{" "}
                  before modifying inner lists or dictionaries.
                </p>
                <pre className="rounded bg-bg-subtle p-3 text-foreground border border-border/70 overflow-x-auto">
{`import copy
isolated_user = copy.deepcopy(user)
isolated_user["roles"].append("auditor")`}
                </pre>
              </div>
            )}

            {workflowStep === 3 && (
              <div className="space-y-2">
                <span className="font-bold text-primary uppercase">
                  Step 4: Re-Serialization &amp; Custom Encoders
                </span>
                <p className="text-muted-foreground">
                  When converting back to JSON text for transmission or logging,
                  supply a <code className="text-foreground">default=...</code>{" "}
                  hook to handle sets, dates, and non-primitive values.
                </p>
                <pre className="rounded bg-bg-subtle p-3 text-foreground border border-border/70 overflow-x-auto">
{`json_str = json.dumps(
    payload,
    default=lambda o: sorted(list(o)) if isinstance(o, set) else str(o),
    indent=2
)`}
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
            const quizAnswer = secrets.get<number>(`${quizPath}.${qIdx}.answer`);
            const isCorrect = userChoice === quizAnswer;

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
                      if (optIdx === quizAnswer) {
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
                        {isAnswered && optIdx === quizAnswer && (
                          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500" />
                        )}
                        {isAnswered &&
                          optIdx === userChoice &&
                          optIdx !== quizAnswer && (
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

                {revealedHints[idx] ? (
                  <div className="flex items-start gap-2 rounded-lg bg-bg-subtle/80 p-3 text-xs text-muted-foreground border border-border/70">
                    <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
                    <span>
                      <strong>Hint: </strong>
                      {secrets.get<string>(`${labsPath}.${idx}.hint`)}
                    </span>
                  </div>
                ) : (
                  <button
                    onClick={() => toggleHint(idx)}
                    className={`flex items-center gap-1.5 rounded-md border border-border/80 bg-bg-subtle px-3 py-1 font-mono text-xs font-semibold text-foreground hover:bg-card ${focusRing}`}
                  >
                    <Lightbulb className="h-3.5 w-3.5 text-amber-500" />
                    <span>Show Hint</span>
                  </button>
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
                name: "Defensive Chaining",
                syntax: "(d.get('a') or {}).get('b')",
                desc: "Safely handles absent keys and explicit None values.",
              },
              {
                name: "Deep Copy",
                syntax: "copy.deepcopy(obj)",
                desc: "Recursively clones all nested objects with cycle memoization.",
              },
              {
                name: "JSON Serialization",
                syntax: "json.dumps(obj, indent=2)",
                desc: "Serializes to RFC 8259 string (coerces tuples to lists).",
              },
              {
                name: "Custom Serializer",
                syntax: "json.dumps(..., default=fn)",
                desc: "Provides serialization fallback for sets, dates, and custom types.",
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
          <h3 className="text-sm font-bold uppercase tracking-wider text-foreground">
            Frequently Asked Questions
          </h3>
          <div className="divide-y divide-border/60 rounded-xl border border-border/80 bg-card shadow-xs">
            {[
              {
                q: "Why does [[0] * 3] * 3 mutate all rows when changing grid[0][0]?",
                a: "The list multiplication operator repeats the pointer to the inner list 3 times, rather than allocating 3 distinct lists. Modifying any element mutates the single shared list.",
              },
              {
                q: "Why do Python tuples turn into lists after a JSON round-trip?",
                a: "The standard JSON specification (RFC 8259) only defines arrays ([]). It has no representation for immutable tuples. Therefore, json.loads() deserializes all JSON arrays as Python lists.",
              },
              {
                q: "How does copy.deepcopy() prevent infinite loops on cyclic data structures?",
                a: "copy.deepcopy() maintains an internal memo dictionary mapping id(original_object) to its newly copied instance. If it encounters an object ID that is already present in the memo, it returns the existing clone instead of recurring.",
              },
              {
                q: "Is json.loads(json.dumps(obj)) a good replacement for copy.deepcopy()?",
                a: "No. While it can be faster in C for pure primitive dictionaries, it coerces tuples into lists, converts integer or boolean keys into strings, and crashes with TypeError if any sets or dates are present.",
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

      {/* 17: MILESTONE ACHIEVEMENT BANNER (MODULE 04 COMPLETED) */}
      <section
        id="milestone-banner"
        className="relative overflow-hidden rounded-2xl border border-primary/30 bg-gradient-to-br from-primary/10 via-card to-background p-6 text-center sm:p-8"
      >
        <div className="mx-auto max-w-xl space-y-4">
          <div className="mx-auto inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/20 text-primary shadow-sm">
            <Award className="h-7 w-7" />
          </div>
          <div className="space-y-2">
            <span className="rounded-full border border-primary/30 bg-primary/10 px-3 py-1 font-mono text-xs font-bold text-primary">
              Milestone Achieved
            </span>
            <h3 className="text-2xl font-extrabold tracking-tight text-foreground sm:text-3xl">
              Module 04 (Dictionaries &amp; Sets) Completed!
            </h3>
            <p className="text-xs leading-relaxed text-muted-foreground sm:text-sm">
              You have mastered key-value mappings in Python: hash tables,
              collision resolution, dictionary manipulation methods, set theory
              operations, specialized collections (
              <code>defaultdict</code>, <code>Counter</code>, <code>OrderedDict</code>
              ), and complex nested JSON trees with deep copying.
            </p>
          </div>
          <div className="pt-2">
            <Link
              href="/module/functions"
              className={`inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-3 font-mono text-xs font-bold text-primary-foreground shadow-md transition-all hover:bg-primary/90 ${focusRing}`}
            >
              <span>Advance to Module 05: Functions &amp; Scopes</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </section>

      {/* FOOTER NAVIGATION */}
      <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-border/80 pt-6">
        <Link
          href="/lesson/specialized-collections"
          className={`inline-flex items-center gap-1.5 rounded-lg border border-border/80 bg-card px-4 py-2 font-mono text-xs font-semibold text-foreground hover:bg-bg-subtle ${focusRing}`}
        >
          <ChevronLeft className="h-4 w-4" />
          <span>Previous: Specialized Collections</span>
        </Link>
        <Link
          href="/module/functions"
          className={`inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 font-mono text-xs font-semibold text-primary-foreground hover:bg-primary/90 ${focusRing}`}
        >
          <span>Module 05: Functions &amp; Scopes</span>
          <ArrowRight className="h-4 w-4" />
        </Link>
      </footer>
    </div>
  );
}
