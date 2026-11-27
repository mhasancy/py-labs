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
} from "lucide-react";
import { CodeCard } from "@/components/code";
import type { LessonSummary } from "@/lib/assessment-contract";
import lessonData from "@/content/lessons-public/sets-dicts.json";
import { parseTierHeading } from "@/lib/level-tiers";
import { useLessonSecrets } from "./use-lesson-secrets";
import { focusRing, RevealNotice } from "./shared";

const NAV_ITEMS = [
  { id: "foundations", label: "01 / Foundations" },
  { id: "syntax-anatomy", label: "02 / Syntax Anatomy" },
  { id: "execution-architecture", label: "03 / Hash Table Engine" },
  { id: "comparison-matrix", label: "04 / Collection Matrix" },
  { id: "syntax-reference", label: "05 / Syntax Sandbox" },
  { id: "walkthroughs", label: "06 / Walkthroughs" },
  { id: "anti-patterns", label: "07 / Anti-Patterns" },
  { id: "real-world", label: "08 / Production Systems" },
  { id: "case-study", label: "09 / RBAC Case Study" },
  { id: "guided-exercises", label: "10 / Guided Labs" },
  { id: "practice-tasks", label: "11 / Practice Tasks" },
  { id: "takeaways-glossary", label: "12 / Key Takeaways" },
  { id: "quiz-booster", label: "13 / Quiz Booster" },
  { id: "faq-reference", label: "14 / Study Guide" },
];

