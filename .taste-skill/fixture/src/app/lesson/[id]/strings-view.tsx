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
import lessonData from "@/content/lessons-public/strings.json";
import { parseTierHeading } from "@/lib/level-tiers";
import { useLessonSecrets } from "./use-lesson-secrets";
import { renderCodePills, focusRing, RevealNotice } from "./shared";

const NAV_ITEMS = [
  { id: "foundations", label: "01 / Foundations" },
  { id: "syntax-anatomy", label: "02 / Syntax Anatomy" },
  { id: "execution-architecture", label: "03 / PEP 393 Engine" },
  { id: "comparison-matrix", label: "04 / Text Matrix" },
  { id: "syntax-reference", label: "05 / Syntax Sandbox" },
  { id: "walkthroughs", label: "06 / Walkthroughs" },
  { id: "anti-patterns", label: "07 / Anti-Patterns" },
  { id: "real-world", label: "08 / Real-World Systems" },
  { id: "case-study", label: "09 / GitHub Case Study" },
  { id: "guided-exercises", label: "10 / Guided Labs" },
  { id: "practice-tasks", label: "11 / Practice Tasks" },
  { id: "takeaways-glossary", label: "12 / Key Takeaways" },
  { id: "quiz-booster", label: "13 / Quiz Booster" },
  { id: "faq-reference", label: "14 / Study Guide" },
];

