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
  Globe,
  Server,
  Bug,
  BookOpen,
  Search,
  Lightbulb,
  Copy,
  Check,
  Sliders,
  Sparkles,
  ListChecks,
  Eye,
  EyeOff,
  ChevronLeft,
  ChevronRight,
  Cpu,
  Code,
  ArrowRight,
  Boxes,
} from "lucide-react";
import { CodeCard } from "@/components/code";
import type { LessonSummary } from "@/lib/assessment-contract";
import lessonData from "@/content/lessons-public/tuples.json";
import { parseTierHeading } from "@/lib/level-tiers";
import { useLessonSecrets } from "./use-lesson-secrets";
import { renderCodePills, focusRing, RevealNotice } from "./shared";

const NAV_ITEMS = [
  { id: "foundations", label: "01 / Foundations" },
  { id: "syntax-anatomy", label: "02 / Syntax Anatomy" },
  { id: "execution-architecture", label: "03 / Memory Engine" },
  { id: "comparison-matrix", label: "04 / Immutability Matrix" },
  { id: "syntax-reference", label: "05 / Syntax Sandbox" },
  { id: "walkthroughs", label: "06 / Walkthroughs" },
  { id: "anti-patterns", label: "07 / Anti-Patterns" },
  { id: "real-world", label: "08 / Real-World Systems" },
  { id: "case-study", label: "09 / Psycopg Case Study" },
  { id: "guided-exercises", label: "10 / Guided Labs" },
  { id: "practice-tasks", label: "11 / Practice Tasks" },
  { id: "takeaways-glossary", label: "12 / Key Takeaways" },
  { id: "quiz-booster", label: "13 / Quiz Booster" },
  { id: "faq-reference", label: "14 / Study Guide" },
];

