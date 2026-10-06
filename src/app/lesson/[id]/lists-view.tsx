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
import lessonData from "@/content/lessons-public/lists.json";
import { parseTierHeading } from "@/lib/level-tiers";
import { useLessonSecrets } from "./use-lesson-secrets";
import { renderCodePills, focusRing, RevealNotice } from "./shared";

const NAV_ITEMS = [
  { id: "foundations", label: "01 / Foundations" },
  { id: "syntax-anatomy", label: "02 / Syntax Anatomy" },
  { id: "execution-architecture", label: "03 / Memory Engine" },
  { id: "comparison-matrix", label: "04 / Sequence Matrix" },
  { id: "syntax-reference", label: "05 / Syntax Sandbox" },
  { id: "walkthroughs", label: "06 / Walkthroughs" },
  { id: "anti-patterns", label: "07 / Anti-Patterns" },
  { id: "real-world", label: "08 / Real-World Systems" },
  { id: "case-study", label: "09 / Netflix Case Study" },
  { id: "guided-exercises", label: "10 / Guided Labs" },
  { id: "practice-tasks", label: "11 / Practice Tasks" },
  { id: "takeaways-glossary", label: "12 / Key Takeaways" },
  { id: "quiz-booster", label: "13 / Quiz Booster" },
  { id: "faq-reference", label: "14 / Study Guide" },
];

