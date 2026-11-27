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
  Hash,
  Filter,
} from "lucide-react";
import { CodeCard } from "@/components/code";
import type { LessonSummary } from "@/lib/assessment-contract";
import lessonData from "@/content/lessons-public/sets.json";
import { parseTierHeading } from "@/lib/level-tiers";
import { useLessonSecrets } from "./use-lesson-secrets";
import { focusRing, RevealNotice } from "./shared";

const NAV_ITEMS = [
  { id: "foundations", label: "01 / Foundations" },
  { id: "syntax-anatomy", label: "02 / Syntax Anatomy" },
  { id: "execution-architecture", label: "03 / Open-Address Engine" },
  { id: "comparison-matrix", label: "04 / Syntax Matrix" },
  { id: "syntax-reference", label: "05 / Syntax Sandbox" },
  { id: "walkthroughs", label: "06 / Walkthroughs" },
  { id: "anti-patterns", label: "07 / Anti-Patterns" },
  { id: "real-world", label: "08 / Production Systems" },
  { id: "case-study", label: "09 / RBAC Engine" },
  { id: "guided-exercises", label: "10 / Guided Labs" },
  { id: "practice-tasks", label: "11 / Practice Tasks" },
  { id: "takeaways-glossary", label: "12 / Key Takeaways" },
  { id: "quiz-booster", label: "13 / Quiz Booster" },
  { id: "faq-reference", label: "14 / Study Guide" },
];