export function TuplesView({ lesson, signedIn = false }: { lesson: LessonSummary; signedIn?: boolean }) {
  const secrets = useLessonSecrets(lesson.id, signedIn);
  const enriched = (lessonData as any).enriched_content || {};
  const workedExamples = enriched.worked_examples || [];
  const pitfalls = enriched.common_pitfalls || [];
  const realWorld = (lessonData as any).real_world_examples || enriched.real_world_examples || [];
  const practiceTasks = (lessonData as any).practice_tasks || enriched.practice_tasks || [];
  const caseStudy = enriched.industry_case_study;
  const guidedExercises = enriched.exercises || (lessonData as any).exercises || [];
  const additionalQuizzes = enriched.additional_quiz_questions || [];
  // Secret paths mirror the arrays rendered above.
  const labsPath = enriched.exercises ? "enriched_content.exercises" : "exercises";
  const boosterPath = "enriched_content.additional_quiz_questions";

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
      { rootMargin: "-120px 0px -60% 0px", threshold: 0.1 }
    );

    NAV_ITEMS.forEach((item) => {
      const el = document.getElementById(item.id);
      if (el) observer.observe(el);
    });

    return () => observer.disconnect();
  }, []);

  // Section 02 Anatomy Token Toggle
  const [selectedToken, setSelectedToken] = useState<number | null>(null);

  // Section 03 Stepper State
  const [activeStep, setActiveStep] = useState(0);

  // Section 04 Matrix Tab
  const [matrixTab, setMatrixTab] = useState<"tuple-list" | "singleton" | "starred" | "hashability">("tuple-list");

  // Section 05 Sandbox Categories
  const [sandboxCategory, setSandboxCategory] = useState<number>(0);
  const [copiedSnippetIndex, setCopiedSnippetIndex] = useState<number | null>(null);

  // Section 10 Guided Labs
  const [revealedSolutions, setRevealedSolutions] = useState<Record<number, boolean>>({});

  const toggleSolution = async (idx: number) => {
    if (!revealedSolutions[idx] && !(await secrets.reveal(`${labsPath}.${idx}.solution`, `${labsPath}.${idx}.expected_output`))) return;
    setRevealedSolutions((prev) => ({ ...prev, [idx]: !prev[idx] }));
  };

  // Section 13 Quiz Booster State
  const [quizAnswers, setQuizAnswers] = useState<Record<string, number>>({});
  const [quizSubmitted, setQuizSubmitted] = useState<Record<string, boolean>>({});

  const handleQuizSelect = (qId: string, optIdx: number) => {
    if (quizSubmitted[qId]) return;
    setQuizAnswers((prev) => ({ ...prev, [qId]: optIdx }));
  };

  const handleQuizSubmit = async (qId: string, qIdx: number) => {
    if (quizAnswers[qId] !== undefined) {
      if (!(await secrets.reveal(`${boosterPath}.${qIdx}.answer`, `${boosterPath}.${qIdx}.explain`))) return;
      setQuizSubmitted((prev) => ({ ...prev, [qId]: true }));
    }
  };

  // Section 14 FAQ Accordion
  const [openFaq, setOpenFaq] = useState<Record<number, boolean>>({ 0: true });

  const toggleFaq = (idx: number) => {
    setOpenFaq((prev) => ({ ...prev, [idx]: !prev[idx] }));
  };

  const copyCode = (code: string, idx: number) => {
    void navigator.clipboard.writeText(code);
    setCopiedSnippetIndex(idx);
    setTimeout(() => setCopiedSnippetIndex(null), 2000);
  };

  return (
    <div className="space-y-12 pb-16">
      {/* 00: HEADER & METADATA BADGES */}
      <header className="space-y-4 border-b border-border/80 pb-6">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-md border border-primary/20 bg-primary/10 px-2.5 py-1 font-mono text-xs font-semibold text-primary">
            <Boxes className="h-3.5 w-3.5" />
            MODULE 03 • DATA STRUCTURES
          </span>
          <span className="inline-flex items-center gap-1 rounded-md border border-border/80 bg-bg-subtle/70 px-2.5 py-1 font-mono text-xs text-muted-foreground">
            LESSON 03 OF 06
          </span>
          <span className="inline-flex items-center gap-1 rounded-md border border-border/80 bg-bg-subtle/70 px-2.5 py-1 font-mono text-xs text-muted-foreground">
            <Clock className="h-3.5 w-3.5" />
            15 MIN READ
          </span>
          <span className="inline-flex items-center gap-1 rounded-md border border-emerald-500/20 bg-emerald-500/10 px-2.5 py-1 font-mono text-xs font-semibold text-emerald-600 dark:text-emerald-400">
            <Sparkles className="h-3.5 w-3.5" />
            5-10 XP PER LAB
          </span>
        </div>

        <h1 className="text-3xl font-extrabold tracking-tight text-foreground sm:text-4xl">
          Tuples & Sequence Unpacking
        </h1>

        <p className="text-base leading-relaxed text-muted-foreground sm:text-lg">
          Master immutable sequences, CPython&apos;s compact PyTupleObject memory layout, the single-item comma rule, structural and starred unpacking (*rest), composite dictionary keys, and shallow hashability invariants.
        </p>

        {/* SUBNAV / HORIZONTAL SPY */}
        <div className="relative pt-2">
          <div className="flex items-center">
            <button
              onClick={() => handleNavScroll("left")}
              className="mr-1 hidden rounded-md p-1.5 text-muted-foreground hover:bg-bg-subtle hover:text-foreground md:block"
              aria-label="Scroll subnav left"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <div
              ref={navContainerRef}
              className="flex items-center gap-1.5 overflow-x-auto py-1 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden"
            >
              {NAV_ITEMS.map((item) => {
                const isActive = activeSection === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => scrollToSection(item.id)}
                    className={`shrink-0 rounded-full px-3 py-1 font-mono text-xs font-medium transition-all ${
                      isActive
                        ? "bg-primary text-primary-foreground shadow-xs"
                        : "border border-border/70 bg-bg-subtle/60 text-muted-foreground hover:border-primary/40 hover:text-foreground"
                    } ${focusRing}`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>
            <button
              onClick={() => handleNavScroll("right")}
              className="ml-1 hidden rounded-md p-1.5 text-muted-foreground hover:bg-bg-subtle hover:text-foreground md:block"
              aria-label="Scroll subnav right"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      {/* 01: CONCEPT FOUNDATIONS */}
      <section id="foundations" className="space-y-6 pt-4">
        <div className="flex items-center gap-2 border-b border-border/80 pb-2">
          <BookOpen className="h-5 w-5 text-primary" />
          <h2 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
            01 / Concept Foundations: Immutability, Memory Architecture & Hashability
          </h2>
        </div>

        {/* Mental Model Callout */}
        <div className="rounded-xl border border-primary/20 bg-primary/5 p-5 shadow-xs">
          <div className="flex items-start gap-3">
            <div className="rounded-lg bg-primary/10 p-2 text-primary">
              <Lightbulb className="h-5 w-5" />
            </div>
            <div className="space-y-1">
              <h3 className="text-base font-bold text-foreground">
                Mental Model: The Notarized Seal on a Fixed Ledger Record
              </h3>
              <p className="text-sm leading-relaxed text-muted-foreground">
                A list is a whiteboard: items can be added, erased, or rearranged at will. A tuple is an official notarized legal contract: once stamped and delivered, the document cannot be expanded, truncated, or altered. Because the structure is permanently fixed, CPython packages it in a tight, read-only memory envelope that never wastes capacity.
              </p>
            </div>
          </div>
        </div>

        <div className="grid gap-6 md:grid-cols-2">
          <div className="space-y-4 text-sm leading-relaxed text-muted-foreground">
            <h3 className="text-base font-bold text-foreground">
              What Is a Python Tuple?
            </h3>
            <p>
              In Python, a <strong className="text-foreground">tuple</strong> is an ordered, immutable sequence of heterogeneous objects. Like lists, tuples maintain zero-based positive and negative indexing, slicing, and length queries. However, **tuples cannot be modified after instantiation**: items cannot be appended, removed, or overwritten.
            </p>
            <p>
              Crucially, in Python&apos;s grammar, it is the <strong className="text-foreground">comma</strong> that creates a tuple, not the parentheses:
            </p>
            <ul className="list-disc space-y-1 pl-5">
              <li>
                <code className="text-xs font-semibold bg-bg-subtle px-1 py-0.5 rounded text-foreground">x = (42)</code> evaluates to a plain <code className="text-foreground">int</code> inside mathematical parentheses.
              </li>
              <li>
                <code className="text-xs font-semibold bg-bg-subtle px-1 py-0.5 rounded text-foreground">x = (42,)</code> has a trailing comma, signaling to the compiler that this is a 1-item tuple.
              </li>
              <li>
                <code className="text-xs font-semibold bg-bg-subtle px-1 py-0.5 rounded text-foreground">x = 1, 2, 3</code> evaluates to <code className="text-foreground">(1, 2, 3)</code> via automatic tuple packing.
              </li>
            </ul>

            <h3 className="text-base font-bold text-foreground pt-2">
              Shallow Immutability & Hashability
            </h3>
            <p>
              A tuple&apos;s immutability is shallow: its pointer array cannot change, but if an element points to a mutable list (<code className="text-foreground">(1, [2, 3])</code>), that inner list can still be modified! A tuple is only hashable (valid as a dictionary key or set element) if <strong className="text-foreground">all of its constituent elements are also hashable</strong>.
            </p>
          </div>

          <div className="space-y-4 rounded-xl border border-border/80 bg-card p-5 shadow-xs">
            <h4 className="text-sm font-bold uppercase tracking-wider text-primary">
              CPython PyTupleObject Architecture
            </h4>
            <div className="overflow-x-auto">
              <table className="w-full text-left font-mono text-xs">
                <thead>
                  <tr className="border-b border-border/80 text-muted-foreground">
                    <th className="pb-2">Struct Field</th>
                    <th className="pb-2">Role</th>
                    <th className="pb-2">Architectural Benefit</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60 text-foreground">
                  <tr>
                    <td className="py-2 font-semibold text-primary">ob_refcnt</td>
                    <td className="py-2">Reference count</td>
                    <td className="py-2 text-muted-foreground">Standard PyObject GC header</td>
                  </tr>
                  <tr>
                    <td className="py-2 font-semibold text-primary">ob_size</td>
                    <td className="py-2">Logical length</td>
                    <td className="py-2 text-emerald-600 dark:text-emerald-400">O(1) read via len()</td>
                  </tr>
                  <tr>
                    <td className="py-2 font-semibold text-primary">ob_item[1]</td>
                    <td className="py-2">Inline pointer array</td>
                    <td className="py-2 text-emerald-600 dark:text-emerald-400">Stored inline; zero heap indirection</td>
                  </tr>
                  <tr>
                    <td className="py-2 font-semibold text-rose-600 dark:text-rose-400">allocated</td>
                    <td className="py-2 text-rose-600 dark:text-rose-400">ABSENT</td>
                    <td className="py-2 text-emerald-600 dark:text-emerald-400">Zero over-allocation memory waste!</td>
                  </tr>
                  <tr>
                    <td className="py-2 font-semibold text-primary">free_list</td>
                    <td className="py-2">CPython pool (N &le; 20)</td>
                    <td className="py-2 text-emerald-600 dark:text-emerald-400">Instant recycling without malloc() syscalls</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Side-by-side Code Comparison */}
        <div className="mt-4 space-y-2">
          <h4 className="text-sm font-semibold text-foreground">
            Side-by-Side: Dynamic Python List vs. Compact Immutable Tuple
          </h4>
          <div className="grid gap-4 md:grid-cols-2">
            <div className="rounded-lg border border-border/80 bg-card p-3 shadow-2xs">
              <span className="font-mono text-xs font-semibold text-muted-foreground">
                Mutable List (PyListObject)
              </span>
              <pre className="mt-2 overflow-x-auto rounded bg-bg-subtle p-3 font-mono text-xs text-foreground">
{`# Dynamic array with over-allocation
users = ["alice", "bob"]
users.append("charlie") # Mutates in place
# Cannot be used as dictionary key:
# cache[users] = True -> TypeError: unhashable type: 'list'`}
              </pre>
            </div>
            <div className="rounded-lg border border-primary/30 bg-primary/5 p-3 shadow-2xs">
              <span className="font-mono text-xs font-semibold text-primary">
                Immutable Tuple (PyTupleObject)
              </span>
              <pre className="mt-2 overflow-x-auto rounded bg-bg-subtle p-3 font-mono text-xs text-foreground">
{`# Compact inline pointer array (zero over-allocation)
users = ("alice", "bob")
# users.append("charlie") -> AttributeError
# Hashable composite dictionary key:
cache[users] = True # Perfectly valid! O(1) hash lookup`}
              </pre>
            </div>
          </div>
        </div>
      </section>

      {/* 02: SYNTAX ANATOMY */}
      <section id="syntax-anatomy" className="space-y-6 pt-4">
        <div className="flex items-center gap-2 border-b border-border/80 pb-2">
          <Code className="h-5 w-5 text-primary" />
          <h2 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
            02 / Syntax Anatomy: Structural & Starred Unpacking
          </h2>
        </div>

        <p className="text-sm leading-relaxed text-muted-foreground">
          Click any component of this structural unpacking statement to inspect how Python distributes sequence items into variables, lists, and nested records.
        </p>

        {/* Interactive Code Anatomy Banner */}
        <div className="rounded-xl border border-border/80 bg-card p-6 shadow-xs space-y-4">
          <div className="flex flex-wrap items-center justify-center gap-2 font-mono text-base sm:text-lg">
            {[
              { id: 0, text: "uid, uname,", label: "Positional Variables" },
              { id: 1, text: "*credentials,", label: "Starred Wildcard (*rest)" },
              { id: 2, text: "(ip, port)", label: "Nested Tuple Pattern" },
              { id: 3, text: "=", label: "Unpack Assignment" },
              { id: 4, text: "user_payload", label: "Source Tuple" },
            ].map((token) => (
              <button
                key={token.id}
                onClick={() => setSelectedToken(selectedToken === token.id ? null : token.id)}
                className={`rounded-lg px-3 py-1.5 transition-all ${
                  selectedToken === token.id
                    ? "bg-primary text-primary-foreground font-bold shadow-xs scale-105"
                    : "bg-bg-subtle hover:bg-border/60 text-foreground font-medium"
                } ${focusRing}`}
              >
                {token.text}
              </button>
            ))}
          </div>

          <div className="min-h-[72px] rounded-lg border border-border/70 bg-bg-subtle/60 p-4">
            {selectedToken === 0 && (
              <div className="space-y-1">
                <span className="font-mono text-xs font-semibold uppercase text-primary">Token 1: Positional Variables (`uid, uname,`)</span>
                <p className="text-xs text-muted-foreground">
                  Binds the first two elements of the source sequence directly to <code className="text-foreground">uid</code> and <code className="text-foreground">uname</code> in a single bytecode instruction (<code className="text-foreground">UNPACK_SEQUENCE</code>).
                </p>
              </div>
            )}
            {selectedToken === 1 && (
              <div className="space-y-1">
                <span className="font-mono text-xs font-semibold uppercase text-primary">Token 2: Starred Wildcard (`*credentials,`)</span>
                <p className="text-xs text-muted-foreground">
                  The asterisk operator captures all remaining intermediate elements into a brand-new Python <code className="text-foreground">list</code>. If there are zero excess elements, <code className="text-foreground">credentials</code> evaluates to an empty list <code className="text-foreground">[]</code>.
                </p>
              </div>
            )}
            {selectedToken === 2 && (
              <div className="space-y-1">
                <span className="font-mono text-xs font-semibold uppercase text-primary">Token 3: Nested Tuple Pattern (`(ip, port)`)</span>
                <p className="text-xs text-muted-foreground">
                  Recursively matches and unpacks the final item in the sequence. If the final item is a 2-tuple like <code className="text-foreground">(&quot;10.0.0.1&quot;, 8080)</code>, it extracts <code className="text-foreground">ip</code> and <code className="text-foreground">port</code> without manual index slicing.
                </p>
              </div>
            )}
            {selectedToken === 3 && (
              <div className="space-y-1">
                <span className="font-mono text-xs font-semibold uppercase text-primary">Token 4: Unpack Assignment Operator (`=`)</span>
                <p className="text-xs text-muted-foreground">
                  Evaluates the right-hand sequence first, verifies element counts against the structural pattern, and commits the variable bindings atomically.
                </p>
              </div>
            )}
            {selectedToken === 4 && (
              <div className="space-y-1">
                <span className="font-mono text-xs font-semibold uppercase text-primary">Token 5: Source Tuple (`user_payload`)</span>
                <p className="text-xs text-muted-foreground">
                  An immutable tuple retrieved from a database query, socket read, or function return. The source container remains completely unmodified throughout the unpack.
                </p>
              </div>
            )}
            {selectedToken === null && (
              <p className="text-xs italic text-muted-foreground text-center pt-2">
                Click any syntax token above to inspect how structural unpacking parses complex sequence payloads.
              </p>
            )}
          </div>
        </div>
      </section>

      {/* 03: EXECUTION ARCHITECTURE & MEMORY ENGINE */}
      <section id="execution-architecture" className="space-y-6 pt-4">
        <div className="flex items-center gap-2 border-b border-border/80 pb-2">
          <Cpu className="h-5 w-5 text-primary" />
          <h2 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
            03 / Execution Architecture: PyTupleObject Memory Engine
          </h2>
        </div>

        <p className="text-sm leading-relaxed text-muted-foreground">
          Step through how CPython allocates compact inline structs, bypasses over-allocation, and recycles small tuples via its internal free list.
        </p>

        {/* Stepper Component */}
        <div className="rounded-xl border border-border/80 bg-card p-5 shadow-xs space-y-5">
          <div className="grid grid-cols-4 gap-2">
            {[
              { step: 0, title: "1. Struct Layout", badge: "Inline Pointers" },
              { step: 1, title: "2. Zero Overhead", badge: "No Over-Alloc" },
              { step: 2, title: "3. GC Free List", badge: "Fast Recycling" },
              { step: 3, title: "4. Bytecode Unpack", badge: "UNPACK_SEQUENCE" },
            ].map((s) => (
              <button
                key={s.step}
                onClick={() => setActiveStep(s.step)}
                className={`flex flex-col items-center rounded-lg p-2.5 text-center transition-all ${
                  activeStep === s.step
                    ? "border border-primary/40 bg-primary/10 text-primary font-bold shadow-2xs"
                    : "border border-border/60 bg-bg-subtle/50 text-muted-foreground hover:text-foreground"
                } ${focusRing}`}
              >
                <span className="font-mono text-xs">{s.title}</span>
                <span className="mt-1 font-mono text-[10px] text-muted-foreground">{s.badge}</span>
              </button>
            ))}
          </div>

          <div className="rounded-lg border border-border/70 bg-bg-subtle/60 p-4 space-y-3 font-mono text-xs">
            {activeStep === 0 && (
              <div className="space-y-2">
                <span className="font-bold text-primary uppercase">Stage 1: Inline C Pointer Array Layout</span>
                <p className="text-muted-foreground">
                  In CPython, a tuple struct is allocated as a single contiguous memory block: <code className="text-foreground">PyTupleObject</code> includes the header and the array of 64-bit pointers directly inline (<code className="text-foreground">ob_item[1]</code>). There is no secondary pointer buffer on the heap.
                </p>
                <pre className="rounded bg-card p-3 text-foreground border border-border/70 overflow-x-auto">
{`PyTupleObject (3 elements):
  +------------------+------------------+------------------+------------------+
  | ob_refcnt (8B)   | ob_type (8B)     | ob_size: 3 (8B)  | ob_item[0] (8B)  |
  +------------------+------------------+------------------+------------------+
  | ob_item[1] (8B)  | ob_item[2] (8B)  | <-- Contiguous inline memory!
  +------------------+------------------+`}
                </pre>
              </div>
            )}
            {activeStep === 1 && (
              <div className="space-y-2">
                <span className="font-bold text-primary uppercase">Stage 2: Elimination of Over-Allocation Waste</span>
                <p className="text-muted-foreground">
                  Because tuples are immutable, CPython knows their exact length at instantiation. While a 10-element list might reserve 16 slots (wasting 6 unused pointer slots), a 10-element tuple allocates exactly 10 slots. Across millions of database rows, this saves gigabytes of server RAM.
                </p>
                <pre className="rounded bg-card p-3 text-foreground border border-border/70 overflow-x-auto">
{`Memory comparison for 100,000 coordinate pairs:
  List pairs:  [ (lat, lon) ] -> ~8.0 MB
  Tuple pairs: ( lat, lon )   -> ~5.6 MB (30% memory reduction!)`}
                </pre>
              </div>
            )}
            {activeStep === 2 && (
              <div className="space-y-2">
                <span className="font-bold text-primary uppercase">Stage 3: CPython Free List Cache Recycling</span>
                <p className="text-muted-foreground">
                  CPython maintains an internal free list array (<code className="text-foreground">free_list[PyTuple_MAXSAVESIZE]</code>) caching tuples up to 20 elements. When a small tuple is destroyed (e.g. at the end of a function return), its memory block is retained in the cache. New tuples are provisioned in nanoseconds without kernel <code className="text-foreground">malloc()</code> calls!
                </p>
                <pre className="rounded bg-card p-3 text-foreground border border-border/70 overflow-x-auto">
{`Function Return: return x, y
  1. Temporary 2-tuple allocated from free_list[2]
  2. Caller unpacks: a, b = get_coords()
  3. 2-tuple refcnt drops to 0 -> Returned directly to free_list[2]
Result: Zero OS malloc/free syscall overhead!`}
                </pre>
              </div>
            )}
            {activeStep === 3 && (
              <div className="space-y-2">
                <span className="font-bold text-primary uppercase">Stage 4: Structural Bytecode Unpacking (`UNPACK_SEQUENCE`)</span>
                <p className="text-muted-foreground">
                  When Python encounters <code className="text-foreground">a, b = point</code>, the compiler emits the optimized opcode <code className="text-foreground">UNPACK_SEQUENCE 2</code>. This reads items from the inline pointer array in order and pushes them onto the value stack in a single step, enabling zero-overhead variable swaps (<code className="text-foreground">a, b = b, a</code>).
                </p>
                <pre className="rounded bg-card p-3 text-foreground border border-border/70 overflow-x-auto">
{`Bytecode Disassembly for 'a, b = point':
  0 LOAD_FAST          0 (point)
  2 UNPACK_SEQUENCE    2
  4 STORE_FAST         1 (a)
  6 STORE_FAST         2 (b)`}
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
            04 / Sequence Comparison Matrix: Architecture & Trade-Offs
          </h2>
        </div>

        <div className="flex flex-wrap gap-2">
          {[
            { id: "tuple-list", label: "Tuple vs. List" },
            { id: "singleton", label: "Singleton (x,) vs. (x)" },
            { id: "starred", label: "Standard vs. Starred Unpack" },
            { id: "hashability", label: "Hashable vs. Unhashable Tuple" },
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
          {matrixTab === "tuple-list" && (
            <table className="w-full text-left font-mono text-xs">
              <thead>
                <tr className="border-b border-border/80 text-muted-foreground">
                  <th className="pb-2">Dimension</th>
                  <th className="pb-2 text-primary">Tuple (PyTupleObject)</th>
                  <th className="pb-2 text-foreground">List (PyListObject)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60 text-foreground">
                <tr>
                  <td className="py-2 font-bold text-muted-foreground">Mutability</td>
                  <td className="py-2 text-emerald-600 dark:text-emerald-400 font-bold">Immutable (write-protected)</td>
                  <td className="py-2 text-amber-600 dark:text-amber-400 font-bold">Mutable (append, pop, slice assign)</td>
                </tr>
                <tr>
                  <td className="py-2 font-bold text-muted-foreground">Memory Layout</td>
                  <td className="py-2 text-primary">Inline contiguous pointer block</td>
                  <td className="py-2">Secondary over-allocated pointer buffer</td>
                </tr>
                <tr>
                  <td className="py-2 font-bold text-muted-foreground">Dict Key / Set Member</td>
                  <td className="py-2 text-emerald-600 dark:text-emerald-400">Yes (if contents hashable)</td>
                  <td className="py-2 text-rose-600 dark:text-rose-400">No (TypeError: unhashable type: &apos;list&apos;)</td>
                </tr>
                <tr>
                  <td className="py-2 font-bold text-muted-foreground">Memory Efficiency</td>
                  <td className="py-2 text-emerald-600 dark:text-emerald-400">~20-30% smaller memory footprint</td>
                  <td className="py-2">Over-allocated capacity headroom</td>
                </tr>
                <tr>
                  <td className="py-2 font-bold text-muted-foreground">Ideal Conceptual Domain</td>
                  <td className="py-2 text-primary">Fixed heterogeneous records (row, coords)</td>
                  <td className="py-2">Dynamic homogeneous collections (queues, stacks)</td>
                </tr>
              </tbody>
            </table>
          )}

          {matrixTab === "singleton" && (
            <table className="w-full text-left font-mono text-xs">
              <thead>
                <tr className="border-b border-border/80 text-muted-foreground">
                  <th className="pb-2">Syntax</th>
                  <th className="pb-2">Resulting Type</th>
                  <th className="pb-2">Length</th>
                  <th className="pb-2">Compiler Interpretation</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60 text-foreground">
                <tr>
                  <td className="py-2 font-bold text-emerald-600 dark:text-emerald-400">x = (42,)</td>
                  <td className="py-2 font-semibold text-primary">tuple</td>
                  <td className="py-2">len(x) == 1</td>
                  <td className="py-2 text-emerald-600 dark:text-emerald-400">Trailing comma instructs compiler to build PyTupleObject</td>
                </tr>
                <tr>
                  <td className="py-2 font-bold text-rose-600 dark:text-rose-400">x = (42)</td>
                  <td className="py-2 font-semibold text-rose-600 dark:text-rose-400">int</td>
                  <td className="py-2 text-muted-foreground">TypeError (no len)</td>
                  <td className="py-2 text-rose-600 dark:text-rose-400">Treated as mathematical expression grouping parentheses</td>
                </tr>
                <tr>
                  <td className="py-2 font-bold text-primary">x = 42,</td>
                  <td className="py-2 font-semibold text-primary">tuple</td>
                  <td className="py-2">len(x) == 1</td>
                  <td className="py-2 text-primary">Comma creates tuple even without outer parentheses</td>
                </tr>
              </tbody>
            </table>
          )}

          {matrixTab === "starred" && (
            <table className="w-full text-left font-mono text-xs">
              <thead>
                <tr className="border-b border-border/80 text-muted-foreground">
                  <th className="pb-2">Pattern</th>
                  <th className="pb-2">Syntax Example</th>
                  <th className="pb-2">Target Type of Rest</th>
                  <th className="pb-2">Behavior on 2 Elements</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60 text-foreground">
                <tr>
                  <td className="py-2 font-bold text-muted-foreground">Standard 1-to-1 Unpack</td>
                  <td className="py-2 font-mono">first, second = data</td>
                  <td className="py-2 text-muted-foreground">Individual item types</td>
                  <td className="py-2 text-emerald-600 dark:text-emerald-400">Matches exactly</td>
                </tr>
                <tr>
                  <td className="py-2 font-bold text-primary">Starred Unpack (*rest)</td>
                  <td className="py-2 font-mono text-primary">first, *mid, last = data</td>
                  <td className="py-2 text-emerald-600 dark:text-emerald-400 font-bold">list</td>
                  <td className="py-2 text-primary">first=data[0], mid=[], last=data[1]</td>
                </tr>
              </tbody>
            </table>
          )}

          {matrixTab === "hashability" && (
            <table className="w-full text-left font-mono text-xs">
              <thead>
                <tr className="border-b border-border/80 text-muted-foreground">
                  <th className="pb-2">Tuple Contents</th>
                  <th className="pb-2">Example</th>
                  <th className="pb-2">hash(t) Valid?</th>
                  <th className="pb-2">Valid as Dict Key?</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60 text-foreground">
                <tr>
                  <td className="py-2 font-bold text-emerald-600 dark:text-emerald-400">All Immutable Children</td>
                  <td className="py-2 font-mono">(1, &quot;admin&quot;, (80, 443))</td>
                  <td className="py-2 text-emerald-600 dark:text-emerald-400">Yes (integer hash computed)</td>
                  <td className="py-2 text-emerald-600 dark:text-emerald-400 font-bold">YES (Valid key)</td>
                </tr>
                <tr>
                  <td className="py-2 font-bold text-rose-600 dark:text-rose-400">Contains Mutable Child</td>
                  <td className="py-2 font-mono">(1, &quot;admin&quot;, [80, 443])</td>
                  <td className="py-2 text-rose-600 dark:text-rose-400">TypeError: unhashable type: &apos;list&apos;</td>
                  <td className="py-2 text-rose-600 dark:text-rose-400 font-bold">NO (Raises TypeError)</td>
                </tr>
              </tbody>
            </table>
          )}
        </div>
      </section>

      {/* 05: SYNTAX SANDBOX & CODE REFERENCE */}
      <section id="syntax-reference" className="space-y-6 pt-4">
        <div className="flex items-center gap-2 border-b border-border/80 pb-2">
          <Terminal className="h-5 w-5 text-primary" />
          <h2 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
            05 / Syntax Sandbox & Sequence Snippets
          </h2>
        </div>

        <p className="text-sm leading-relaxed text-muted-foreground">
          Explore 12 essential Python tuple manipulation patterns. Copy or run any snippet directly in the playground.
        </p>

        {(() => {
          const rawSnippets = enriched.syntax_reference
            ? enriched.syntax_reference.replace(/^```python\n/, "").replace(/\n```$/, "").split(/(?=# \d+\. )/)
            : [];

          const snippetCards = rawSnippets.map((chunk: string, i: number) => {
            const lines = chunk.trim().split("\n");
            const titleLine = lines[0] || `# ${i + 1}. Snippet`;
            const codeBody = lines.slice(1).join("\n");
            return {
              id: i,
              title: titleLine.replace(/^# \d+\.\s*/, "").trim(),
              code: codeBody.trim() || chunk.trim(),
            };
          });

          return (
            <div className="space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2">
                {snippetCards.map((snip: any, idx: number) => (
                  <button
                    key={snip.id}
                    onClick={() => setSandboxCategory(idx)}
                    className={`rounded-lg px-2.5 py-1.5 text-left font-mono text-xs transition-all truncate ${
                      sandboxCategory === idx
                        ? "bg-primary text-primary-foreground font-semibold shadow-xs"
                        : "border border-border/70 bg-bg-subtle/60 text-muted-foreground hover:text-foreground"
                    } ${focusRing}`}
                  >
                    {idx + 1}. {snip.title}
                  </button>
                ))}
              </div>

              {snippetCards[sandboxCategory] && (
                <div className="rounded-xl border border-border/80 bg-card p-4 shadow-xs space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs font-bold text-primary uppercase">
                      Pattern {sandboxCategory + 1}: {snippetCards[sandboxCategory].title}
                    </span>
                    <button
                      onClick={() => copyCode(snippetCards[sandboxCategory].code, sandboxCategory)}
                      className={`inline-flex items-center gap-1 rounded-md border border-border/70 bg-bg-subtle px-2 py-1 font-mono text-xs text-muted-foreground hover:text-foreground ${focusRing}`}
                    >
                      {copiedSnippetIndex === sandboxCategory ? (
                        <>
                          <Check className="h-3 w-3 text-emerald-500" />
                          <span>Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3 w-3" />
                          <span>Copy</span>
                        </>
                      )}
                    </button>
                  </div>
                  <pre className="overflow-x-auto rounded-lg bg-bg-subtle/80 p-4 font-mono text-xs text-foreground border border-border/60">
                    {snippetCards[sandboxCategory].code}
                  </pre>
                </div>
              )}
            </div>
          );
        })()}
      </section>

      {/* 06: TIERED WALKTHROUGHS */}
      <section id="walkthroughs" className="space-y-8 pt-4">
        <div className="flex items-center gap-2 border-b border-border/80 pb-2">
          <Layers className="h-5 w-5 text-primary" />
          <h2 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
            06 / Tiered Walkthrough Examples: Production Architecture
          </h2>
        </div>

        {workedExamples.map((ex: any, idx: number) => {
          const heading = parseTierHeading(ex.title);
          return (
            <div
              key={idx}
              className="rounded-xl border border-border/80 bg-card p-6 shadow-xs space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/70 pb-3">
                <div className="flex items-center gap-2">
                  <span
                    className={`rounded-md px-2 py-0.5 font-mono text-xs font-semibold ${
                      idx === 0
                        ? "border border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                        : idx === 1
                        ? "border border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-400"
                        : "border border-rose-500/30 bg-rose-500/10 text-rose-600 dark:text-rose-400"
                    }`}
                  >
                    {heading.tier?.label || ex.difficulty || `Tier ${idx + 1}`}
                  </span>
                  <h3 className="text-base font-bold text-foreground">
                    {heading.cleanTitle || ex.title}
                  </h3>
                </div>
              </div>

              <div className="space-y-2">
                <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  Problem Specification
                </h4>
                <p className="text-sm leading-relaxed text-muted-foreground">
                  {ex.problem}
                </p>
              </div>

              <div className="space-y-2">
                <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  Production Implementation
                </h4>
                <CodeCard
                  code={ex.solution}
                  caption={heading.cleanTitle || ex.title}
                  expectedOutput={ex.output}
                  runnable={true}
                  lessonId={lesson.id}
                  isWorkedExample={true}
                />
              </div>

              <div className="rounded-lg border border-border/60 bg-bg-subtle/50 p-4 space-y-1">
                <h4 className="text-xs font-bold text-foreground uppercase">
                  Engineering Deep Dive
                </h4>
                <p className="text-xs leading-relaxed text-muted-foreground">
                  {ex.explanation}
                </p>
              </div>
            </div>
          );
        })}
      </section>

      {/* 07: COMMON ANTI-PATTERNS & PITFALLS */}
      <section id="anti-patterns" className="space-y-6 pt-4">
        <div className="flex items-center gap-2 border-b border-border/80 pb-2">
          <Bug className="h-5 w-5 text-rose-500" />
          <h2 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
            07 / Anti-Patterns & Immutability Pitfalls
          </h2>
        </div>

        <p className="text-sm leading-relaxed text-muted-foreground">
          Study these 6 classic pitfalls: the missing comma singleton bug, augmented assignment exceptions on mutable children, and unhashable tuple keys.
        </p>

        <div className="grid gap-6 md:grid-cols-2">
          {pitfalls.map((pit: any, idx: number) => (
            <div
              key={idx}
              className="flex flex-col justify-between rounded-xl border border-border/80 bg-card p-5 shadow-xs space-y-4"
            >
              <div className="space-y-2">
                <div className="flex items-center gap-1.5 text-rose-600 dark:text-rose-400">
                  <AlertTriangle className="h-4 w-4 shrink-0" />
                  <h3 className="font-mono text-xs font-bold tracking-tight">
                    {pit.name}
                  </h3>
                </div>
                <p className="text-xs font-medium text-foreground">
                  <span className="text-muted-foreground">Symptom: </span>
                  {pit.error_behavior}
                </p>
              </div>

              <div className="space-y-2">
                <div className="rounded-md border border-rose-500/30 bg-rose-500/5 p-2.5">
                  <span className="font-mono text-[10px] font-bold uppercase text-rose-600 dark:text-rose-400">
                    Buggy Code
                  </span>
                  <pre className="mt-1 overflow-x-auto font-mono text-xs text-foreground">
                    {pit.buggy_code}
                  </pre>
                </div>

                <div className="rounded-md border border-emerald-500/30 bg-emerald-500/5 p-2.5">
                  <span className="font-mono text-[10px] font-bold uppercase text-emerald-600 dark:text-emerald-400">
                    Defensive Fix
                  </span>
                  <pre className="mt-1 overflow-x-auto font-mono text-xs text-foreground">
                    {pit.how_to_fix}
                  </pre>
                </div>
              </div>

              <p className="text-xs text-muted-foreground italic border-t border-border/60 pt-2">
                <strong>Why it happens: </strong>
                {pit.why_it_happens}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* 08: REAL-WORLD INDUSTRY SYSTEMS */}
      <section id="real-world" className="space-y-6 pt-4">
        <div className="flex items-center gap-2 border-b border-border/80 pb-2">
          <Server className="h-5 w-5 text-primary" />
          <h2 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
            08 / Real-World Industry Systems
          </h2>
        </div>

        <p className="text-sm leading-relaxed text-muted-foreground">
          See how POSIX sockets, relational database drivers, game graphics pipelines, and spatial indexing engines leverage tuple immutability and unpacking.
        </p>

        <div className="grid gap-6 md:grid-cols-2">
          {realWorld.map((rw: any, idx: number) => (
            <div
              key={idx}
              className="flex flex-col justify-between rounded-xl border border-border/80 bg-card p-5 shadow-xs space-y-4"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="rounded-md border border-primary/20 bg-primary/10 px-2 py-0.5 font-mono text-[10px] font-bold uppercase text-primary">
                    {rw.industry}
                  </span>
                </div>
                <h3 className="text-sm font-bold text-foreground">
                  {rw.title}
                </h3>
                <p className="text-xs text-muted-foreground">
                  {rw.company_context}
                </p>
              </div>

              <div className="space-y-2">
                <pre className="overflow-x-auto rounded-lg bg-bg-subtle p-3 font-mono text-xs text-foreground border border-border/70">
                  {rw.code}
                </pre>
                {rw.output && (
                  <div className="rounded-md bg-card/80 p-2 font-mono text-[11px] text-muted-foreground border border-border/60">
                    <span className="font-semibold text-primary">Output: </span>
                    {rw.output.trim()}
                  </div>
                )}
              </div>

              <p className="text-xs text-muted-foreground border-t border-border/60 pt-2">
                {rw.explanation}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* 09: INDUSTRY CASE STUDY */}
      {caseStudy && (
        <section id="case-study" className="space-y-6 pt-4">
          <div className="flex items-center gap-2 border-b border-border/80 pb-2">
            <Globe className="h-5 w-5 text-primary" />
            <h2 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
              09 / Deep Dive Case Study: {caseStudy.company}
            </h2>
          </div>

          <div className="rounded-xl border border-primary/30 bg-primary/5 p-6 shadow-xs space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono text-xs font-bold uppercase tracking-wider text-primary">
                High-Volume Data Access
              </span>
              <span className="rounded-full bg-primary/15 px-3 py-1 font-mono text-xs text-primary font-semibold">
                {caseStudy.scale}
              </span>
            </div>

            <p className="text-sm leading-relaxed text-muted-foreground">
              {caseStudy.how_they_use_it}
            </p>

            <div className="space-y-2">
              <h4 className="text-xs font-bold uppercase tracking-wider text-primary">
                Database Cursor Tuple Record Stream Pattern
              </h4>
              <pre className="overflow-x-auto rounded-lg bg-card p-4 font-mono text-xs text-foreground border border-border/80">
                {caseStudy.code_pattern}
              </pre>
            </div>

            <div className="space-y-2 border-t border-primary/20 pt-3">
              <h4 className="text-xs font-bold uppercase tracking-wider text-foreground">
                Architectural Takeaways
              </h4>
              <ul className="space-y-1 text-xs text-muted-foreground">
                {caseStudy.key_takeaways?.map((item: string, i: number) => (
                  <li key={i} className="flex items-center gap-2">
                    <CheckCircle2 className="h-3.5 w-3.5 text-primary shrink-0" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>
      )}

      {/* 10: GUIDED EXERCISES */}
      <section id="guided-exercises" className="space-y-6 pt-4">
        <div className="flex items-center gap-2 border-b border-border/80 pb-2">
          <ListChecks className="h-5 w-5 text-primary" />
          <h2 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
            10 / Guided Exercises
          </h2>
        </div>

        <p className="text-sm leading-relaxed text-muted-foreground">
          Step-by-step programming tasks to master waypoint unpacking, composite tuple dictionary caching, and starred outlier trimming.
        </p>

        <RevealNotice message={secrets.noticeFor(labsPath)} />
        <div className="space-y-6">
          {guidedExercises.map((ex: any, idx: number) => {
            const labSolution = secrets.get<string>(`${labsPath}.${idx}.solution`);
            const labExpected = secrets.get<string>(`${labsPath}.${idx}.expected_output`);
            const labHints = secrets.get<string[]>(`${labsPath}.${idx}.hints`);
            return (
            <div
              key={idx}
              className="rounded-xl border border-border/80 bg-card p-5 shadow-xs space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="rounded-md border border-primary/30 bg-primary/10 px-2 py-0.5 font-mono text-xs font-bold text-primary">
                    Lab {idx + 1}
                  </span>
                  <h3 className="text-base font-bold text-foreground">
                    {ex.title}
                  </h3>
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs text-muted-foreground">
                    {ex.difficulty} • {ex.type}
                  </span>
                  <span className="rounded-md bg-emerald-500/10 px-2 py-0.5 font-mono text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                    +{ex.xp_reward || 5} XP
                  </span>
                </div>
              </div>

              <p className="text-sm leading-relaxed text-muted-foreground">
                {ex.instructions}
              </p>

              {ex.starter_code && (
                <div className="space-y-1">
                  <span className="font-mono text-xs font-semibold text-muted-foreground">
                    Starter Code
                  </span>
                  <pre className="overflow-x-auto rounded-lg bg-bg-subtle p-3 font-mono text-xs text-foreground border border-border/70">
                    {ex.starter_code}
                  </pre>
                </div>
              )}

              {ex.hintCount > 0 && (
                <div className="rounded-lg border border-amber-500/20 bg-amber-500/5 p-3 space-y-1">
                  <span className="font-mono text-xs font-bold text-amber-600 dark:text-amber-400 uppercase">
                    Hints & Guardrails
                  </span>
                  {labHints ? (
                    <ul className="list-disc pl-4 text-xs text-muted-foreground space-y-0.5">
                      {labHints.map((hint: string, hIdx: number) => (
                        <li key={hIdx}>{renderCodePills(hint)}</li>
                      ))}
                    </ul>
                  ) : (
                    <button
                      type="button"
                      onClick={() => void secrets.reveal(`${labsPath}.${idx}.hints`)}
                      className={`block rounded-lg border border-border/80 bg-bg-subtle px-3 py-1.5 font-mono text-xs font-semibold text-foreground hover:bg-border/60 ${focusRing}`}
                    >
                      Reveal {ex.hintCount} hint{ex.hintCount === 1 ? "" : "s"}
                    </button>
                  )}
                </div>
              )}

              <div className="flex items-center justify-between border-t border-border/70 pt-3">
                <button
                  onClick={() => toggleSolution(idx)}
                  className={`inline-flex items-center gap-1.5 rounded-lg border border-border/80 bg-bg-subtle px-3 py-1.5 font-mono text-xs font-semibold text-foreground hover:bg-border/60 ${focusRing}`}
                >
                  {revealedSolutions[idx] ? (
                    <>
                      <EyeOff className="h-3.5 w-3.5" /> Hide Verified Solution
                    </>
                  ) : (
                    <>
                      <Eye className="h-3.5 w-3.5" /> Reveal Verified Solution
                    </>
                  )}
                </button>

                {labExpected && (
                  <span className="font-mono text-xs text-muted-foreground">
                    Expected output verified
                  </span>
                )}
              </div>

              {revealedSolutions[idx] && (
                <div className="space-y-3 rounded-lg border border-emerald-500/30 bg-emerald-500/5 p-4">
                  <span className="font-mono text-xs font-bold text-emerald-600 dark:text-emerald-400 uppercase">
                    Verified Reference Solution
                  </span>
                  <pre className="overflow-x-auto rounded bg-card p-3 font-mono text-xs text-foreground border border-border/80">
                    {labSolution}
                  </pre>
                  {labExpected && (
                    <div className="space-y-1">
                      <span className="font-mono text-[10px] font-semibold text-muted-foreground uppercase">
                        Standard Output
                      </span>
                      <pre className="overflow-x-auto rounded bg-bg-subtle p-2 font-mono text-[11px] text-muted-foreground border border-border/60">
                        {labExpected}
                      </pre>
                    </div>
                  )}
                </div>
              )}
            </div>
            );
          })}
        </div>
      </section>

      {/* 11: HANDS-ON PRACTICE TASKS */}
      <section id="practice-tasks" className="space-y-6 pt-4">
        <div className="flex items-center gap-2 border-b border-border/80 pb-2">
          <Terminal className="h-5 w-5 text-primary" />
          <h2 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
            11 / Hands-On Practice Tasks
          </h2>
        </div>

        <p className="text-sm leading-relaxed text-muted-foreground">
          Autonomous implementation challenges with unit assertions. Solve these in your local IDE or PyLabs playground.
        </p>

        <div className="grid gap-6 md:grid-cols-2">
          {practiceTasks.map((task: any, idx: number) => (
            <div
              key={idx}
              className="flex flex-col justify-between rounded-xl border border-border/80 bg-card p-5 shadow-xs space-y-4"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="rounded-md border border-primary/30 bg-primary/10 px-2 py-0.5 font-mono text-xs font-bold text-primary">
                    Project {idx + 1}
                  </span>
                  <span className="font-mono text-xs text-muted-foreground">
                    ~{task.estimated_time_minutes || 15} mins
                  </span>
                </div>
                <h3 className="text-base font-bold text-foreground">
                  {task.title}
                </h3>
                <p className="text-xs leading-relaxed text-muted-foreground">
                  {task.description}
                </p>
              </div>

              {task.requirements && (
                <div className="space-y-1">
                  <span className="font-mono text-xs font-semibold text-foreground uppercase">
                    Requirements
                  </span>
                  <ul className="list-disc pl-4 text-xs text-muted-foreground space-y-0.5">
                    {task.requirements.map((req: string, rIdx: number) => (
                      <li key={rIdx}>{renderCodePills(req)}</li>
                    ))}
                  </ul>
                </div>
              )}

              {task.starter_code && (
                <div className="space-y-1">
                  <span className="font-mono text-xs font-semibold text-muted-foreground">
                    Starter Code
                  </span>
                  <pre className="overflow-x-auto rounded bg-bg-subtle p-2.5 font-mono text-xs text-foreground border border-border/70">
                    {task.starter_code}
                  </pre>
                </div>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* 12: KEY TAKEAWAYS & ARCHITECTURAL MENTAL MODELS */}
      <section id="takeaways-glossary" className="space-y-6 pt-4">
        <div className="flex items-center gap-2 border-b border-border/80 pb-2">
          <CheckCircle2 className="h-5 w-5 text-emerald-500" />
          <h2 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
            12 / Key Takeaways & Core Invariants
          </h2>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          {(enriched.key_takeaways || []).map((point: string, idx: number) => (
            <div
              key={idx}
              className="flex items-start gap-3 rounded-lg border border-border/80 bg-card p-4 shadow-2xs"
            >
              <div className="mt-0.5 rounded-full bg-emerald-500/10 p-1 text-emerald-600 dark:text-emerald-400 shrink-0">
                <Check className="h-3.5 w-3.5" />
              </div>
              <p className="text-xs leading-relaxed text-muted-foreground">
                {renderCodePills(point)}
              </p>
            </div>
          ))}
        </div>

        {enriched.summary_next_steps && (
          <div className="rounded-xl border border-primary/20 bg-primary/5 p-4 text-xs leading-relaxed text-muted-foreground">
            <span className="font-bold text-foreground">Summary & Forward Look: </span>
            {enriched.summary_next_steps}
          </div>
        )}
      </section>

      {/* 13: KNOWLEDGE CHECK (INTERACTIVE QUIZ) */}
      <section id="quiz-booster" className="space-y-6 pt-4">
        <div className="flex items-center gap-2 border-b border-border/80 pb-2">
          <Zap className="h-5 w-5 text-amber-500" />
          <h2 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
            13 / Knowledge Check: Quiz Booster
          </h2>
        </div>

        <p className="text-sm leading-relaxed text-muted-foreground">
          Validate your understanding of singleton comma syntax, starred unpacking types, augmented assignment edge cases, and dictionary hashability.
        </p>

        <RevealNotice message={secrets.noticeFor(boosterPath)} />
        <div className="space-y-6">
          {additionalQuizzes.map((q: any, idx: number) => {
            const quizAnswer = secrets.get<number>(`${boosterPath}.${idx}.answer`);
            const quizExplain = secrets.get<string>(`${boosterPath}.${idx}.explain`);
            const isAnswered = quizAnswers[q.id] !== undefined;
            const isSubmitted = quizSubmitted[q.id];
            const selectedIdx = quizAnswers[q.id];
            const isCorrect = selectedIdx === quizAnswer;

            return (
              <div
                key={q.id || idx}
                className="rounded-xl border border-border/80 bg-card p-5 shadow-xs space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono text-xs font-bold text-primary uppercase">
                    Question {idx + 1} • {q.kind || "concept"} ({q.difficulty || "medium"})
                  </span>
                  {isSubmitted && (
                    <span
                      className={`font-mono text-xs font-bold ${
                        isCorrect ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"
                      }`}
                    >
                      {isCorrect ? "✓ Correct (+10 XP)" : "✗ Incorrect"}
                    </span>
                  )}
                </div>

                <div className="text-sm font-medium text-foreground">
                  <div
                    dangerouslySetInnerHTML={{
                      __html: q.q.replace(/<pre>/g, "<pre class='mt-2 p-3 bg-bg-subtle rounded-md font-mono text-xs border border-border/80 overflow-x-auto text-foreground'>"),
                    }}
                  />
                </div>

                <div className="space-y-2">
                  {q.options.map((opt: string, optIdx: number) => {
                    const isSelected = selectedIdx === optIdx;
                    let optStyle =
                      "border-border/70 bg-bg-subtle/50 text-foreground hover:bg-border/60";

                    if (isSubmitted) {
                      if (optIdx === quizAnswer) {
                        optStyle = "border-emerald-500/50 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 font-bold";
                      } else if (isSelected) {
                        optStyle = "border-rose-500/50 bg-rose-500/10 text-rose-600 dark:text-rose-400";
                      }
                    } else if (isSelected) {
                      optStyle = "border-primary bg-primary/10 text-primary font-semibold";
                    }

                    return (
                      <button
                        key={optIdx}
                        onClick={() => handleQuizSelect(q.id, optIdx)}
                        disabled={isSubmitted}
                        className={`w-full rounded-lg border p-3 text-left font-mono text-xs transition-all ${optStyle} ${focusRing}`}
                      >
                        <div className="flex items-center gap-2">
                          <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-border/80 text-[10px]">
                            {String.fromCharCode(65 + optIdx)}
                          </span>
                          <span>{opt}</span>
                        </div>
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center justify-between border-t border-border/70 pt-3">
                  {!isSubmitted ? (
                    <button
                      onClick={() => handleQuizSubmit(q.id, idx)}
                      disabled={!isAnswered}
                      className={`rounded-lg bg-primary px-4 py-1.5 font-mono text-xs font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-50 ${focusRing}`}
                    >
                      Submit Answer
                    </button>
                  ) : (
                    <div className="space-y-1">
                      <span className="font-mono text-xs font-bold text-foreground">Explanation:</span>
                      <p className="text-xs text-muted-foreground">{quizExplain}</p>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 14: RECOMMENDED SEARCHES & STUDY GUIDE */}
      <section id="faq-reference" className="space-y-6 pt-4">
        <div className="flex items-center gap-2 border-b border-border/80 pb-2">
          <Search className="h-5 w-5 text-primary" />
          <h2 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
            14 / Recommended Searches, Cheat Sheet & FAQ
          </h2>
        </div>

        {/* Recommended Google Searches */}
        <div className="space-y-3">
          <h3 className="text-sm font-bold uppercase tracking-wider text-primary">
            Curated Google Searches & Deep Dive References
          </h3>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {[
              {
                q: "CPython tupleobject.c free list allocation optimization",
                why: "Study how CPython caches up to 20 deallocated small tuples to eliminate malloc calls.",
              },
              {
                q: "PEP 3132 Extended Iterable Unpacking starred expression Python",
                why: "Read the official Python enhancement proposal introducing starred unpacking syntax.",
              },
              {
                q: "Python tuple __hash__ implementation why nested list fails",
                why: "Understand why tuple hashing recursively requires all child members to be hashable.",
              },
              {
                q: "sys.getsizeof list vs tuple memory benchmark Python",
                why: "Analyze memory profiler results comparing inline pointers to over-allocated dynamic arrays.",
              },
              {
                q: "Python augmented assignment on tuple index TypeError gotcha",
                why: "Explore why t[1] += [4] mutates the list yet still raises a TypeError exception.",
              },
              {
                q: "namedtuple vs dataclass vs tuple performance benchmark Python",
                why: "Compare runtime lookup speeds and memory footprints across structured tuple alternatives.",
              },
            ].map((item, i) => (
              <a
                key={i}
                href={`https://www.google.com/search?q=${encodeURIComponent(item.q)}`}
                target="_blank"
                rel="noreferrer"
                className={`rounded-lg border border-border/80 bg-card p-3 shadow-2xs transition-all hover:border-primary/40 hover:bg-bg-subtle/70 ${focusRing}`}
              >
                <div className="flex items-center gap-1.5 text-primary font-mono text-xs font-semibold">
                  <Search className="h-3 w-3" />
                  <span className="truncate">{item.q}</span>
                </div>
                <p className="mt-1 text-[11px] text-muted-foreground leading-normal">
                  {item.why}
                </p>
              </a>
            ))}
          </div>
        </div>

        {/* Standard Library Reference Cards */}
        <div className="space-y-3 pt-2">
          <h3 className="text-sm font-bold uppercase tracking-wider text-foreground">
            Standard Library Sequence Reference Cards
          </h3>
          <div className="grid gap-3 sm:grid-cols-3">
            {[
              {
                name: "tuple.count(value)",
                syntax: "n = tup.count(value)",
                desc: "Returns the number of occurrences of value in the tuple. O(n) linear scan.",
              },
              {
                name: "tuple.index(value, [start, [stop]])",
                syntax: "idx = tup.index(value)",
                desc: "Returns the smallest index where value appears. Raises ValueError if not found.",
              },
              {
                name: "hash(tup)",
                syntax: "h = hash(tup)",
                desc: "Computes integer hash. Succeeds if and only if all items inside tup are hashable.",
              },
            ].map((card, idx) => (
              <div
                key={idx}
                className="rounded-lg border border-border/80 bg-card p-3 shadow-2xs space-y-1"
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

        {/* Frequently Asked Questions Accordion */}
        <div className="space-y-3 pt-4">
          <h3 className="text-sm font-bold uppercase tracking-wider text-foreground">
            Frequently Asked Questions
          </h3>
          <div className="divide-y divide-border/60 rounded-xl border border-border/80 bg-card shadow-xs">
            {(enriched.faq || []).map((faqItem: any, idx: number) => {
              const isOpen = openFaq[idx];
              return (
                <div key={idx} className="p-4">
                  <button
                    onClick={() => toggleFaq(idx)}
                    className={`flex w-full items-center justify-between text-left font-medium text-foreground ${focusRing}`}
                  >
                    <span className="text-sm font-semibold">{faqItem.question}</span>
                    <span className="font-mono text-xs text-muted-foreground">
                      {isOpen ? "−" : "+"}
                    </span>
                  </button>
                  {isOpen && (
                    <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                      {faqItem.answer}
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
          href="/lesson/list-algorithms"
          className={`inline-flex items-center gap-1.5 rounded-lg border border-border/80 bg-card px-4 py-2 font-mono text-xs font-semibold text-foreground hover:bg-bg-subtle ${focusRing}`}
        >
          <ChevronLeft className="h-4 w-4" />
          <span>Previous: List Algorithms & Memory Models</span>
        </Link>
        <Link
          href="/lesson/strings"
          className={`inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 font-mono text-xs font-semibold text-primary-foreground hover:bg-primary/90 ${focusRing}`}
        >
          <span>Next: Strings & Text Representation</span>
          <ArrowRight className="h-4 w-4" />
        </Link>
      </footer>
    </div>
  );
}
