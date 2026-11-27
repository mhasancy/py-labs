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
} from "lucide-react";
import { CodeCard } from "@/components/code";
import type { LessonSummary } from "@/lib/assessment-contract";
import lessonData from "@/content/lessons-public/string-methods.json";
import { parseTierHeading } from "@/lib/level-tiers";
import { useLessonSecrets } from "./use-lesson-secrets";
import { focusRing, RevealNotice } from "./shared";

const NAV_ITEMS = [
  { id: "foundations", label: "01 / Foundations" },
  { id: "syntax-anatomy", label: "02 / Method Taxonomy" },
  { id: "execution-architecture", label: "03 / Partition vs Split" },
  { id: "comparison-matrix", label: "04 / Inspection Matrix" },
  { id: "syntax-reference", label: "05 / Syntax Sandbox" },
  { id: "walkthroughs", label: "06 / Walkthroughs" },
  { id: "anti-patterns", label: "07 / Anti-Patterns" },
  { id: "real-world", label: "08 / Production Systems" },
  { id: "case-study", label: "09 / FastAPIText Case Study" },
  { id: "guided-exercises", label: "10 / Guided Labs" },
  { id: "practice-tasks", label: "11 / Practice Tasks" },
  { id: "takeaways-glossary", label: "12 / Key Takeaways" },
  { id: "quiz-booster", label: "13 / Quiz Booster" },
  { id: "faq-reference", label: "14 / Study Guide" },
];