export function SetsView({ lesson, signedIn = false }: { lesson: LessonSummary; signedIn?: boolean }) {
  const secrets = useLessonSecrets(lesson.id, signedIn);
  const enriched = (lessonData as any).enriched_content || {};
  const workedExamples = enriched.worked_examples || (lessonData as any).worked_examples || (lessonData as any).code_examples || [];
  const pitfalls = (lessonData as any).common_pitfalls || enriched.common_pitfalls || [];
  const realWorld = (lessonData as any).real_world_examples || (lessonData as any).real_world_applications || [];
  const guidedExercises = (lessonData as any).practice_exercises || enriched.exercises || [];
  const additionalQuizzes = (lessonData as any).interactive_quiz || enriched.quiz_questions || [];
  // Secret paths mirror the arrays rendered above.
  const labsPath = (lessonData as any).practice_exercises ? "practice_exercises" : "enriched_content.exercises";
  const quizPath = (lessonData as any).interactive_quiz ? "interactive_quiz" : "enriched_content.quiz_questions";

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

  // Syntax sandbox tab state
  const [syntaxTab, setSyntaxTab] = useState<"creation" | "mutation" | "algebra" | "relations" | "frozenset">("creation");

  // Solution display state
  const [revealedSolutions, setRevealedSolutions] = useState<Record<string, boolean>>({});
  const toggleSolution = async (id: string, idx: number) => {
    if (!revealedSolutions[id] && !(await secrets.reveal(`${labsPath}.${idx}.solution_code`, `${labsPath}.${idx}.tests`))) return;
    setRevealedSolutions((prev) => ({ ...prev, [id]: !prev[id] }));
  };
  const [revealedHints, setRevealedHints] = useState<Record<string, boolean>>({});
  const toggleHint = async (id: string, idx: number) => {
    if (!revealedHints[id] && !(await secrets.reveal(`${labsPath}.${idx}.hint`))) return;
    setRevealedHints((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  // Interactive Quiz State
  const [selectedAnswers, setSelectedAnswers] = useState<Record<string, number>>({});
  const [quizSubmitted, setQuizSubmitted] = useState<Record<string, boolean>>({});

  const handleSelectOption = (qId: string, optIdx: number) => {
    if (quizSubmitted[qId]) return;
    setSelectedAnswers((prev) => ({ ...prev, [qId]: optIdx }));
  };

  const handleCheckQuiz = async (qId: string, qIdx: number) => {
    if (!(await secrets.reveal(`${quizPath}.${qIdx}.answer`, `${quizPath}.${qIdx}.explain`))) return;
    setQuizSubmitted((prev) => ({ ...prev, [qId]: true }));
  };

  const handleResetQuiz = (qId: string) => {
    setSelectedAnswers((prev) => {
      const next = { ...prev };
      delete next[qId];
      return next;
    });
    setQuizSubmitted((prev) => {
      const next = { ...prev };
      delete next[qId];
      return next;
    });
  };

  return (
    <div className="space-y-12 pb-16">
      {/* 1. Header Hero with Stats */}
      <section className="relative overflow-hidden rounded-3xl border border-border/70 bg-gradient-to-br from-card via-card/90 to-teal-500/5 p-6 sm:p-8 lg:p-10 shadow-sm">
        <div className="relative z-10 space-y-6">
          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-teal-500/30 bg-teal-500/10 px-3 py-1 text-xs font-semibold text-teal-600 dark:text-teal-400">
              <Filter className="h-3.5 w-3.5" />
              Module 04 &bull; Lesson 04
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/30 bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
              <Zap className="h-3.5 w-3.5" />
              PySetObject Open-Addressing Hash Engine
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
              <CheckCircle2 className="h-3.5 w-3.5" />
              O(1) Deduplication &amp; Membership
            </span>
          </div>

          <div className="space-y-3">
            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-foreground">
              Set Creation &amp; Deduplication
            </h1>
            <p className="max-w-3xl text-base sm:text-lg text-muted-foreground leading-relaxed">
              Eliminate duplicate data, enforce strict uniqueness, and execute mathematical Venn set operations
              in $O(1)$ constant time. Master CPython&apos;s open-addressed hash tables, tombstone dummy markers,
              Boolean integer collisions, and immutable <code>frozenset</code> primitives.
            </p>
          </div>

          {/* Quick Stats Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-2">
            <div className="rounded-2xl border border-border/60 bg-background/60 p-4 backdrop-blur-sm">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                <Clock className="h-4 w-4 text-primary" />
                Est. Duration
              </div>
              <p className="mt-2 text-2xl font-bold text-foreground">
                {(lessonData as any).estimatedMinutes || lesson.minutes || 20} mins
              </p>
              <p className="text-xs text-muted-foreground mt-0.5">Hash table deep dive</p>
            </div>

            <div className="rounded-2xl border border-border/60 bg-background/60 p-4 backdrop-blur-sm">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-teal-500">
                <Filter className="h-4 w-4" />
                Deduplication
              </div>
              <p className="mt-2 text-2xl font-bold text-foreground">Automatic</p>
              <p className="text-xs text-muted-foreground mt-0.5">Hash + equality identity</p>
            </div>

            <div className="rounded-2xl border border-border/60 bg-background/60 p-4 backdrop-blur-sm">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-emerald-500">
                <Cpu className="h-4 w-4" />
                Lookup Cost
              </div>
              <p className="mt-2 text-2xl font-bold text-foreground">O(1)</p>
              <p className="text-xs text-muted-foreground mt-0.5">Open-address hash lookup</p>
            </div>

            <div className="rounded-2xl border border-border/60 bg-background/60 p-4 backdrop-blur-sm">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-amber-500">
                <ListChecks className="h-4 w-4" />
                Challenges
              </div>
              <p className="mt-2 text-2xl font-bold text-foreground">
                {additionalQuizzes.length || 17} Checks
              </p>
              <p className="text-xs text-muted-foreground mt-0.5">Interactive assessment</p>
            </div>
          </div>

          {/* Learning Objectives */}
          <div className="rounded-2xl border border-border/70 bg-background/40 p-5 mt-4">
            <h2 className="text-sm font-bold uppercase tracking-wider text-foreground flex items-center gap-2 mb-3">
              <Sparkles className="h-4 w-4 text-teal-500" />
              What You Will Master
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              {[
                "Construct sets with curly literals and set(), avoiding the notorious {} empty dict pitfall.",
                "Execute safe element discard() vs remove() and perform O(1) membership checks.",
                "Apply mathematical Venn algebra: Union (|), Intersection (&), Difference (-), and Symmetric Difference (^).",
                "Evaluate set relations with subset (<=), proper subset (<), superset (>=), and isdisjoint().",
                "Analyze CPython's PySetObject open-addressing table, 2/3 load factor resizes, and tombstone dummy markers.",
                "Deploy immutable frozenset keys for set nesting and Role-Based Access Control (RBAC) engines."
              ].map((obj: string, i: number) => (
                <div key={i} className="flex items-start gap-2.5 text-xs sm:text-sm text-muted-foreground">
                  <CheckCircle2 className="h-4 w-4 text-primary shrink-0 mt-0.5" />
                  <span>{obj}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 2. Sticky Sub-Nav with Scrollspy & Chevrons */}
      <div className="sticky top-16 z-30 -mx-4 sm:-mx-6 px-4 sm:px-6 bg-background/90 backdrop-blur-md border-y border-border/60 py-2.5">
        <div className="relative flex items-center max-w-7xl mx-auto">
          <button
            onClick={() => handleNavScroll("left")}
            aria-label="Scroll left"
            className={`hidden sm:flex items-center justify-center p-1.5 rounded-lg border border-border/60 bg-card hover:bg-accent text-muted-foreground hover:text-foreground mr-2 shrink-0 ${focusRing}`}
          >
            <ChevronLeft className="h-4 w-4" />
          </button>

          <div
            ref={navContainerRef}
            className="flex items-center gap-1.5 overflow-x-auto [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden py-0.5 px-0.5 text-xs"
          >
            {NAV_ITEMS.map((item) => {
              const isActive = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => scrollToSection(item.id)}
                  className={`px-3 py-1.5 rounded-full font-medium whitespace-nowrap transition-colors shrink-0 ${focusRing} ${
                    isActive
                      ? "bg-primary text-primary-foreground shadow-sm"
                      : "text-muted-foreground hover:text-foreground hover:bg-accent/60"
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>

          <button
            onClick={() => handleNavScroll("right")}
            aria-label="Scroll right"
            className={`hidden sm:flex items-center justify-center p-1.5 rounded-lg border border-border/60 bg-card hover:bg-accent text-muted-foreground hover:text-foreground ml-2 shrink-0 ${focusRing}`}
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* 3. Section 01: Deep Foundations */}
      <section id="foundations" className="space-y-6 scroll-mt-28">
        <div className="flex items-center gap-2.5 border-b border-border/70 pb-3">
          <Layers className="h-6 w-6 text-primary" />
          <h2 className="text-2xl font-bold tracking-tight text-foreground">
            01 / Deep Architectural Foundations
          </h2>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-4 text-muted-foreground text-sm leading-relaxed">
            <p>
              Think of a Python <strong className="text-foreground">set</strong> as a mathematical Venn diagram
              implemented as an open-addressed hash table without values. While a dictionary maps keys to values,
              a set stores only the keys.
            </p>
            <p>
              Because each element must be hashable, the set computes <code>hash(item)</code> to determine its unique
              bucket slot in memory. Duplicates cannot exist: inserting an element that already evaluates as equal
              (<code>hash(a) == hash(b)</code> and <code>a == b</code>) simply lands on the existing slot and is discarded.
            </p>
            <div className="rounded-xl border border-teal-500/20 bg-teal-500/5 p-4 text-xs space-y-2">
              <span className="font-semibold text-teal-600 dark:text-teal-400 flex items-center gap-1.5">
                <Filter className="h-4 w-4" />
                The Core Mental Model: High-Speed Deduplication
              </span>
              <p className="text-muted-foreground">
                Converting any iterable to a set (<code>set(raw_records)</code>) strips duplicate entries in a single $O(N)$ pass.
                Subsequent membership checks (<code>item in unique_set</code>) execute instantaneously in $O(1)$ constant time,
                eliminating sluggish $O(N)$ linear scans across large arrays.
              </p>
            </div>
          </div>

          <div className="rounded-2xl border border-border/70 bg-card/60 p-5 space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-foreground flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-emerald-500" />
              Set Invariants &amp; Rules
            </h3>
            <ul className="space-y-2.5 text-xs text-muted-foreground">
              <li className="flex items-start gap-2">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 mt-1.5 shrink-0" />
                <span><strong>Strict Uniqueness:</strong> Identical elements collapse into a single representation.</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 mt-1.5 shrink-0" />
                <span><strong>Unordered Nature:</strong> Sets maintain no positional indexing (<code>s[0]</code> raises <code>TypeError</code>).</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 mt-1.5 shrink-0" />
                <span><strong>Hashability Required:</strong> Elements must implement <code>__hash__()</code> and <code>__eq__()</code>. Mutable lists/dicts cannot be members.</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 mt-1.5 shrink-0" />
                <span><strong>Boolean Collisions:</strong> In Python, <code>True == 1</code> and <code>False == 0</code> with identical hashes, collapsing <code>&#123;1, True&#125;</code> to 1 item!</span>
              </li>
            </ul>
          </div>
        </div>
      </section>

      {/* 4. Section 02: Syntax Anatomy */}
      <section id="syntax-anatomy" className="space-y-6 scroll-mt-28">
        <div className="flex items-center gap-2.5 border-b border-border/70 pb-3">
          <Terminal className="h-6 w-6 text-indigo-500" />
          <h2 className="text-2xl font-bold tracking-tight text-foreground">
            02 / Syntax Anatomy &amp; Mathematical Operators
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="rounded-xl border border-border/70 bg-card p-5 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-primary">Literal &amp; Constructor</span>
              <span className="text-[10px] font-mono text-muted-foreground">Essential Forms</span>
            </div>
            <pre className="text-xs font-mono bg-muted/50 p-3 rounded-lg border border-border/50 text-foreground overflow-x-auto">
{`# 1. Non-empty literal syntax
tags = {"cloud", "security", "docker"}

# 2. Empty set constructor (CRITICAL: {} creates a dict!)
active = set()

# 3. Deduplication from iterable
ips = ["1.1.1.1", "2.2.2.2", "1.1.1.1"]
unique_ips = set(ips)  # {'1.1.1.1', '2.2.2.2'}`}
            </pre>
            <p className="text-xs text-muted-foreground">
              Always use <code>set()</code> for empty sets. <code>&#123;&#125;</code> is permanently reserved for empty dictionaries.
            </p>
          </div>

          <div className="rounded-xl border border-border/70 bg-card p-5 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-teal-500">Mathematical Venn Operators</span>
              <span className="text-[10px] font-mono text-muted-foreground">Algebraic Primitives</span>
            </div>
            <pre className="text-xs font-mono bg-muted/50 p-3 rounded-lg border border-border/50 text-foreground overflow-x-auto">
{`a = {1, 2, 3}
b = {2, 3, 4}

union = a | b          # {1, 2, 3, 4}
intersection = a & b   # {2, 3}
difference = a - b     # {1} (in a, not in b)
symmetric = a ^ b      # {1, 4} (in either, not both)`}
            </pre>
            <p className="text-xs text-muted-foreground">
              Binary operators require both operands to be set types. Method equivalents (<code>a.union(b)</code>) accept any iterable!
            </p>
          </div>
        </div>
      </section>

      {/* 5. Section 03: Open-Address Execution Engine */}
      <section id="execution-architecture" className="space-y-6 scroll-mt-28">
        <div className="flex items-center gap-2.5 border-b border-border/70 pb-3">
          <Cpu className="h-6 w-6 text-emerald-500" />
          <h2 className="text-2xl font-bold tracking-tight text-foreground">
            03 / CPython Architecture: The PySetObject Open-Addressing Hash Table
          </h2>
        </div>

        <div className="rounded-2xl border border-border/70 bg-card p-6 space-y-6">
          <div className="space-y-3">
            <h3 className="text-base font-bold text-foreground">
              How CPython Implements Sets: Hash Tables, Tombstones &amp; Load Factors
            </h3>
            <p className="text-sm text-muted-foreground leading-relaxed">
              In CPython (<code>setobject.c</code>), sets are represented by a <code>PySetObject</code> struct containing
              a sparse table of <code>setentry</code> records: <code>(PyObject *key, Py_hash_t hash)</code>.
              Unlike Python 3.7+ dictionaries (which use compact arrays), sets use direct sparse open-addressing
              with quadratic pseudo-random perturbation.
            </p>
          </div>

          {/* Architecture Comparison Diagram */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="rounded-xl border border-border/80 bg-background/80 p-4 space-y-3">
              <span className="text-xs font-bold uppercase tracking-wider text-teal-600 dark:text-teal-400">
                CPython Set Table Allocation &amp; Resizing
              </span>
              <pre className="text-xs font-mono bg-muted/40 p-3 rounded border border-border/60 text-foreground overflow-x-auto">
{`1. Initial Allocation:
   Starts with 8 slots (PySet_MINSIZE).

2. 2/3 Capacity Threshold (Load Factor >= 0.66):
   When 5 out of 8 slots fill, CPython resizes!
   Doubles or quadruples table capacity.

3. Re-indexing:
   All active elements are re-hashed and moved
   to new bucket locations in the larger table.`}
              </pre>
            </div>

            <div className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-4 space-y-3">
              <span className="text-xs font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400">
                The Tombstone Sentinel Mechanism
              </span>
              <pre className="text-xs font-mono bg-background/80 p-3 rounded border border-border/60 text-foreground overflow-x-auto">
{`When you delete an element with s.discard(elem):
- CPython CANNOT mark the slot NULL/empty!
- Doing so would break linear collision probe chains!
- Instead, it writes a DUMMY sentinel marker.
- Resizing completely purges all dummy markers.`}
              </pre>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs pt-2">
            <div className="p-3.5 rounded-xl border border-border/60 bg-muted/30">
              <p className="font-semibold text-foreground mb-1">1. Hash Caching</p>
              <p className="text-muted-foreground">Each entry stores the 64-bit hash. Probing compares integers first before running expensive <code>__eq__()</code> checks.</p>
            </div>
            <div className="p-3.5 rounded-xl border border-border/60 bg-muted/30">
              <p className="font-semibold text-foreground mb-1">2. Identity Bypass</p>
              <p className="text-muted-foreground">Sets check pointer identity (<code>a is b</code>) before equality. This is why <code>float(&apos;nan&apos;)</code> deduplicates if pointing to identical references.</p>
            </div>
            <div className="p-3.5 rounded-xl border border-border/60 bg-muted/30">
              <p className="font-semibold text-foreground mb-1">3. frozenset Flags</p>
              <p className="text-muted-foreground"><code>frozenset</code> uses the exact same struct with mutating methods disabled and <code>Py_TPFLAGS_IMMUTABLE</code> enabled for dict key usage.</p>
            </div>
          </div>
        </div>
      </section>

      {/* 6. Section 04: Syntax Matrix */}
      <section id="comparison-matrix" className="space-y-6 scroll-mt-28">
        <div className="flex items-center gap-2.5 border-b border-border/70 pb-3">
          <Boxes className="h-6 w-6 text-amber-500" />
          <h2 className="text-2xl font-bold tracking-tight text-foreground">
            04 / Syntax Matrix: Operators vs Named Methods
          </h2>
        </div>

        <div className="overflow-x-auto rounded-2xl border border-border/70 bg-card shadow-sm">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead className="border-b border-border/70 bg-muted/50 font-bold uppercase tracking-wider text-foreground">
              <tr>
                <th className="p-3.5 sm:p-4">Mathematical Operation</th>
                <th className="p-3.5 sm:p-4">Operator (Sets Only)</th>
                <th className="p-3.5 sm:p-4">Method (Any Iterable)</th>
                <th className="p-3.5 sm:p-4">Time Complexity</th>
                <th className="p-3.5 sm:p-4">Mathematical Meaning</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60 text-muted-foreground">
              <tr className="bg-primary/5">
                <td className="p-3.5 sm:p-4 font-bold text-foreground">Union</td>
                <td className="p-3.5 sm:p-4 font-mono"><code>s1 | s2</code></td>
                <td className="p-3.5 sm:p-4 font-mono"><code>s1.union(it)</code></td>
                <td className="p-3.5 sm:p-4 font-mono">O(len(s1) + len(s2))</td>
                <td className="p-3.5 sm:p-4">All unique elements from both sets.</td>
              </tr>
              <tr>
                <td className="p-3.5 sm:p-4 font-bold text-foreground">Intersection</td>
                <td className="p-3.5 sm:p-4 font-mono"><code>s1 &amp; s2</code></td>
                <td className="p-3.5 sm:p-4 font-mono"><code>s1.intersection(it)</code></td>
                <td className="p-3.5 sm:p-4 font-mono">O(min(len(s1), len(s2)))</td>
                <td className="p-3.5 sm:p-4">Elements present in both sets.</td>
              </tr>
              <tr>
                <td className="p-3.5 sm:p-4 font-bold text-foreground">Difference</td>
                <td className="p-3.5 sm:p-4 font-mono"><code>s1 - s2</code></td>
                <td className="p-3.5 sm:p-4 font-mono"><code>s1.difference(it)</code></td>
                <td className="p-3.5 sm:p-4 font-mono">O(len(s1))</td>
                <td className="p-3.5 sm:p-4">Elements in s1 but NOT in s2.</td>
              </tr>
              <tr>
                <td className="p-3.5 sm:p-4 font-bold text-foreground">Symmetric Difference</td>
                <td className="p-3.5 sm:p-4 font-mono"><code>s1 ^ s2</code></td>
                <td className="p-3.5 sm:p-4 font-mono"><code>s1.symmetric_difference(it)</code></td>
                <td className="p-3.5 sm:p-4 font-mono">O(len(s1) + len(s2))</td>
                <td className="p-3.5 sm:p-4">Elements in either set, but NOT in both.</td>
              </tr>
              <tr>
                <td className="p-3.5 sm:p-4 font-bold text-foreground">Subset Check</td>
                <td className="p-3.5 sm:p-4 font-mono"><code>s1 &lt;= s2</code></td>
                <td className="p-3.5 sm:p-4 font-mono"><code>s1.issubset(it)</code></td>
                <td className="p-3.5 sm:p-4 font-mono">O(len(s1))</td>
                <td className="p-3.5 sm:p-4">True if every element of s1 is inside s2.</td>
              </tr>
              <tr>
                <td className="p-3.5 sm:p-4 font-bold text-foreground">Disjoint Check</td>
                <td className="p-3.5 sm:p-4 font-mono">N/A</td>
                <td className="p-3.5 sm:p-4 font-mono"><code>s1.isdisjoint(it)</code></td>
                <td className="p-3.5 sm:p-4 font-mono">O(min(len(s1), len(s2)))</td>
                <td className="p-3.5 sm:p-4">True if s1 and s2 share zero elements.</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      {/* 7. Section 05: Syntax Reference Sandbox */}
      <section id="syntax-reference" className="space-y-6 scroll-mt-28">
        <div className="flex items-center gap-2.5 border-b border-border/70 pb-3">
          <Sliders className="h-6 w-6 text-primary" />
          <h2 className="text-2xl font-bold tracking-tight text-foreground">
            05 / Interactive Syntax Reference Sandbox
          </h2>
        </div>

        <div className="space-y-4">
          <div className="flex flex-wrap gap-2 border-b border-border/60 pb-2">
            {[
              { id: "creation", label: "1. Creation & Deduplication" },
              { id: "mutation", label: "2. add() vs discard()" },
              { id: "algebra", label: "3. Venn Algebra" },
              { id: "relations", label: "4. Subsets & Disjoint" },
              { id: "frozenset", label: "5. frozenset Dict Keys" },
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setSyntaxTab(tab.id as any)}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all ${focusRing} ${
                  syntaxTab === tab.id
                    ? "bg-primary text-primary-foreground shadow-sm"
                    : "bg-muted/50 hover:bg-muted text-muted-foreground hover:text-foreground"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="rounded-2xl border border-border/70 bg-card p-5">
            {syntaxTab === "creation" && (
              <div className="space-y-3">
                <h4 className="text-sm font-bold text-foreground">Set Creation &amp; In-Memory Deduplication</h4>
                <p className="text-xs text-muted-foreground">
                  Constructing sets from literals and iterables, inspecting types and automatic duplicate elimination:
                </p>
                <CodeCard
                  code={`# 1. Non-empty literal vs empty set constructor
primes = {2, 3, 5, 7, 11, 13}
empty_set = set()

# 2. Deduplicating a list of visitor IP addresses
raw_ips = ["192.168.1.1", "10.0.0.2", "192.168.1.1", "172.16.0.5", "10.0.0.2"]
unique_ips = set(raw_ips)

print("Raw IP Count:    ", len(raw_ips))
print("Unique IP Count: ", len(unique_ips))
print("Unique IPs:      ", sorted(unique_ips))
print("type(set()) == set?", type(empty_set) is set)
print("type({}) == dict?   ", type({}) is dict)`}
                  caption="Run set creation and deduplication"
                  expectedOutput="Raw IP Count:     5&#10;Unique IP Count:  3&#10;Unique IPs:       ['10.0.0.2', '172.16.0.5', '192.168.1.1']&#10;type(set()) == set? True&#10;type({}) == dict?    True"
                  runnable={true}
                  lessonId="sets"
                />
              </div>
            )}

            {syntaxTab === "mutation" && (
              <div className="space-y-3">
                <h4 className="text-sm font-bold text-foreground">Safe Mutation: add() vs. discard() vs. remove()</h4>
                <p className="text-xs text-muted-foreground">
                  Comparing safe element removal with <code>discard()</code> against exception-raising <code>remove()</code>:
                </p>
                <CodeCard
                  code={`sessions = {"sess_01", "sess_02", "sess_03"}

# 1. Adding elements: duplicates are discarded silently
sessions.add("sess_04")
sessions.add("sess_01")  # No effect!

# 2. discard(): safe removal, ignores missing items
sessions.discard("sess_02")
sessions.discard("non_existent_sess")  # No error raised!

# 3. remove(): raises KeyError if missing
try:
    sessions.remove("non_existent_sess")
except KeyError as e:
    print(f"remove() raised KeyError: {e}")

print("Active Sessions:", sorted(sessions))`}
                  caption="Compare safe discard against remove"
                  expectedOutput="remove() raised KeyError: 'non_existent_sess'&#10;Active Sessions: ['sess_01', 'sess_03', 'sess_04']"
                  runnable={true}
                  lessonId="sets"
                />
              </div>
            )}

            {syntaxTab === "algebra" && (
              <div className="space-y-3">
                <h4 className="text-sm font-bold text-foreground">Mathematical Venn Set Algebra</h4>
                <p className="text-xs text-muted-foreground">
                  Union (<code>|</code>), Intersection (<code>&amp;</code>), Difference (<code>-</code>), and Symmetric Difference (<code>^</code>):
                </p>
                <CodeCard
                  code={`backend = {"Alice", "Bob", "Charlie", "Dave"}
frontend = {"Charlie", "Dave", "Eve", "Frank"}

# 1. Union (|): all unique engineers
all_engineers = backend | frontend

# 2. Intersection (&): engineers in both domains
fullstack = backend & frontend

# 3. Difference (-): backend engineers who do not touch frontend
pure_backend = backend - frontend

# 4. Symmetric Difference (^): engineers in either team, but not both
specialists = backend ^ frontend

print("All Engineers:   ", sorted(all_engineers))
print("Fullstack Devs:  ", sorted(fullstack))
print("Pure Backend:    ", sorted(pure_backend))
print("Specialists:     ", sorted(specialists))`}
                  caption="Execute mathematical Venn set operations"
                  expectedOutput="All Engineers:    ['Alice', 'Bob', 'Charlie', 'Dave', 'Eve', 'Frank']&#10;Fullstack Devs:   ['Charlie', 'Dave']&#10;Pure Backend:     ['Alice', 'Bob']&#10;Specialists:      ['Alice', 'Bob', 'Eve', 'Frank']"
                  runnable={true}
                  lessonId="sets"
                />
              </div>
            )}

            {syntaxTab === "relations" && (
              <div className="space-y-3">
                <h4 className="text-sm font-bold text-foreground">Set Relations: Subsets, Supersets &amp; Disjointness</h4>
                <p className="text-xs text-muted-foreground">
                  Testing containment hierarchy with <code>&lt;=</code>, <code>&lt;</code>, and <code>isdisjoint()</code>:
                </p>
                <CodeCard
                  code={`required_skills = {"python", "sql"}
senior_candidate = {"python", "sql", "docker", "k8s"}
junior_candidate = {"python", "html"}
designer = {"figma", "css"}

# Subset (<=): does candidate satisfy all requirements?
print("Senior meets reqs?", required_skills <= senior_candidate)
print("Junior meets reqs?", required_skills <= junior_candidate)

# Proper Superset (>): candidate has more skills than base
print("Senior proper superset?", senior_candidate > required_skills)

# Disjointness: zero common skills
print("Designer disjoint with backend reqs?", required_skills.isdisjoint(designer))`}
                  caption="Test set relations and disjointness"
                  expectedOutput="Senior meets reqs? True&#10;Junior meets reqs? False&#10;Senior proper superset? True&#10;Designer disjoint with backend reqs? True"
                  runnable={true}
                  lessonId="sets"
                />
              </div>
            )}

            {syntaxTab === "frozenset" && (
              <div className="space-y-3">
                <h4 className="text-sm font-bold text-foreground">frozenset: Immutable Hashable Sets</h4>
                <p className="text-xs text-muted-foreground">
                  Using <code>frozenset</code> to allow sets to serve as dictionary keys and members of other sets:
                </p>
                <CodeCard
                  code={`# Normal sets cannot be dictionary keys because they are mutable:
try:
    invalid = {{"read", "write"}: "admin"}
except TypeError as e:
    print(f"Normal set failed as key: {e}")

# frozenset is immutable and implements __hash__:
role_admin = frozenset(["read", "write", "delete"])
role_viewer = frozenset(["read"])

role_policy = {
    role_admin: "ALL_PRIVILEGES_GRANTED",
    role_viewer: "READ_ONLY_ACCESS"
}

user_roles = frozenset(["read", "write", "delete"])
print("Resolved Policy:", role_policy[user_roles])`}
                  caption="Demonstrate frozenset as dictionary keys"
                  expectedOutput="Normal set failed as key: unhashable type: 'set'&#10;Resolved Policy: ALL_PRIVILEGES_GRANTED"
                  runnable={true}
                  lessonId="sets"
                />
              </div>
            )}
          </div>
        </div>
      </section>

      {/* 8. Section 06: Tiered Walkthroughs */}
      <section id="walkthroughs" className="space-y-6 scroll-mt-28">
        <div className="flex items-center gap-2.5 border-b border-border/70 pb-3">
          <Zap className="h-6 w-6 text-amber-500" />
          <h2 className="text-2xl font-bold tracking-tight text-foreground">
            06 / Tiered Walkthroughs: From Foundation to Mastery
          </h2>
        </div>

        <div className="space-y-6">
          {workedExamples.map((ex: any, idx: number) => {
            const parsed = parseTierHeading(ex.title || `Level ${idx + 1}`);
            return (
              <div
                key={idx}
                className="rounded-2xl border border-border/70 bg-card p-6 space-y-4 shadow-sm"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/60 pb-3">
                  <div className="flex items-center gap-2">
                    {parsed.tier ? (
                      <span className={parsed.tier.className}>
                        {parsed.tier.label}
                      </span>
                    ) : (
                      <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-primary/10 text-primary border border-primary/20">
                        Level {idx + 1}
                      </span>
                    )}
                    <h3 className="text-base font-bold text-foreground">
                      {parsed.cleanTitle}
                    </h3>
                  </div>
                  <span className="text-xs font-medium text-muted-foreground">
                    Difficulty: {ex.difficulty || "Standard"}
                  </span>
                </div>

                <div className="space-y-2 text-sm text-muted-foreground">
                  <p><strong>Problem:</strong> {ex.problem || ex.description}</p>
                </div>

                <CodeCard
                  code={ex.solution || ex.code}
                  caption={`Walkthrough: ${parsed.cleanTitle}`}
                  expectedOutput={ex.output}
                  runnable={true}
                  lessonId="sets"
                  isWorkedExample={true}
                />

                {ex.explanation && (
                  <div className="rounded-xl border border-border/60 bg-muted/30 p-3.5 text-xs text-muted-foreground leading-relaxed">
                    <strong className="text-foreground">Architectural Insight: </strong>
                    {ex.explanation}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* 9. Section 07: Anti-Patterns & Common Pitfalls */}
      <section id="anti-patterns" className="space-y-6 scroll-mt-28">
        <div className="flex items-center gap-2.5 border-b border-border/70 pb-3">
          <Bug className="h-6 w-6 text-rose-500" />
          <h2 className="text-2xl font-bold tracking-tight text-foreground">
            07 / Anti-Patterns &amp; Production Pitfalls
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {pitfalls.map((pf: any, idx: number) => {
            const parsed = parseTierHeading(pf.name || pf.title);
            const isBeginner = parsed.tier?.tone === "beginner";
            const isIntermediate = parsed.tier?.tone === "intermediate";
            return (
              <div
                key={idx}
                className="rounded-2xl border border-border/70 bg-card p-5 space-y-3.5 shadow-sm"
              >
                <div className="flex items-center gap-2">
                  <AlertTriangle
                    className={`h-4 w-4 shrink-0 ${
                      isBeginner
                        ? "text-emerald-500"
                        : isIntermediate
                        ? "text-amber-500"
                        : "text-rose-500"
                    }`}
                  />
                  <h3 className="text-sm font-bold text-foreground">
                    {parsed.cleanTitle}
                  </h3>
                </div>

                <div className="space-y-1.5">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-rose-500">
                    Defective Code Pattern
                  </span>
                  <pre className="text-xs font-mono bg-rose-500/5 text-rose-700 dark:text-rose-300 p-2.5 rounded-lg border border-rose-500/20 overflow-x-auto">
                    {pf.bad_code || pf.buggy_code}
                  </pre>
                </div>

                <div className="space-y-1.5">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                    Hardened Production Fix
                  </span>
                  <pre className="text-xs font-mono bg-emerald-500/5 text-emerald-700 dark:text-emerald-300 p-2.5 rounded-lg border border-emerald-500/20 overflow-x-auto">
                    {pf.good_code || pf.how_to_fix}
                  </pre>
                </div>

                <div className="rounded-lg bg-muted/40 p-2.5 text-xs text-muted-foreground">
                  <strong className="text-foreground">Why It Happens: </strong>
                  {pf.explanation || pf.why_it_happens}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 10. Section 08: Real-World Systems */}
      <section id="real-world" className="space-y-6 scroll-mt-28">
        <div className="flex items-center gap-2.5 border-b border-border/70 pb-3">
          <Server className="h-6 w-6 text-indigo-500" />
          <h2 className="text-2xl font-bold tracking-tight text-foreground">
            08 / Production Systems &amp; Industry Architecture
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {realWorld.map((rw: any, idx: number) => (
            <div
              key={idx}
              className="rounded-2xl border border-border/70 bg-card p-5 space-y-3.5 shadow-sm flex flex-col justify-between"
            >
              <div className="space-y-2">
                <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-primary/10 text-primary border border-primary/20">
                  {rw.industry || "Cloud Systems"}
                </span>
                <h3 className="text-sm font-bold text-foreground">{rw.title}</h3>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  {rw.company_context || rw.description}
                </p>
              </div>

              {rw.code && (
                <div className="space-y-2 pt-2">
                  <pre className="text-xs font-mono bg-muted/60 p-2.5 rounded-lg border border-border/60 text-foreground overflow-x-auto">
                    {rw.code}
                  </pre>
                  {rw.explanation && (
                    <p className="text-[11px] text-muted-foreground">
                      {rw.explanation}
                    </p>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* 11. Section 09: Industry Case Study */}
      <section id="case-study" className="space-y-6 scroll-mt-28">
        <div className="flex items-center gap-2.5 border-b border-border/70 pb-3">
          <Database className="h-6 w-6 text-primary" />
          <h2 className="text-2xl font-bold tracking-tight text-foreground">
            09 / Engineering Case Study: High-Speed RBAC Authorization Gate
          </h2>
        </div>

        <div className="rounded-2xl border border-border/70 bg-card p-6 space-y-6">
          <div className="space-y-3">
            <h3 className="text-lg font-bold text-foreground">
              Architecture Analysis: Role-Based Access Control via Set Subset Algebra
            </h3>
            <p className="text-sm text-muted-foreground leading-relaxed">
              Enterprise authorization gateways process hundreds of thousands of HTTP API calls per second.
              Rather than writing nested boolean <code>if</code> statements or scanning database role tables sequentially,
              high-throughput security engines map permissions to Python sets and evaluate access using subset operations.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div className="p-4 rounded-xl border border-border/60 bg-muted/30 space-y-2">
              <h4 className="font-bold text-foreground flex items-center gap-1.5">
                <ShieldCheck className="h-4 w-4 text-emerald-500" />
                1. O(K) Multi-Permission Verification
              </h4>
              <p className="text-muted-foreground">
                Authorizing a complex workflow requiring permissions <code>&#123;&quot;publish&quot;, &quot;edit_any&quot;&#125;</code> is executed
                via <code>required_perms &lt;= user_perms</code>. The check completes in $O(K)$ time (where $K$ is the size of required permissions),
                independent of how many roles the user holds.
              </p>
            </div>

            <div className="p-4 rounded-xl border border-border/60 bg-muted/30 space-y-2">
              <h4 className="font-bold text-foreground flex items-center gap-1.5">
                <Zap className="h-4 w-4 text-amber-500" />
                2. Instant Denial with Intersection
              </h4>
              <p className="text-muted-foreground">
                Prohibited policy checks (such as blacklisted scopes or embargoed regions) are verified instantaneously with
                <code>if user_scopes &amp; prohibited_scopes: deny_access()</code>, stopping unauthorized traffic at the perimeter.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 12. Section 10: Guided Exercises */}
      <section id="guided-exercises" className="space-y-6 scroll-mt-28">
        <div className="flex items-center gap-2.5 border-b border-border/70 pb-3">
          <Terminal className="h-6 w-6 text-primary" />
          <h2 className="text-2xl font-bold tracking-tight text-foreground">
            10 / Guided Labs: Hands-On Implementation
          </h2>
        </div>

        <RevealNotice message={secrets.noticeFor(labsPath)} />
        <div className="space-y-6">
          {guidedExercises.map((ex: any, idx: number) => {
            const isRevealed = revealedSolutions[ex.id] || false;
            const isHintShown = revealedHints[ex.id] || false;
            const labHint = secrets.get<string>(`${labsPath}.${idx}.hint`);
            const labTests = secrets.get<string>(`${labsPath}.${idx}.tests`);
            return (
              <div
                key={ex.id || idx}
                className="rounded-2xl border border-border/70 bg-card p-6 space-y-4 shadow-sm"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/60 pb-3">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-primary/10 text-primary border border-primary/20">
                      Lab {idx + 1}
                    </span>
                    <h3 className="text-base font-bold text-foreground">{ex.title}</h3>
                  </div>
                  <span className="text-xs font-medium text-muted-foreground">
                    Difficulty: {ex.difficulty}
                  </span>
                </div>

                <p className="text-sm text-muted-foreground leading-relaxed">
                  {ex.problem || ex.prompt}
                </p>

                {/* Hints */}
                {isHintShown && labHint && (
                  <div className="rounded-xl border border-amber-500/20 bg-amber-500/5 p-4 space-y-2">
                    <span className="text-xs font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400 flex items-center gap-1.5">
                      <Lightbulb className="h-3.5 w-3.5" />
                      Implementation Hint
                    </span>
                    <p className="text-xs text-muted-foreground">{labHint}</p>
                  </div>
                )}

                {/* Starter Code */}
                <div className="space-y-2">
                  <span className="text-xs font-semibold text-foreground">Starter Workspace</span>
                  <CodeCard
                    code={ex.starter_code}
                    caption={`Lab ${idx + 1} Starter Code`}
                    runnable={true}
                    lessonId="sets"
                  />
                </div>

                {/* Test Verification */}
                {isRevealed && labTests && (
                  <div className="rounded-xl border border-border/60 bg-muted/20 p-4 space-y-2">
                    <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                      Verification Test Cases
                    </span>
                    <pre className="text-xs font-mono text-muted-foreground overflow-x-auto">
                      {labTests}
                    </pre>
                  </div>
                )}

                {/* Solution Toggle */}
                <div className="pt-2">
                  <button
                    onClick={() => toggleHint(ex.id, idx)}
                    className={`mr-2 inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border border-border/70 bg-card hover:bg-accent text-xs font-semibold text-foreground transition-colors ${focusRing}`}
                  >
                    <Lightbulb className="h-3.5 w-3.5" />
                    {isHintShown ? "Hide Hint" : "Show Hint"}
                  </button>
                  <button
                    onClick={() => toggleSolution(ex.id, idx)}
                    className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border border-border/70 bg-card hover:bg-accent text-xs font-semibold text-foreground transition-colors ${focusRing}`}
                  >
                    {isRevealed ? (
                      <>
                        <EyeOff className="h-3.5 w-3.5" />
                        Hide Reference Solution
                      </>
                    ) : (
                      <>
                        <Eye className="h-3.5 w-3.5" />
                        Reveal Reference Solution
                      </>
                    )}
                  </button>

                  {isRevealed && (
                    <div className="mt-3 space-y-2">
                      <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                        Production Reference Implementation
                      </span>
                      <CodeCard
                        code={secrets.get<string>(`${labsPath}.${idx}.solution_code`) ?? ""}
                        caption={`Lab ${idx + 1} Solution`}
                        runnable={true}
                        lessonId="sets"
                      />
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 13. Section 11: Practice Tasks */}
      <section id="practice-tasks" className="space-y-6 scroll-mt-28">
        <div className="flex items-center gap-2.5 border-b border-border/70 pb-3">
          <ListChecks className="h-6 w-6 text-indigo-500" />
          <h2 className="text-2xl font-bold tracking-tight text-foreground">
            11 / Independent Practice Tasks
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="rounded-2xl border border-border/70 bg-card p-5 space-y-3 shadow-sm flex flex-col justify-between">
            <div className="space-y-2">
              <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                Task 1 &bull; Easy
              </span>
              <h3 className="text-sm font-bold text-foreground">Universal Tag Extractor</h3>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Write a function <code>common_tags(articles: list[list[str]]) -&gt; set[str]</code> that returns
                the set of tags shared across every article in the collection. Return an empty set if input is empty.
              </p>
            </div>
            <div className="text-[11px] text-muted-foreground font-mono bg-muted/40 p-2.5 rounded-lg border border-border/50">
              Target: In-place intersection_update
            </div>
          </div>

          <div className="rounded-2xl border border-border/70 bg-card p-5 space-y-3 shadow-sm flex flex-col justify-between">
            <div className="space-y-2">
              <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20">
                Task 2 &bull; Medium
              </span>
              <h3 className="text-sm font-bold text-foreground">Schema Field Verifier</h3>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Build an API validator that inspects incoming JSON keys against required and allowed field sets.
                Return missing required fields and unexpected forbidden fields in a single pass.
              </p>
            </div>
            <div className="text-[11px] text-muted-foreground font-mono bg-muted/40 p-2.5 rounded-lg border border-border/50">
              Target: Set difference algebra (req - keys)
            </div>
          </div>

          <div className="rounded-2xl border border-border/70 bg-card p-5 space-y-3 shadow-sm flex flex-col justify-between">
            <div className="space-y-2">
              <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20">
                Task 3 &bull; Hard
              </span>
              <h3 className="text-sm font-bold text-foreground">Graph Cycle Detector</h3>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Implement cycle detection on a directed graph using a set to record visited nodes in $O(1)$ time,
                preventing recursive infinite loops in dependency resolution trees.
              </p>
            </div>
            <div className="text-[11px] text-muted-foreground font-mono bg-muted/40 p-2.5 rounded-lg border border-border/50">
              Target: Visited set O(1) containment
            </div>
          </div>
        </div>
      </section>

      {/* 14. Section 12: Key Takeaways & Cheat Sheet */}
      <section id="takeaways-glossary" className="space-y-6 scroll-mt-28">
        <div className="flex items-center gap-2.5 border-b border-border/70 pb-3">
          <FileText className="h-6 w-6 text-primary" />
          <h2 className="text-2xl font-bold tracking-tight text-foreground">
            12 / Key Takeaways &amp; Quick Cheat Sheet
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="rounded-2xl border border-border/70 bg-card p-5 space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-foreground flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-emerald-500" />
              Core Invariants &amp; Rules
            </h3>
            <ul className="space-y-2 text-xs text-muted-foreground">
              {((lessonData as any).key_takeaways || (lessonData as any).keyTakeaways || []).map((point: string, pIdx: number) => (
                <li key={pIdx} className="flex items-start gap-2">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 mt-1.5 shrink-0" />
                  <span>{point}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-2xl border border-border/70 bg-card p-5 space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-foreground flex items-center gap-2">
              <Hash className="h-4 w-4 text-primary" />
              Cheat Sheet Reference
            </h3>
            <div className="space-y-1.5 font-mono text-xs text-muted-foreground">
              {[
                "set() — Create empty set (avoid {} empty dict!).",
                "s.add(elem) — Add hashable item; no-op if duplicate.",
                "s.discard(elem) — Safe removal; does not raise KeyError if missing.",
                "s.remove(elem) — Remove element; raises KeyError if missing.",
                "s1 | s2 — Union: all unique elements from both sets.",
                "s1 & s2 — Intersection: elements present in both sets.",
                "s1 - s2 — Difference: elements in s1 but not s2.",
                "s1 ^ s2 — Symmetric Difference: in either, but not both.",
                "s1 <= s2 — Subset test (every item in s1 exists in s2).",
                "frozenset(it) — Immutable hashable set for dict keys."
              ].map((cs: string, cIdx: number) => (
                <div key={cIdx} className="p-2 rounded bg-muted/30 border border-border/40">
                  {cs}
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 15. Section 13: Quiz Booster */}
      <section id="quiz-booster" className="space-y-6 scroll-mt-28">
        <div className="flex items-center justify-between border-b border-border/70 pb-3">
          <div className="flex items-center gap-2.5">
            <ListChecks className="h-6 w-6 text-indigo-500" />
            <h2 className="text-2xl font-bold tracking-tight text-foreground">
              13 / Interactive Quiz Assessment ({additionalQuizzes.length} Questions)
            </h2>
          </div>
          <div className="text-xs text-muted-foreground font-mono">
            Answered: {Object.keys(quizSubmitted).length} / {additionalQuizzes.length}
          </div>
        </div>

        <RevealNotice message={secrets.noticeFor(quizPath)} />
        <div className="space-y-6">
          {additionalQuizzes.map((qItem: any, qIdx: number) => {
            const isSubmitted = quizSubmitted[qItem.id] || false;
            const selectedOpt = selectedAnswers[qItem.id];
            const quizAnswer = secrets.get<number>(`${quizPath}.${qIdx}.answer`);
            const quizExplain = secrets.get<string>(`${quizPath}.${qIdx}.explain`);
            const isCorrect = selectedOpt === quizAnswer;

            return (
              <div
                key={qItem.id || qIdx}
                className={`rounded-2xl border p-5 sm:p-6 space-y-4 transition-colors ${
                  isSubmitted
                    ? isCorrect
                      ? "border-emerald-500/40 bg-emerald-500/5"
                      : "border-rose-500/40 bg-rose-500/5"
                    : "border-border/70 bg-card"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-muted text-muted-foreground">
                    Question {qIdx + 1} of {additionalQuizzes.length}
                  </span>
                  <span className="text-xs font-mono uppercase text-muted-foreground">
                    Kind: {qItem.kind} &bull; {qItem.difficulty}
                  </span>
                </div>

                <div
                  className="text-sm font-medium text-foreground leading-relaxed [&_pre]:p-2.5 [&_pre]:my-2 [&_pre]:bg-muted [&_pre]:rounded-lg [&_pre]:text-xs [&_pre]:font-mono"
                  dangerouslySetInnerHTML={{ __html: qItem.q }}
                />

                <div className="space-y-2">
                  {qItem.options.map((opt: string, optIdx: number) => {
                    const isSelected = selectedOpt === optIdx;
                    let optStyle =
                      "border-border/60 hover:border-primary/50 hover:bg-accent/40 text-foreground";

                    if (isSubmitted) {
                      if (optIdx === quizAnswer) {
                        optStyle = "border-emerald-500 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 font-semibold";
                      } else if (isSelected) {
                        optStyle = "border-rose-500 bg-rose-500/10 text-rose-600 dark:text-rose-400 font-semibold";
                      } else {
                        optStyle = "border-border/40 opacity-50 text-muted-foreground";
                      }
                    } else if (isSelected) {
                      optStyle = "border-primary bg-primary/10 text-primary font-semibold";
                    }

                    return (
                      <button
                        key={optIdx}
                        onClick={() => handleSelectOption(qItem.id, optIdx)}
                        disabled={isSubmitted}
                        className={`w-full text-left p-3 rounded-xl border text-xs sm:text-sm transition-all flex items-start gap-2.5 ${focusRing} ${optStyle}`}
                      >
                        <span className="font-mono text-xs opacity-60 mt-0.5 shrink-0">
                          {String.fromCharCode(65 + optIdx)}.
                        </span>
                        <span>{opt}</span>
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center justify-between pt-2">
                  {!isSubmitted ? (
                    <button
                      onClick={() => handleCheckQuiz(qItem.id, qIdx)}
                      disabled={selectedOpt === undefined}
                      className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${focusRing} ${
                        selectedOpt !== undefined
                          ? "bg-primary text-primary-foreground shadow-sm hover:opacity-90"
                          : "bg-muted text-muted-foreground cursor-not-allowed"
                      }`}
                    >
                      Verify Answer
                    </button>
                  ) : (
                    <div className="flex items-center gap-3">
                      <span
                        className={`text-xs font-bold flex items-center gap-1.5 ${
                          isCorrect
                            ? "text-emerald-600 dark:text-emerald-400"
                            : "text-rose-600 dark:text-rose-400"
                        }`}
                      >
                        {isCorrect ? (
                          <>
                            <CheckCircle2 className="h-4 w-4" /> Correct!
                          </>
                        ) : (
                          <>
                            <AlertTriangle className="h-4 w-4" /> Incorrect
                          </>
                        )}
                      </span>
                      <button
                        onClick={() => handleResetQuiz(qItem.id)}
                        className={`text-xs text-muted-foreground hover:text-foreground underline ${focusRing}`}
                      >
                        Retry
                      </button>
                    </div>
                  )}
                </div>

                {isSubmitted && quizExplain && (
                  <div className="rounded-xl border border-border/60 bg-muted/40 p-3 text-xs text-muted-foreground leading-relaxed">
                    <strong className="text-foreground">Explanation: </strong>
                    {quizExplain}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* 16. Section 14: Study Guide & FAQ */}
      <section id="faq-reference" className="space-y-6 scroll-mt-28">
        <div className="flex items-center gap-2.5 border-b border-border/70 pb-3">
          <Lightbulb className="h-6 w-6 text-amber-500" />
          <h2 className="text-2xl font-bold tracking-tight text-foreground">
            14 / Study Guide &amp; Technical FAQ
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[
            {
              question: "Why does {} create an empty dictionary instead of an empty set?",
              answer: "Dictionaries were introduced in Python long before sets were added in Python 2.3/2.4. To maintain backwards compatibility with existing codebases, {} remained the syntax for an empty dict, requiring set() for empty sets."
            },
            {
              question: "Why does {1, True} result in {1} instead of {1, True}?",
              answer: "In Python, bool subclasses int where True == 1 and False == 0, and hash(True) == 1 == hash(1). Because both equality and hash code match identically, sets treat them as the exact same element, retaining whichever was inserted first."
            },
            {
              question: "What is the performance difference between s.discard() and s.remove()?",
              answer: "Both operate in O(1) time. The difference is failure mode: s.remove(x) raises a KeyError if x is missing, requiring a try/except guard, whereas s.discard(x) silently performs a no-op if x is absent."
            },
            {
              question: "When should I use a frozenset instead of a normal set?",
              answer: "Use frozenset when you need to store sets inside other sets (e.g., sets of role combinations) or use a set as a dictionary key (e.g., composite permission policy caches), because mutable sets lack a __hash__() implementation."
            }
          ].map((faqItem: any, fIdx: number) => (
            <div
              key={fIdx}
              className="rounded-2xl border border-border/70 bg-card p-5 space-y-2.5 shadow-sm"
            >
              <h3 className="text-sm font-bold text-foreground flex items-start gap-2">
                <span className="text-teal-500 font-mono font-bold">Q{fIdx + 1}:</span>
                <span>{faqItem.question}</span>
              </h3>
              <p className="text-xs text-muted-foreground leading-relaxed pl-6">
                {faqItem.answer}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* 17. Lesson Completion & Navigation Footer */}
      <section className="pt-8 border-t border-border/70">
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
          <Link
            href="/lesson/dict-methods"
            className={`inline-flex items-center gap-2 px-5 py-3 rounded-2xl border border-border/70 bg-card hover:bg-accent text-sm font-semibold text-foreground transition-all shadow-sm ${focusRing}`}
          >
            <ChevronLeft className="h-4 w-4" />
            Previous: Dictionary Methods &amp; Merging
          </Link>

          <Link
            href="/lesson/specialized-collections"
            className={`inline-flex items-center gap-2 px-6 py-3 rounded-2xl bg-primary text-primary-foreground font-semibold text-sm transition-all shadow-md hover:opacity-90 ${focusRing}`}
          >
            Next: Specialized Collections
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </section>
    </div>
  );
}
