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
  Key,
} from "lucide-react";
import { CodeCard } from "@/components/code";
import type { LessonSummary } from "@/lib/assessment-contract";
import lessonData from "@/content/lessons-public/dictionaries.json";
import { useLessonSecrets } from "./use-lesson-secrets";
import { parseTierHeading } from "@/lib/level-tiers";
import { focusRing, RevealNotice } from "./shared";

const NAV_ITEMS = [
  { id: "foundations", label: "01 / Foundations" },
  { id: "syntax-anatomy", label: "02 / Syntax Anatomy" },
  { id: "execution-architecture", label: "03 / Compact Hash Table" },
  { id: "comparison-matrix", label: "04 / Collection Matrix" },
  { id: "syntax-reference", label: "05 / Syntax Sandbox" },
  { id: "walkthroughs", label: "06 / Walkthroughs" },
  { id: "anti-patterns", label: "07 / Anti-Patterns" },
  { id: "real-world", label: "08 / Production Systems" },
  { id: "case-study", label: "09 / In-Memory Cache" },
  { id: "guided-exercises", label: "10 / Guided Labs" },
  { id: "practice-tasks", label: "11 / Practice Tasks" },
  { id: "takeaways-glossary", label: "12 / Key Takeaways" },
  { id: "quiz-booster", label: "13 / Quiz Booster" },
  { id: "faq-reference", label: "14 / Study Guide" },
];