export function StringMethodsView({ lesson, signedIn = false }: { lesson: LessonSummary; signedIn?: boolean }) {
  const secrets = useLessonSecrets(lesson.id, signedIn);
  const enriched = (lessonData as any).enriched_content || {};
  const workedExamples = enriched.worked_examples || (lessonData as any).worked_examples || [];
  const pitfalls = enriched.common_pitfalls || (lessonData as any).common_pitfalls || [];
  const realWorld = (lessonData as any).real_world_examples || enriched.real_world_examples || [];
  const guidedExercises = enriched.exercises || (lessonData as any).exercises || [];
  const additionalQuizzes = enriched.quiz_questions || [];
  // Secret paths mirror the arrays rendered above.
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

  // Sandbox State
  const [activeCategory, setActiveCategory] = useState<
    "predicates" | "case" | "trimming" | "partition" | "padding" | "translate"
  >("predicates");

  // Interactive Quizzes State
  const [quizAnswers, setQuizAnswers] = useState<Record<number, number>>({});
  const [revealedQuiz, setRevealedQuiz] = useState<Record<number, boolean>>({});

  const handleSelectQuizOption = async (qIdx: number, optIdx: number) => {
    if (revealedQuiz[qIdx]) return;
    if (!(await secrets.reveal(`${boosterPath}.${qIdx}.answer`, `${boosterPath}.${qIdx}.explain`))) return;
    setQuizAnswers((prev) => ({ ...prev, [qIdx]: optIdx }));
    setRevealedQuiz((prev) => ({ ...prev, [qIdx]: true }));
  };

  // Exercises Solution Toggle
  const [showSolution, setShowSolution] = useState<Record<number, boolean>>({});
  const [showHint, setShowHint] = useState<Record<number, boolean>>({});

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
            Module 03 / Data Structures
          </span>
          <span className="inline-flex items-center gap-1 rounded-md border border-border/80 bg-bg-subtle px-2.5 py-1 text-xs font-medium text-muted-foreground">
            <BookOpen className="h-3.5 w-3.5" />
            Lesson 5 of 6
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
          {lesson.title || "String Methods & Text Sanitization"}
        </h1>
        <p className="max-w-3xl text-base leading-relaxed text-muted-foreground sm:text-lg">
          Deconstruct the CPython string method suite: classification predicates,
          Unicode-aware casefolding, zero-overhead partitioning, whitespace traps,
          and high-performance compiled translation tables.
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
            Foundations & Core Architecture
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
                🟢 Level 1: Foundations (Predicates & Case)
              </span>
              <span className="text-muted-foreground">→</span>
              <span className="rounded-md border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 text-amber-600 dark:text-amber-400 font-semibold">
                🟡 Level 2: Partitioning & Affixes
              </span>
              <span className="text-muted-foreground">→</span>
              <span className="rounded-md border border-rose-500/30 bg-rose-500/10 px-2 py-0.5 text-rose-600 dark:text-rose-400 font-semibold">
                🔴 Level 3: C-Level Translation & Formatting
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
                Why Master Python String Methods?
              </h3>
              <p className="text-xs leading-relaxed text-muted-foreground sm:text-sm">
                {enriched.why_this_matters ||
                  "In software engineering, text is rarely clean. Web requests deliver messy query strings, database exports contain misaligned columns, log aggregators stream unstructured error lines, and user inputs arrive riddled with whitespace, inconsistent casing, or forbidden punctuation. Python provides a rich, highly optimized suite of string processing methods built directly into CPython's C runtime. Mastering these methods transforms brittle string hacks into maintainable, high-performance data processing pipelines."}
              </p>
            </div>
          </div>
        </div>

        {/* 4 Architectural Pillar Cards */}
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="rounded-xl border border-border/80 bg-card p-4 transition-all hover:border-primary/40">
            <div className="flex items-center gap-2.5 text-primary">
              <ShieldCheck className="h-4 w-4" />
              <h4 className="font-mono text-sm font-bold text-foreground">
                1. Classification Predicates
              </h4>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
              Boolean inspection methods (<code>.isdigit()</code>, <code>.isdecimal()</code>,{" "}
              <code>.isalpha()</code>, <code>.isalnum()</code>, <code>.isspace()</code>) validate
              character properties according to Unicode standards before parsing numbers or symbols.
            </p>
          </div>

          <div className="rounded-xl border border-border/80 bg-card p-4 transition-all hover:border-primary/40">
            <div className="flex items-center gap-2.5 text-emerald-500">
              <Globe className="h-4 w-4" />
              <h4 className="font-mono text-sm font-bold text-foreground">
                2. Unicode Case Normalization
              </h4>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
              <code>.lower()</code> and <code>.upper()</code> convert ASCII casings, whereas{" "}
              <code>.casefold()</code> executes full Unicode case folding (e.g., German{" "}
              <code>&apos;ß&apos;</code> to <code>&apos;ss&apos;</code>), mandatory for
              international search indexing.
            </p>
          </div>

          <div className="rounded-xl border border-border/80 bg-card p-4 transition-all hover:border-primary/40">
            <div className="flex items-center gap-2.5 text-amber-500">
              <Layers className="h-4 w-4" />
              <h4 className="font-mono text-sm font-bold text-foreground">
                3. Partitioning vs. Splitting
              </h4>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
              <code>.partition(sep)</code> guarantees a 3-tuple <code>(head, sep, tail)</code>,
              preventing unpack <code>ValueError</code> crashes. <code>.split()</code> collapses
              whitespace runs, while <code>.split(&apos; &apos;)</code> strictly splits single spaces.
            </p>
          </div>

          <div className="rounded-xl border border-border/80 bg-card p-4 transition-all hover:border-primary/40">
            <div className="flex items-center gap-2.5 text-rose-500">
              <Cpu className="h-4 w-4" />
              <h4 className="font-mono text-sm font-bold text-foreground">
                4. Translation & Alignment
              </h4>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
              <code>str.maketrans()</code> and <code>.translate()</code> map and delete characters
              in a single linear pass in C, outperforming chained <code>.replace()</code> calls.{" "}
              <code>.ljust()</code>, <code>.rjust()</code>, and <code>.zfill()</code> format tabular data.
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
              "Distinguish string predicates (.isdigit(), .isdecimal(), .isalpha()) for safe input validation.",
              "Implement robust case transformations (.lower(), .upper(), .casefold()) with full Unicode awareness.",
              "Deconstruct strings using .split(), .rsplit(), .partition(), comparing guarantees and edge cases.",
              "Apply trimming and prefix stripping using .strip(), .removeprefix(), and .removesuffix() safely.",
              "Execute high-speed character substitutions using str.maketrans() and .translate().",
              "Format and align textual streams with .ljust(), .rjust(), .center(), and .zfill().",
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
            Method Taxonomy & Behavioral Anatomy
          </h2>
        </div>

        <p className="text-xs leading-relaxed text-muted-foreground sm:text-sm">
          Because Python strings are strictly <strong>immutable</strong>, string methods never modify
          the original object. They evaluate characters and return a newly allocated string, tuple,
          or list. Understanding their operational taxonomy prevents subtle production bugs.
        </p>

        {/* Visual Anatomy Grid */}
        <div className="grid gap-4 md:grid-cols-2">
          {/* Card 1: Partition */}
          <div className="rounded-xl border border-border/80 bg-card p-4">
            <div className="flex items-center justify-between border-b border-border/80 pb-2">
              <span className="font-mono text-xs font-bold text-primary">
                s.partition(sep) → (head, sep, tail)
              </span>
              <span className="rounded bg-primary/10 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-primary">
                Safe Unpacking
              </span>
            </div>
            <div className="mt-3 space-y-2 text-xs text-muted-foreground">
              <p>
                Searches for the first occurrence of <code>sep</code> and partitions the string into a
                guaranteed <strong>3-tuple</strong>.
              </p>
              <div className="rounded-lg bg-bg-subtle p-2.5 font-mono text-[11px] text-foreground">
                <div>&quot;host: 127.0.0.1&quot;.partition(&quot;: &quot;)</div>
                <div className="text-emerald-600 dark:text-emerald-400">
                  → (&apos;host&apos;, &apos;: &apos;, &apos;127.0.0.1&apos;)
                </div>
                <div className="mt-1 text-muted-foreground">
                  {"//"} If sep is not found: returns (s, &apos;&apos;, &apos;&apos;) — never crashes!
                </div>
              </div>
            </div>
          </div>

          {/* Card 2: removeprefix / removesuffix */}
          <div className="rounded-xl border border-border/80 bg-card p-4">
            <div className="flex items-center justify-between border-b border-border/80 pb-2">
              <span className="font-mono text-xs font-bold text-amber-500">
                s.removeprefix(pfx) / removesuffix(sfx)
              </span>
              <span className="rounded bg-amber-500/10 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-amber-500">
                Python 3.9+ Exact
              </span>
            </div>
            <div className="mt-3 space-y-2 text-xs text-muted-foreground">
              <p>
                Removes the exact affix if present, otherwise returns the unchanged string. Does{" "}
                <strong>not</strong> strip random character sets like <code>.strip()</code>.
              </p>
              <div className="rounded-lg bg-bg-subtle p-2.5 font-mono text-[11px] text-foreground">
                <div>&quot;https://pylabs.org&quot;.removeprefix(&quot;https://&quot;)</div>
                <div className="text-emerald-600 dark:text-emerald-400">→ &apos;pylabs.org&apos;</div>
                <div className="mt-1 text-rose-500">
                  {"//"} &quot;shop.com&quot;.strip(&quot;https://&quot;) → &apos;op.com&apos; (BUGGY!)
                </div>
              </div>
            </div>
          </div>

          {/* Card 3: casefold */}
          <div className="rounded-xl border border-border/80 bg-card p-4">
            <div className="flex items-center justify-between border-b border-border/80 pb-2">
              <span className="font-mono text-xs font-bold text-emerald-500">
                s.casefold() → str
              </span>
              <span className="rounded bg-emerald-500/10 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-emerald-500">
                Unicode Normalization
              </span>
            </div>
            <div className="mt-3 space-y-2 text-xs text-muted-foreground">
              <p>
                More aggressive than <code>.lower()</code>. Converts characters according to Unicode
                Casefolding Rules for locale-independent caseless comparisons.
              </p>
              <div className="rounded-lg bg-bg-subtle p-2.5 font-mono text-[11px] text-foreground">
                <div>&quot;straße&quot;.lower() → &apos;straße&apos;</div>
                <div className="text-emerald-600 dark:text-emerald-400">
                  &quot;straße&quot;.casefold() → &apos;strasse&apos; (matches &apos;STRASSE&apos;!)
                </div>
              </div>
            </div>
          </div>

          {/* Card 4: maketrans / translate */}
          <div className="rounded-xl border border-border/80 bg-card p-4">
            <div className="flex items-center justify-between border-b border-border/80 pb-2">
              <span className="font-mono text-xs font-bold text-rose-500">
                str.maketrans() & .translate()
              </span>
              <span className="rounded bg-rose-500/10 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-rose-500">
                Single-Pass C Loop
              </span>
            </div>
            <div className="mt-3 space-y-2 text-xs text-muted-foreground">
              <p>
                Compiles an integer mapping table in C. Maps characters 1-to-1 or deletes a set of
                forbidden characters without allocating intermediate strings.
              </p>
              <div className="rounded-lg bg-bg-subtle p-2.5 font-mono text-[11px] text-foreground">
                <div>tbl = str.maketrans(&quot;&quot;, &quot;&quot;, &quot;!?,.&quot;)</div>
                <div className="text-emerald-600 dark:text-emerald-400">
                  &quot;Hello, World!&quot;.translate(tbl) → &apos;Hello World&apos;
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 5. SECTION 3: EXECUTION ARCHITECTURE & MEMORY MODEL */}
      <section id="execution-architecture" className="space-y-6 pt-6">
        <div className="flex items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary/10 text-xs font-mono font-bold text-primary">
            03
          </span>
          <h2 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
            Execution Architecture: Partition vs. Split & C Translations
          </h2>
        </div>

        <div className="rounded-xl border border-border/80 bg-card p-4 sm:p-5">
          <h3 className="font-mono text-sm font-bold text-foreground">
            Structural Guarantees: Why partition() Beats split(sep, 1)
          </h3>
          <p className="mt-2 text-xs leading-relaxed text-muted-foreground sm:text-sm">
            When parsing protocol lines (like HTTP headers or environment variables), naive code uses{" "}
            <code>key, val = line.split(&apos;:&apos;, 1)</code>. If a line is malformed or missing
            the separator, <code>split()</code> returns a 1-element list, triggering an immediate{" "}
            <code className="text-rose-500">ValueError: not enough values to unpack</code>. In
            contrast, <code>partition()</code> provides absolute structural safety.
          </p>

          {/* ASCII Architecture Diagram */}
          <div className="mt-4 overflow-x-auto rounded-lg border border-border/80 bg-bg-subtle/80 p-3 sm:p-4 font-mono text-xs text-foreground">
            <pre className="leading-tight">
{`Visual Comparison: partition() vs split(sep, 1)

Input: "Host: localhost:8080"
-------------------------------------------------------------------------
line.partition(": ")
   => ('Host', ': ', 'localhost:8080')      # Guaranteed 3-tuple! Safe unpacking!

line.split(": ", 1)
   => ['Host', 'localhost:8080']            # 2-element list.

Input without delimiter: "MalformedHeaderWithoutColon"
-------------------------------------------------------------------------
line.partition(": ")
   => ('MalformedHeaderWithoutColon', '', '')  # No crash! Unpacking always succeeds!

a, b = line.split(": ", 1)
   => ValueError: not enough values to unpack (expected 2, got 1)  # CRASH!`}
            </pre>
          </div>
        </div>

        {/* Translation Table Performance Deep Dive */}
        <div className="rounded-xl border border-border/80 bg-card p-4 sm:p-5">
          <div className="flex items-center gap-2 text-amber-500">
            <Zap className="h-4 w-4" />
            <h3 className="font-mono text-sm font-bold text-foreground">
              Performance Model: Chained .replace() vs. C-Level .translate()
            </h3>
          </div>
          <p className="mt-2 text-xs leading-relaxed text-muted-foreground sm:text-sm">
            Every time <code>s.replace(old, new)</code> is called, CPython scans the string and
            allocates a <em>brand-new string object on the heap</em>. Chaining five replacements:
          </p>
          <div className="mt-3 rounded-lg bg-bg-subtle p-3 font-mono text-xs text-rose-500">
            s = text.replace(&quot;.&quot;, &quot;&quot;).replace(&quot;,&quot;, &quot;&quot;).replace(&quot;!&quot;, &quot;&quot;).replace(&quot;?&quot;, &quot;&quot;).replace(&quot;;&quot;, &quot;&quot;)
          </div>
          <p className="mt-2 text-xs leading-relaxed text-muted-foreground sm:text-sm">
            This creates <strong>5 intermediate string allocations</strong> and runs 5 complete linear
            scans over the text ($O(k \cdot N)$). In contrast, <code>str.maketrans()</code> builds a
            compact lookup table, and <code>.translate()</code> runs a <strong>single pass in C</strong>{" "}
            ($O(N)$), yielding up to <strong>10x higher throughput</strong> in high-volume NLP or
            log-ingestion pipelines.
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
            Inspection & Deconstruction Matrix
          </h2>
        </div>

        {/* Matrix 1: Numeric Predicates */}
        <div className="space-y-3">
          <h3 className="font-mono text-sm font-bold text-foreground">
            Numeric Predicate Comparison: isdecimal() vs. isdigit() vs. isnumeric()
          </h3>
          <div className="overflow-x-auto rounded-xl border border-border/80">
            <table className="w-full text-left font-mono text-xs">
              <thead className="border-b border-border/80 bg-bg-subtle/80 text-foreground">
                <tr>
                  <th className="p-3">Character Input</th>
                  <th className="p-3">Example</th>
                  <th className="p-3">.isdecimal()</th>
                  <th className="p-3">.isdigit()</th>
                  <th className="p-3">.isnumeric()</th>
                  <th className="p-3">Safe for int()?</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/80 bg-card text-muted-foreground">
                <tr className="hover:bg-bg-subtle/40">
                  <td className="p-3 font-semibold text-foreground">ASCII Digits</td>
                  <td className="p-3">&quot;123&quot;</td>
                  <td className="p-3 text-emerald-500 font-bold">True</td>
                  <td className="p-3 text-emerald-500 font-bold">True</td>
                  <td className="p-3 text-emerald-500 font-bold">True</td>
                  <td className="p-3 text-emerald-500 font-bold">YES</td>
                </tr>
                <tr className="hover:bg-bg-subtle/40">
                  <td className="p-3 font-semibold text-foreground">Arabic-Indic Digits</td>
                  <td className="p-3">&quot;٣٤٥&quot;</td>
                  <td className="p-3 text-emerald-500 font-bold">True</td>
                  <td className="p-3 text-emerald-500 font-bold">True</td>
                  <td className="p-3 text-emerald-500 font-bold">True</td>
                  <td className="p-3 text-emerald-500 font-bold">YES (int(&apos;٣&apos;)==3)</td>
                </tr>
                <tr className="hover:bg-bg-subtle/40">
                  <td className="p-3 font-semibold text-foreground">Superscript Digits</td>
                  <td className="p-3">&quot;²&quot;</td>
                  <td className="p-3 text-rose-500 font-bold">False</td>
                  <td className="p-3 text-emerald-500 font-bold">True</td>
                  <td className="p-3 text-emerald-500 font-bold">True</td>
                  <td className="p-3 text-rose-500 font-bold">NO (ValueError!)</td>
                </tr>
                <tr className="hover:bg-bg-subtle/40">
                  <td className="p-3 font-semibold text-foreground">Vulgar Fractions</td>
                  <td className="p-3">&quot;½&quot;</td>
                  <td className="p-3 text-rose-500 font-bold">False</td>
                  <td className="p-3 text-rose-500 font-bold">False</td>
                  <td className="p-3 text-emerald-500 font-bold">True</td>
                  <td className="p-3 text-rose-500 font-bold">NO (ValueError!)</td>
                </tr>
                <tr className="hover:bg-bg-subtle/40">
                  <td className="p-3 font-semibold text-foreground">Roman Numerals</td>
                  <td className="p-3">&quot;Ⅳ&quot;</td>
                  <td className="p-3 text-rose-500 font-bold">False</td>
                  <td className="p-3 text-rose-500 font-bold">False</td>
                  <td className="p-3 text-emerald-500 font-bold">True</td>
                  <td className="p-3 text-rose-500 font-bold">NO (ValueError!)</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        {/* Matrix 2: Whitespace & Splitting Comparison */}
        <div className="space-y-3 pt-4">
          <h3 className="font-mono text-sm font-bold text-foreground">
            Deconstruction Operators: Behavior on Boundary & Whitespace
          </h3>
          <div className="overflow-x-auto rounded-xl border border-border/80">
            <table className="w-full text-left font-mono text-xs">
              <thead className="border-b border-border/80 bg-bg-subtle/80 text-foreground">
                <tr>
                  <th className="p-3">Method Call</th>
                  <th className="p-3">Input String</th>
                  <th className="p-3">Return Value</th>
                  <th className="p-3">Empty Strings?</th>
                  <th className="p-3">Unpack Safe?</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/80 bg-card text-muted-foreground">
                <tr className="hover:bg-bg-subtle/40">
                  <td className="p-3 font-semibold text-foreground">s.split()</td>
                  <td className="p-3">&quot;  a   b  \n&quot;</td>
                  <td className="p-3 text-emerald-500 font-bold">[&apos;a&apos;, &apos;b&apos;]</td>
                  <td className="p-3">Discarded</td>
                  <td className="p-3">No (variable len)</td>
                </tr>
                <tr className="hover:bg-bg-subtle/40">
                  <td className="p-3 font-semibold text-foreground">s.split(&apos; &apos;)</td>
                  <td className="p-3">&quot; a  b &quot;</td>
                  <td className="p-3 text-rose-500 font-bold">[&apos;&apos;, &apos;a&apos;, &apos;&apos;, &apos;b&apos;, &apos;&apos;]</td>
                  <td className="p-3 text-rose-500 font-bold">Preserved!</td>
                  <td className="p-3">No (variable len)</td>
                </tr>
                <tr className="hover:bg-bg-subtle/40">
                  <td className="p-3 font-semibold text-foreground">s.partition(&apos;=&apos;)</td>
                  <td className="p-3">&quot;timeout=30&quot;</td>
                  <td className="p-3 text-emerald-500 font-bold">(&apos;timeout&apos;, &apos;=&apos;, &apos;30&apos;)</td>
                  <td className="p-3">N/A</td>
                  <td className="p-3 text-emerald-500 font-bold">YES (always 3)</td>
                </tr>
                <tr className="hover:bg-bg-subtle/40">
                  <td className="p-3 font-semibold text-foreground">s.rpartition(&apos;.&apos;)</td>
                  <td className="p-3">&quot;archive.tar.gz&quot;</td>
                  <td className="p-3 text-emerald-500 font-bold">(&apos;archive.tar&apos;, &apos;.&apos;, &apos;gz&apos;)</td>
                  <td className="p-3">N/A</td>
                  <td className="p-3 text-emerald-500 font-bold">YES (always 3)</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* 7. SECTION 5: SYNTAX REFERENCE & SANDBOX */}
      <section id="syntax-reference" className="space-y-6 pt-6">
        <div className="flex items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary/10 text-xs font-mono font-bold text-primary">
            05
          </span>
          <h2 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
            Interactive Syntax Reference & Sandbox
          </h2>
        </div>

        {/* Category Tabs */}
        <div className="flex flex-wrap gap-2 border-b border-border/80 pb-3">
          {[
            { id: "predicates", label: "Predicates (.is*)" },
            { id: "case", label: "Case (.casefold, .lower)" },
            { id: "trimming", label: "Trimming & Affixes" },
            { id: "partition", label: "Partition & Split" },
            { id: "padding", label: "Alignment & Padding" },
            { id: "translate", label: "str.maketrans & translate" },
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
          {activeCategory === "predicates" && (
            <div className="space-y-3">
              <h3 className="font-mono text-sm font-bold text-foreground">
                Character Inspection Predicates
              </h3>
              <p className="text-xs text-muted-foreground">
                Return boolean flags evaluating character properties without throwing exceptions.
              </p>
              <CodeCard
                caption="Inspection predicates in Python"
                code={`val = "4200"\nprint("isdigit():", val.isdigit())      # True\nprint("isdecimal():", val.isdecimal())  # True\nprint("isalnum():", val.isalnum())      # True\n\nname = "Python3"\nprint("name.isalpha():", name.isalpha()) # False (contains '3')\n\nws = "  \\t\\n  "\nprint("ws.isspace():", ws.isspace())     # True\n\ntitle = "The Pragmatic Programmer"\nprint("title.istitle():", title.istitle()) # True`}
                expectedOutput={`isdigit(): True\nisdecimal(): True\nisalnum(): True\nname.isalpha(): False\nws.isspace(): True\ntitle.istitle(): True`}
                runnable={true}
              />
            </div>
          )}

          {activeCategory === "case" && (
            <div className="space-y-3">
              <h3 className="font-mono text-sm font-bold text-foreground">
                Case Normalization & Unicode Casefolding
              </h3>
              <p className="text-xs text-muted-foreground">
                Demonstrates internationalized Unicode case-folding for search index comparisons.
              </p>
              <CodeCard
                caption="Case transformations and casefold"
                code={`german_word = "GROßE"\nprint("lower():", german_word.lower())        # 'große'\nprint("casefold():", german_word.casefold())  # 'grosse' (Unicode standard)\n\n# Case-insensitive equality verification:\nuser_input = "grosse"\nprint("Matches lower?:", german_word.lower() == user_input)       # False\nprint("Matches casefold?:", german_word.casefold() == user_input) # True\n\n# Capitalization\nmsg = "hello world from pylabs"\nprint("capitalize():", msg.capitalize())\nprint("title():", msg.title())`}
                expectedOutput={`lower(): große\ncasefold(): grosse\nMatches lower?: False\nMatches casefold?: True\ncapitalize(): Hello world from pylabs\ntitle(): Hello World From Pylabs`}
                runnable={true}
              />
            </div>
          )}

          {activeCategory === "trimming" && (
            <div className="space-y-3">
              <h3 className="font-mono text-sm font-bold text-foreground">
                Trimming & Affix Removal (.strip vs .removeprefix)
              </h3>
              <p className="text-xs text-muted-foreground">
                Safely strip whitespace or remove exact protocol headers without character set side-effects.
              </p>
              <CodeCard
                caption="Trimming and removeprefix"
                code={`url = "https://pylabs.org"\n# Safe Python 3.9+ exact prefix removal:\nclean_domain = url.removeprefix("https://")\nprint("removeprefix:", clean_domain)\n\nfile_name = "archive.tar.gz"\nclean_name = file_name.removesuffix(".gz")\nprint("removesuffix:", clean_name)\n\n# Whitespace trimming:\npadded = "  \\tAPI_TOKEN_XYZ\\r\\n  "\nprint("strip():", repr(padded.strip()))\nprint("lstrip():", repr(padded.lstrip()))\nprint("rstrip():", repr(padded.rstrip()))`}
                expectedOutput={`removeprefix: pylabs.org\nremovesuffix: archive.tar\nstrip(): 'API_TOKEN_XYZ'\nlstrip(): 'API_TOKEN_XYZ\\r\\n  '\nrstrip(): '  \\tAPI_TOKEN_XYZ'`}
                runnable={true}
              />
            </div>
          )}

          {activeCategory === "partition" && (
            <div className="space-y-3">
              <h3 className="font-mono text-sm font-bold text-foreground">
                Partitioning & Splitting Delimited Records
              </h3>
              <p className="text-xs text-muted-foreground">
                Binary partitioning guarantees 3-tuples, while splitlines() handles multi-OS linebreaks.
              </p>
              <CodeCard
                caption="partition and splitlines demonstration"
                code={`header = "Content-Type: application/json; charset=utf-8"\nkey, sep, val = header.partition(": ")\nprint(f"Header: '{key}' -> Value: '{val}'")\n\n# Right partition for paths\npath = "/var/log/nginx/access.log"\ndirpath, sep, filename = path.rpartition("/")\nprint(f"Directory: '{dirpath}' | File: '{filename}'")\n\n# Multi-OS line splitting\nmulti = "First line\\r\\nSecond line\\nThird line"\nprint("splitlines():", multi.splitlines())`}
                expectedOutput={`Header: 'Content-Type' -> Value: 'application/json; charset=utf-8'\nDirectory: '/var/log/nginx' | File: 'access.log'\nsplitlines(): ['First line', 'Second line', 'Third line']`}
                runnable={true}
              />
            </div>
          )}

          {activeCategory === "padding" && (
            <div className="space-y-3">
              <h3 className="font-mono text-sm font-bold text-foreground">
                Tabular Alignment & Zero Padding
              </h3>
              <p className="text-xs text-muted-foreground">
                Pads textual output to fixed column widths for CLI tools and reports.
              </p>
              <CodeCard
                caption="Padding and centering text"
                code={`id_num = "42"\nprint("zfill(6):", id_num.zfill(6))\n\ntitle = " SYSTEM REPORT "\nprint("center(30, '='):", title.center(30, "="))\n\n# Formatted columns\nitems = [("CPU", 12), ("RAM", 84), ("DISK", 45)]\nfor name, pct in items:\n    print(f"{name.ljust(8, '.')}{str(pct).rjust(4)}% utilized")`}
                expectedOutput={`zfill(6): 000042\ncenter(30, '='): ======= SYSTEM REPORT =======\nCPU.....  12% utilized\nRAM.....  84% utilized\nDISK....  45% utilized`}
                runnable={true}
              />
            </div>
          )}

          {activeCategory === "translate" && (
            <div className="space-y-3">
              <h3 className="font-mono text-sm font-bold text-foreground">
                High-Speed Character Translation Tables
              </h3>
              <p className="text-xs text-muted-foreground">
                Single-pass C character mapping and bulk character deletion with str.maketrans.
              </p>
              <CodeCard
                caption="str.maketrans and translate in Python"
                code={`import string\n\n# 1. Caesar cipher mapping table\ntable = str.maketrans("abcdef", "123456")\ntext = "cafe fed bad"\nprint("Mapped:", text.translate(table))\n\n# 2. Bulk punctuation removal table (3rd arg specifies chars to delete)\ndel_table = str.maketrans("", "", string.punctuation)\nraw_comment = "Great service! Fast, reliable, & resilient..."\nprint("Stripped punctuation:", raw_comment.translate(del_table))`}
                expectedOutput={`Mapped: 3165 654 214\nStripped punctuation: Great service Fast reliable  resilient`}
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
                    {/* Problem Statement */}
                    <div className="rounded-lg border border-border/80 bg-bg-subtle/60 p-3 sm:p-4">
                      <div className="flex items-center gap-2 text-xs font-mono font-bold text-foreground">
                        <Terminal className="h-3.5 w-3.5 text-primary" />
                        Engineering Requirement
                      </div>
                      <p className="mt-1 text-xs leading-relaxed text-muted-foreground sm:text-sm">
                        {ex.problem}
                      </p>
                    </div>

                    {/* Runnable CodeCard */}
                    <CodeCard
                      caption={`Solution Implementation: ${heading.cleanTitle}`}
                      code={ex.solution}
                      expectedOutput={ex.output}
                      runnable={true}
                    />

                    {/* Architecture Explanation */}
                    <div className="rounded-lg border border-primary/10 bg-primary/5 p-3 sm:p-4">
                      <div className="flex items-center gap-2 text-xs font-mono font-bold text-primary">
                        <Lightbulb className="h-3.5 w-3.5" />
                        Architectural Breakdown & Performance Highlights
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
            Anti-Patterns & Critical Pitfalls
          </h2>
        </div>

        <p className="text-xs leading-relaxed text-muted-foreground sm:text-sm">
          String handling bugs frequently bypass syntax checkers and result in corrupted database
          records, security vulnerabilities, or silent runtime exceptions. Study these 6 real-world
          gotchas and their immediate remedies.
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
                      {/* Buggy Side */}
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

                      {/* Fixed Side */}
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

                    {/* Underlying Mechanism */}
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
            Production Case Study: The High-Throughput Webhook Sanitizer
          </h2>
        </div>

        <div className="rounded-xl border border-border/80 bg-card p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/80 pb-3">
            <div className="flex items-center gap-2">
              <Server className="h-4 w-4 text-primary" />
              <span className="font-mono text-sm font-bold text-foreground">
                Architecture Study: Ingesting 50,000 Payment Webhooks/sec
              </span>
            </div>
            <span className="rounded bg-emerald-500/10 px-2 py-0.5 font-mono text-xs font-semibold text-emerald-600 dark:text-emerald-400">
              Zero-Intermediate Allocations
            </span>
          </div>

          <p className="text-xs leading-relaxed text-muted-foreground sm:text-sm">
            A high-growth fintech platform experienced excessive garbage collection pauses in their
            FastAPI webhook consumers. Profiling revealed that incoming event headers were being parsed
            using chained <code>.replace()</code> calls and regex splits. By refactoring to{" "}
            <code>.partition()</code> and precompiled <code>str.maketrans()</code> translation tables,
            the team eliminated 92% of temporary string allocations and reduced p99 webhook latency
            from 48ms to 3.4ms.
          </p>

          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <span className="font-mono text-xs font-bold text-rose-500">
                ❌ Before: Chained Regex & Repeated Replace
              </span>
              <div className="rounded-lg border border-rose-500/20 bg-rose-500/5 p-3 font-mono text-xs text-foreground">
                <pre className="whitespace-pre-wrap">
{`# 5 intermediate allocations per header!
def clean_header(h: str) -> str:
    h = h.strip()
    h = h.replace("$", "").replace("!", "")
    h = h.replace("#", "").replace("%", "")
    return h.lower()`}
                </pre>
              </div>
            </div>

            <div className="space-y-2">
              <span className="font-mono text-xs font-bold text-emerald-500">
                ✅ After: Precompiled C Translation Table
              </span>
              <div className="rounded-lg border border-emerald-500/20 bg-emerald-500/5 p-3 font-mono text-xs text-foreground">
                <pre className="whitespace-pre-wrap">
{`# 1 single pass in C, zero intermediate copies
FORBIDDEN = "$!#%"
CLEAN_TABLE = str.maketrans("", "", FORBIDDEN)

def clean_header(h: str) -> str:
    return h.translate(CLEAN_TABLE).strip().casefold()`}
                </pre>
              </div>
            </div>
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
            const labSolution = secrets.get<string>(`${labsPath}.${idx}.solution`);
            const labTests = secrets.get<{ expected?: string }[]>(`${labsPath}.${idx}.test_cases`);
            const labHints = secrets.get<string[]>(`${labsPath}.${idx}.hints`);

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

                {/* Starter Code */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs font-mono text-muted-foreground">
                    <span>Starter Template:</span>
                  </div>
                  <div className="rounded-lg border border-border/80 bg-bg-subtle p-3 font-mono text-xs text-foreground">
                    <pre className="whitespace-pre-wrap">{ex.starter_code}</pre>
                  </div>
                </div>

                {/* Hints and Solution Buttons */}
                <div className="flex flex-wrap items-center gap-2 pt-2">
                  <button
                    type="button"
                    onClick={async () => {
                      if (!hasHint && !(await secrets.reveal(`${labsPath}.${idx}.hints`))) return;
                      setShowHint((prev) => ({ ...prev, [idx]: !hasHint }));
                    }}
                    className={`inline-flex items-center gap-1.5 rounded-lg border border-border/80 bg-card px-3 py-1.5 font-mono text-xs font-semibold text-foreground hover:bg-bg-subtle ${focusRing}`}
                  >
                    <Lightbulb className="h-3.5 w-3.5 text-amber-500" />
                    <span>{hasHint ? "Hide Hints" : "View Hints"}</span>
                  </button>

                  <button
                    type="button"
                    onClick={async () => {
                      if (!hasSolution && !(await secrets.reveal(`${labsPath}.${idx}.solution`, `${labsPath}.${idx}.test_cases`))) return;
                      setShowSolution((prev) => ({ ...prev, [idx]: !hasSolution }));
                    }}
                    className={`inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 font-mono text-xs font-semibold text-primary-foreground hover:bg-primary/90 ${focusRing}`}
                  >
                    {hasSolution ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                    <span>{hasSolution ? "Hide Solution" : "Reveal Verified Solution"}</span>
                  </button>
                </div>

                {/* Hints Panel */}
                {hasHint && labHints && (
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

                {/* Solution Panel */}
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
              Phone Number Sanitizer
            </h3>
            <p className="text-xs text-muted-foreground">
              Write <code>clean_phone(raw)</code>: strip all parentheses, spaces, and hyphens using{" "}
              <code>str.translate()</code>. Ensure the result is 10 digits using <code>.isdecimal()</code>.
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
              Robust Query String Parser
            </h3>
            <p className="text-xs text-muted-foreground">
              Write <code>parse_query(qs)</code>: split on <code>&amp;</code>, then use{" "}
              <code>.partition(&apos;=&apos;)</code> so parameters with missing values default to empty strings without crashing.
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
              Markdown Slug Generator
            </h3>
            <p className="text-xs text-muted-foreground">
              Write <code>slugify(heading)</code>: convert to lowercase, delete all punctuation with{" "}
              <code>str.maketrans</code>, replace whitespace with hyphens using <code>&apos;-&apos;.join(s.split())</code>.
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
            Key Takeaways & Cheat Sheet
          </h2>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          {/* Key Takeaways */}
          <div className="rounded-xl border border-border/80 bg-card p-5 space-y-3">
            <h3 className="flex items-center gap-2 font-mono text-sm font-bold text-foreground">
              <CheckCircle2 className="h-4 w-4 text-emerald-500" />
              Core Invariants
            </h3>
            <ul className="space-y-2 text-xs text-muted-foreground">
              {(enriched.key_takeaways || [
                "All string methods in Python return new string objects; strings are strictly immutable.",
                "Use .casefold() instead of .lower() for internationalized case-insensitive matching.",
                ".partition(sep) always returns a 3-tuple, preventing unpack ValueError exceptions.",
                ".split() collapses runs of whitespace; .split(' ') preserves empty strings between spaces.",
                ".strip(chars) strips sets of characters; use .removeprefix() for exact string affixes.",
                ".isdecimal() is the safest check for int() base-10 conversion; .isdigit() accepts '²'.",
                "str.maketrans() and .translate() execute single-pass O(N) replacements in C.",
              ]).map((t: string, i: number) => (
                <li key={i} className="flex items-start gap-2">
                  <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
                  <span>{t}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Quick Lookup Cheatsheet */}
          <div className="rounded-xl border border-border/80 bg-card p-5 space-y-3">
            <h3 className="flex items-center gap-2 font-mono text-sm font-bold text-foreground">
              <FileText className="h-4 w-4 text-primary" />
              Quick Reference Card
            </h3>
            <div className="space-y-1.5 font-mono text-xs text-muted-foreground">
              {(enriched.cheat_sheet_reference || [
                "s.casefold() — Unicode full case-folding for caseless comparison.",
                "s.partition(sep) — Returns 3-tuple (head, sep, tail) at first sep.",
                "s.rpartition(sep) — Returns 3-tuple (head, sep, tail) at last sep.",
                "s.removeprefix(pfx) — Strip exact prefix if present (Python 3.9+).",
                "s.removesuffix(sfx) — Strip exact suffix if present (Python 3.9+).",
                "s.split() — Split on contiguous whitespace runs (strips outer).",
                "s.splitlines() — Split string at line boundaries (\\r\\n and \\n).",
                "s.zfill(w) — Left-pad with ASCII zeros to total width w.",
                "s.ljust(w, c) / s.rjust(w, c) — Pad string to width w using fill char c.",
                "s.translate(table) — Fast single-pass character substitution and deletion.",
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
          Test your mastery of Python string methods, character sets, and CPython internal optimizations.
          Instant feedback explains the exact underlying mechanics.
        </p>

        <RevealNotice message={secrets.noticeFor(boosterPath)} />
        <div className="space-y-4">
          {additionalQuizzes.map((quiz: any, qIdx: number) => {
            const selectedOpt = quizAnswers[qIdx];
            const isAnswered = revealedQuiz[qIdx] ?? false;
            const quizAnswer = secrets.get<number>(`${boosterPath}.${qIdx}.answer`);
            const quizExplain = secrets.get<string>(`${boosterPath}.${qIdx}.explain`);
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
                    {quizExplain}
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
            Frequently Asked Questions & Study Guide
          </h2>
        </div>

        <div className="rounded-xl border border-border/80 bg-card p-5 space-y-4">
          <div className="space-y-4">
            {(enriched.faq || [
              {
                question: "Why did 'https://shop.com'.strip('https://') delete the letter 's' from 'shop'?",
                answer:
                  ".strip(chars) takes a set of individual characters to remove from either end, NOT a substring or prefix! The characters 'h', 't', 'p', 's', ':', '/' are stripped. Because 's' in 'shop' is in that set, it gets deleted too! To remove a prefix safely, use .removeprefix('https://') introduced in Python 3.9.",
              },
              {
                question: "When should I use .partition() instead of .split(sep, 1)?",
                answer:
                  "Whenever you expect a binary division (such as key-value pairs or headers) and want to unpack into variables. .partition() guarantees a 3-tuple (head, sep, tail). If the delimiter is missing, it returns (original, '', '') instead of throwing a ValueError: not enough values to unpack like .split().",
              },
              {
                question: "What is the difference between .isdigit(), .isdecimal(), and .isnumeric()?",
                answer:
                  ".isdecimal() is the strictest, matching only base-10 digits (0-9 and non-Latin decimal numerals). .isdigit() includes compatibility digits like superscripts ('²') which crash int(). .isnumeric() is the broadest, including Unicode fractions ('½') and Roman numerals.",
              },
              {
                question: "Why is .translate() faster than chaining multiple .replace() calls?",
                answer:
                  "Every .replace() call scans the string and allocates a brand-new intermediate string in memory. Chaining 5 .replace() calls creates 5 intermediate string copies. .translate() compiles a lookup table in C and performs all character substitutions and deletions in a single pass over the original string buffer.",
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
          href="/lesson/strings"
          className={`inline-flex items-center gap-1.5 rounded-lg border border-border/80 bg-card px-4 py-2 font-mono text-xs font-semibold text-foreground hover:bg-bg-subtle ${focusRing}`}
        >
          <ChevronLeft className="h-4 w-4" />
          <span>Previous: Strings & Text Representation</span>
        </Link>
        <Link
          href="/lesson/comprehensions"
          className={`inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 font-mono text-xs font-semibold text-primary-foreground hover:bg-primary/90 ${focusRing}`}
        >
          <span>Next: List Comprehensions</span>
          <ArrowRight className="h-4 w-4" />
        </Link>
      </footer>
    </div>
  );
}
