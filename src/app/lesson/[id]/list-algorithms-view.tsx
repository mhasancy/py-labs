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
import lessonData from "@/content/lessons-public/list-algorithms.json";
import { parseTierHeading } from "@/lib/level-tiers";
import { useLessonSecrets } from "./use-lesson-secrets";
import { renderCodePills, focusRing, RevealNotice } from "./shared";

const NAV_ITEMS = [
  { id: "foundations", label: "01 / Foundations" },
  { id: "syntax-anatomy", label: "02 / Syntax Anatomy" },
  { id: "execution-architecture", label: "03 / Timsort Engine" },
  { id: "comparison-matrix", label: "04 / Algorithm Matrix" },
  { id: "syntax-reference", label: "05 / Syntax Sandbox" },
  { id: "walkthroughs", label: "06 / Walkthroughs" },
  { id: "anti-patterns", label: "07 / Anti-Patterns" },
  { id: "real-world", label: "08 / Real-World Systems" },
  { id: "case-study", label: "09 / Spotify Case Study" },
  { id: "guided-exercises", label: "10 / Guided Labs" },
  { id: "practice-tasks", label: "11 / Practice Tasks" },
  { id: "takeaways-glossary", label: "12 / Key Takeaways" },
  { id: "quiz-booster", label: "13 / Quiz Booster" },
  { id: "faq-reference", label: "14 / Study Guide" },
];