export function DictionariesView({ lesson, signedIn = false }: { lesson: LessonSummary; signedIn?: boolean }) {
  const secrets = useLessonSecrets(lesson.id, signedIn);
  const enriched = (lessonData as any).enriched_content || {};
  const workedExamples = enriched.worked_examples || (lessonData as any).worked_examples || [];
  const pitfalls = enriched.common_pitfalls || (lessonData as any).common_pitfalls || [];
  const realWorld = (lessonData as any).real_world_examples || enriched.real_world_examples || [];
  const guidedExercises = enriched.exercises || (lessonData as any).exercises || [];
  const additionalQuizzes = enriched.quiz_questions || [];
  // Secret paths mirror the arrays rendered above (enriched content wins).
  const labsPath = enriched.exercises ? "enriched_content.exercises" : "exercises";
  const boosterPath = "enriched_content.quiz_questions";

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
  const [syntaxTab, setSyntaxTab] = useState<"construction" | "retrieval" | "mutation" | "views" | "algebra">("construction");

  // Solution display state
  const [revealedSolutions, setRevealedSolutions] = useState<Record<string, boolean>>({});
  const toggleSolution = async (id: string, idx: number) => {
    if (!revealedSolutions[id] && !(await secrets.reveal(`${labsPath}.${idx}.solution`))) return;
    setRevealedSolutions((prev) => ({ ...prev, [id]: !prev[id] }));
  };
  const [revealedHints, setRevealedHints] = useState<Record<string, boolean>>({});
  const toggleHints = async (id: string, idx: number) => {
    if (!revealedHints[id] && !(await secrets.reveal(`${labsPath}.${idx}.hints`, `${labsPath}.${idx}.test_cases`))) return;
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
    if (!(await secrets.reveal(`${boosterPath}.${qIdx}.answer`, `${boosterPath}.${qIdx}.explain`))) return;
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
      <section className="relative overflow-hidden rounded-3xl border border-border/70 bg-gradient-to-br from-card via-card/90 to-amber-500/5 p-6 sm:p-8 lg:p-10 shadow-sm">
        <div className="relative z-10 space-y-6">
          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/30 bg-amber-500/10 px-3 py-1 text-xs font-semibold text-amber-600 dark:text-amber-400">
              <Key className="h-3.5 w-3.5" />
              Module 04 &bull; Lesson 02
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/30 bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
              <Zap className="h-3.5 w-3.5" />
              PEP 468 Compact Hash Tables
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
              <CheckCircle2 className="h-3.5 w-3.5" />
              Python 3.7+ Guaranteed Order
            </span>
          </div>

          <div className="space-y-3">
            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-foreground">
              Dictionaries &amp; Hash Maps
            </h1>
            <p className="max-w-3xl text-base sm:text-lg text-muted-foreground leading-relaxed">
              Master the foundational data structure of Python. From CPython&apos;s PEP 468 compact hash table architecture
              and $O(1)$ amortized lookups to dynamic dictionary views, LIFO eviction with <code>popitem()</code>,
              and enterprise in-memory cache patterns.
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
                {enriched.time_estimate_minutes || lesson.minutes || 15} mins
              </p>
              <p className="text-xs text-muted-foreground mt-0.5">Deep architectural dive</p>
            </div>

            <div className="rounded-2xl border border-border/60 bg-background/60 p-4 backdrop-blur-sm">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                <Key className="h-4 w-4 text-amber-500" />
                Key Invariant
              </div>
              <p className="mt-2 text-2xl font-bold text-foreground">Hashable</p>
              <p className="text-xs text-muted-foreground mt-0.5">Immutable keys only</p>
            </div>

            <div className="rounded-2xl border border-border/60 bg-background/60 p-4 backdrop-blur-sm">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                <Cpu className="h-4 w-4 text-emerald-500" />
                Lookup Cost
              </div>
              <p className="mt-2 text-2xl font-bold text-foreground">O(1)</p>
              <p className="text-xs text-muted-foreground mt-0.5">Hash table direct index</p>
            </div>

            <div className="rounded-2xl border border-border/60 bg-background/60 p-4 backdrop-blur-sm">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                <ListChecks className="h-4 w-4 text-indigo-500" />
                Challenges
              </div>
              <p className="mt-2 text-2xl font-bold text-foreground">
                {additionalQuizzes.length || 17} Checks
              </p>
              <p className="text-xs text-muted-foreground mt-0.5">Interactive assessment</p>
            </div>
          </div>

          {/* Learning Objectives */}
          {enriched.learning_objectives && enriched.learning_objectives.length > 0 && (
            <div className="rounded-2xl border border-border/70 bg-background/40 p-5 mt-4">
              <h2 className="text-sm font-bold uppercase tracking-wider text-foreground flex items-center gap-2 mb-3">
                <Sparkles className="h-4 w-4 text-amber-500" />
                What You Will Master
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {enriched.learning_objectives.map((obj: string, i: number) => (
                  <div key={i} className="flex items-start gap-2.5 text-xs sm:text-sm text-muted-foreground">
                    <CheckCircle2 className="h-4 w-4 text-primary shrink-0 mt-0.5" />
                    <span>{obj}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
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
              A Python <strong className="text-foreground">dictionary (<code>dict</code>)</strong> is an associative array
              mapping unique, immutable <strong className="text-foreground">keys</strong> to arbitrary <strong className="text-foreground">values</strong>.
              Unlike sequence collections (lists and tuples) where items are accessed via positional indices (<code>0, 1, 2, ...</code>),
              dictionaries allow instantaneous $O(1)$ access using semantic keys: <code>user[&quot;email&quot;]</code>, <code>metrics[&quot;p99_latency&quot;]</code>,
              or coordinate tuples <code>coords[(40.7128, -74.0060)]</code>.
            </p>
            <p>
              Underneath Python&apos;s surface, dictionaries are the engine that runs the language itself. Module namespaces,
              class attribute tables (<code>__dict__</code>), function keyword arguments (<code>**kwargs</code>), and global variable scopes
              (<code>globals()</code>) are all implemented directly as Python dictionaries.
            </p>
            <div className="rounded-xl border border-primary/20 bg-primary/5 p-4 text-xs space-y-2">
              <span className="font-semibold text-primary flex items-center gap-1.5">
                <Zap className="h-4 w-4" />
                Guaranteed Insertion Order (Python 3.7+ / PEP 468)
              </span>
              <p className="text-muted-foreground">
                Since Python 3.7 (originally an implementation detail in CPython 3.6), dictionaries are guaranteed by the language specification
                to strictly preserve insertion order. When you iterate over a dictionary, items yield in the exact order they were inserted.
              </p>
            </div>
          </div>

          <div className="rounded-2xl border border-border/70 bg-card/60 p-5 space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-foreground flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-emerald-500" />
              Dictionary Invariant Rules
            </h3>
            <ul className="space-y-2.5 text-xs text-muted-foreground">
              <li className="flex items-start gap-2">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 mt-1.5 shrink-0" />
                <span><strong>Key Immutability:</strong> Keys must be hashable (implementing <code>__hash__()</code> and <code>__eq__()</code>). Strings, numbers, and frozen tuples are allowed; lists and dicts are not.</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 mt-1.5 shrink-0" />
                <span><strong>Key Uniqueness:</strong> Inserting a duplicate key silently overwrites the previous value at that key.</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 mt-1.5 shrink-0" />
                <span><strong>Value Arbitrariness:</strong> Values can be any Python object, mutable or immutable, nested to arbitrary depth.</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 mt-1.5 shrink-0" />
                <span><strong>Dynamic View Objects:</strong> <code>keys()</code>, <code>values()</code>, and <code>items()</code> return live views that reflect updates without copying memory.</span>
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
            02 / Syntax Anatomy &amp; Construction Paradigms
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="rounded-xl border border-border/70 bg-card p-5 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-primary">Literal &amp; Constructor</span>
              <span className="text-[10px] font-mono text-muted-foreground">Standard &amp; Clean</span>
            </div>
            <pre className="text-xs font-mono bg-muted/50 p-3 rounded-lg border border-border/50 text-foreground overflow-x-auto">
{`# 1. Standard literal syntax
user = {"id": 101, "role": "admin", "active": True}

# 2. Keyword constructor (clean identifiers)
params = dict(timeout=30, retries=3, debug=False)

# 3. From iterable of key-value 2-tuples
pairs = dict([("region", "us-east-1"), ("tier", "p2")])`}
            </pre>
            <p className="text-xs text-muted-foreground">
              Literal syntax <code>&#123;&quot;a&quot;: 1&#125;</code> compiles down to the <code>BUILD_MAP</code> CPython bytecode instruction,
              making it measurably faster than invoking the callable <code>dict()</code> constructor.
            </p>
          </div>

          <div className="rounded-xl border border-border/70 bg-card p-5 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-amber-500">Zip Pairing &amp; Comprehensions</span>
              <span className="text-[10px] font-mono text-muted-foreground">Dynamic Generation</span>
            </div>
            <pre className="text-xs font-mono bg-muted/50 p-3 rounded-lg border border-border/50 text-foreground overflow-x-auto">
{`# 1. Parallel iterable pairing with zip()
headers = ["Host", "User-Agent", "Accept"]
values = ["api.pylabs.org", "curl/8.1", "*/*"]
req_headers = dict(zip(headers, values))

# 2. Dictionary comprehension with filtering
squares = {x: x**2 for x in range(6) if x % 2 == 0}
# Result: {0: 0, 2: 4, 4: 16}`}
            </pre>
            <p className="text-xs text-muted-foreground">
              <code>dict(zip(keys, values))</code> cleanly fuses two equal-length iterables in $O(N)$ linear time without manual indexing.
            </p>
          </div>
        </div>
      </section>

      {/* 5. Section 03: CPython Hash Table & Compact Dict Architecture */}
      <section id="execution-architecture" className="space-y-6 scroll-mt-28">
        <div className="flex items-center gap-2.5 border-b border-border/70 pb-3">
          <Cpu className="h-6 w-6 text-emerald-500" />
          <h2 className="text-2xl font-bold tracking-tight text-foreground">
            03 / CPython Architecture: The PEP 468 Compact Hash Table
          </h2>
        </div>

        <div className="rounded-2xl border border-border/70 bg-card p-6 space-y-6">
          <div className="space-y-3">
            <h3 className="text-base font-bold text-foreground">
              How PEP 468 Slashed Dict Memory by 25% and Guaranteed Order
            </h3>
            <p className="text-sm text-muted-foreground leading-relaxed">
              Prior to Python 3.6, CPython implemented dictionaries as a classic sparse hash table where each row in an allocated 
              bucket table held a full 24-byte struct <code>(hash, key_ptr, value_ptr)</code>. To maintain $O(1)$ lookups without excessive collisions,
              hash tables maintain a low load factor ($&lt; 66\%$), leaving roughly one-third of the array completely empty (<code>DKIX_EMPTY</code>),
              wasting massive RAM and causing iteration order to depend on memory address hashes.
            </p>
          </div>

          {/* Architecture Comparison Diagram */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="rounded-xl border border-rose-500/30 bg-rose-500/5 p-4 space-y-3">
              <span className="text-xs font-bold uppercase tracking-wider text-rose-500">
                Legacy Sparse Table (Python &lt; 3.6): 24-Byte Waste
              </span>
              <pre className="text-xs font-mono bg-background/80 p-3 rounded border border-border/60 text-muted-foreground overflow-x-auto">
{`Slot  Hash       Key        Value
------------------------------------------
0     -          EMPTY      EMPTY    <-- 24 bytes wasted!
1     1928471    "name"     "Alice"  <-- 24 bytes
2     -          EMPTY      EMPTY    <-- 24 bytes wasted!
3     8391024    "role"     "Admin"  <-- 24 bytes
4     -          EMPTY      EMPTY    <-- 24 bytes wasted!

Result: Massive memory waste + Non-deterministic order`}
              </pre>
            </div>

            <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-4 space-y-3">
              <span className="text-xs font-bold uppercase tracking-wider text-emerald-500">
                Modern Compact Dict (PEP 468, 3.7+): Dense + Sparse
              </span>
              <pre className="text-xs font-mono bg-background/80 p-3 rounded border border-border/60 text-foreground overflow-x-auto">
{`# 1. Sparse Indices Array (tiny int8 integers):
indices = [-1,  0, -1,  1, -1, -1, -1, -1]  # 1 byte each!

# 2. Dense Entries Array (Contiguous, packed in order):
entries = [
  Row 0: [hash("name"), "name", "Alice"],
  Row 1: [hash("role"), "role", "Admin"]
]

Result: 20-25% RAM savings + Strict Insertion Order!`}
              </pre>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs pt-2">
            <div className="p-3.5 rounded-xl border border-border/60 bg-muted/30">
              <p className="font-semibold text-foreground mb-1">1. Hash Computation</p>
              <p className="text-muted-foreground">CPython calls <code>hash(key)</code>. SipHash randomized per process prevents HashDoS collision attacks.</p>
            </div>
            <div className="p-3.5 rounded-xl border border-border/60 bg-muted/30">
              <p className="font-semibold text-foreground mb-1">2. Sparse Index Lookup</p>
              <p className="text-muted-foreground"><code>slot = hash &amp; (table_size - 1)</code>. Reads the byte at <code>indices[slot]</code>.</p>
            </div>
            <div className="p-3.5 rounded-xl border border-border/60 bg-muted/30">
              <p className="font-semibold text-foreground mb-1">3. Dense Array Access</p>
              <p className="text-muted-foreground">Uses the index to directly fetch <code>entries[index]</code>. Checks identity (<code>is</code>) then equality (<code>==</code>).</p>
            </div>
          </div>
        </div>
      </section>

      {/* 6. Section 04: Comparison Matrix */}
      <section id="comparison-matrix" className="space-y-6 scroll-mt-28">
        <div className="flex items-center gap-2.5 border-b border-border/70 pb-3">
          <Boxes className="h-6 w-6 text-amber-500" />
          <h2 className="text-2xl font-bold tracking-tight text-foreground">
            04 / Collection Matrix: When to Use Dict vs Others
          </h2>
        </div>

        <div className="overflow-x-auto rounded-2xl border border-border/70 bg-card shadow-sm">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead className="border-b border-border/70 bg-muted/50 font-bold uppercase tracking-wider text-foreground">
              <tr>
                <th className="p-3.5 sm:p-4">Data Structure</th>
                <th className="p-3.5 sm:p-4">Key / Index Type</th>
                <th className="p-3.5 sm:p-4">Lookup Cost</th>
                <th className="p-3.5 sm:p-4">Insertion Order</th>
                <th className="p-3.5 sm:p-4">Primary Use Case</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60 text-muted-foreground">
              <tr className="bg-primary/5">
                <td className="p-3.5 sm:p-4 font-bold text-foreground flex items-center gap-1.5">
                  <Key className="h-3.5 w-3.5 text-primary" />
                  <code>dict</code>
                </td>
                <td className="p-3.5 sm:p-4 font-mono">Any Hashable Key</td>
                <td className="p-3.5 sm:p-4 font-mono font-semibold text-emerald-600 dark:text-emerald-400">O(1) Avg</td>
                <td className="p-3.5 sm:p-4 font-semibold text-emerald-600 dark:text-emerald-400">Yes (3.7+)</td>
                <td className="p-3.5 sm:p-4">Key-value mappings, entity records, JSON API payloads, fast associative lookup.</td>
              </tr>
              <tr>
                <td className="p-3.5 sm:p-4 font-bold text-foreground"><code>list</code></td>
                <td className="p-3.5 sm:p-4 font-mono">Integer Index (0..N-1)</td>
                <td className="p-3.5 sm:p-4 font-mono">O(1) by index, O(N) by value</td>
                <td className="p-3.5 sm:p-4 font-semibold text-emerald-600 dark:text-emerald-400">Yes</td>
                <td className="p-3.5 sm:p-4">Ordered sequences, stacks, dynamic buffers, queues.</td>
              </tr>
              <tr>
                <td className="p-3.5 sm:p-4 font-bold text-foreground"><code>set</code></td>
                <td className="p-3.5 sm:p-4 font-mono">No keys (values only)</td>
                <td className="p-3.5 sm:p-4 font-mono font-semibold text-emerald-600 dark:text-emerald-400">O(1) Avg</td>
                <td className="p-3.5 sm:p-4 text-rose-500 font-semibold">No</td>
                <td className="p-3.5 sm:p-4">Deduplication, membership testing, Venn set algebra.</td>
              </tr>
              <tr>
                <td className="p-3.5 sm:p-4 font-bold text-foreground"><code>collections.defaultdict</code></td>
                <td className="p-3.5 sm:p-4 font-mono">Any Hashable Key</td>
                <td className="p-3.5 sm:p-4 font-mono font-semibold text-emerald-600 dark:text-emerald-400">O(1) Avg</td>
                <td className="p-3.5 sm:p-4 font-semibold text-emerald-600 dark:text-emerald-400">Yes (3.7+)</td>
                <td className="p-3.5 sm:p-4">Grouping and accumulation without manual <code>setdefault()</code> guards.</td>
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
              { id: "construction", label: "1. Construction" },
              { id: "retrieval", label: "2. Retrieval & Containment" },
              { id: "mutation", label: "3. Mutation & Update" },
              { id: "views", label: "4. Deletion & Eviction" },
              { id: "algebra", label: "5. View Set Algebra" },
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
            {syntaxTab === "construction" && (
              <div className="space-y-3">
                <h4 className="text-sm font-bold text-foreground">Dictionary Construction Idioms</h4>
                <p className="text-xs text-muted-foreground">
                  Five distinct ways to construct dictionaries depending on data source, memory efficiency, and readability:
                </p>
                <CodeCard
                  code={`# 1. Standard literal (fastest CPython bytecode)
d1 = {"host": "localhost", "port": 5432}

# 2. Keyword constructor (clean strings)
d2 = dict(host="localhost", port=5432)

# 3. From key-value 2-tuples
d3 = dict([("status", 200), ("reason", "OK")])

# 4. Uniform default initialization
d4 = dict.fromkeys(["cpu_pct", "mem_pct", "disk_pct"], 0.0)

# 5. Parallel iterable pairing with zip()
keys = ["lat", "lon", "elev"]
vals = [37.7749, -122.4194, 16]
geo = dict(zip(keys, vals))

print("Literal:", d1)
print("Fromkeys:", d4)
print("Zipped Geo:", geo)`}
                  caption="Run construction paradigms"
                  expectedOutput="Literal: {'host': 'localhost', 'port': 5432}&#10;Fromkeys: {'cpu_pct': 0.0, 'mem_pct': 0.0, 'disk_pct': 0.0}&#10;Zipped Geo: {'lat': 37.7749, 'lon': -122.4194, 'elev': 16}"
                  runnable={true}
                  lessonId="dictionaries"
                />
              </div>
            )}

            {syntaxTab === "retrieval" && (
              <div className="space-y-3">
                <h4 className="text-sm font-bold text-foreground">Safe Retrieval &amp; O(1) Containment</h4>
                <p className="text-xs text-muted-foreground">
                  Comparing direct index lookup, safe <code>.get()</code> with fallback, and key vs value containment:
                </p>
                <CodeCard
                  code={`profile = {"username": "alex_dev", "tier": "premium"}

# 1. Direct indexing: raises KeyError if missing
user = profile["username"]

# 2. Safe .get(): returns fallback without exception
email = profile.get("email", "support@pylabs.org")
custom_val = profile.get("phone") # defaults to None

# 3. Key containment: O(1) hash table lookup
has_tier = "tier" in profile  # True

# 4. Value containment: O(N) linear table scan!
is_premium = "premium" in profile.values()  # True

print(f"Username: {user}")
print(f"Email (fallback): {email}")
print(f"Phone (absent): {custom_val}")
print(f"'tier' in profile: {has_tier}")
print(f"'premium' in profile.values(): {is_premium}")`}
                  caption="Compare direct vs get vs membership"
                  expectedOutput="Username: alex_dev&#10;Email (fallback): support@pylabs.org&#10;Phone (absent): None&#10;'tier' in profile: True&#10;'premium' in profile.values(): True"
                  runnable={true}
                  lessonId="dictionaries"
                />
              </div>
            )}

            {syntaxTab === "mutation" && (
              <div className="space-y-3">
                <h4 className="text-sm font-bold text-foreground">Mutation, In-Place Updates &amp; Merges</h4>
                <p className="text-xs text-muted-foreground">
                  Mutating keys, batch updating with <code>.update()</code>, and Python 3.9+ merge operators:
                </p>
                <CodeCard
                  code={`cache = {"item_1": 100, "item_2": 200}

# 1. Insert new key or update existing key
cache["item_3"] = 300
cache["item_1"] = 150  # Overwritten

# 2. Batch update from another dictionary
cache.update({"item_4": 400, "item_2": 250})

# 3. Python 3.9+ union merge operators
overrides = {"item_5": 500, "item_1": 999}
merged = cache | overrides  # Creates new dict; right-hand side takes precedence

print("Cache:", cache)
print("Merged with overrides:", merged)`}
                  caption="Test dictionary mutation and merge operators"
                  expectedOutput="Cache: {'item_1': 150, 'item_2': 250, 'item_3': 300, 'item_4': 400}&#10;Merged with overrides: {'item_1': 999, 'item_2': 250, 'item_3': 300, 'item_4': 400, 'item_5': 500}"
                  runnable={true}
                  lessonId="dictionaries"
                />
              </div>
            )}

            {syntaxTab === "views" && (
              <div className="space-y-3">
                <h4 className="text-sm font-bold text-foreground">Deletion, Safe Pop &amp; LIFO Eviction</h4>
                <p className="text-xs text-muted-foreground">
                  Understanding <code>del</code>, <code>pop()</code>, and <code>popitem()</code> in modern Python:
                </p>
                <CodeCard
                  code={`stack_store = {"job_a": "queued", "job_b": "running", "job_c": "completed"}

# 1. del: removes key, raises KeyError if absent
del stack_store["job_a"]

# 2. pop: removes key and returns value (with optional default)
status_b = stack_store.pop("job_b")
missing = stack_store.pop("unknown_job", "NOT_FOUND")

# 3. popitem: removes and returns last (key, value) in LIFO order
last_k, last_v = stack_store.popitem()

print(f"Popped status_b: {status_b}")
print(f"Safe pop missing: {missing}")
print(f"LIFO popitem: {last_k} -> {last_v}")
print(f"Remaining store: {stack_store}")`}
                  caption="Test del, pop, and LIFO popitem"
                  expectedOutput="Popped status_b: running&#10;Safe pop missing: NOT_FOUND&#10;LIFO popitem: job_c -> completed&#10;Remaining store: {}"
                  runnable={true}
                  lessonId="dictionaries"
                />
              </div>
            )}

            {syntaxTab === "algebra" && (
              <div className="space-y-3">
                <h4 className="text-sm font-bold text-foreground">Dynamic Dictionary Views &amp; Set Algebra</h4>
                <p className="text-xs text-muted-foreground">
                  Dictionary <code>.keys()</code> and <code>.items()</code> views support set operators (<code>&amp;</code>, <code>|</code>, <code>-</code>, <code>^</code>):
                </p>
                <CodeCard
                  code={`dev_config = {"host": "localhost", "port": 8000, "debug": True, "log": "DEBUG"}
prod_config = {"host": "0.0.0.0", "port": 443, "ssl": True, "log": "WARN"}

# Set intersection (&): shared keys
shared_keys = dev_config.keys() & prod_config.keys()

# Set difference (-): keys unique to dev
dev_exclusive = dev_config.keys() - prod_config.keys()

# Symmetric difference (^): keys not in both
divergent_keys = dev_config.keys() ^ prod_config.keys()

print("Shared Keys:     ", sorted(shared_keys))
print("Dev-Only Keys:   ", sorted(dev_exclusive))
print("Divergent Keys:  ", sorted(divergent_keys))`}
                  caption="Execute dictionary view set algebra"
                  expectedOutput="Shared Keys:      ['host', 'log', 'port']&#10;Dev-Only Keys:    ['debug']&#10;Divergent Keys:   ['debug', 'ssl']"
                  runnable={true}
                  lessonId="dictionaries"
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
                    Difficulty: {ex.difficulty}
                  </span>
                </div>

                <div className="space-y-2 text-sm text-muted-foreground">
                  <p><strong>Problem:</strong> {ex.problem}</p>
                </div>

                <CodeCard
                  code={ex.solution}
                  caption={`Walkthrough: ${parsed.cleanTitle}`}
                  expectedOutput={ex.output}
                  runnable={true}
                  lessonId="dictionaries"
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
            const parsed = parseTierHeading(pf.name);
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
                    {pf.buggy_code}
                  </pre>
                  <p className="text-[11px] font-mono text-rose-600 dark:text-rose-400">
                    Error Behavior: {pf.error_behavior}
                  </p>
                </div>

                <div className="space-y-1.5">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                    Hardened Production Fix
                  </span>
                  <pre className="text-xs font-mono bg-emerald-500/5 text-emerald-700 dark:text-emerald-300 p-2.5 rounded-lg border border-emerald-500/20 overflow-x-auto">
                    {pf.how_to_fix}
                  </pre>
                </div>

                <div className="rounded-lg bg-muted/40 p-2.5 text-xs text-muted-foreground">
                  <strong className="text-foreground">Why It Happens: </strong>
                  {pf.why_it_happens}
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
                  {rw.industry}
                </span>
                <h3 className="text-sm font-bold text-foreground">{rw.title}</h3>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  {rw.company_context}
                </p>
              </div>

              <div className="space-y-2 pt-2">
                <pre className="text-xs font-mono bg-muted/60 p-2.5 rounded-lg border border-border/60 text-foreground overflow-x-auto">
                  {rw.code}
                </pre>
                <p className="text-[11px] text-muted-foreground">
                  {rw.explanation}
                </p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 11. Section 09: Industry Case Study */}
      <section id="case-study" className="space-y-6 scroll-mt-28">
        <div className="flex items-center gap-2.5 border-b border-border/70 pb-3">
          <Database className="h-6 w-6 text-primary" />
          <h2 className="text-2xl font-bold tracking-tight text-foreground">
            09 / Engineering Case Study: High-Throughput In-Memory Key-Value Caching
          </h2>
        </div>

        <div className="rounded-2xl border border-border/70 bg-card p-6 space-y-6">
          <div className="space-y-3">
            <h3 className="text-lg font-bold text-foreground">
              Architecture Analysis: Redis-Style In-Memory Store with LIFO Trimming
            </h3>
            <p className="text-sm text-muted-foreground leading-relaxed">
              In latency-critical distributed architectures, applications avoid relational database bottlenecks by buffering
              frequently queried objects inside in-memory key-value stores. Python dictionaries are the ideal backbone
              because CPython compact hash maps guarantee $O(1)$ amortized read and write performance.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div className="p-4 rounded-xl border border-border/60 bg-muted/30 space-y-2">
              <h4 className="font-bold text-foreground flex items-center gap-1.5">
                <Zap className="h-4 w-4 text-amber-500" />
                1. Avoiding Mutation Invalidation
              </h4>
              <p className="text-muted-foreground">
                When evicting expired keys during batch purges, code must never call <code>del d[k]</code> while directly
                iterating over <code>d.items()</code>. Snapshotting the target keys into an immutable list with
                <code>[k for k, v in d.items() if expired]</code> prevents catastrophic <code>RuntimeError: dictionary changed size</code> crashes.
              </p>
            </div>

            <div className="p-4 rounded-xl border border-border/60 bg-muted/30 space-y-2">
              <h4 className="font-bold text-foreground flex items-center gap-1.5">
                <Cpu className="h-4 w-4 text-emerald-500" />
                2. Constant-Time Capacity Limiting
              </h4>
              <p className="text-muted-foreground">
                When cache memory reaches its limit, <code>dict.popitem()</code> evicts the last inserted element in $O(1)$ constant time
                by popping directly from the tail of CPython&apos;s dense entries array, eliminating costly array shifts.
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
            const hintsShown = revealedHints[ex.id] || false;
            const labHints = secrets.get<string[]>(`${labsPath}.${idx}.hints`) ?? [];
            const labTests = secrets.get<{ input: string; expected: string }[]>(`${labsPath}.${idx}.test_cases`) ?? [];
            const labSolution = secrets.get<string>(`${labsPath}.${idx}.solution`);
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
                  {ex.prompt}
                </p>

                {ex.hintCount > 0 && (
                  <button
                    onClick={() => toggleHints(ex.id, idx)}
                    className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border border-border/70 bg-card hover:bg-accent text-xs font-semibold text-foreground transition-colors ${focusRing}`}
                  >
                    <Lightbulb className="h-3.5 w-3.5" />
                    {hintsShown ? "Hide Hints & Test Cases" : `Show Hints & Test Cases (${ex.hintCount} hints)`}
                  </button>
                )}

                {/* Hints */}
                {hintsShown && labHints.length > 0 && (
                  <div className="rounded-xl border border-amber-500/20 bg-amber-500/5 p-4 space-y-2">
                    <span className="text-xs font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400 flex items-center gap-1.5">
                      <Lightbulb className="h-3.5 w-3.5" />
                      Implementation Hints
                    </span>
                    <ul className="space-y-1 text-xs text-muted-foreground">
                      {labHints.map((hint: string, hIdx: number) => (
                        <li key={hIdx} className="flex items-start gap-2">
                          <span className="h-1 w-1 rounded-full bg-amber-500 mt-2 shrink-0" />
                          <span>{hint}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* Starter Code */}
                <div className="space-y-2">
                  <span className="text-xs font-semibold text-foreground">Starter Workspace</span>
                  <CodeCard
                    code={ex.starter_code}
                    caption={`Lab ${idx + 1} Starter Code`}
                    runnable={true}
                    lessonId="dictionaries"
                  />
                </div>

                {/* Test Cases */}
                {hintsShown && labTests.length > 0 && (
                  <div className="rounded-xl border border-border/60 bg-muted/20 p-4 space-y-2">
                    <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                      Verification Test Cases
                    </span>
                    <div className="space-y-1.5 text-xs font-mono">
                      {labTests.map((tc, tIdx) => (
                        <div key={tIdx} className="flex items-center justify-between text-muted-foreground border-b border-border/40 pb-1 last:border-0 last:pb-0">
                          <span>{tc.input}</span>
                          <span className="text-primary font-semibold">&rarr; {tc.expected}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Solution Toggle */}
                <div className="pt-2">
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

                  {isRevealed && labSolution !== undefined && (
                    <div className="mt-3 space-y-2">
                      <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                        Production Reference Implementation
                      </span>
                      <CodeCard
                        code={labSolution}
                        caption={`Lab ${idx + 1} Solution`}
                        runnable={true}
                        lessonId="dictionaries"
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
              <h3 className="text-sm font-bold text-foreground">Nested Config Flattener</h3>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Write a function <code>flatten_dict(d: dict, sep: str = &quot;.&quot;) -&gt; dict</code> that transforms
                a nested dictionary like <code>&#123;&quot;db&quot;: &#123;&quot;host&quot;: &quot;localhost&quot;, &quot;port&quot;: 5432&#125;&#125;</code> into
                a flat dictionary <code>&#123;&quot;db.host&quot;: &quot;localhost&quot;, &quot;db.port&quot;: 5432&#125;</code>.
              </p>
            </div>
            <div className="text-[11px] text-muted-foreground font-mono bg-muted/40 p-2.5 rounded-lg border border-border/50">
              Target: Recursion + dict unpacking
            </div>
          </div>

          <div className="rounded-2xl border border-border/70 bg-card p-5 space-y-3 shadow-sm flex flex-col justify-between">
            <div className="space-y-2">
              <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20">
                Task 2 &bull; Medium
              </span>
              <h3 className="text-sm font-bold text-foreground">Multi-Key Composite Indexer</h3>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Build an in-memory indexer for user event records. Given a list of event dictionaries,
                index them by composite tuple key <code>(user_id, event_type)</code> to enable instant $O(1)$ event history lookups.
              </p>
            </div>
            <div className="text-[11px] text-muted-foreground font-mono bg-muted/40 p-2.5 rounded-lg border border-border/50">
              Target: Tuple keys + setdefault()
            </div>
          </div>

          <div className="rounded-2xl border border-border/70 bg-card p-5 space-y-3 shadow-sm flex flex-col justify-between">
            <div className="space-y-2">
              <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20">
                Task 3 &bull; Hard
              </span>
              <h3 className="text-sm font-bold text-foreground">LRU Cache with Move-to-End</h3>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Implement a Least-Recently-Used (LRU) cache using a standard Python dictionary.
                When a key is read or updated, delete and reinsert it so that <code>next(iter(d))</code> always yields the oldest key.
              </p>
            </div>
            <div className="text-[11px] text-muted-foreground font-mono bg-muted/40 p-2.5 rounded-lg border border-border/50">
              Target: Insertion order manipulation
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
              {(enriched.key_takeaways || []).map((point: string, pIdx: number) => (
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
              {(enriched.cheat_sheet_reference || []).map((cs: string, cIdx: number) => (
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

        <RevealNotice message={secrets.noticeFor(boosterPath)} />
        <div className="space-y-6">
          {additionalQuizzes.map((qItem: any, qIdx: number) => {
            const isSubmitted = quizSubmitted[qItem.id] || false;
            const selectedOpt = selectedAnswers[qItem.id];
            const answerKey = secrets.get<number>(`${boosterPath}.${qIdx}.answer`);
            const explainText = secrets.get<string>(`${boosterPath}.${qIdx}.explain`);
            const isCorrect = selectedOpt === answerKey;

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
                      if (optIdx === answerKey) {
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

                {isSubmitted && explainText && (
                  <div className="rounded-xl border border-border/60 bg-muted/40 p-3 text-xs text-muted-foreground leading-relaxed">
                    <strong className="text-foreground">Explanation: </strong>
                    {explainText}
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
          {(enriched.faq || []).map((faqItem: any, fIdx: number) => (
            <div
              key={fIdx}
              className="rounded-2xl border border-border/70 bg-card p-5 space-y-2.5 shadow-sm"
            >
              <h3 className="text-sm font-bold text-foreground flex items-start gap-2">
                <span className="text-amber-500 font-mono font-bold">Q{fIdx + 1}:</span>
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
            href="/lesson/sets-dicts"
            className={`inline-flex items-center gap-2 px-5 py-3 rounded-2xl border border-border/70 bg-card hover:bg-accent text-sm font-semibold text-foreground transition-all shadow-sm ${focusRing}`}
          >
            <ChevronLeft className="h-4 w-4" />
            Previous: Sets &amp; Venn Algebra
          </Link>

          <Link
            href="/lesson/dict-methods"
            className={`inline-flex items-center gap-2 px-6 py-3 rounded-2xl bg-primary text-primary-foreground font-semibold text-sm transition-all shadow-md hover:opacity-90 ${focusRing}`}
          >
            Next: Dictionary Methods &amp; Merging
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </section>
    </div>
  );
}