export function ListsView({ lesson, signedIn = false }: { lesson: LessonSummary; signedIn?: boolean }) {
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
  const [matrixTab, setMatrixTab] = useState<"list-array" | "copy-aliasing" | "append-extend" | "pop-deque">("list-array");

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
            LESSON 01 OF 06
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
          Lists & Indexing Operations
        </h1>

        <p className="text-base leading-relaxed text-muted-foreground sm:text-lg">
          Master Python&apos;s dynamic arrays under the hood: contiguous 64-bit pointer blocks, amortized O(1) over-allocation, zero-based and negative indexing, sequence slicing, and memory aliasing defense.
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
            01 / Concept Foundations: Dynamic Arrays & Pointer Memory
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
                Mental Model: The Dynamic Address Ledger
              </h3>
              <p className="text-sm leading-relaxed text-muted-foreground">
                Imagine an address ledger where each row holds a postal delivery slip. The ledger itself does not hold the actual heavy parcels; it holds ordered, 8-byte slip addresses pointing to where the parcels are stored across the warehouse. When you insert or remove an address slip, the items themselves never move in memory—only the address slips are shifted.
              </p>
            </div>
          </div>
        </div>

        <div className="grid gap-6 md:grid-cols-2">
          <div className="space-y-4 text-sm leading-relaxed text-muted-foreground">
            <p>
              In Python, a <strong className="text-foreground font-semibold">list</strong> is an ordered, mutable sequence of arbitrary object references. Unlike static primitive arrays in C or Java—which require a fixed capacity and homogeneous data types—Python lists can dynamically grow or shrink at runtime and hold any mix of data types: integers, strings, floats, booleans, and nested collections.
            </p>
            <p>
              Under CPython, a list is represented by the C struct <code className="text-xs font-semibold bg-bg-subtle px-1 py-0.5 rounded text-foreground">PyListObject</code>:
            </p>
            <ul className="list-disc space-y-1 pl-5">
              <li>
                <strong className="text-foreground">ob_refcnt & ob_type:</strong> Standard PyObject header tracking reference count and Python type metadata.
              </li>
              <li>
                <strong className="text-foreground">ob_size:</strong> Current logical item count accessible in O(1) time via <code className="text-xs font-semibold bg-bg-subtle px-1 py-0.5 rounded text-foreground">len(lst)</code>.
              </li>
              <li>
                <strong className="text-foreground">ob_item:</strong> Double pointer (<code className="text-xs font-mono text-foreground">PyObject**</code>) addressing a contiguous memory block of 64-bit pointers.
              </li>
              <li>
                <strong className="text-foreground">allocated:</strong> Total physical capacity currently reserved in memory.
              </li>
            </ul>
          </div>

          <div className="space-y-4 rounded-xl border border-border/80 bg-card p-5 shadow-xs">
            <h4 className="text-sm font-bold uppercase tracking-wider text-primary">
              Algorithmic Time Complexities
            </h4>
            <div className="overflow-x-auto">
              <table className="w-full text-left font-mono text-xs">
                <thead>
                  <tr className="border-b border-border/80 text-muted-foreground">
                    <th className="pb-2">Operation</th>
                    <th className="pb-2">CPython Time</th>
                    <th className="pb-2">Memory Impact</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60 text-foreground">
                  <tr>
                    <td className="py-1.5 font-semibold text-primary">lst[i] / lst[i] = x</td>
                    <td className="py-1.5 text-emerald-600 dark:text-emerald-400">O(1)</td>
                    <td className="py-1.5 text-muted-foreground">Direct pointer dereference</td>
                  </tr>
                  <tr>
                    <td className="py-1.5 font-semibold text-primary">lst.append(x)</td>
                    <td className="py-1.5 text-emerald-600 dark:text-emerald-400">Amortized O(1)</td>
                    <td className="py-1.5 text-muted-foreground">Over-allocated growth formula</td>
                  </tr>
                  <tr>
                    <td className="py-1.5 font-semibold text-primary">lst.pop()</td>
                    <td className="py-1.5 text-emerald-600 dark:text-emerald-400">O(1)</td>
                    <td className="py-1.5 text-muted-foreground">Decrements ob_size</td>
                  </tr>
                  <tr>
                    <td className="py-1.5 font-semibold text-amber-600 dark:text-amber-400">lst.pop(0) / del lst[0]</td>
                    <td className="py-1.5 text-amber-600 dark:text-amber-400">O(n)</td>
                    <td className="py-1.5 text-muted-foreground">Shifts trailing N-1 pointers via memmove</td>
                  </tr>
                  <tr>
                    <td className="py-1.5 font-semibold text-amber-600 dark:text-amber-400">lst.insert(0, x)</td>
                    <td className="py-1.5 text-amber-600 dark:text-amber-400">O(n)</td>
                    <td className="py-1.5 text-muted-foreground">Shifts all N pointers rightward</td>
                  </tr>
                  <tr>
                    <td className="py-1.5 font-semibold text-primary">x in lst / lst.index(x)</td>
                    <td className="py-1.5 text-amber-600 dark:text-amber-400">O(n)</td>
                    <td className="py-1.5 text-muted-foreground">Linear pointer scan</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Side-by-side Code Comparison */}
        <div className="mt-4 space-y-2">
          <h4 className="text-sm font-semibold text-foreground">
            Architecture Comparison: Fixed Homogeneous Array vs. Python Dynamic Pointer List
          </h4>
          <div className="grid gap-4 md:grid-cols-2">
            <div className="rounded-lg border border-border/80 bg-card p-3 shadow-2xs">
              <span className="font-mono text-xs font-semibold text-muted-foreground">
                C-Style Fixed Primitive Array (Homogeneous, Inlined)
              </span>
              <pre className="mt-2 overflow-x-auto rounded bg-bg-subtle p-3 font-mono text-xs text-foreground">
{`// C: Contiguous inline integers (fixed 16 bytes total)
int numbers[4] = {10, 20, 30, 40};
// Indexing: address = base + (index * sizeof(int))
// Cannot append; resizing requires malloc() + memcpy()`}
              </pre>
            </div>
            <div className="rounded-lg border border-primary/30 bg-primary/5 p-3 shadow-2xs">
              <span className="font-mono text-xs font-semibold text-primary">
                Python Dynamic List (Heterogeneous, 64-bit Pointer Array)
              </span>
              <pre className="mt-2 overflow-x-auto rounded bg-bg-subtle p-3 font-mono text-xs text-foreground">
{`# Python: PyListObject containing contiguous PyObject* pointers
items = [10, "hello", 3.14, True]
# Indexing: *(ob_item + i) -> dereferences heap PyObject
items.append(99) # Amortized O(1) over-allocation dynamic resize`}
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
            02 / Syntax Anatomy: Slice Assignment & In-Place Mutation
          </h2>
        </div>

        <p className="text-sm leading-relaxed text-muted-foreground">
          Click any component of the slice assignment statement below to inspect how Python modifies sequences in-place without generating a new container.
        </p>

        {/* Interactive Code Anatomy Banner */}
        <div className="rounded-xl border border-border/80 bg-card p-6 shadow-xs space-y-4">
          <div className="flex flex-wrap items-center justify-center gap-2 font-mono text-base sm:text-lg">
            {[
              { id: 0, text: "cart", label: "Target List Variable" },
              { id: 1, text: "[1:4]", label: "Slice Range [start:stop]" },
              { id: 2, text: "=", label: "In-Place Assignment Operator" },
              { id: 3, text: "[new_item.copy()]", label: "Replacement Iterable" },
              { id: 4, text: "; len(cart)", label: "Dynamic Sequence Resizing" },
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
                <span className="font-mono text-xs font-semibold uppercase text-primary">Token 1: Target List Reference (`cart`)</span>
                <p className="text-xs text-muted-foreground">
                  The identifier pointing to an existing <code className="text-foreground">PyListObject</code> on the heap. Because this is slice assignment (<code className="text-foreground">cart[1:4] = ...</code>), no new list object is created; mutations occur directly on the target&apos;s internal pointer array.
                </p>
              </div>
            )}
            {selectedToken === 1 && (
              <div className="space-y-1">
                <span className="font-mono text-xs font-semibold uppercase text-primary">Token 2: Slice Range (`[1:4]`)</span>
                <p className="text-xs text-muted-foreground">
                  Specifies the sequence window to be replaced. Index 1 is inclusive, index 4 is exclusive (slots 1, 2, 3). If the incoming replacement has a different length, Python automatically shifts trailing pointers left or right to accommodate the new size.
                </p>
              </div>
            )}
            {selectedToken === 2 && (
              <div className="space-y-1">
                <span className="font-mono text-xs font-semibold uppercase text-primary">Token 3: In-Place Assignment Operator (`=`)</span>
                <p className="text-xs text-muted-foreground">
                  When assigned to a slice target rather than a bare variable name, the assignment operator performs an in-place sequence replacement rather than re-binding the variable name to a new object.
                </p>
              </div>
            )}
            {selectedToken === 3 && (
              <div className="space-y-1">
                <span className="font-mono text-xs font-semibold uppercase text-primary">Token 4: Replacement Iterable (`[new_item.copy()]`)</span>
                <p className="text-xs text-muted-foreground">
                  Must be an iterable collection. Its items replace the sliced segment. Notice the defensive <code className="text-foreground">.copy()</code> invocation to prevent reference aliasing across mutable child items.
                </p>
              </div>
            )}
            {selectedToken === 4 && (
              <div className="space-y-1">
                <span className="font-mono text-xs font-semibold uppercase text-primary">Token 5: Dynamic Sequence Resizing</span>
                <p className="text-xs text-muted-foreground">
                  Replacing 3 elements with 1 element decreases the list&apos;s <code className="text-foreground">ob_size</code> by 2. CPython updates <code className="text-foreground">ob_size</code> and shifts trailing pointers leftward in memory using a fast C <code className="text-foreground">memmove</code> operation.
                </p>
              </div>
            )}
            {selectedToken === null && (
              <p className="text-xs italic text-muted-foreground text-center pt-2">
                Click any syntax token above to inspect CPython memory mechanics and in-place replacement behavior.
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
            03 / Execution Architecture: CPython Dynamic Over-Allocation Engine
          </h2>
        </div>

        <p className="text-sm leading-relaxed text-muted-foreground">
          How does <code className="font-mono text-xs font-semibold text-foreground">lst.append()</code> achieve amortized O(1) performance? Step through CPython&apos;s exponential dynamic memory growth sequence.
        </p>

        {/* Stepper Component */}
        <div className="rounded-xl border border-border/80 bg-card p-5 shadow-xs space-y-5">
          <div className="grid grid-cols-4 gap-2">
            {[
              { step: 0, title: "1. Empty List", badge: "Allocated: 0" },
              { step: 1, title: "2. First Append", badge: "Allocated: 4" },
              { step: 2, title: "3. Limit Exceeded", badge: "Allocated: 8" },
              { step: 3, title: "4. Scale Growth", badge: "Allocated: 16" },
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
                <span className="font-bold text-primary uppercase">Stage 1: Initialization (`lst = []`)</span>
                <p className="text-muted-foreground">
                  Logical size is 0 (<code className="text-foreground">ob_size = 0</code>), and physical capacity is 0 (<code className="text-foreground">allocated = 0</code>). The pointer <code className="text-foreground">ob_item</code> is NULL. No heap memory is reserved yet for pointer elements.
                </p>
                <pre className="rounded bg-card p-3 text-foreground border border-border/70 overflow-x-auto">
{`PyListObject (lst):
  ob_refcnt: 1
  ob_size:   0  (len = 0)
  allocated: 0  (capacity = 0)
  ob_item:   NULL`}
                </pre>
              </div>
            )}
            {activeStep === 1 && (
              <div className="space-y-2">
                <span className="font-bold text-primary uppercase">Stage 2: First Append (`lst.append(10)`)</span>
                <p className="text-muted-foreground">
                  CPython evaluates its over-allocation growth formula: <code className="text-foreground">new_allocated = new_size + (new_size &gt;&gt; 3) + (new_size &lt; 9 ? 3 : 6)</code>. For size 1, this allocates 4 slots (32 bytes on 64-bit systems).
                </p>
                <pre className="rounded bg-card p-3 text-foreground border border-border/70 overflow-x-auto">
{`PyListObject (lst):
  ob_size:   1
  allocated: 4  [ Slot 0: -> 10 ] [ Slot 1: None ] [ Slot 2: None ] [ Slot 3: None ]
Slots 1, 2, and 3 are reserved for future appends without memory reallocations!`}
                </pre>
              </div>
            )}
            {activeStep === 2 && (
              <div className="space-y-2">
                <span className="font-bold text-primary uppercase">Stage 3: Boundary Crossed (`lst.append(50)`)</span>
                <p className="text-muted-foreground">
                  When the 5th item arrives, <code className="text-foreground">ob_size (4) == allocated (4)</code>. The buffer is full! CPython calls C <code className="text-foreground">realloc()</code> to expand the pointer buffer to 8 slots. Existing pointers are retained in place or copied to a larger contiguous memory segment.
                </p>
                <pre className="rounded bg-card p-3 text-foreground border border-border/70 overflow-x-auto">
{`Realloc Sequence: 0 -> 4 -> 8 -> 16 -> 24 -> 32 -> 40 -> 52 -> 64 -> 76 -> ...
PyListObject now has 8 allocated 64-bit slots:
  ob_size:   5
  allocated: 8  [P0, P1, P2, P3, P4] + [3 Unused Slots]`}
                </pre>
              </div>
            )}
            {activeStep === 3 && (
              <div className="space-y-2">
                <span className="font-bold text-primary uppercase">Stage 4: Exponential Scaling & Amortized O(1) Proof</span>
                <p className="text-muted-foreground">
                  Because reallocations occur exponentially less frequently as the list expands, the cost of copying memory is spread over thousands of appends. Across N appends, the total reallocation operations sum to O(N), guaranteeing an amortized cost of O(1) per append.
                </p>
                <pre className="rounded bg-card p-3 text-foreground border border-border/70 overflow-x-auto">
{`Append Cost:
  Standard append:  O(1) (simply writes pointer to unused slot)
  Resize append:    O(n) (occurs rarely: ~12.5% expansion headroom)
  Amortized Average: O(1) (consistent high-throughput performance)`}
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
            { id: "list-array", label: "List vs. Array" },
            { id: "copy-aliasing", label: "Alias vs. Shallow vs. Deep Copy" },
            { id: "append-extend", label: "append() vs. extend()" },
            { id: "pop-deque", label: "pop(0) vs. deque.popleft()" },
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
          {matrixTab === "list-array" && (
            <table className="w-full text-left font-mono text-xs">
              <thead>
                <tr className="border-b border-border/80 text-muted-foreground">
                  <th className="pb-2">Dimension</th>
                  <th className="pb-2 text-primary">Python List</th>
                  <th className="pb-2 text-foreground">C / NumPy Array</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60 text-foreground">
                <tr>
                  <td className="py-2 font-bold text-muted-foreground">Element Types</td>
                  <td className="py-2 text-primary">Heterogeneous (any Python objects)</td>
                  <td className="py-2">Strictly homogeneous (int32, float64, etc.)</td>
                </tr>
                <tr>
                  <td className="py-2 font-bold text-muted-foreground">Memory Layout</td>
                  <td className="py-2 text-primary">Contiguous array of 64-bit pointers</td>
                  <td className="py-2">Contiguous raw binary bytes inline</td>
                </tr>
                <tr>
                  <td className="py-2 font-bold text-muted-foreground">Resizing</td>
                  <td className="py-2 text-primary">Dynamic, amortized O(1) append</td>
                  <td className="py-2">Fixed capacity (reallocation creates copy)</td>
                </tr>
                <tr>
                  <td className="py-2 font-bold text-muted-foreground">Cache Locality</td>
                  <td className="py-2 text-amber-600 dark:text-amber-400">Pointer chasing can miss L1/L2 data cache</td>
                  <td className="py-2 text-emerald-600 dark:text-emerald-400">Maximum SIMD & CPU cache prefetch efficiency</td>
                </tr>
                <tr>
                  <td className="py-2 font-bold text-muted-foreground">Best For</td>
                  <td className="py-2 text-primary">General app state, queues, stacks, JSON models</td>
                  <td className="py-2">High-throughput numerical matrix mathematics</td>
                </tr>
              </tbody>
            </table>
          )}

          {matrixTab === "copy-aliasing" && (
            <table className="w-full text-left font-mono text-xs">
              <thead>
                <tr className="border-b border-border/80 text-muted-foreground">
                  <th className="pb-2">Technique</th>
                  <th className="pb-2">Syntax</th>
                  <th className="pb-2">Outer List Object</th>
                  <th className="pb-2">Nested Objects</th>
                  <th className="pb-2">Isolation Level</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60 text-foreground">
                <tr>
                  <td className="py-2 font-bold text-rose-600 dark:text-rose-400">Reference Alias</td>
                  <td className="py-2 font-semibold">b = a</td>
                  <td className="py-2 text-rose-600 dark:text-rose-400">Identical (`a is b`)</td>
                  <td className="py-2 text-rose-600 dark:text-rose-400">Shared pointers</td>
                  <td className="py-2 text-rose-600 dark:text-rose-400">Zero isolation (mutations mirror)</td>
                </tr>
                <tr>
                  <td className="py-2 font-bold text-amber-600 dark:text-amber-400">Shallow Copy</td>
                  <td className="py-2 font-semibold">b = a.copy() or a[:]</td>
                  <td className="py-2 text-emerald-600 dark:text-emerald-400">New PyListObject</td>
                  <td className="py-2 text-amber-600 dark:text-amber-400">Shared child pointers</td>
                  <td className="py-2 text-amber-600 dark:text-amber-400">Outer isolated; nested shared</td>
                </tr>
                <tr>
                  <td className="py-2 font-bold text-emerald-600 dark:text-emerald-400">Deep Copy</td>
                  <td className="py-2 font-semibold">copy.deepcopy(a)</td>
                  <td className="py-2 text-emerald-600 dark:text-emerald-400">New PyListObject</td>
                  <td className="py-2 text-emerald-600 dark:text-emerald-400">Recursively duplicated</td>
                  <td className="py-2 text-emerald-600 dark:text-emerald-400">Complete 100% memory isolation</td>
                </tr>
              </tbody>
            </table>
          )}

          {matrixTab === "append-extend" && (
            <table className="w-full text-left font-mono text-xs">
              <thead>
                <tr className="border-b border-border/80 text-muted-foreground">
                  <th className="pb-2">Method</th>
                  <th className="pb-2">Argument</th>
                  <th className="pb-2">Action</th>
                  <th className="pb-2">Result on [1, 2] with [3, 4]</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60 text-foreground">
                <tr>
                  <td className="py-2 font-bold text-primary">lst.append(x)</td>
                  <td className="py-2">Any single object x</td>
                  <td className="py-2">Appends x as a single element at index len</td>
                  <td className="py-2 text-amber-600 dark:text-amber-400">[1, 2, [3, 4]] (nested list)</td>
                </tr>
                <tr>
                  <td className="py-2 font-bold text-emerald-600 dark:text-emerald-400">lst.extend(iterable)</td>
                  <td className="py-2">Any iterable (list, tuple, set)</td>
                  <td className="py-2">Iterates and appends each element individually</td>
                  <td className="py-2 text-emerald-600 dark:text-emerald-400">[1, 2, 3, 4] (flattened)</td>
                </tr>
              </tbody>
            </table>
          )}

          {matrixTab === "pop-deque" && (
            <table className="w-full text-left font-mono text-xs">
              <thead>
                <tr className="border-b border-border/80 text-muted-foreground">
                  <th className="pb-2">Container & Method</th>
                  <th className="pb-2">Time Complexity</th>
                  <th className="pb-2">Internal Mechanism</th>
                  <th className="pb-2">Recommended Domain</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60 text-foreground">
                <tr>
                  <td className="py-2 font-bold text-amber-600 dark:text-amber-400">list.pop(0)</td>
                  <td className="py-2 text-amber-600 dark:text-amber-400">O(n) Linear</td>
                  <td className="py-2">Shifts all remaining N-1 pointers leftward</td>
                  <td className="py-2">Small lists (&lt; 100 items) or rare front evictions</td>
                </tr>
                <tr>
                  <td className="py-2 font-bold text-emerald-600 dark:text-emerald-400">collections.deque.popleft()</td>
                  <td className="py-2 text-emerald-600 dark:text-emerald-400">O(1) Constant</td>
                  <td className="py-2">Doubly-linked block buffer; moves block pointer</td>
                  <td className="py-2">High-throughput FIFO queues, breadth-first search</td>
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
          Explore the 12 essential Python list manipulation patterns. Copy or run any snippet directly in the playground.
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
            06 / Tiered Walkthrough Examples: Enterprise Production Logic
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
            07 / Anti-Patterns & Memory Pitfalls
          </h2>
        </div>

        <p className="text-sm leading-relaxed text-muted-foreground">
          Careless sequence manipulation is a leading source of insidious shared-state bugs and accidental O(n²) bottlenecks. Study these 6 battle-tested anti-patterns.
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
          See how leading technology organizations leverage Python list mechanics in distributed web proxies, ML pipelines, cloud runners, and core banking engines.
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
                High-Concurrency Architecture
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
                Shelf Generation & Viewport Slicing Pattern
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
          Step-by-step programming tasks to cement list slicing, front eviction, and 2D matrix transformations.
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
          Validate your understanding of pointer aliasing, slice stepping, dynamic resizing, and in-place sorting return values.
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
                  {/* Handle HTML tags like <pre> safely */}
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
                q: "CPython listobject.c list_resize over-allocation formula",
                why: "Inspect official CPython source code implementing dynamic exponential array growth.",
              },
              {
                q: "Python shallow copy vs deepcopy memory pointer layout",
                why: "Diagrams illustrating reference sharing vs recursive object cloning in memory.",
              },
              {
                q: "Python slice assignment memmove pointer relocation",
                why: "Understand how slice assignments resize lists in-place without memory leaks.",
              },
              {
                q: "collections.deque vs list time complexity benchmark Python",
                why: "Empirical latency graphs showing O(1) deque evictions vs O(n) list.pop(0).",
              },
              {
                q: "Python list pointer cache locality L1 L2 cache misses",
                why: "Hardware performance analysis comparing contiguous pointers to SIMD NumPy arrays.",
              },
              {
                q: "Why list.sort() returns None in Python Guido design history",
                why: "Read Python's design philosophy on in-place mutators versus pure functions.",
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
                name: "list.copy()",
                syntax: "b = a.copy()",
                desc: "Returns a brand-new PyListObject containing identical object references. Equivalent to a[:].",
              },
              {
                name: "list.append(x)",
                syntax: "lst.append(x)",
                desc: "Amortized O(1) pointer append to the end. Expands capacity using over-allocation formula.",
              },
              {
                name: "list.pop([idx])",
                syntax: "item = lst.pop([idx])",
                desc: "Removes and returns item at index. Default is -1 (O(1)). Index 0 shifts all pointers (O(n)).",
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
          href="/lesson/while-break-continue"
          className={`inline-flex items-center gap-1.5 rounded-lg border border-border/80 bg-card px-4 py-2 font-mono text-xs font-semibold text-foreground hover:bg-bg-subtle ${focusRing}`}
        >
          <ChevronLeft className="h-4 w-4" />
          <span>Previous: while, break & continue</span>
        </Link>
        <Link
          href="/lesson/list-algorithms"
          className={`inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 font-mono text-xs font-semibold text-primary-foreground hover:bg-primary/90 ${focusRing}`}
        >
          <span>Next: List Algorithms & Memory Models</span>
          <ArrowRight className="h-4 w-4" />
        </Link>
      </footer>
    </div>
  );
}