export function ListAlgorithmsView({ lesson, signedIn = false }: { lesson: LessonSummary; signedIn?: boolean }) {
  const secrets = useLessonSecrets(lesson.id, signedIn);
  const enriched = (lessonData as any).enriched_content || {};
  const workedExamples = enriched.worked_examples || [];
  const pitfalls = enriched.common_pitfalls || [];
  const realWorld = (lessonData as any).real_world_examples || enriched.real_world_examples || [];
  const practiceTasks = (lessonData as any).practice_tasks || enriched.practice_tasks || [];
  const caseStudy = enriched.industry_case_study;
  const guidedExercises = enriched.exercises || (lessonData as any).exercises || [];
  const additionalQuizzes = enriched.additional_quiz_questions || [];
  // Hints, solutions and quiz answers are not in the public JSON; they come from revealLessonSecret.
  const labsPath = enriched.exercises ? "enriched_content.exercises" : "exercises";
  const quizPath = "enriched_content.additional_quiz_questions";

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
  const [matrixTab, setMatrixTab] = useState<"sort-sorted" | "linear-binary" | "single-composite" | "shallow-deep">("sort-sorted");

  // Section 05 Sandbox Categories
  const [sandboxCategory, setSandboxCategory] = useState<number>(0);
  const [copiedSnippetIndex, setCopiedSnippetIndex] = useState<number | null>(null);

  // Section 10 Guided Labs
  const [revealedSolutions, setRevealedSolutions] = useState<Record<number, boolean>>({});
  const [revealedHints, setRevealedHints] = useState<Record<number, boolean>>({});

  const toggleSolution = async (idx: number) => {
    if (!revealedSolutions[idx] && !(await secrets.reveal(`${labsPath}.${idx}.solution`, `${labsPath}.${idx}.expected_output`))) return;
    setRevealedSolutions((prev) => ({ ...prev, [idx]: !prev[idx] }));
  };

  const toggleHints = async (idx: number) => {
    if (!revealedHints[idx] && !(await secrets.reveal(`${labsPath}.${idx}.hints`))) return;
    setRevealedHints((prev) => ({ ...prev, [idx]: !prev[idx] }));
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
      if (!(await secrets.reveal(`${quizPath}.${qIdx}.answer`, `${quizPath}.${qIdx}.explain`))) return;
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
            LESSON 02 OF 06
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
          List Algorithms & Memory Models
        </h1>

        <p className="text-base leading-relaxed text-muted-foreground sm:text-lg">
          Master in-place vs. functional sorting, CPython&apos;s adaptive Timsort engine, composite tuple comparison keys, logarithmic binary search with bisect, and deep memory graph isolation.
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
            01 / Concept Foundations: Timsort, Search Engines & Memory Graphs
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
                Mental Model: The Smart Librarian & The Photocopier
              </h3>
              <p className="text-sm leading-relaxed text-muted-foreground">
                Sorting in-place (<code className="font-mono text-xs text-foreground">list.sort()</code>) is like a librarian rearranging books directly on the shelf—zero extra shelving is required. Pure sorting (<code className="font-mono text-xs text-foreground">sorted()</code>) takes photocopies of the books and places them on a completely new shelf. Shallow copying copies the catalog cards (still pointing to the original shared pages), while deep copying photocopies every page and binder recursively.
              </p>
            </div>
          </div>
        </div>

        <div className="grid gap-6 md:grid-cols-2">
          <div className="space-y-4 text-sm leading-relaxed text-muted-foreground">
            <h3 className="text-base font-bold text-foreground">
              The Duality: In-Place Mutation vs. Functional Projection
            </h3>
            <p>
              Python strictly bifurcates sequence ordering into two distinct APIs:
            </p>
            <ul className="list-disc space-y-1.5 pl-5">
              <li>
                <strong className="text-foreground">list.sort(*, key=None, reverse=False):</strong> Exclusive to mutable lists. Modifies the underlying 64-bit pointer array in-place, allocates zero new container headers, and intentionally returns <code className="text-xs font-semibold bg-bg-subtle px-1 py-0.5 rounded text-foreground">None</code> to prevent accidental assignment.
              </li>
              <li>
                <strong className="text-foreground">sorted(iterable, /, *, key=None, reverse=False):</strong> Pure built-in function accepting any iterable (tuples, sets, dicts, generators). Constructs and returns a brand-new sorted list, leaving the original source intact.
              </li>
            </ul>

            <h3 className="text-base font-bold text-foreground pt-2">
              The Schwartzian Transform (`key=` Caching)
            </h3>
            <p>
              Python 3 evaluates the <code className="text-xs font-semibold bg-bg-subtle px-1 py-0.5 rounded text-foreground">key=</code> callable exactly once per element ($O(n)$) before sorting begins, caching intermediate keys in temporary memory. Sorting runs against these cached keys, eliminating redundant calculations.
            </p>
          </div>

          <div className="space-y-4 rounded-xl border border-border/80 bg-card p-5 shadow-xs">
            <h4 className="text-sm font-bold uppercase tracking-wider text-primary">
              Timsort Algorithmic Guarantees
            </h4>
            <div className="overflow-x-auto">
              <table className="w-full text-left font-mono text-xs">
                <thead>
                  <tr className="border-b border-border/80 text-muted-foreground">
                    <th className="pb-2">Metric</th>
                    <th className="pb-2">Complexity</th>
                    <th className="pb-2">Architectural Reason</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60 text-foreground">
                  <tr>
                    <td className="py-2 font-semibold text-primary">Best Case Time</td>
                    <td className="py-2 text-emerald-600 dark:text-emerald-400">O(n)</td>
                    <td className="py-2 text-muted-foreground">Natural run detection (already sorted)</td>
                  </tr>
                  <tr>
                    <td className="py-2 font-semibold text-primary">Average / Worst Case</td>
                    <td className="py-2 text-primary">O(n log n)</td>
                    <td className="py-2 text-muted-foreground">Balanced binary merge stack collapse</td>
                  </tr>
                  <tr>
                    <td className="py-2 font-semibold text-primary">Space Complexity</td>
                    <td className="py-2 text-amber-600 dark:text-amber-400">O(n)</td>
                    <td className="py-2 text-muted-foreground">Temporary buffer for merge passes</td>
                  </tr>
                  <tr>
                    <td className="py-2 font-semibold text-emerald-600 dark:text-emerald-400">Stability</td>
                    <td className="py-2 text-emerald-600 dark:text-emerald-400">Guaranteed</td>
                    <td className="py-2 text-muted-foreground">Equal keys preserve original order</td>
                  </tr>
                  <tr>
                    <td className="py-2 font-semibold text-primary">Binary Search (bisect)</td>
                    <td className="py-2 text-emerald-600 dark:text-emerald-400">O(log n)</td>
                    <td className="py-2 text-muted-foreground">Logarithmic interval halving</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Side-by-side Code Comparison */}
        <div className="mt-4 space-y-2">
          <h4 className="text-sm font-semibold text-foreground">
            Side-by-Side: In-Place Mutation vs. Pure Functional Projection
          </h4>
          <div className="grid gap-4 md:grid-cols-2">
            <div className="rounded-lg border border-border/80 bg-card p-3 shadow-2xs">
              <span className="font-mono text-xs font-semibold text-muted-foreground">
                In-Place Mutation (list.sort)
              </span>
              <pre className="mt-2 overflow-x-auto rounded bg-bg-subtle p-3 font-mono text-xs text-foreground">
{`records = [45, 12, 89]
records.sort()  # In-place pointer swap; returns None!
# records is now [12, 45, 89]
# Memory: Zero new PyListObject headers allocated`}
              </pre>
            </div>
            <div className="rounded-lg border border-primary/30 bg-primary/5 p-3 shadow-2xs">
              <span className="font-mono text-xs font-semibold text-primary">
                Functional Projection (sorted)
              </span>
              <pre className="mt-2 overflow-x-auto rounded bg-bg-subtle p-3 font-mono text-xs text-foreground">
{`coords = (10, 4, 18)  # Immutable tuple
ordered = sorted(coords)  # Returns new list: [4, 10, 18]
# coords remains (10, 4, 18) completely untouched
# Memory: Brand-new PyListObject created on heap`}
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
            02 / Syntax Anatomy: Composite Tuple Comparison Keys
          </h2>
        </div>

        <p className="text-sm leading-relaxed text-muted-foreground">
          Click any component of this multi-attribute sorting statement to inspect how Python orders objects across conflicting hierarchical business rules.
        </p>

        {/* Interactive Code Anatomy Banner */}
        <div className="rounded-xl border border-border/80 bg-card p-6 shadow-xs space-y-4">
          <div className="flex flex-wrap items-center justify-center gap-2 font-mono text-base sm:text-lg">
            {[
              { id: 0, text: "tracks.sort(", label: "In-Place Method Call" },
              { id: 1, text: "key=lambda t:", label: "Key Extraction Callable" },
              { id: 2, text: "(abs(t['energy'] - 0.8),", label: "Primary Key (Distance Asc)" },
              { id: 3, text: "-t['popularity'])", label: "Secondary Key (Value Desc)" },
              { id: 4, text: ")", label: "Lexicographical Tuple Evaluation" },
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
                <span className="font-mono text-xs font-semibold uppercase text-primary">Token 1: In-Place Method Call (`tracks.sort(`)</span>
                <p className="text-xs text-muted-foreground">
                  Sorts the sequence in-place without duplicating the container. Mutates the pointer array directly and returns <code className="text-foreground">None</code>.
                </p>
              </div>
            )}
            {selectedToken === 1 && (
              <div className="space-y-1">
                <span className="font-mono text-xs font-semibold uppercase text-primary">Token 2: Key Extraction Callable (`key=lambda t:`)</span>
                <p className="text-xs text-muted-foreground">
                  A pure function executed exactly once per element before comparisons begin (Schwartzian transform). CPython caches these computed comparison keys in a temporary array.
                </p>
              </div>
            )}
            {selectedToken === 2 && (
              <div className="space-y-1">
                <span className="font-mono text-xs font-semibold uppercase text-primary">Token 3: Primary Key Expression (<code>abs(t[&apos;energy&apos;] - 0.8)</code>)</span>
                <p className="text-xs text-muted-foreground">
                  The primary sorting dimension. Computes absolute distance to the target audio energy level (0.8). Smaller differences compare as less-than, sorting closest matches first.
                </p>
              </div>
            )}
            {selectedToken === 3 && (
              <div className="space-y-1">
                <span className="font-mono text-xs font-semibold uppercase text-primary">Token 4: Secondary Tie-Breaker (<code>-t[&apos;popularity&apos;]</code>)</span>
                <p className="text-xs text-muted-foreground">
                  The tie-breaker dimension. When two songs share identical energy distances, Python compares this second slot. Negating the integer inverts the comparison direction, sorting popularity descending!
                </p>
              </div>
            )}
            {selectedToken === 4 && (
              <div className="space-y-1">
                <span className="font-mono text-xs font-semibold uppercase text-primary">Token 5: Lexicographical Tuple Comparison</span>
                <p className="text-xs text-muted-foreground">
                  Python compares tuples element-by-element: <code className="text-foreground">(a1, b1) &lt; (a2, b2)</code> evaluates <code className="text-foreground">a1 &lt; a2</code>; if equal, it evaluates <code className="text-foreground">b1 &lt; b2</code>. This enables clean multi-tier sorting without chained passes.
                </p>
              </div>
            )}
            {selectedToken === null && (
              <p className="text-xs italic text-muted-foreground text-center pt-2">
                Click any syntax token above to inspect how Python evaluates multi-attribute composite keys.
              </p>
            )}
          </div>
        </div>
      </section>

      {/* 03: EXECUTION ARCHITECTURE & TIMSORT ENGINE */}
      <section id="execution-architecture" className="space-y-6 pt-4">
        <div className="flex items-center gap-2 border-b border-border/80 pb-2">
          <Cpu className="h-5 w-5 text-primary" />
          <h2 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
            03 / Execution Architecture: The 4-Stage Timsort Engine
          </h2>
        </div>

        <p className="text-sm leading-relaxed text-muted-foreground">
          Step through how Tim Peters&apos; hybrid algorithm exploits natural runs, applies binary insertion sort on small chunks, and merges balanced stacks.
        </p>

        {/* Stepper Component */}
        <div className="rounded-xl border border-border/80 bg-card p-5 shadow-xs space-y-5">
          <div className="grid grid-cols-4 gap-2">
            {[
              { step: 0, title: "1. Natural Runs", badge: "Scan & Invert" },
              { step: 1, title: "2. Minrun Padding", badge: "Binary Insertion" },
              { step: 2, title: "3. Merge Stack", badge: "Stack Invariants" },
              { step: 3, title: "4. Galloping Merge", badge: "Stable Finish" },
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
                <span className="font-bold text-primary uppercase">Stage 1: Natural Run Detection & Inversion</span>
                <p className="text-muted-foreground">
                  Timsort scans the input array to detect consecutive monotonic sequences. If a run is non-descending ($a_0 \le a_1 \le a_2$), it is recorded as-is. If it is strictly descending ($a_0 &gt; a_1 &gt; a_2$), Timsort reverses it in-place using fast pointer swaps ($O(k)$).
                </p>
                <pre className="rounded bg-card p-3 text-foreground border border-border/70 overflow-x-auto">
{`Input:   [ 10, 20, 30,   90, 70, 50,   12, 18, 25 ]
Detected: [10, 20, 30] (Ascending Run 1)
          [90, 70, 50] (Strictly Descending Run 2) -> Inverted to [50, 70, 90]
          [12, 18, 25] (Ascending Run 3)`}
                </pre>
              </div>
            )}
            {activeStep === 1 && (
              <div className="space-y-2">
                <span className="font-bold text-primary uppercase">Stage 2: Minrun Padding via Binary Insertion Sort</span>
                <p className="text-muted-foreground">
                  To ensure balanced merges, Timsort enforces a minimum run size (<code className="text-foreground">minrun</code>, between 32 and 64 items based on array length). If a natural run is shorter than minrun, Timsort extends it using binary insertion sort, which uses binary search to find insertion points rapidly.
                </p>
                <pre className="rounded bg-card p-3 text-foreground border border-border/70 overflow-x-auto">
{`Minrun Heuristic:
  Pick minrun in range [32, 64] such that N / minrun is close to a power of 2.
  Small chunks (N <= 64) sort exceptionally fast in L1 CPU cache using insertion sort!`}
                </pre>
              </div>
            )}
            {activeStep === 2 && (
              <div className="space-y-2">
                <span className="font-bold text-primary uppercase">Stage 3: Pending Run Stack & Balance Invariants</span>
                <p className="text-muted-foreground">
                  As runs are completed, their pointers and lengths are pushed onto an internal stack. Timsort maintains two invariants to ensure merge balance:
                  <br />
                  1. $A &gt; B + C$
                  <br />
                  2. $B &gt; C$
                  <br />
                  If either invariant is violated, the smaller adjacent runs are merged immediately.
                </p>
                <pre className="rounded bg-card p-3 text-foreground border border-border/70 overflow-x-auto">
{`Pending Run Stack:
  | Run C (length 16) |  <-- Top
  | Run B (length 24) |
  | Run A (length 48) |
Invariant Check: A(48) > B(24) + C(16) [48 > 40: OK]
                 B(24) > C(16)         [24 > 16: OK]`}
                </pre>
              </div>
            )}
            {activeStep === 3 && (
              <div className="space-y-2">
                <span className="font-bold text-primary uppercase">Stage 4: Galloping Mode Merge & Mathematical Stability</span>
                <p className="text-muted-foreground">
                  When merging adjacent runs, if one run consistently wins comparisons (e.g. 7 consecutive times), Timsort enters &quot;galloping mode&quot;, using exponential search ($1, 2, 4, 8, 16\dots$) to copy entire blocks of elements at once. Most importantly, equal keys are never swapped, ensuring absolute algorithm stability!
                </p>
                <pre className="rounded bg-card p-3 text-foreground border border-border/70 overflow-x-auto">
{`Stability Guarantee:
  [ ('Alpha', 10), ('Beta', 10) ]
  After Timsort on score:
  [ ('Alpha', 10), ('Beta', 10) ] -> 'Alpha' remains strictly ahead of 'Beta'!`}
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
            { id: "sort-sorted", label: "list.sort() vs. sorted()" },
            { id: "linear-binary", label: "Linear vs. Binary Search" },
            { id: "single-composite", label: "Single vs. Composite Key" },
            { id: "shallow-deep", label: "Shallow vs. Deep Copy" },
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
          {matrixTab === "sort-sorted" && (
            <table className="w-full text-left font-mono text-xs">
              <thead>
                <tr className="border-b border-border/80 text-muted-foreground">
                  <th className="pb-2">Dimension</th>
                  <th className="pb-2 text-primary">list.sort()</th>
                  <th className="pb-2 text-foreground">sorted(iterable)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60 text-foreground">
                <tr>
                  <td className="py-2 font-bold text-muted-foreground">Scope / Target</td>
                  <td className="py-2 text-primary">Lists only (<code className="text-foreground">list.sort</code> method)</td>
                  <td className="py-2">Any iterable (lists, tuples, sets, dicts, generators)</td>
                </tr>
                <tr>
                  <td className="py-2 font-bold text-muted-foreground">Return Value</td>
                  <td className="py-2 text-amber-600 dark:text-amber-400 font-bold">None (mutates in place)</td>
                  <td className="py-2 text-emerald-600 dark:text-emerald-400 font-bold">Brand-new sorted list</td>
                </tr>
                <tr>
                  <td className="py-2 font-bold text-muted-foreground">Original Data</td>
                  <td className="py-2 text-rose-600 dark:text-rose-400">Permanently reordered</td>
                  <td className="py-2 text-emerald-600 dark:text-emerald-400">Preserved completely untouched</td>
                </tr>
                <tr>
                  <td className="py-2 font-bold text-muted-foreground">Memory Overhead</td>
                  <td className="py-2 text-emerald-600 dark:text-emerald-400">Minimal (in-place pointer swaps)</td>
                  <td className="py-2 text-amber-600 dark:text-amber-400">O(n) new list container allocation</td>
                </tr>
                <tr>
                  <td className="py-2 font-bold text-muted-foreground">Primary Use Case</td>
                  <td className="py-2 text-primary">Large mutable datasets owned exclusively by caller</td>
                  <td className="py-2">Immutable collections, pipelines, streaming iterators</td>
                </tr>
              </tbody>
            </table>
          )}

          {matrixTab === "linear-binary" && (
            <table className="w-full text-left font-mono text-xs">
              <thead>
                <tr className="border-b border-border/80 text-muted-foreground">
                  <th className="pb-2">Search Pattern</th>
                  <th className="pb-2">Time Complexity</th>
                  <th className="pb-2">Precondition</th>
                  <th className="pb-2">Behavior on Missing Item</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60 text-foreground">
                <tr>
                  <td className="py-2 font-bold text-amber-600 dark:text-amber-400">Linear Search (`in` / `.index()`)</td>
                  <td className="py-2 text-amber-600 dark:text-amber-400">O(n) Linear</td>
                  <td className="py-2">None (works on unsorted lists)</td>
                  <td className="py-2 text-muted-foreground">`in` returns False; `.index()` raises ValueError</td>
                </tr>
                <tr>
                  <td className="py-2 font-bold text-emerald-600 dark:text-emerald-400">Binary Search (`bisect.bisect_left`)</td>
                  <td className="py-2 text-emerald-600 dark:text-emerald-400">O(log n) Logarithmic</td>
                  <td className="py-2 text-rose-600 dark:text-rose-400 font-bold">List MUST be pre-sorted!</td>
                  <td className="py-2 text-muted-foreground">Returns valid insertion boundary index</td>
                </tr>
              </tbody>
            </table>
          )}

          {matrixTab === "single-composite" && (
            <table className="w-full text-left font-mono text-xs">
              <thead>
                <tr className="border-b border-border/80 text-muted-foreground">
                  <th className="pb-2">Key Style</th>
                  <th className="pb-2">Syntax Example</th>
                  <th className="pb-2">Multi-Tier Logic</th>
                  <th className="pb-2">Direction Inversion</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60 text-foreground">
                <tr>
                  <td className="py-2 font-bold text-muted-foreground">Single Attribute</td>
                  <td className="py-2 font-mono">key=len or key=str.lower</td>
                  <td className="py-2 text-muted-foreground">Single metric; ties maintain input order</td>
                  <td className="py-2 font-mono">reverse=True flips entire result</td>
                </tr>
                <tr>
                  <td className="py-2 font-bold text-primary">Composite Tuple</td>
                  <td className="py-2 font-mono text-primary">key=lambda x: (x.dept, -x.salary)</td>
                  <td className="py-2 text-emerald-600 dark:text-emerald-400">Lexicographical evaluation across infinite tiers</td>
                  <td className="py-2 font-mono">Negate numbers (-score) for mixed directions</td>
                </tr>
              </tbody>
            </table>
          )}

          {matrixTab === "shallow-deep" && (
            <table className="w-full text-left font-mono text-xs">
              <thead>
                <tr className="border-b border-border/80 text-muted-foreground">
                  <th className="pb-2">Technique</th>
                  <th className="pb-2">Syntax</th>
                  <th className="pb-2">Outer List Header</th>
                  <th className="pb-2">Child Objects</th>
                  <th className="pb-2">Circular References</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60 text-foreground">
                <tr>
                  <td className="py-2 font-bold text-amber-600 dark:text-amber-400">Shallow Copy</td>
                  <td className="py-2 font-semibold">a.copy() / list(a) / a[:]</td>
                  <td className="py-2 text-emerald-600 dark:text-emerald-400">New PyListObject allocated</td>
                  <td className="py-2 text-amber-600 dark:text-amber-400">Pointers shared with original</td>
                  <td className="py-2 text-muted-foreground">N/A (flat pointer copy)</td>
                </tr>
                <tr>
                  <td className="py-2 font-bold text-emerald-600 dark:text-emerald-400">Deep Copy</td>
                  <td className="py-2 font-semibold">copy.deepcopy(a)</td>
                  <td className="py-2 text-emerald-600 dark:text-emerald-400">New PyListObject allocated</td>
                  <td className="py-2 text-emerald-600 dark:text-emerald-400">Recursively duplicated down to leaves</td>
                  <td className="py-2 text-emerald-600 dark:text-emerald-400">Handled via internal memoization table</td>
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
            05 / Syntax Sandbox & Algorithm Snippets
          </h2>
        </div>

        <p className="text-sm leading-relaxed text-muted-foreground">
          Explore 12 essential Python sorting, searching, and memory cloning patterns.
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
            06 / Tiered Walkthrough Examples: Production Algorithms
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
            07 / Anti-Patterns & Algorithmic Pitfalls
          </h2>
        </div>

        <p className="text-sm leading-relaxed text-muted-foreground">
          Avoid these 6 classic bugs: NoneType reassignments, shallow copy leakages, Python 3 type comparison crashes, and unsorted binary search anomalies.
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
          Examine how financial exchanges, Kubernetes schedulers, search engines, and hospital triage systems execute multi-tier sequence ordering.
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
                High-Volume Streaming Architecture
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
                Algorithmic Playlist Ranking Pattern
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
          Step-by-step programming tasks to master case-insensitive sorting, multi-tier employee ranking, and logarithmic binary search.
        </p>

        <RevealNotice message={secrets.noticeFor(labsPath)} />
        <div className="space-y-6">
          {guidedExercises.map((ex: any, idx: number) => {
            const labExpected = secrets.get<string>(`${labsPath}.${idx}.expected_output`);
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
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-bold text-amber-600 dark:text-amber-400 uppercase">
                      Hints & Guardrails
                    </span>
                    <button
                      onClick={() => toggleHints(idx)}
                      className={`rounded-md border border-border/80 bg-bg-subtle px-2 py-0.5 font-mono text-xs font-semibold text-foreground hover:bg-border/60 ${focusRing}`}
                    >
                      {revealedHints[idx] ? "Hide Hints" : `Show Hints (${ex.hintCount})`}
                    </button>
                  </div>
                  {revealedHints[idx] && (
                    <ul className="list-disc pl-4 text-xs text-muted-foreground space-y-0.5">
                      {(secrets.get<string[]>(`${labsPath}.${idx}.hints`) ?? []).map((hint: string, hIdx: number) => (
                        <li key={hIdx}>{renderCodePills(hint)}</li>
                      ))}
                    </ul>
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
                    {secrets.get<string>(`${labsPath}.${idx}.solution`)}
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
          Validate your mastery of Timsort stability, in-place return values, composite tuple keys, bisect boundaries, and shallow vs deep cloning.
        </p>

        <RevealNotice message={secrets.noticeFor(quizPath)} />
        <div className="space-y-6">
          {additionalQuizzes.map((q: any, idx: number) => {
            const isAnswered = quizAnswers[q.id] !== undefined;
            const isSubmitted = quizSubmitted[q.id];
            const selectedIdx = quizAnswers[q.id];
            const isCorrect = selectedIdx === secrets.get<number>(`${quizPath}.${idx}.answer`);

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
                      if (optIdx === secrets.get<number>(`${quizPath}.${idx}.answer`)) {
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
                      <p className="text-xs text-muted-foreground">{secrets.get<string>(`${quizPath}.${idx}.explain`)}</p>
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
                q: "CPython Timsort implementation galloping mode minrun",
                why: "Study Tim Peters' original C implementation comments in objects/listobject.c.",
              },
              {
                q: "Python Schwartzian transform key function caching",
                why: "Understand how Python 3 decorates and sorts items with O(1) key evaluation.",
              },
              {
                q: "bisect bisect_left vs bisect_right binary search Python",
                why: "Visual diagrams of lower vs upper bound insertion positions in sorted sequences.",
              },
              {
                q: "Python sorting stability why stable sorting matters in databases",
                why: "Analyze why preserving secondary ordering is crucial in multi-pass report tables.",
              },
              {
                q: "copy.deepcopy memo table cycle detection Python",
                why: "Learn how deepcopy handles self-referential graph cycles without stack overflows.",
              },
              {
                q: "Python tuple comparison lexicographical order tie breaking",
                why: "Explore how composite tuples simplify multi-criterion ordering logic in Python.",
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
            Standard Library Algorithm Reference Cards
          </h3>
          <div className="grid gap-3 sm:grid-cols-3">
            {[
              {
                name: "list.sort(*, key=..., reverse=...)",
                syntax: "lst.sort(key=lambda x: (x.a, -x.b))",
                desc: "In-place Timsort rearranging internal pointers. Returns None. O(n log n) worst, O(n) best.",
              },
              {
                name: "sorted(iterable, *, key=..., reverse=...)",
                syntax: "new_lst = sorted(iterable, key=len)",
                desc: "Pure functional sorting. Accepts any iterable, constructs and returns a new sorted list.",
              },
              {
                name: "bisect.bisect_left(a, x)",
                syntax: "idx = bisect.bisect_left(sorted_list, target)",
                desc: "Logarithmic O(log n) binary search locating left insertion boundary on pre-sorted list.",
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
          href="/lesson/lists"
          className={`inline-flex items-center gap-1.5 rounded-lg border border-border/80 bg-card px-4 py-2 font-mono text-xs font-semibold text-foreground hover:bg-bg-subtle ${focusRing}`}
        >
          <ChevronLeft className="h-4 w-4" />
          <span>Previous: Lists & Indexing Operations</span>
        </Link>
        <Link
          href="/lesson/tuples"
          className={`inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 font-mono text-xs font-semibold text-primary-foreground hover:bg-primary/90 ${focusRing}`}
        >
          <span>Next: Tuples & Sequence Unpacking</span>
          <ArrowRight className="h-4 w-4" />
        </Link>
      </footer>
    </div>
  );
}