export function StringsView({ lesson, signedIn = false }: { lesson: LessonSummary; signedIn?: boolean }) {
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
  const [matrixTab, setMatrixTab] = useState<"str-list" | "find-index" | "concat-join" | "pep393">("str-list");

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
            LESSON 04 OF 06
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
          Strings & Text Representation
        </h1>

        <p className="text-base leading-relaxed text-muted-foreground sm:text-lg">
          Master Python text sequences: Unicode code points, CPython PEP 393 flexible string representations, string interning, preventing quadratic string concatenation traps, sanitization APIs, and slicing.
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
            01 / Concept Foundations: Unicode Sequences, PEP 393 & Immutability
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
                Mental Model: The Inscribed Stone Pearl Necklace
              </h3>
              <p className="text-sm leading-relaxed text-muted-foreground">
                A Python string is a pearl necklace where every pearl is an unalterable, stone-carved Unicode code point with a fixed position number (index). You cannot grind off a pearl or swap it for another pearl on the same string. To modify a message, you must string together a completely new necklace.
              </p>
            </div>
          </div>
        </div>

        <div className="grid gap-6 md:grid-cols-2">
          <div className="space-y-4 text-sm leading-relaxed text-muted-foreground">
            <h3 className="text-base font-bold text-foreground">
              What Is a Python String?
            </h3>
            <p>
              In Python 3, a <strong className="text-foreground">string (`str`)</strong> is an ordered, immutable sequence of Unicode characters. Unlike C strings—which are null-terminated ASCII byte buffers—Python strings store their character count explicitly, can embed null bytes (<code className="text-foreground font-mono">\x00</code>), and natively represent all human writing systems and emojis through Unicode.
            </p>

            <h3 className="text-base font-bold text-foreground pt-2">
              The Quadratic Concatenation Loop Trap (O(N²))
            </h3>
            <p>
              Because strings are strictly immutable, writing <code className="text-xs font-semibold bg-bg-subtle px-1 py-0.5 rounded text-foreground">result += chunk</code> inside a loop allocates a new string buffer and copies all accumulated characters on every iteration ($1 + 2 + \dots + N = O(N^2)$).
            </p>
            <p>
              <strong className="text-foreground">The Production Standard:</strong> Accumulate text fragments in a list and call <code className="text-xs font-semibold bg-bg-subtle px-1 py-0.5 rounded text-foreground">&quot;&quot;.join(pieces)</code>. List appending is amortized $O(1)$, and <code className="text-foreground font-mono">.join()</code> pre-calculates the exact total buffer size needed, copying characters in linear $O(N)$ time.
            </p>
          </div>

          <div className="space-y-4 rounded-xl border border-border/80 bg-card p-5 shadow-xs">
            <h4 className="text-sm font-bold uppercase tracking-wider text-primary">
              PEP 393 Flexible String Representation
            </h4>
            <div className="overflow-x-auto">
              <table className="w-full text-left font-mono text-xs">
                <thead>
                  <tr className="border-b border-border/80 text-muted-foreground">
                    <th className="pb-2">Unicode Level</th>
                    <th className="pb-2">Max Code Point</th>
                    <th className="pb-2">Bytes / Char</th>
                    <th className="pb-2">Typical Content</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60 text-foreground">
                  <tr>
                    <td className="py-2 font-semibold text-primary">Latin-1</td>
                    <td className="py-2">&lt; 256</td>
                    <td className="py-2 text-emerald-600 dark:text-emerald-400 font-bold">1 byte</td>
                    <td className="py-2 text-muted-foreground">ASCII, English, Western European</td>
                  </tr>
                  <tr>
                    <td className="py-2 font-semibold text-primary">UCS-2</td>
                    <td className="py-2">&lt; 65,536</td>
                    <td className="py-2 text-primary font-bold">2 bytes</td>
                    <td className="py-2 text-muted-foreground">Cyrillic, Greek, Hebrew, Arabic, CJK</td>
                  </tr>
                  <tr>
                    <td className="py-2 font-semibold text-primary">UCS-4</td>
                    <td className="py-2">&ge; 65,536</td>
                    <td className="py-2 text-amber-600 dark:text-amber-400 font-bold">4 bytes</td>
                    <td className="py-2 text-muted-foreground">Emojis (🚀), historic scripts, math symbols</td>
                  </tr>
                  <tr>
                    <td className="py-2 font-semibold text-emerald-600 dark:text-emerald-400">Indexing</td>
                    <td className="py-2">Any String</td>
                    <td className="py-2 text-emerald-600 dark:text-emerald-400 font-bold">O(1)</td>
                    <td className="py-2 text-muted-foreground">Uniform byte width guarantees direct offset math</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Side-by-side Code Comparison */}
        <div className="mt-4 space-y-2">
          <h4 className="text-sm font-semibold text-foreground">
            Side-by-Side: Naive Quadratic Loop vs. High-Performance List Join
          </h4>
          <div className="grid gap-4 md:grid-cols-2">
            <div className="rounded-lg border border-border/80 bg-card p-3 shadow-2xs">
              <span className="font-mono text-xs font-semibold text-rose-600 dark:text-rose-400">
                Quadratic Loop Bottleneck (O(N²))
              </span>
              <pre className="mt-2 overflow-x-auto rounded bg-bg-subtle p-3 font-mono text-xs text-foreground">
{`# BAD: Quadratic memory reallocations
output = ""
for line in large_stream:
    output += line + "\\n"  # Reallocates & copies buffer on every step!
# Execution takes seconds/minutes on large payloads`}
              </pre>
            </div>
            <div className="rounded-lg border border-primary/30 bg-primary/5 p-3 shadow-2xs">
              <span className="font-mono text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                Production Standard List Join (O(N))
              </span>
              <pre className="mt-2 overflow-x-auto rounded bg-bg-subtle p-3 font-mono text-xs text-foreground">
{`# GOOD: Linear memory allocation
chunks = []
for line in large_stream:
    chunks.append(line)  # Amortized O(1) pointer append
output = "\\n".join(chunks)  # Pre-computes exact buffer size; copies once!`}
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
            02 / Syntax Anatomy: Fluent Text Sanitization Pipelines
          </h2>
        </div>

        <p className="text-sm leading-relaxed text-muted-foreground">
          Click any component of this method chaining pipeline to inspect how Python cleans, case-normalizes, and extracts segments from untrusted input.
        </p>

        {/* Interactive Code Anatomy Banner */}
        <div className="rounded-xl border border-border/80 bg-card p-6 shadow-xs space-y-4">
          <div className="flex flex-wrap items-center justify-center gap-2 font-mono text-base sm:text-lg">
            {[
              { id: 0, text: "clean_email =", label: "Output Assignment" },
              { id: 1, text: "raw_input", label: "Source String (Immutable)" },
              { id: 2, text: ".strip()", label: "Whitespace Trimmer" },
              { id: 3, text: ".lower()", label: "Case Normalizer" },
              { id: 4, text: ".split('@')[0]", label: "Delimiter Partition & Index" },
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
                <span className="font-mono text-xs font-semibold uppercase text-primary">Token 1: Output Assignment (`clean_email =`)</span>
                <p className="text-xs text-muted-foreground">
                  Because strings are immutable, methods return brand-new string objects on the heap. Assigning the return value preserves the cleaned result.
                </p>
              </div>
            )}
            {selectedToken === 1 && (
              <div className="space-y-1">
                <span className="font-mono text-xs font-semibold uppercase text-primary">Token 2: Source String (`raw_input`)</span>
                <p className="text-xs text-muted-foreground">
                  The original string received from an HTTP request or database cursor. It remains completely unmodified in memory throughout the pipeline.
                </p>
              </div>
            )}
            {selectedToken === 2 && (
              <div className="space-y-1">
                <span className="font-mono text-xs font-semibold uppercase text-primary">Token 3: Whitespace Trimmer (`.strip()`)</span>
                <p className="text-xs text-muted-foreground">
                  Removes all leading and trailing whitespace characters (<code className="text-foreground">\s, \t, \n, \r</code>). Internal spaces between characters are left untouched.
                </p>
              </div>
            )}
            {selectedToken === 3 && (
              <div className="space-y-1">
                <span className="font-mono text-xs font-semibold uppercase text-primary">Token 4: Case Normalizer (`.lower()`)</span>
                <p className="text-xs text-muted-foreground">
                  Converts all alphabetic characters to lowercase, ensuring canonical representation for database indexing and identity comparison.
                </p>
              </div>
            )}
            {selectedToken === 4 && (
              <div className="space-y-1">
                <span className="font-mono text-xs font-semibold uppercase text-primary">Token 5: Delimiter Partition & Index (`.split(&apos;@&apos;)[0]`)</span>
                <p className="text-xs text-muted-foreground">
                  Partitions the string around the <code className="text-foreground">&apos;@&apos;</code> delimiter into a list of strings, and immediately indexes slot 0 to extract the username local-part.
                </p>
              </div>
            )}
            {selectedToken === null && (
              <p className="text-xs italic text-muted-foreground text-center pt-2">
                Click any syntax token above to inspect how Python processes fluent text sanitization pipelines.
              </p>
            )}
          </div>
        </div>
      </section>

      {/* 03: EXECUTION ARCHITECTURE & PEP 393 ENGINE */}
      <section id="execution-architecture" className="space-y-6 pt-4">
        <div className="flex items-center gap-2 border-b border-border/80 pb-2">
          <Cpu className="h-5 w-5 text-primary" />
          <h2 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
            03 / Execution Architecture: PEP 393 Memory Engine
          </h2>
        </div>

        <p className="text-sm leading-relaxed text-muted-foreground">
          Step through how CPython determines byte-widths, optimizes ASCII memory, and provides instantaneous O(1) character indexing.
        </p>

        {/* Stepper Component */}
        <div className="rounded-xl border border-border/80 bg-card p-5 shadow-xs space-y-5">
          <div className="grid grid-cols-4 gap-2">
            {[
              { step: 0, title: "1. Code Point Scan", badge: "Max Ordinal" },
              { step: 1, title: "2. Struct Allocation", badge: "1, 2, or 4 Bytes" },
              { step: 2, title: "3. String Interning", badge: "Pointer Identity" },
              { step: 3, title: "4. Buffer Pre-Alloc", badge: "Linear join()" },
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
                <span className="font-bold text-primary uppercase">Stage 1: Maximum Unicode Code Point Inspection</span>
                <p className="text-muted-foreground">
                  During string creation, CPython scans the input code points. If all code points are below 256, it selects Latin-1. If any code point is between 256 and 65535, it chooses UCS-2. If any code point is 65536 or higher (like emojis), it promotes to UCS-4.
                </p>
                <pre className="rounded bg-card p-3 text-foreground border border-border/70 overflow-x-auto">
{`String 1: "PyLabs"     -> max code point: 121 ('y')    -> 1 Byte/Char (Latin-1)
String 2: "Москва"     -> max code point: 1084 ('в')   -> 2 Bytes/Char (UCS-2)
String 3: "Rocket 🚀"   -> max code point: 128640 ('🚀') -> 4 Bytes/Char (UCS-4)`}
                </pre>
              </div>
            )}
            {activeStep === 1 && (
              <div className="space-y-2">
                <span className="font-bold text-primary uppercase">Stage 2: Compact Inline Struct Allocation</span>
                <p className="text-muted-foreground">
                  CPython allocates a <code className="text-foreground">PyASCIIObject</code> or <code className="text-foreground">PyCompactUnicodeObject</code>. Because every character in the string shares the exact same byte width, indexing <code className="text-foreground">s[i]</code> is computed as <code className="text-foreground">base_ptr + (i * char_width)</code> in constant $O(1)$ time!
                </p>
                <pre className="rounded bg-card p-3 text-foreground border border-border/70 overflow-x-auto">
{`Memory Calculation for ASCII 'PyLabs' (6 chars):
  Header (48B) + (6 * 1B) + 1B (null terminator) = 55 Bytes!
Zero memory wasted on unused Unicode bitplanes.`}
                </pre>
              </div>
            )}
            {activeStep === 2 && (
              <div className="space-y-2">
                <span className="font-bold text-primary uppercase">Stage 3: String Interning & O(1) Pointer Comparison</span>
                <p className="text-muted-foreground">
                  CPython automatically interns identifiers, dictionary keys, and single characters in an internal hash table. If two variables reference interned strings, Python tests <code className="text-foreground">a is b</code> (pointer equality) before comparing characters, executing lookups in instantaneous $O(1)$ time.
                </p>
                <pre className="rounded bg-card p-3 text-foreground border border-border/70 overflow-x-auto">
{`Interned String Comparison:
  a = "user_role"
  b = "user_role"
  id(a) == id(b) -> True (Both point to identical PyASCIIObject in memory!)`}
                </pre>
              </div>
            )}
            {activeStep === 3 && (
              <div className="space-y-2">
                <span className="font-bold text-primary uppercase">Stage 4: Buffer Pre-Allocation in str.join()</span>
                <p className="text-muted-foreground">
                  When you execute <code className="text-foreground">&quot;,&quot;.join(list_of_strings)</code>, CPython performs two fast linear passes: Pass 1 sums character lengths and determines the maximum Unicode level. Pass 2 allocates the exact destination buffer once and copies characters without resizing.
                </p>
                <pre className="rounded bg-card p-3 text-foreground border border-border/70 overflow-x-auto">
{`Linear str.join() Lifecycle:
  Pass 1: Total bytes = sum(len(s)) + (len(lst) - 1) * len(sep)
  Memory: Allocate single buffer of exact size
  Pass 2: Memcpy characters into destination buffer (Linear O(N)!)`}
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
            { id: "str-list", label: "String vs. List of Chars" },
            { id: "find-index", label: "find() vs. index()" },
            { id: "concat-join", label: "+= Loop vs. join()" },
            { id: "pep393", label: "PEP 393 Byte Layouts" },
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
          {matrixTab === "str-list" && (
            <table className="w-full text-left font-mono text-xs">
              <thead>
                <tr className="border-b border-border/80 text-muted-foreground">
                  <th className="pb-2">Dimension</th>
                  <th className="pb-2 text-primary">Python String (`str`)</th>
                  <th className="pb-2 text-foreground">List of Characters (`list[str]`)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60 text-foreground">
                <tr>
                  <td className="py-2 font-bold text-muted-foreground">Mutability</td>
                  <td className="py-2 text-emerald-600 dark:text-emerald-400 font-bold">Immutable (cannot alter in-place)</td>
                  <td className="py-2 text-amber-600 dark:text-amber-400 font-bold">Mutable (can replace items: chars[0] = &apos;x&apos;)</td>
                </tr>
                <tr>
                  <td className="py-2 font-bold text-muted-foreground">Memory Layout</td>
                  <td className="py-2 text-primary">Contiguous raw character bytes (PEP 393)</td>
                  <td className="py-2">Array of 64-bit pointers to 1-char PyASCIIObjects</td>
                </tr>
                <tr>
                  <td className="py-2 font-bold text-muted-foreground">Memory Overhead</td>
                  <td className="py-2 text-emerald-600 dark:text-emerald-400">Extremely compact (1 byte/char for ASCII)</td>
                  <td className="py-2 text-rose-600 dark:text-rose-400">Huge (~50 bytes per character pointer + object)</td>
                </tr>
                <tr>
                  <td className="py-2 font-bold text-muted-foreground">Dict Key Validity</td>
                  <td className="py-2 text-emerald-600 dark:text-emerald-400">Yes (hashable)</td>
                  <td className="py-2 text-rose-600 dark:text-rose-400">No (TypeError: unhashable type: &apos;list&apos;)</td>
                </tr>
              </tbody>
            </table>
          )}

          {matrixTab === "find-index" && (
            <table className="w-full text-left font-mono text-xs">
              <thead>
                <tr className="border-b border-border/80 text-muted-foreground">
                  <th className="pb-2">Method</th>
                  <th className="pb-2">On Match</th>
                  <th className="pb-2">On Missing Item</th>
                  <th className="pb-2">Boolean Pitfall</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60 text-foreground">
                <tr>
                  <td className="py-2 font-bold text-emerald-600 dark:text-emerald-400">s.find(sub)</td>
                  <td className="py-2">Returns lowest index integer</td>
                  <td className="py-2 text-amber-600 dark:text-amber-400 font-bold">Returns -1 (no exception)</td>
                  <td className="py-2 text-rose-600 dark:text-rose-400">`if s.find(sub):` is buggy because -1 evaluates to True!</td>
                </tr>
                <tr>
                  <td className="py-2 font-bold text-primary">s.index(sub)</td>
                  <td className="py-2">Returns lowest index integer</td>
                  <td className="py-2 text-rose-600 dark:text-rose-400 font-bold">Raises ValueError: substring not found</td>
                  <td className="py-2 text-muted-foreground">Requires try/except or `in` check before calling</td>
                </tr>
              </tbody>
            </table>
          )}

          {matrixTab === "concat-join" && (
            <table className="w-full text-left font-mono text-xs">
              <thead>
                <tr className="border-b border-border/80 text-muted-foreground">
                  <th className="pb-2">Approach</th>
                  <th className="pb-2">Time Complexity</th>
                  <th className="pb-2">Memory Allocations</th>
                  <th className="pb-2">Scale Behavior (100k Items)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60 text-foreground">
                <tr>
                  <td className="py-2 font-bold text-rose-600 dark:text-rose-400">Loop with += (s += chunk)</td>
                  <td className="py-2 text-rose-600 dark:text-rose-400 font-bold">O(N²) Quadratic</td>
                  <td className="py-2">N separate malloc/free reallocations</td>
                  <td className="py-2 text-rose-600 dark:text-rose-400">Severe seconds/minutes latency bottleneck</td>
                </tr>
                <tr>
                  <td className="py-2 font-bold text-emerald-600 dark:text-emerald-400">List Append & join()</td>
                  <td className="py-2 text-emerald-600 dark:text-emerald-400 font-bold">O(N) Linear</td>
                  <td className="py-2">1 single destination buffer allocation</td>
                  <td className="py-2 text-emerald-600 dark:text-emerald-400">Sub-millisecond high-throughput execution</td>
                </tr>
              </tbody>
            </table>
          )}

          {matrixTab === "pep393" && (
            <table className="w-full text-left font-mono text-xs">
              <thead>
                <tr className="border-b border-border/80 text-muted-foreground">
                  <th className="pb-2">Kind</th>
                  <th className="pb-2">Max Ordinal</th>
                  <th className="pb-2">Width</th>
                  <th className="pb-2">Example</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60 text-foreground">
                <tr>
                  <td className="py-2 font-bold text-emerald-600 dark:text-emerald-400">Latin-1</td>
                  <td className="py-2">&lt; 256</td>
                  <td className="py-2 font-bold">1 Byte</td>
                  <td className="py-2 font-mono">&quot;Hello World&quot;</td>
                </tr>
                <tr>
                  <td className="py-2 font-bold text-primary">UCS-2</td>
                  <td className="py-2">&lt; 65,536</td>
                  <td className="py-2 font-bold">2 Bytes</td>
                  <td className="py-2 font-mono">&quot;Python 编程&quot;</td>
                </tr>
                <tr>
                  <td className="py-2 font-bold text-amber-600 dark:text-amber-400">UCS-4</td>
                  <td className="py-2">&ge; 65,536</td>
                  <td className="py-2 font-bold">4 Bytes</td>
                  <td className="py-2 font-mono">&quot;Cloudflare 🚀&quot;</td>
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
            05 / Syntax Sandbox & Text Snippets
          </h2>
        </div>

        <p className="text-sm leading-relaxed text-muted-foreground">
          Explore 12 essential Python string manipulation patterns. Copy or run any snippet directly in the playground.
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
            06 / Tiered Walkthrough Examples: Production Text Engines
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
            07 / Anti-Patterns & String Pitfalls
          </h2>
        </div>

        <p className="text-sm leading-relaxed text-muted-foreground">
          Study these 6 classic pitfalls: in-place assignment TypeError, unassigned method returns, quadratic string concatenation, find() truthiness, and split(&apos;&apos;) failures.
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
          See how web gateways, machine learning sentiment pipelines, cloud syslog daemons, and payment processors parse and sanitize text.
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
                Distributed Version Control Scale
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
                Git Commit Hook & Semantic Prefix Parser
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
          Step-by-step programming tasks to master email domain sanitization, credit card masking, and CSV log parsing.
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
          Validate your understanding of string slice reversal, ord arithmetic, find failure flags, join type strictness, and PEP 393 layout rules.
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
                q: "PEP 393 Flexible String Representation Python 3 CPython",
                why: "Read the official Python PEP detailing 1-byte, 2-byte, and 4-byte string internal memory.",
              },
              {
                q: "Python string interning sys intern memory optimization",
                why: "Study how CPython interns string literals and when to use sys.intern() explicitly.",
              },
              {
                q: "Python string concatenation += quadratic complexity benchmark",
                why: "Empirical CPU benchmarks demonstrating O(N^2) memory reallocation in naive loops.",
              },
              {
                q: "str.split vs str.splitlines unicode line breaks Python",
                why: "Understand how splitlines() handles carriage returns and universal newlines safely.",
              },
              {
                q: "Python str find vs index method difference ValueError",
                why: "Review error handling strategies when querying substrings in user input text.",
              },
              {
                q: "Unicode code points surrogate pairs UTF-8 vs UTF-16 Python",
                why: "Deep dive into Unicode character mapping and internationalization standards.",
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
            Standard Library Text Reference Cards
          </h3>
          <div className="grid gap-3 sm:grid-cols-3">
            {[
              {
                name: "str.strip([chars])",
                syntax: "clean = s.strip()",
                desc: "Removes leading and trailing whitespace (or custom character set). Returns new string.",
              },
              {
                name: "str.split(sep=None, maxsplit=-1)",
                syntax: "words = s.split(',')",
                desc: "Partitions text into a list of strings around separator. Disallows empty string delimiter.",
              },
              {
                name: "str.join(iterable)",
                syntax: "text = ', '.join(list_of_strings)",
                desc: "Assembles strings in linear O(N) time with pre-allocated buffer. Strict: requires str items.",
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
          href="/lesson/tuples"
          className={`inline-flex items-center gap-1.5 rounded-lg border border-border/80 bg-card px-4 py-2 font-mono text-xs font-semibold text-foreground hover:bg-bg-subtle ${focusRing}`}
        >
          <ChevronLeft className="h-4 w-4" />
          <span>Previous: Tuples & Sequence Unpacking</span>
        </Link>
        <Link
          href="/lesson/string-methods"
          className={`inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 font-mono text-xs font-semibold text-primary-foreground hover:bg-primary/90 ${focusRing}`}
        >
          <span>Next: String Methods & Text Sanitization</span>
          <ArrowRight className="h-4 w-4" />
        </Link>
      </footer>
    </div>
  );
}