export function SetsDictsView({ lesson, signedIn = false }: { lesson: LessonSummary; signedIn?: boolean }) {
  const secrets = useLessonSecrets(lesson.id, signedIn);
  const enriched = (lessonData as any).enriched_content || {};
  const workedExamples = enriched.worked_examples || (lessonData as any).worked_examples || [];
  const pitfalls = enriched.common_pitfalls || (lessonData as any).common_pitfalls || [];
  const realWorld = (lessonData as any).real_world_examples || enriched.real_world_examples || [];
  const guidedExercises = enriched.exercises || (lessonData as any).exercises || [];
  const additionalQuizzes = enriched.quiz_questions || [];
  // Secret paths mirror the arrays rendered above.
  const labsPath = enriched.exercises ? "enriched_content.exercises" : "exercises";
  const quizPath = "enriched_content.quiz_questions";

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

  // Sandbox Category State
  const [activeCategory, setActiveCategory] = useState<
    "literals" | "setmath" | "setmethods" | "dictbasics" | "dictget" | "frozenset"
  >("literals");

  // Interactive Quizzes State
  const [quizAnswers, setQuizAnswers] = useState<Record<number, number>>({});
  const [revealedQuiz, setRevealedQuiz] = useState<Record<number, boolean>>({});

  const handleSelectQuizOption = async (qIdx: number, optIdx: number) => {
    if (revealedQuiz[qIdx]) return;
    if (!(await secrets.reveal(`${quizPath}.${qIdx}.answer`, `${quizPath}.${qIdx}.explain`))) return;
    setQuizAnswers((prev) => ({ ...prev, [qIdx]: optIdx }));
    setRevealedQuiz((prev) => ({ ...prev, [qIdx]: true }));
  };

  // Exercises Solution Toggle
  const [showSolution, setShowSolution] = useState<Record<number, boolean>>({});
  const [showHint, setShowHint] = useState<Record<number, boolean>>({});
  const toggleHint = async (idx: number) => {
    if (!showHint[idx] && !(await secrets.reveal(`${labsPath}.${idx}.hints`))) return;
    setShowHint((prev) => ({ ...prev, [idx]: !prev[idx] }));
  };
  const toggleSolution = async (idx: number) => {
    if (!showSolution[idx] && !(await secrets.reveal(`${labsPath}.${idx}.solution`, `${labsPath}.${idx}.test_cases`))) return;
    setShowSolution((prev) => ({ ...prev, [idx]: !prev[idx] }));
  };

  // Collapsible Pitfalls & Walkthroughs
  const [expandedPitfall, setExpandedPitfall] = useState<Record<number, boolean>>({
    0: true,
    1: true,
  });
  const [expandedExample, setExpandedExample] = useState<Record<number, boolean>>({
    0: true,
    1: true,
    2: true,
  });

  return (
    <div className="space-y-12 pb-16">
      {/* 1. HEADER & HERO */}
      <header className="space-y-4 border-b border-border/80 pb-8">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-md border border-primary/20 bg-primary/10 px-2.5 py-1 text-xs font-semibold text-primary">
            <Boxes className="h-3.5 w-3.5" />
            Module 04 / Dictionaries &amp; Sets
          </span>
          <span className="inline-flex items-center gap-1 rounded-md border border-border/80 bg-bg-subtle px-2.5 py-1 text-xs font-medium text-muted-foreground">
            <Layers className="h-3.5 w-3.5" />
            Lesson 1 of 6
          </span>
          <span className="inline-flex items-center gap-1 rounded-md border border-emerald-500/20 bg-emerald-500/10 px-2.5 py-1 text-xs font-medium text-emerald-600 dark:text-emerald-400">
            <Sliders className="h-3.5 w-3.5" />
            Intermediate
          </span>
          <span className="inline-flex items-center gap-1 rounded-md border border-border/80 bg-bg-subtle px-2.5 py-1 text-xs font-medium text-muted-foreground">
            <Clock className="h-3.5 w-3.5" />
            15 min read
          </span>
        </div>

        <h1 className="text-3xl font-extrabold tracking-tight text-foreground sm:text-4xl">
          {lesson.title || "Set Algebra & Venn Operations"}
        </h1>
        <p className="max-w-3xl text-base leading-relaxed text-muted-foreground sm:text-lg">
          Master hash-table collections: instantaneous $O(1)$ membership lookups, the Hashable
          protocol, mathematical set algebra (|, &amp;, -, ^), and safe dictionary retrieval with{" "}
          <code>.get()</code>.
        </p>
      </header>

      {/* 2. STICKY SUB-NAV */}
      <div className="sticky top-16 z-30 -mx-4 border-y border-border/80 bg-background/95 px-4 py-2.5 backdrop-blur-md sm:mx-0 sm:rounded-xl sm:border">
        <div className="relative flex items-center">
          <button
            type="button"
            onClick={() => handleNavScroll("left")}
            aria-label="Scroll sub-navigation left"
            className="hidden h-7 w-7 shrink-0 items-center justify-center rounded-md border border-border bg-card text-muted-foreground hover:bg-bg-subtle sm:flex"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <div
            ref={navContainerRef}
            className="flex items-center gap-1.5 overflow-x-auto px-2 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden"
          >
            {NAV_ITEMS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => scrollToSection(item.id)}
                className={`whitespace-nowrap rounded-md px-3 py-1 font-mono text-xs font-semibold transition-colors ${
                  activeSection === item.id
                    ? "bg-primary text-primary-foreground shadow-2xs"
                    : "text-muted-foreground hover:bg-bg-subtle hover:text-foreground"
                } ${focusRing}`}
              >
                {item.label}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => handleNavScroll("right")}
            aria-label="Scroll sub-navigation right"
            className="hidden h-7 w-7 shrink-0 items-center justify-center rounded-md border border-border bg-card text-muted-foreground hover:bg-bg-subtle sm:flex"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* 3. SECTION 1: FOUNDATIONS */}
      <section id="foundations" className="space-y-6 pt-6">
        <div className="flex items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary/10 text-xs font-mono font-bold text-primary">
            01
          </span>
          <h2 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
            Foundations &amp; Core Architecture
          </h2>
        </div>

        {/* Learning Ladder Banner */}
        <div className="rounded-xl border border-border/80 bg-gradient-to-r from-emerald-500/10 via-amber-500/10 to-rose-500/10 p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-primary" />
              <span className="font-mono text-xs font-bold uppercase tracking-wider text-foreground">
                3-Tier Learning Ladder
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
              <span className="rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-emerald-600 dark:text-emerald-400 font-semibold">
                🟢 Level 1: Set Algebra &amp; RBAC
              </span>
              <span className="text-muted-foreground">→</span>
              <span className="rounded-md border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 text-amber-600 dark:text-amber-400 font-semibold">
                🟡 Level 2: Tag Pipelines &amp; Safe .get()
              </span>
              <span className="text-muted-foreground">→</span>
              <span className="rounded-md border border-rose-500/30 bg-rose-500/10 px-2 py-0.5 text-rose-600 dark:text-rose-400 font-semibold">
                🔴 Level 3: Crawler Deduplication Gateway
              </span>
            </div>
          </div>
        </div>

        {/* Why this matters alert */}
        <div className="rounded-xl border border-primary/20 bg-primary/5 p-4 sm:p-5">
          <div className="flex items-start gap-3">
            <Zap className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
            <div className="space-y-1">
              <h3 className="text-sm font-semibold text-foreground">
                Why Master Sets &amp; Dictionaries?
              </h3>
              <p className="text-xs leading-relaxed text-muted-foreground sm:text-sm">
                {enriched.why_this_matters ||
                  "In software engineering, performance frequently hinges on choosing the right data structure. If you search for an item in an unsorted list of 1,000,000 elements, Python must scan every item in O(N) linear time. In contrast, querying a set or dictionary takes instantaneous O(1) constant time, regardless of whether the collection holds 10 or 10,000,000 items. Sets and dictionaries form the operational backbone of caching layers, database indexes, RBAC security, and web deduplication engines."}
              </p>
            </div>
          </div>
        </div>

        {/* 4 Architectural Pillar Cards */}
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="rounded-xl border border-border/80 bg-card p-4 transition-all hover:border-primary/40">
            <div className="flex items-center gap-2.5 text-primary">
              <Hash className="h-4 w-4" />
              <h4 className="font-mono text-sm font-bold text-foreground">
                1. O(1) Hash Table Foundations
              </h4>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
              Unlike sequential integer-indexed lists, sets and dictionaries convert elements into
              64-bit integer hashes via CPython&apos;s <code>hash()</code> function, allowing direct
              memory bucket access in amortized $O(1)$ constant time.
            </p>
          </div>

          <div className="rounded-xl border border-border/80 bg-card p-4 transition-all hover:border-primary/40">
            <div className="flex items-center gap-2.5 text-emerald-500">
              <ShieldCheck className="h-4 w-4" />
              <h4 className="font-mono text-sm font-bold text-foreground">
                2. The Hashable Protocol
              </h4>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
              An object is hashable only if its hash never mutates during its lifetime. Immutable types
              (<code>int</code>, <code>str</code>, <code>tuple</code>, <code>frozenset</code>) are
              hashable; mutable containers (<code>list</code>, <code>dict</code>, <code>set</code>) are
              unhashable.
            </p>
          </div>

          <div className="rounded-xl border border-border/80 bg-card p-4 transition-all hover:border-primary/40">
            <div className="flex items-center gap-2.5 text-amber-500">
              <Layers className="h-4 w-4" />
              <h4 className="font-mono text-sm font-bold text-foreground">
                3. Mathematical Set Algebra
              </h4>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
              Python sets natively execute Venn diagram operations: union (<code>|</code>),
              intersection (<code>&amp;</code>), difference (<code>-</code>), and symmetric difference
              (<code>^</code>) for high-speed relational queries.
            </p>
          </div>

          <div className="rounded-xl border border-border/80 bg-card p-4 transition-all hover:border-primary/40">
            <div className="flex items-center gap-2.5 text-rose-500">
              <Database className="h-4 w-4" />
              <h4 className="font-mono text-sm font-bold text-foreground">
                4. Safe Retrieval &amp; Fallbacks
              </h4>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
              Direct bracket indexing <code>d[key]</code> halts execution with a <code>KeyError</code>{" "}
              on missing keys. In contrast, <code>d.get(key, fallback)</code> gracefully provides a
              default value, essential for resilient APIs.
            </p>
          </div>
        </div>

        {/* Learning Objectives Checklist */}
        <div className="rounded-xl border border-border/80 bg-card p-4 sm:p-5">
          <h3 className="flex items-center gap-2 font-mono text-sm font-bold text-foreground">
            <ListChecks className="h-4 w-4 text-primary" />
            Curriculum Learning Objectives
          </h3>
          <ul className="mt-3 grid gap-2.5 sm:grid-cols-2">
            {(enriched.learning_objectives || [
              "Contrast hash-based collections (sets, dicts) with sequence collections (lists, tuples) for O(1) performance.",
              "Construct and manipulate sets, applying deduplication and set algebra operators (|, &, -, ^).",
              "Build and query dictionaries using key-value pairs, contrasting bracket access with safe .get().",
              "Analyze the Hashable protocol, identifying why mutable objects cannot serve as dictionary keys.",
              "Avoid initialization bugs, specifically recognizing that {} creates an empty dict while set() creates an empty set.",
              "Implement high-performance data processing patterns: membership testing and relational filtering.",
            ]).map((obj: string, i: number) => (
              <li key={i} className="flex items-start gap-2 text-xs text-muted-foreground">
                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-500" />
                <span>{obj}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* 4. SECTION 2: SYNTAX ANATOMY */}
      <section id="syntax-anatomy" className="space-y-6 pt-6">
        <div className="flex items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary/10 text-xs font-mono font-bold text-primary">
            02
          </span>
          <h2 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
            Syntax Anatomy &amp; The Empty Collection Trap
          </h2>
        </div>

        {/* The {} Trap Callout Box */}
        <div className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-4 sm:p-5 space-y-3">
          <div className="flex items-center gap-2 font-mono text-xs font-bold text-amber-600 dark:text-amber-400">
            <AlertTriangle className="h-4 w-4" />
            <span>Python Syntax Trap: Empty Dictionary vs. Empty Set</span>
          </div>
          <p className="text-xs leading-relaxed text-muted-foreground sm:text-sm">
            Because dictionaries existed in Python over a decade before sets were introduced in Python
            2.3, the empty curly braces <code>&#123;&#125;</code> were already reserved for dictionaries!
          </p>
          <div className="grid gap-3 sm:grid-cols-2 font-mono text-xs">
            <div className="rounded-lg border border-rose-500/20 bg-rose-500/5 p-3">
              <span className="text-rose-500 font-bold">d = &#123;&#125;</span>
              <p className="mt-1 text-muted-foreground text-[11px]">
                Creates an empty <strong>dict</strong>! Calling <code>d.add(1)</code> triggers{" "}
                <code className="text-rose-500">AttributeError: &apos;dict&apos; object has no attribute &apos;add&apos;</code>.
              </p>
            </div>
            <div className="rounded-lg border border-emerald-500/20 bg-emerald-500/5 p-3">
              <span className="text-emerald-500 font-bold">s = set()</span>
              <p className="mt-1 text-muted-foreground text-[11px]">
                Creates an empty <strong>set</strong>! Calling <code>s.add(1)</code> succeeds and
                stores <code>&#123;1&#125;</code>.
              </p>
            </div>
          </div>
        </div>

        {/* Visual Anatomy Grid */}
        <div className="grid gap-4 md:grid-cols-2">
          {/* Card 1: Set Operators */}
          <div className="rounded-xl border border-border/80 bg-card p-4">
            <div className="flex items-center justify-between border-b border-border/80 pb-2">
              <span className="font-mono text-xs font-bold text-primary">
                Set Operators: | &amp; - ^
              </span>
              <span className="rounded bg-primary/10 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-primary">
                Mathematical Algebra
              </span>
            </div>
            <div className="mt-3 space-y-2 text-xs text-muted-foreground">
              <p>Direct relational operators between two Python sets:</p>
              <div className="rounded-lg bg-bg-subtle p-2.5 font-mono text-[11px] text-foreground space-y-1">
                <div>a | b  {"//"} Union (elements in either)</div>
                <div>a &amp; b  {"//"} Intersection (elements in both)</div>
                <div>a - b  {"//"} Difference (in a but not in b)</div>
                <div>a ^ b  {"//"} Symmetric Diff (in a or b, not both)</div>
              </div>
            </div>
          </div>

          {/* Card 2: Safe Dict Access */}
          <div className="rounded-xl border border-border/80 bg-card p-4">
            <div className="flex items-center justify-between border-b border-border/80 pb-2">
              <span className="font-mono text-xs font-bold text-emerald-500">
                d.get(key, fallback)
              </span>
              <span className="rounded bg-emerald-500/10 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-emerald-500">
                Crash-Proof
              </span>
            </div>
            <div className="mt-3 space-y-2 text-xs text-muted-foreground">
              <p>Safe value extraction with optional default fallback:</p>
              <div className="rounded-lg bg-bg-subtle p-2.5 font-mono text-[11px] text-foreground">
                <div>user = &#123;&quot;role&quot;: &quot;admin&quot;&#125;</div>
                <div className="text-emerald-600 dark:text-emerald-400">
                  user.get(&quot;email&quot;, &quot;none&quot;) → &apos;none&apos;
                </div>
                <div className="mt-1 text-rose-500">
                  user[&quot;email&quot;] → Raises KeyError!
                </div>
              </div>
            </div>
          </div>

          {/* Card 3: remove vs discard */}
          <div className="rounded-xl border border-border/80 bg-card p-4">
            <div className="flex items-center justify-between border-b border-border/80 pb-2">
              <span className="font-mono text-xs font-bold text-amber-500">
                s.discard(x) vs. s.remove(x)
              </span>
              <span className="rounded bg-amber-500/10 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-amber-500">
                Idempotency
              </span>
            </div>
            <div className="mt-3 space-y-2 text-xs text-muted-foreground">
              <p>Deleting items from a set:</p>
              <div className="rounded-lg bg-bg-subtle p-2.5 font-mono text-[11px] text-foreground space-y-1">
                <div>s.discard(&quot;missing&quot;) → Safe! Does nothing.</div>
                <div className="text-rose-500">
                  s.remove(&quot;missing&quot;) → Raises KeyError!
                </div>
              </div>
            </div>
          </div>

          {/* Card 4: frozenset */}
          <div className="rounded-xl border border-border/80 bg-card p-4">
            <div className="flex items-center justify-between border-b border-border/80 pb-2">
              <span className="font-mono text-xs font-bold text-rose-500">
                frozenset([items])
              </span>
              <span className="rounded bg-rose-500/10 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-rose-500">
                Immutable Set
              </span>
            </div>
            <div className="mt-3 space-y-2 text-xs text-muted-foreground">
              <p>An immutable, hashable set suitable as a dictionary key:</p>
              <div className="rounded-lg bg-bg-subtle p-2.5 font-mono text-[11px] text-foreground">
                <div>fs = frozenset([&quot;read&quot;, &quot;write&quot;])</div>
                <div className="text-emerald-600 dark:text-emerald-400">
                  cache = &#123;fs: &quot;token_abc&quot;&#125;  {"//"} Valid key!
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 5. SECTION 3: EXECUTION ARCHITECTURE & HASH TABLE ENGINE */}
      <section id="execution-architecture" className="space-y-6 pt-6">
        <div className="flex items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary/10 text-xs font-mono font-bold text-primary">
            03
          </span>
          <h2 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
            Execution Architecture: CPython Hash Table &amp; Hashability
          </h2>
        </div>

        <div className="rounded-xl border border-border/80 bg-card p-4 sm:p-5 space-y-4">
          <div className="flex items-center gap-2 text-primary">
            <Cpu className="h-4 w-4" />
            <h3 className="font-mono text-sm font-bold text-foreground">
              How CPython Resolves Lookups in Amortized O(1) Time
            </h3>
          </div>
          <p className="text-xs leading-relaxed text-muted-foreground sm:text-sm">
            When you evaluate <code>&quot;admin&quot; in user_roles</code> or <code>cache[&quot;key&quot;]</code>,
            CPython calculates the 64-bit integer hash code using <code>hash(&quot;admin&quot;)</code>, masks
            it against the bucket array size, and immediately jumps to that memory slot. If two distinct
            keys hash to the same bucket index (a collision), CPython uses <em>open addressing with a
            perturb shift algorithm</em> to probe subsequent candidate slots until the exact key is matched.
          </p>

          {/* ASCII Architecture Diagram */}
          <div className="overflow-x-auto rounded-lg border border-border/80 bg-bg-subtle/80 p-3 sm:p-4 font-mono text-xs text-foreground">
            <pre className="leading-tight">
{`Visual Architecture: Hash Table Lookup Mechanics

Key: "admin" ---> hash("admin") = 8392104928103948123
                        |
                 [ Mask to Table Size: & (N - 1) ]
                        |
                        v
                 Bucket Index: #4
                        |
                 +--------------+
      Index #4   | Key: "admin" | ---> Points to Value: {"role": "root"}
                 +--------------+
                 (Direct O(1) Memory Lookup! Zero linear scanning!)`}
            </pre>
          </div>
        </div>

        {/* The Golden Rule of Hashability */}
        <div className="rounded-xl border border-border/80 bg-card p-4 sm:p-5 space-y-3">
          <div className="flex items-center gap-2 text-emerald-500">
            <ShieldCheck className="h-4 w-4" />
            <h3 className="font-mono text-sm font-bold text-foreground">
              The Golden Rule of Hashability: Why Mutable Lists Crash As Keys
            </h3>
          </div>
          <p className="text-xs leading-relaxed text-muted-foreground sm:text-sm">
            For an object to live in a set or serve as a dictionary key, it must implement{" "}
            <code>__hash__()</code> and <code>__eq__()</code>. The hash must remain <strong>constant</strong>{" "}
            for the object&apos;s entire lifetime. If Python permitted mutable lists as keys:
          </p>
          <div className="rounded-lg bg-bg-subtle p-3 font-mono text-xs text-rose-500">
            k = [1, 2]<br />
            d[k] = &quot;data&quot;   {"//"} Placed in bucket #3 based on hash([1, 2])<br />
            k.append(3)    {"//"} MUTATION! Hash changes, but item remains in bucket #3!<br />
            d[k]           {"//"} Searches bucket #7 -&gt; KEY LOST FOREVER IN MEMORY!
          </div>
          <p className="text-xs leading-relaxed text-muted-foreground sm:text-sm">
            To prevent table corruption, Python fails-closed by disabling <code>__hash__()</code> on all
            mutable containers (<code>list</code>, <code>dict</code>, <code>set</code>).
          </p>
        </div>
      </section>

      {/* 6. SECTION 4: COMPARISON MATRIX */}
      <section id="comparison-matrix" className="space-y-6 pt-6">
        <div className="flex items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary/10 text-xs font-mono font-bold text-primary">
            04
          </span>
          <h2 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
            Collection Comparison Matrix
          </h2>
        </div>

        <div className="overflow-x-auto rounded-xl border border-border/80">
          <table className="w-full text-left font-mono text-xs">
            <thead className="border-b border-border/80 bg-bg-subtle/80 text-foreground">
              <tr>
                <th className="p-3">Data Structure</th>
                <th className="p-3">Syntax</th>
                <th className="p-3">Lookup Time</th>
                <th className="p-3">Mutable?</th>
                <th className="p-3">Duplicates?</th>
                <th className="p-3">Ordering Guarantee</th>
                <th className="p-3">Hashable?</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/80 bg-card text-muted-foreground">
              <tr className="hover:bg-bg-subtle/40">
                <td className="p-3 font-semibold text-foreground">List (list)</td>
                <td className="p-3">[1, 2, 3]</td>
                <td className="p-3 text-rose-500 font-bold">O(N) search</td>
                <td className="p-3 text-emerald-500 font-bold">Yes</td>
                <td className="p-3 text-emerald-500 font-bold">Allowed</td>
                <td className="p-3">Insertion Index (0..N-1)</td>
                <td className="p-3 text-rose-500 font-bold">No</td>
              </tr>
              <tr className="hover:bg-bg-subtle/40">
                <td className="p-3 font-semibold text-foreground">Tuple (tuple)</td>
                <td className="p-3">(1, 2, 3)</td>
                <td className="p-3 text-rose-500 font-bold">O(N) search</td>
                <td className="p-3 text-rose-500 font-bold">No</td>
                <td className="p-3 text-emerald-500 font-bold">Allowed</td>
                <td className="p-3">Insertion Index (0..N-1)</td>
                <td className="p-3 text-emerald-500 font-bold">Yes (if contents are)</td>
              </tr>
              <tr className="hover:bg-bg-subtle/40">
                <td className="p-3 font-semibold text-foreground">Set (set)</td>
                <td className="p-3">&#123;1, 2, 3&#125;</td>
                <td className="p-3 text-emerald-500 font-bold">O(1) average</td>
                <td className="p-3 text-emerald-500 font-bold">Yes</td>
                <td className="p-3 text-rose-500 font-bold">Deduplicated</td>
                <td className="p-3">Unordered</td>
                <td className="p-3 text-rose-500 font-bold">No</td>
              </tr>
              <tr className="hover:bg-bg-subtle/40">
                <td className="p-3 font-semibold text-foreground">Dict (dict)</td>
                <td className="p-3">&#123;&quot;k&quot;: &quot;v&quot;&#125;</td>
                <td className="p-3 text-emerald-500 font-bold">O(1) average</td>
                <td className="p-3 text-emerald-500 font-bold">Yes</td>
                <td className="p-3 text-rose-500 font-bold">Unique Keys</td>
                <td className="p-3">Insertion Order (3.7+)</td>
                <td className="p-3 text-rose-500 font-bold">No</td>
              </tr>
              <tr className="hover:bg-bg-subtle/40">
                <td className="p-3 font-semibold text-foreground">FrozenSet (frozenset)</td>
                <td className="p-3">frozenset([1, 2])</td>
                <td className="p-3 text-emerald-500 font-bold">O(1) average</td>
                <td className="p-3 text-rose-500 font-bold">No</td>
                <td className="p-3 text-rose-500 font-bold">Deduplicated</td>
                <td className="p-3">Unordered</td>
                <td className="p-3 text-emerald-500 font-bold">Yes</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      {/* 7. SECTION 5: SYNTAX REFERENCE & SANDBOX */}
      <section id="syntax-reference" className="space-y-6 pt-6">
        <div className="flex items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary/10 text-xs font-mono font-bold text-primary">
            05
          </span>
          <h2 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
            Interactive Syntax Reference &amp; Sandbox
          </h2>
        </div>

        {/* Category Tabs */}
        <div className="flex flex-wrap gap-2 border-b border-border/80 pb-3">
          {[
            { id: "literals", label: "Set & Dict Literals" },
            { id: "setmath", label: "Set Algebra (|, &, -, ^)" },
            { id: "setmethods", label: "Set Methods (add, discard)" },
            { id: "dictbasics", label: "Dict Operations" },
            { id: "dictget", label: "Safe .get() Fallbacks" },
            { id: "frozenset", label: "FrozenSet as Keys" },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveCategory(tab.id as any)}
              className={`rounded-lg px-3 py-1.5 font-mono text-xs font-semibold transition-all ${
                activeCategory === tab.id
                  ? "bg-primary text-primary-foreground shadow-2xs"
                  : "border border-border/80 bg-card text-muted-foreground hover:bg-bg-subtle hover:text-foreground"
              } ${focusRing}`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Tab Content Box */}
        <div className="rounded-xl border border-border/80 bg-card p-4 sm:p-5">
          {activeCategory === "literals" && (
            <div className="space-y-3">
              <h3 className="font-mono text-sm font-bold text-foreground">
                Initializing Sets vs. Dictionaries
              </h3>
              <p className="text-xs text-muted-foreground">
                Demonstrates the empty constructor syntax and literal forms.
              </p>
              <CodeCard
                caption="Empty collection initialization"
                code={`# 1. Empty constructors\nempty_dict = {}\nempty_set = set()\n\nprint("empty_dict type:", type(empty_dict).__name__) # 'dict'\nprint("empty_set type: ", type(empty_set).__name__)  # 'set'\n\n# 2. Populated literals\ns = {1, 2, 2, 3, 3, 3}\nprint("Populated set (deduplicated):", sorted(s))\n\nd = {"name": "Alice", "role": "admin"}\nprint("Populated dict:", d)`}
                expectedOutput={`empty_dict type: dict\nempty_set type:  set\nPopulated set (deduplicated): [1, 2, 3]\nPopulated dict: {'name': 'Alice', 'role': 'admin'}`}
                runnable={true}
              />
            </div>
          )}

          {activeCategory === "setmath" && (
            <div className="space-y-3">
              <h3 className="font-mono text-sm font-bold text-foreground">
                Mathematical Set Algebra Operators
              </h3>
              <p className="text-xs text-muted-foreground">
                Unions, intersections, differences, and symmetric differences.
              </p>
              <CodeCard
                caption="Set algebra operations"
                code={`a = {"python", "go", "rust"}\nb = {"rust", "typescript", "c++"}\n\nprint("Union (a | b):", sorted(a | b))\nprint("Intersection (a & b):", sorted(a & b))\nprint("Difference (a - b):", sorted(a - b))\nprint("Symmetric Difference (a ^ b):", sorted(a ^ b))`}
                expectedOutput={`Union (a | b): ['c++', 'go', 'python', 'rust', 'typescript']\nIntersection (a & b): ['rust']\nDifference (a - b): ['go', 'python']\nSymmetric Difference (a ^ b): ['c++', 'go', 'python', 'typescript']`}
                runnable={true}
              />
            </div>
          )}

          {activeCategory === "setmethods" && (
            <div className="space-y-3">
              <h3 className="font-mono text-sm font-bold text-foreground">
                Set Mutation Methods: add() vs. discard()
              </h3>
              <p className="text-xs text-muted-foreground">
                Safe deletion using discard() avoids unexpected KeyError exceptions.
              </p>
              <CodeCard
                caption="Set methods demonstration"
                code={`tags = {"cloud", "security"}\ntags.add("k8s")\nprint("After add:", sorted(tags))\n\n# discard is safe when element is absent:\ntags.discard("ai")       # Does nothing, no error!\ntags.discard("cloud")    # Removes 'cloud'\nprint("After discards:", sorted(tags))\n\n# Pop returns and deletes an arbitrary item:\npopped = tags.pop()\nprint(f"Popped: {popped}, Remaining: {sorted(tags)}")`}
                expectedOutput={`After add: ['cloud', 'k8s', 'security']\nAfter discards: ['k8s', 'security']\nPopped: k8s, Remaining: ['security']`}
                runnable={true}
              />
            </div>
          )}

          {activeCategory === "dictbasics" && (
            <div className="space-y-3">
              <h3 className="font-mono text-sm font-bold text-foreground">
                Dictionary Mutation &amp; Iteration
              </h3>
              <p className="text-xs text-muted-foreground">
                Associative key-value updates, deletions, and view iteration.
              </p>
              <CodeCard
                caption="Dictionary iteration and mutation"
                code={`config = {"host": "localhost", "port": 8080}\nconfig["port"] = 9000      # Update existing key\nconfig["ssl"] = True       # Insert new key\nprint("Updated config:", config)\n\n# Iteration views:\nprint("Keys:  ", list(config.keys()))\nprint("Values:", list(config.values()))\n\nfor k, v in config.items():\n    print(f"  {k:<6} = {v}")`}
                expectedOutput={`Updated config: {'host': 'localhost', 'port': 9000, 'ssl': True}\nKeys:   ['host', 'port', 'ssl']\nValues: ['localhost', 9000, True]\n  host   = localhost\n  port   = 9000\n  ssl    = True`}
                runnable={true}
              />
            </div>
          )}

          {activeCategory === "dictget" && (
            <div className="space-y-3">
              <h3 className="font-mono text-sm font-bold text-foreground">
                Safe Key Retrieval with .get() Fallbacks
              </h3>
              <p className="text-xs text-muted-foreground">
                Avoids fatal KeyError crashes when parsing untrusted external JSON data.
              </p>
              <CodeCard
                caption="Direct bracket indexing vs dict.get"
                code={`payload = {"user_id": 42, "role": "editor"}\n\n# 1. Safe access with default fallbacks\ntheme = payload.get("theme", "system_dark")\navatar = payload.get("avatar_url") # Defaults to None\nprint(f"Theme: {theme} | Avatar: {avatar}")\n\n# 2. Contrast with KeyError\ntry:\n    missing = payload["theme"]\nexcept KeyError:\n    print("Direct bracket access payload['theme'] raised KeyError!")`}
                expectedOutput={`Theme: system_dark | Avatar: None\nDirect bracket access payload['theme'] raised KeyError!`}
                runnable={true}
              />
            </div>
          )}

          {activeCategory === "frozenset" && (
            <div className="space-y-3">
              <h3 className="font-mono text-sm font-bold text-foreground">
                FrozenSet: Immutable Hashable Sets
              </h3>
              <p className="text-xs text-muted-foreground">
                Enables composite permission sets to serve as dictionary keys.
              </p>
              <CodeCard
                caption="FrozenSet as hashable dictionary keys"
                code={`# Standard sets cannot be dictionary keys:\ntry:\n    invalid = {{1, 2}: "result"}\nexcept TypeError as e:\n    print("Set as key failed:", e)\n\n# frozenset is immutable and hashable:\nscope_admin = frozenset(["read", "write", "delete"])\nscope_viewer = frozenset(["read"])\n\npermission_cache = {\n    scope_admin: "ACCESS_GRANTED_FULL",\n    scope_viewer: "ACCESS_GRANTED_READ_ONLY"\n}\n\ncurrent_user_scope = frozenset(["read", "write", "delete"])\nprint("Resolved Permission:", permission_cache.get(current_user_scope))`}
                expectedOutput={`Set as key failed: unhashable type: 'set'\nResolved Permission: ACCESS_GRANTED_FULL`}
                runnable={true}
              />
            </div>
          )}
        </div>
      </section>

      {/* 8. SECTION 6: TIERED CODE WALKTHROUGHS */}
      <section id="walkthroughs" className="space-y-6 pt-6">
        <div className="flex items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary/10 text-xs font-mono font-bold text-primary">
            06
          </span>
          <h2 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
            Tiered Code Walkthroughs (Worked Examples)
          </h2>
        </div>

        <div className="space-y-6">
          {workedExamples.map((ex: any, idx: number) => {
            const heading = parseTierHeading(ex.title || `Level ${idx + 1}`);
            const isExpanded = expandedExample[idx] ?? true;

            return (
              <div
                key={idx}
                className="overflow-hidden rounded-xl border border-border/80 bg-card transition-all"
              >
                <div
                  className="flex cursor-pointer items-center justify-between border-b border-border/80 bg-bg-subtle/50 px-4 py-3 sm:px-5"
                  onClick={() =>
                    setExpandedExample((prev) => ({ ...prev, [idx]: !isExpanded }))
                  }
                >
                  <div className="flex flex-wrap items-center gap-2">
                    {heading.tier && (
                      <span className="rounded-md border border-primary/20 bg-primary/10 px-2 py-0.5 font-mono text-xs font-semibold text-primary">
                        {heading.tier.label}
                      </span>
                    )}
                    <h3 className="font-mono text-sm font-bold text-foreground">
                      {heading.cleanTitle}
                    </h3>
                  </div>
                  <button
                    type="button"
                    aria-label="Toggle walkthrough details"
                    className="rounded p-1 text-muted-foreground hover:bg-bg-subtle hover:text-foreground"
                  >
                    {isExpanded ? (
                      <ChevronRight className="h-4 w-4 rotate-90 transition-transform" />
                    ) : (
                      <ChevronRight className="h-4 w-4 transition-transform" />
                    )}
                  </button>
                </div>

                {isExpanded && (
                  <div className="space-y-4 p-4 sm:p-5">
                    <div className="rounded-lg border border-border/80 bg-bg-subtle/60 p-3 sm:p-4">
                      <div className="flex items-center gap-2 text-xs font-mono font-bold text-foreground">
                        <Terminal className="h-3.5 w-3.5 text-primary" />
                        Engineering Requirement
                      </div>
                      <p className="mt-1 text-xs leading-relaxed text-muted-foreground sm:text-sm">
                        {ex.problem}
                      </p>
                    </div>

                    <CodeCard
                      caption={`Solution Implementation: ${heading.cleanTitle}`}
                      code={ex.solution}
                      expectedOutput={ex.output}
                      runnable={true}
                    />

                    <div className="rounded-lg border border-primary/10 bg-primary/5 p-3 sm:p-4">
                      <div className="flex items-center gap-2 text-xs font-mono font-bold text-primary">
                        <Lightbulb className="h-3.5 w-3.5" />
                        Architectural Breakdown &amp; Performance Highlights
                      </div>
                      <p className="mt-1 text-xs leading-relaxed text-muted-foreground sm:text-sm">
                        {ex.explanation}
                      </p>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* 9. SECTION 7: ANTI-PATTERNS & PITFALLS */}
      <section id="anti-patterns" className="space-y-6 pt-6">
        <div className="flex items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary/10 text-xs font-mono font-bold text-primary">
            07
          </span>
          <h2 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
            Anti-Patterns &amp; Critical Pitfalls
          </h2>
        </div>

        <p className="text-xs leading-relaxed text-muted-foreground sm:text-sm">
          Avoid these 6 common traps—from the empty set initialization gotcha to mutating hash tables
          during active iteration.
        </p>

        <div className="space-y-4">
          {pitfalls.map((pit: any, idx: number) => {
            const heading = parseTierHeading(pit.name || `Pitfall ${idx + 1}`);
            const isExpanded = expandedPitfall[idx] ?? true;

            return (
              <div
                key={idx}
                className="overflow-hidden rounded-xl border border-rose-500/20 bg-card transition-all"
              >
                <div
                  className="flex cursor-pointer items-center justify-between border-b border-rose-500/20 bg-rose-500/5 px-4 py-3 sm:px-5"
                  onClick={() =>
                    setExpandedPitfall((prev) => ({ ...prev, [idx]: !isExpanded }))
                  }
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <AlertTriangle className="h-4 w-4 text-rose-500" />
                    <span className="font-mono text-xs font-bold text-rose-600 dark:text-rose-400">
                      {heading.tier ? `[${heading.tier.label}] ` : ""}
                      {heading.cleanTitle}
                    </span>
                  </div>
                  <button
                    type="button"
                    aria-label="Toggle pitfall view"
                    className="rounded p-1 text-muted-foreground hover:bg-bg-subtle hover:text-foreground"
                  >
                    {isExpanded ? (
                      <ChevronRight className="h-4 w-4 rotate-90 transition-transform" />
                    ) : (
                      <ChevronRight className="h-4 w-4 transition-transform" />
                    )}
                  </button>
                </div>

                {isExpanded && (
                  <div className="space-y-4 p-4 sm:p-5">
                    <div className="grid gap-4 md:grid-cols-2">
                      <div className="space-y-2">
                        <div className="flex items-center gap-1.5 font-mono text-xs font-bold text-rose-500">
                          <Bug className="h-3.5 w-3.5" />
                          <span>Defective Implementation</span>
                        </div>
                        <div className="rounded-lg border border-rose-500/30 bg-rose-500/5 p-3 font-mono text-xs text-foreground">
                          <pre className="whitespace-pre-wrap">{pit.buggy_code}</pre>
                        </div>
                        <div className="text-[11px] text-rose-600 dark:text-rose-400">
                          <strong>Failure Symptom:</strong> {pit.error_behavior}
                        </div>
                      </div>

                      <div className="space-y-2">
                        <div className="flex items-center gap-1.5 font-mono text-xs font-bold text-emerald-500">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          <span>Production-Safe Solution</span>
                        </div>
                        <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/5 p-3 font-mono text-xs text-foreground">
                          <pre className="whitespace-pre-wrap">{pit.how_to_fix}</pre>
                        </div>
                      </div>
                    </div>

                    <div className="rounded-lg border border-border/80 bg-bg-subtle p-3 text-xs leading-relaxed text-muted-foreground">
                      <strong>Root Cause:</strong> {pit.why_it_happens}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* 10. SECTION 8: REAL-WORLD SYSTEMS */}
      <section id="real-world" className="space-y-6 pt-6">
        <div className="flex items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary/10 text-xs font-mono font-bold text-primary">
            08
          </span>
          <h2 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
            Real-World Production Architectures
          </h2>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          {realWorld.map((rw: any, idx: number) => {
            const heading = parseTierHeading(rw.title || `Tier ${idx + 1}`);

            return (
              <div
                key={idx}
                className="flex flex-col justify-between rounded-xl border border-border/80 bg-card p-4 transition-all hover:border-primary/40 sm:p-5"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="rounded bg-primary/10 px-2 py-0.5 font-mono text-[10px] font-bold text-primary">
                      {rw.industry || "Infrastructure"}
                    </span>
                    {heading.tier && (
                      <span className="font-mono text-[10px] text-muted-foreground">
                        {heading.tier.label}
                      </span>
                    )}
                  </div>
                  <h3 className="font-mono text-sm font-bold text-foreground">
                    {heading.cleanTitle}
                  </h3>
                  <p className="text-xs text-muted-foreground">{rw.company_context}</p>
                  <div className="rounded-lg bg-bg-subtle p-2.5 font-mono text-[11px] text-foreground">
                    <pre className="whitespace-pre-wrap">{rw.code}</pre>
                  </div>
                </div>
                <div className="mt-4 border-t border-border/80 pt-3 text-[11px] text-muted-foreground">
                  {rw.explanation}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 11. SECTION 9: INDUSTRY CASE STUDY */}
      <section id="case-study" className="space-y-6 pt-6">
        <div className="flex items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary/10 text-xs font-mono font-bold text-primary">
            09
          </span>
          <h2 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
            Production Case Study: Distributed RBAC Security Gateway
          </h2>
        </div>

        <div className="rounded-xl border border-border/80 bg-card p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/80 pb-3">
            <div className="flex items-center gap-2">
              <Server className="h-4 w-4 text-primary" />
              <span className="font-mono text-sm font-bold text-foreground">
                Security Architecture: Zero-Loop Token Scope Authorization
              </span>
            </div>
            <span className="rounded bg-emerald-500/10 px-2 py-0.5 font-mono text-xs font-semibold text-emerald-600 dark:text-emerald-400">
              Sub-Microsecond Evaluation
            </span>
          </div>

          <p className="text-xs leading-relaxed text-muted-foreground sm:text-sm">
            In microservices handling millions of incoming requests per second, evaluating whether an
            authenticated OAuth2 bearer token possesses the necessary permissions for an API endpoint
            cannot afford linear loop traversals. By caching user scopes as a <code>frozenset</code>,
            authorization becomes a single, highly optimized C-level subset query{" "}
            <code>endpoint_scopes.issubset(token_scopes)</code>, executing in under <strong>0.3 microseconds</strong>{" "}
            per request.
          </p>

          <div className="rounded-lg border border-border/80 bg-bg-subtle p-3.5 font-mono text-xs text-foreground">
            <pre className="whitespace-pre-wrap">
{`# Precompiled FrozenSet Requirements on Route Definition:
ROUTE_SCOPES = frozenset(["billing:read", "billing:export"])

# O(1) Instantaneous Invariant Check on Request Ingestion:
def authorize_request(token_scopes: frozenset[str]) -> bool:
    return ROUTE_SCOPES.issubset(token_scopes)`}
            </pre>
          </div>
        </div>
      </section>

      {/* 12. SECTION 10: GUIDED EXERCISES */}
      <section id="guided-exercises" className="space-y-6 pt-6">
        <div className="flex items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary/10 text-xs font-mono font-bold text-primary">
            10
          </span>
          <h2 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
            Guided Practice Labs
          </h2>
        </div>

        <RevealNotice message={secrets.noticeFor(labsPath)} />
        <div className="space-y-6">
          {guidedExercises.map((ex: any, idx: number) => {
            const hasSolution = showSolution[idx] ?? false;
            const hasHint = showHint[idx] ?? false;
            const labHints = secrets.get<string[]>(`${labsPath}.${idx}.hints`) ?? [];
            const labSolution = secrets.get<string>(`${labsPath}.${idx}.solution`);
            const labTests = secrets.get<{ expected?: string }[]>(`${labsPath}.${idx}.test_cases`);

            return (
              <div key={ex.id || idx} className="rounded-xl border border-border/80 bg-card p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/80 pb-3">
                  <div className="flex items-center gap-2">
                    <span className="rounded-md bg-primary/10 px-2 py-0.5 font-mono text-xs font-bold text-primary">
                      Lab {idx + 1}
                    </span>
                    <h3 className="font-mono text-sm font-bold text-foreground">{ex.title}</h3>
                  </div>
                  <span className="rounded bg-amber-500/10 px-2 py-0.5 font-mono text-xs font-semibold text-amber-600 dark:text-amber-400">
                    {ex.difficulty || "Medium"}
                  </span>
                </div>

                <p className="text-xs leading-relaxed text-muted-foreground sm:text-sm">
                  {ex.prompt}
                </p>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs font-mono text-muted-foreground">
                    <span>Starter Template:</span>
                  </div>
                  <div className="rounded-lg border border-border/80 bg-bg-subtle p-3 font-mono text-xs text-foreground">
                    <pre className="whitespace-pre-wrap">{ex.starter_code}</pre>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => toggleHint(idx)}
                    className={`inline-flex items-center gap-1.5 rounded-lg border border-border/80 bg-card px-3 py-1.5 font-mono text-xs font-semibold text-foreground hover:bg-bg-subtle ${focusRing}`}
                  >
                    <Lightbulb className="h-3.5 w-3.5 text-amber-500" />
                    <span>{hasHint ? "Hide Hints" : "View Hints"}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => toggleSolution(idx)}
                    className={`inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 font-mono text-xs font-semibold text-primary-foreground hover:bg-primary/90 ${focusRing}`}
                  >
                    {hasSolution ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                    <span>{hasSolution ? "Hide Solution" : "Reveal Verified Solution"}</span>
                  </button>
                </div>

                {hasHint && labHints.length > 0 && (
                  <div className="rounded-lg border border-amber-500/20 bg-amber-500/5 p-3 text-xs space-y-1.5 text-muted-foreground">
                    <span className="font-mono font-bold text-amber-600 dark:text-amber-400">
                      Implementation Clues:
                    </span>
                    <ul className="list-inside list-disc space-y-1">
                      {labHints.map((hint: string, hIdx: number) => (
                        <li key={hIdx}>{hint}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {hasSolution && (
                  <div className="space-y-3 pt-2">
                    <div className="flex items-center gap-2 font-mono text-xs font-bold text-emerald-500">
                      <CheckCircle2 className="h-4 w-4" />
                      <span>Verified Model Solution:</span>
                    </div>
                    <CodeCard
                      caption={`Solution for Lab ${idx + 1}: ${ex.title}`}
                      code={labSolution ?? ""}
                      expectedOutput={labTests?.[0]?.expected}
                      runnable={true}
                    />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* 13. SECTION 11: PRACTICE TASKS */}
      <section id="practice-tasks" className="space-y-6 pt-6">
        <div className="flex items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary/10 text-xs font-mono font-bold text-primary">
            11
          </span>
          <h2 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
            Independent Practice Tasks
          </h2>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <div className="rounded-xl border border-border/80 bg-card p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-mono text-xs font-bold text-emerald-500">Task 1</span>
              <span className="rounded bg-emerald-500/10 px-2 py-0.5 font-mono text-[10px] font-semibold text-emerald-500">
                Beginner
              </span>
            </div>
            <h3 className="font-mono text-sm font-bold text-foreground">
              Venn Anomaly Detector
            </h3>
            <p className="text-xs text-muted-foreground">
              Write <code>find_anomalies(baseline, sample)</code> using symmetric difference{" "}
              <code>baseline ^ sample</code> to isolate newly introduced or dropped telemetry metrics.
            </p>
          </div>

          <div className="rounded-xl border border-border/80 bg-card p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-mono text-xs font-bold text-amber-500">Task 2</span>
              <span className="rounded bg-amber-500/10 px-2 py-0.5 font-mono text-[10px] font-semibold text-amber-500">
                Intermediate
              </span>
            </div>
            <h3 className="font-mono text-sm font-bold text-foreground">
              Composite Permission Hash
            </h3>
            <p className="text-xs text-muted-foreground">
              Construct a security dispatcher that maps <code>frozenset([role, scope])</code> tuples
              to authorized rate limits, proving that frozensets function as valid dictionary keys.
            </p>
          </div>

          <div className="rounded-xl border border-border/80 bg-card p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-mono text-xs font-bold text-rose-500">Task 3</span>
              <span className="rounded bg-rose-500/10 px-2 py-0.5 font-mono text-[10px] font-semibold text-rose-500">
                Advanced
              </span>
            </div>
            <h3 className="font-mono text-sm font-bold text-foreground">
              Multi-Source Data Reconciler
            </h3>
            <p className="text-xs text-muted-foreground">
              Combine three database cluster exports (Node A, Node B, Node C) using set unions and
              intersections to identify consensus records present on all 3 nodes.
            </p>
          </div>
        </div>
      </section>

      {/* 14. SECTION 12: KEY TAKEAWAYS & CHEAT SHEET */}
      <section id="takeaways-glossary" className="space-y-6 pt-6">
        <div className="flex items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary/10 text-xs font-mono font-bold text-primary">
            12
          </span>
          <h2 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
            Key Takeaways &amp; Cheat Sheet
          </h2>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="rounded-xl border border-border/80 bg-card p-5 space-y-3">
            <h3 className="flex items-center gap-2 font-mono text-sm font-bold text-foreground">
              <CheckCircle2 className="h-4 w-4 text-emerald-500" />
              Core Invariants
            </h3>
            <ul className="space-y-2 text-xs text-muted-foreground">
              {(enriched.key_takeaways || [
                "Sets and dictionaries rely on hash tables, providing instantaneous O(1) lookups, insertions, and deletions.",
                "Sets store unique elements only; duplicate additions are discarded automatically.",
                "Empty curly braces {} create an empty dictionary; use set() to create an empty set.",
                "Set elements and dictionary keys must be hashable; mutable objects (lists, sets, dicts) are unhashable.",
                "Use d.get(key, fallback) for safe value retrieval to avoid fatal KeyError exceptions.",
                "Use s.discard(item) instead of s.remove(item) when you do not want missing items to raise an error.",
                "Set algebra operators (|, &, -, ^) enable declarative, high-speed relational comparisons.",
              ]).map((t: string, i: number) => (
                <li key={i} className="flex items-start gap-2">
                  <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
                  <span>{t}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-xl border border-border/80 bg-card p-5 space-y-3">
            <h3 className="flex items-center gap-2 font-mono text-sm font-bold text-foreground">
              <FileText className="h-4 w-4 text-primary" />
              Quick Reference Card
            </h3>
            <div className="space-y-1.5 font-mono text-xs text-muted-foreground">
              {(enriched.cheat_sheet_reference || [
                "s = set() — Create an empty set (NOT {}).",
                "d = {} — Create an empty dictionary.",
                "s.add(x) / s.discard(x) — Add or safely remove item from set.",
                "a | b / a & b — Set union / intersection.",
                "a - b / a ^ b — Set difference / symmetric difference.",
                "d.get(k, default) — Safe dictionary lookup with fallback.",
                "d.items() — Iterate over (key, value) pairs.",
                "d.keys() / d.values() — Iterate over keys / values.",
                "frozenset(iterable) — Immutable, hashable set suitable as dict key.",
              ]).map((cs: string, i: number) => (
                <div key={i} className="rounded bg-bg-subtle/80 p-1.5">
                  {cs}
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 15. SECTION 13: QUIZ BOOSTER */}
      <section id="quiz-booster" className="space-y-6 pt-6">
        <div className="flex items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary/10 text-xs font-mono font-bold text-primary">
            13
          </span>
          <h2 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
            Interactive Knowledge Booster ({additionalQuizzes.length} Questions)
          </h2>
        </div>

        <p className="text-xs leading-relaxed text-muted-foreground sm:text-sm">
          Test your mastery of hash tables, the Hashable protocol, and set algebra operators. Instant
          feedback explains each question.
        </p>

        <RevealNotice message={secrets.noticeFor(quizPath)} />
        <div className="space-y-4">
          {additionalQuizzes.map((quiz: any, qIdx: number) => {
            const selectedOpt = quizAnswers[qIdx];
            const isAnswered = revealedQuiz[qIdx] ?? false;
            const quizAnswer = secrets.get<number>(`${quizPath}.${qIdx}.answer`);
            const isCorrect = selectedOpt === quizAnswer;

            return (
              <div
                key={quiz.id || qIdx}
                className="rounded-xl border border-border/80 bg-card p-4 sm:p-5 space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="rounded bg-primary/10 px-2 py-0.5 font-mono text-xs font-bold text-primary">
                      Q{qIdx + 1}
                    </span>
                    <span className="font-mono text-xs text-muted-foreground capitalize">
                      [{quiz.difficulty || "medium"}]
                    </span>
                  </div>
                  {isAnswered && (
                    <span
                      className={`inline-flex items-center gap-1 rounded px-2 py-0.5 font-mono text-xs font-bold ${
                        isCorrect
                          ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                          : "bg-rose-500/10 text-rose-600 dark:text-rose-400"
                      }`}
                    >
                      {isCorrect ? "Correct" : "Incorrect"}
                    </span>
                  )}
                </div>

                <div
                  className="text-xs font-semibold text-foreground leading-relaxed max-w-none"
                  dangerouslySetInnerHTML={{ __html: quiz.q }}
                />

                <div className="grid gap-2 sm:grid-cols-2 pt-1">
                  {quiz.options.map((opt: string, optIdx: number) => {
                    let optStyle =
                      "border-border/80 bg-card text-muted-foreground hover:bg-bg-subtle hover:text-foreground";

                    if (isAnswered) {
                      if (optIdx === quizAnswer) {
                        optStyle =
                          "border-emerald-500/40 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 font-semibold";
                      } else if (optIdx === selectedOpt) {
                        optStyle =
                          "border-rose-500/40 bg-rose-500/10 text-rose-600 dark:text-rose-400";
                      }
                    }

                    return (
                      <button
                        key={optIdx}
                        type="button"
                        onClick={() => handleSelectQuizOption(qIdx, optIdx)}
                        disabled={isAnswered}
                        className={`flex items-center justify-between rounded-lg border p-2.5 text-left font-mono text-xs transition-all ${optStyle} ${focusRing}`}
                      >
                        <span>{opt}</span>
                        {isAnswered && optIdx === quizAnswer && (
                          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500" />
                        )}
                      </button>
                    );
                  })}
                </div>

                {isAnswered && (
                  <div className="rounded-lg border border-border/80 bg-bg-subtle p-3 text-xs leading-relaxed text-muted-foreground">
                    <strong className="text-foreground">Explanation: </strong>
                    {secrets.get<string>(`${quizPath}.${qIdx}.explain`)}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* 16. SECTION 14: FAQ & STUDY GUIDE */}
      <section id="faq-reference" className="space-y-6 pt-6">
        <div className="flex items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary/10 text-xs font-mono font-bold text-primary">
            14
          </span>
          <h2 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
            Frequently Asked Questions &amp; Study Guide
          </h2>
        </div>

        <div className="rounded-xl border border-border/80 bg-card p-5 space-y-4">
          <div className="space-y-4">
            {(enriched.faq || [
              {
                question: "Why does s = {} create a dictionary instead of a set?",
                answer:
                  "Dictionaries were part of Python from its initial release in 1991, using {} as literal syntax. Sets were added much later in Python 2.3. To preserve backwards compatibility for existing code, {} remained dedicated to empty dictionaries, requiring set() for empty sets.",
              },
              {
                question: "Why can't I use a list as a dictionary key or set item?",
                answer:
                  "Hash tables require keys to be immutable so their hash code (and bucket location) never changes. Because lists are mutable, their contents can change at runtime, which would misplace the item in the hash table. Use an immutable tuple instead: (1, 2, 3).",
              },
              {
                question: "What happens if two different keys have the same hash code?",
                answer:
                  "This is called a hash collision. Python handles collisions gracefully using open addressing with a perturb shift algorithm. It probes subsequent candidate slots in the table until it finds either the matching key or an empty slot, ensuring correctness even when hashes collide.",
              },
              {
                question: "When should I use s.discard() instead of s.remove()?",
                answer:
                  "Use s.discard(x) when you want idempotent removal (remove x if it exists, otherwise do nothing). Use s.remove(x) only when the absence of x indicates an exceptional error condition that should raise a KeyError.",
              },
            ]).map((faqItem: any, i: number) => (
              <div key={i} className="border-b border-border/80 pb-3 last:border-none last:pb-0">
                <h3 className="font-mono text-xs font-bold text-foreground">
                  Q: {faqItem.question}
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
                  {faqItem.answer}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 17. FOOTER NAVIGATION */}
      <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-border/80 pt-6">
        <Link
          href="/lesson/comprehensions"
          className={`inline-flex items-center gap-1.5 rounded-lg border border-border/80 bg-card px-4 py-2 font-mono text-xs font-semibold text-foreground hover:bg-bg-subtle ${focusRing}`}
        >
          <ChevronLeft className="h-4 w-4" />
          <span>Previous: List Comprehensions</span>
        </Link>
        <Link
          href="/lesson/dictionaries"
          className={`inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 font-mono text-xs font-semibold text-primary-foreground hover:bg-primary/90 ${focusRing}`}
        >
          <span>Next: Dictionaries &amp; Hash Maps</span>
          <ArrowRight className="h-4 w-4" />
        </Link>
      </footer>
    </div>
  );
}
