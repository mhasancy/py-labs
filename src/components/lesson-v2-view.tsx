/* eslint-disable @typescript-eslint/no-explicit-any */
import Link from "next/link";
import {
  Clock,
  Terminal,
  Cpu,
  Layers,
  CheckCircle2,
  AlertTriangle,
  ArrowDown,
  Quote,
  Zap,
  ShieldAlert,
  Globe,
  Server,
  Code2,
  HelpCircle,
  Bug,
  Compass,
  BookOpen,
  Activity,
  Layers3,
  Search,
  ExternalLink,
  Lightbulb,
  ArrowRight,
  Stethoscope,
  Play,
} from "lucide-react";
import { Badge } from "@/components/ui";
import { CodeCard } from "@/components/code";
import type { LessonSummary } from "@/lib/assessment-contract";
import lessonData from "../../content/lessons/what-is-python.json";
import { parseTierHeading } from "@/lib/level-tiers";

function cleanHeading(title: string): string {
  if (!title) return "";
  return title.replace(/^[\p{Extended_Pictographic}\u{1F7E0}-\u{1F7E4}\u{1F534}]\s*/u, "").trim();
}

export function LessonV2View({ lesson }: { lesson: LessonSummary }) {
  const enriched = (lessonData as any).enriched_content || {};
  const workedExamples = enriched.worked_examples || [];
  const pitfalls = enriched.common_pitfalls || [];
  const realWorld = enriched.real_world_examples || [];
  const caseStudy = enriched.industry_case_study;

  return (
    <div className="space-y-16">
      {/* -------------------------------------------------------------
          Layout Comparison Header Banner
      ------------------------------------------------------------- */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-primary/30 bg-primary/5 p-4 sm:px-6 shadow-xs">
        <div className="space-y-0.5">
          <div className="flex items-center gap-2">
            <span className="inline-flex h-2 w-2 rounded-full bg-primary animate-pulse" />
            <span className="text-xs font-bold uppercase tracking-wider text-primary">
              Layout Comparison Mode
            </span>
          </div>
          <p className="text-xs sm:text-sm text-muted-fg">
            Side-by-side design audit: Reviewing enhanced interactive lesson architecture.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <Link
            href={`/lesson/${lesson.id}`}
            className="px-3 py-1.5 rounded-lg border border-border bg-card hover:bg-bg-subtle font-medium text-foreground transition-colors"
          >
            Version 1 (Standard)
          </Link>
          <span className="px-3.5 py-1.5 rounded-lg bg-primary text-primary-fg font-semibold shadow-xs">
            Version 2 (Enhanced)
          </span>
          <Link
            href="/lesson/what-is-python-3"
            className="px-3.5 py-1.5 rounded-lg border border-border bg-card hover:bg-bg-subtle font-medium text-foreground transition-colors"
          >
            Version 3 (Next-Gen) ✨
          </Link>
        </div>
      </div>

      {/* -------------------------------------------------------------
          Hero Header & 4-Metric Quick Stats Grid
      ------------------------------------------------------------- */}
      <header className="space-y-6 border-b border-border pb-10">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex items-center gap-2 rounded-full border border-primary/30 bg-primary/10 px-3.5 py-1 text-xs font-semibold text-primary">
            <BookOpen size={13} />
            MODULE 01 · LESSON 01
          </div>
        </div>

        <div className="space-y-2">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
            What is Python?
          </h1>
          <p className="text-base sm:text-lg text-muted-fg leading-relaxed max-w-3xl">
            {lesson.summary}
          </p>
        </div>

        {/* 3-Stat Metric Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 pt-2">
          <div className="rounded-xl border border-border bg-card/70 p-4 shadow-xs">
            <div className="flex items-center gap-2 text-primary text-xs font-semibold uppercase tracking-wider">
              <Clock size={14} /> Estimated Time
            </div>
            <div className="mt-2 text-xl font-bold text-foreground">45 Minutes</div>
            <div className="text-xs text-muted-fg mt-0.5">Comprehensive deep dive</div>
          </div>
          <div className="rounded-xl border border-border bg-card/70 p-4 shadow-xs">
            <div className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400 text-xs font-semibold uppercase tracking-wider">
              <CheckCircle2 size={14} /> Difficulty Level
            </div>
            <div className="mt-2 text-xl font-bold text-foreground">Beginner Friendly</div>
            <div className="text-xs text-muted-fg mt-0.5">No prior coding needed</div>
          </div>
          <div className="rounded-xl border border-border bg-card/70 p-4 shadow-xs">
            <div className="flex items-center gap-2 text-amber-600 dark:text-amber-400 text-xs font-semibold uppercase tracking-wider">
              <Zap size={14} /> Knowledge Check
            </div>
            <div className="mt-2 text-xl font-bold text-foreground">{lesson.quizCount} Questions</div>
            <div className="text-xs text-muted-fg mt-0.5">
              +{lesson.quizCount * 2 + 10} XP Potential
            </div>
          </div>
        </div>
      </header>

      {/* -------------------------------------------------------------
          01 / FOUNDATIONS: Philosophy & Origins
      ------------------------------------------------------------- */}
      <section className="space-y-8">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-primary">
          <Compass size={14} />
          <span>01 / Foundations</span>
        </div>

        <div className="space-y-4">
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
            The Philosophy &amp; Origins of Python
          </h2>
          <div className="text-base sm:text-lg text-foreground/90 leading-relaxed space-y-4">
            <p>
              <strong>Python</strong> is an open-source, beginner-friendly programming language created by Dutch programmer <strong>Guido van Rossum</strong> in 1989 and first released in 1991.
            </p>
            <p>
              Named not after the snake, but after the classic British comedy show <em>Monty Python&apos;s Flying Circus</em>, Python was designed with a simple goal: <strong>writing code should feel as natural, clear, and readable as plain English</strong>.
            </p>
          </div>
        </div>

        {/* Analogy Callout Card */}
        <div className="rounded-2xl border border-primary/20 bg-primary/5 p-5 sm:p-6 space-y-2">
          <div className="flex items-center gap-2 text-primary font-bold text-sm">
            <Zap size={16} /> Think of it like this:
          </div>
          <p className="text-sm sm:text-base text-foreground/90 leading-relaxed">
            Think of Python as the <strong>universal translator</strong> of programming: easy to read and understand like conversational English, yet powerful enough to train cutting-edge Artificial Intelligence and run planetary-scale web services.
          </p>
        </div>

        {/* -----------------------------------------------------------
            Your First Python Script — Side-by-Side Language Contrast & Anatomy
        ----------------------------------------------------------- */}
        <div className="rounded-3xl border border-violet-500/25 bg-card p-6 sm:p-8 space-y-6 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
            <div className="space-y-1">
              <span className="text-xs font-bold uppercase tracking-wider text-violet-600 dark:text-violet-400">
                Why Everyone Loves Python
              </span>
              <h3 className="text-lg sm:text-xl font-bold text-foreground">
                Your First Python Script: The Power of Clean Syntax
              </h3>
            </div>
            <div className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 text-xs text-emerald-600 dark:text-emerald-400 font-semibold">
              <Zap size={13} />
              <span>1 Line vs 5 Lines</span>
            </div>
          </div>

          <p className="text-sm sm:text-base text-muted-fg leading-relaxed">
            See how traditional programming languages force you to write 5 lines of setup code just to say &ldquo;Hello&rdquo;—while Python accomplishes it in a single readable sentence:
          </p>

          {/* Side-by-Side Contrast */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-stretch">
            {/* Traditional Languages */}
            <div className="rounded-2xl border border-border bg-bg-subtle/60 p-5 space-y-3 flex flex-col justify-between">
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs font-bold">
                  <span className="text-muted-fg">Traditional Languages (Java / C++)</span>
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-card border border-border text-muted-fg">5 Lines of Setup</span>
                </div>
                <div className="rounded-xl border border-border bg-card p-3.5 font-mono text-xs text-muted-fg leading-relaxed overflow-x-auto">
                  <div className="text-muted-fg/60">{"// Requires class, method & types"}</div>
                  <div><span className="text-violet-500 font-semibold">public class</span> Main &#123;</div>
                  <div className="pl-4"><span className="text-violet-500 font-semibold">public static void</span> main(String[] args) &#123;</div>
                  <div className="pl-8 text-foreground font-semibold">System.out.println(&quot;Hello, World!&quot;);</div>
                  <div className="pl-4">&#125;</div>
                  <div>&#125;</div>
                </div>
              </div>
              <p className="text-xs text-muted-fg">
                Heavy punctuation, mandatory classes, and confusing boilerplate for day-one learners.
              </p>
            </div>

            {/* The Python Way */}
            <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/5 p-5 space-y-3 flex flex-col justify-between">
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs font-bold">
                  <span className="text-emerald-600 dark:text-emerald-400">The Python Way</span>
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-emerald-500/10 border border-emerald-500/25 text-emerald-600 dark:text-emerald-400">1 Line · Pure Thought</span>
                </div>
                <div className="rounded-xl border border-emerald-500/20 bg-card p-3.5 font-mono text-xs text-foreground leading-relaxed">
                  <div className="text-emerald-600 dark:text-emerald-400">{"// Instant execution"}</div>
                  <div className="text-primary font-bold text-sm mt-1">print(&quot;Hello, World!&quot;)</div>
                </div>
              </div>
              <p className="text-xs text-foreground/90 font-medium">
                ✅ Direct, clean, and reads just like conversational English.
              </p>
            </div>
          </div>

          {/* Interactive CodeCard Runner */}
          <CodeCard
            code={`print("Hello, World!")\nprint("Welcome to Python!")`}
            caption="hello_world.py — Press 'Run Code' to execute in your browser"
            runnable={true}
            expectedOutput={`Hello, World!\nWelcome to Python!\n`}
          />

          {/* 3-Part Syntax Anatomy Breakdown */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
            <div className="rounded-xl border border-border/70 bg-bg-subtle/50 p-4 space-y-1.5 hover:border-primary/40 transition-all">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="font-mono text-xs font-bold text-primary bg-primary/10 hover:bg-primary/20 hover:scale-105 transition-all cursor-default px-1.5 py-0.5 rounded border border-primary/20">print</span>
                <span className="text-xs text-muted-fg font-normal">
                  is the{" "}
                  <strong className="bg-card text-foreground font-semibold px-2 py-0.5 rounded-md border border-border shadow-xs text-xs inline-block hover:border-primary/40 hover:scale-105 transition-all cursor-default">
                    command
                  </strong>
                </span>
              </div>
              <p className="text-xs text-muted-fg leading-relaxed">
                It tells the computer what action to take: send text output directly to the screen.
              </p>
            </div>

            <div className="rounded-xl border border-border/70 bg-bg-subtle/50 p-4 space-y-1.5 hover:border-emerald-500/40 transition-all">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="font-mono text-xs font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 hover:bg-emerald-500/20 hover:scale-105 transition-all cursor-default px-1.5 py-0.5 rounded border border-emerald-500/20">&quot;Hello, World!&quot;</span>
                <span className="text-xs text-muted-fg font-normal">
                  is the{" "}
                  <strong className="bg-card text-foreground font-semibold px-2 py-0.5 rounded-md border border-border shadow-xs text-xs inline-block hover:border-emerald-500/40 hover:scale-105 transition-all cursor-default">
                    string
                  </strong>
                </span>
              </div>
              <p className="text-xs text-muted-fg leading-relaxed">
                The message you write inside quotation marks. In programming, text is called a string.
              </p>
            </div>

            <div className="rounded-xl border border-border/70 bg-bg-subtle/50 p-4 space-y-1.5 hover:border-amber-500/40 transition-all">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="font-mono text-xs font-bold text-amber-600 dark:text-amber-400 bg-amber-500/10 hover:bg-amber-500/20 hover:scale-105 transition-all cursor-default px-1.5 py-0.5 rounded border border-amber-500/20">( ... )</span>
                <span className="text-xs text-muted-fg font-normal">
                  is the{" "}
                  <strong className="bg-card text-foreground font-semibold px-2 py-0.5 rounded-md border border-border shadow-xs text-xs inline-block hover:border-amber-500/40 hover:scale-105 transition-all cursor-default">
                    parentheses
                  </strong>
                </span>
              </div>
              <p className="text-xs text-muted-fg leading-relaxed">
                The parentheses hold the content—whatever you put inside is what Python acts on.
              </p>
            </div>
          </div>
        </div>

        {/* 1. PEP 20 (The Zen of Python) — Refined & Compact Quotation */}
        <div className="rounded-2xl border border-border/80 bg-gradient-to-br from-card to-bg-subtle/50 p-5 sm:p-6 shadow-xs">
          <div className="flex items-start gap-3.5">
            <div className="rounded-xl bg-primary/10 p-2.5 text-primary shrink-0">
              <Quote size={18} />
            </div>
            <div className="space-y-2 flex-1">
              <p className="text-sm sm:text-base font-medium italic text-foreground/90 leading-relaxed">
                &ldquo;Beautiful is better than ugly. Explicit is better than implicit. Simple is better than complex. Readability counts.&rdquo;
              </p>
              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-border/40 text-xs text-muted-fg">
                <span>— <strong>The Zen of Python</strong> (PEP 20) by Tim Peters</span>
                <span className="font-mono bg-bg-subtle px-2 py-0.5 rounded border border-border text-[11px]">
                  Run <code className="text-primary font-semibold">import this</code> in Python
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* -----------------------------------------------------------
            3. Jargon Buster: CPython & PyObject Context
        ----------------------------------------------------------- */}
        <div className="rounded-2xl border border-primary/20 bg-gradient-to-b from-primary/5 to-transparent p-5 sm:p-6 space-y-4 shadow-xs">
          <div className="flex items-center gap-2 text-primary font-bold text-sm tracking-wide uppercase">
            <Zap size={16} /> Beginner&apos;s Jargon Decoder: What Do These Words Actually Mean?
          </div>
          <p className="text-sm text-muted-fg leading-relaxed">
            When you hear developers talk about how Python works under the hood, you will hear a few key terms. Here is what they mean in plain, simple English:
          </p>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 pt-1">
            {/* CPython */}
            <div className="rounded-xl border border-border bg-card p-4 space-y-1.5 shadow-xs hover:border-primary/40 transition-all">
              <div className="flex items-center justify-between">
                <span className="font-bold text-sm text-foreground font-mono text-cyan-400">CPython</span>
                <Badge tone="primary" className="text-[10px] hover:scale-105 hover:bg-primary/20 transition-all cursor-default">The Official Engine</Badge>
              </div>
              <p className="text-sm text-foreground/85 leading-relaxed">
                The standard, default program that actually runs Python code (written in the <strong>C programming language</strong>). When people say &ldquo;I installed Python&rdquo;, they almost always mean CPython. It reads your code, translates it, and executes it.
              </p>
            </div>

            {/* PyObject */}
            <div className="rounded-xl border border-border bg-card p-4 space-y-1.5 shadow-xs hover:border-amber-500/40 transition-all">
              <div className="flex items-center justify-between">
                <span className="font-bold text-sm text-foreground font-mono text-amber-400">PyObject</span>
                <Badge tone="warn" className="text-[10px] hover:scale-105 hover:bg-warn/25 transition-all cursor-default">Universal Memory Box</Badge>
              </div>
              <p className="text-sm text-foreground/85 leading-relaxed">
                In Python, <em>everything</em>—numbers, text, lists, and functions—is stored neatly inside a memory container called a <strong>PyObject</strong>. It remembers what type of data it holds and automatically frees up memory when you are done with it.
              </p>
            </div>

            {/* Bytecode */}
            <div className="rounded-xl border border-border bg-card p-4 space-y-1.5 shadow-xs hover:border-violet-500/40 transition-all">
              <div className="flex items-center justify-between">
                <span className="font-bold text-sm text-foreground font-mono text-violet-400">Bytecode (.pyc)</span>
                <Badge tone="neutral" className="text-[10px] hover:scale-105 hover:bg-bg-subtle transition-all cursor-default">The Fast Step</Badge>
              </div>
              <p className="text-sm text-foreground/85 leading-relaxed">
                Computers cannot read English directly. Before running, Python translates your code into compact, super-fast instructions called <strong>bytecode</strong>. Python saves this in a <code className="font-mono text-xs bg-bg-subtle px-1.5 py-0.5 rounded border border-border hover:border-violet-500/40 hover:scale-105 transition-all cursor-default inline-block">__pycache__</code> folder so your code opens faster next time!
              </p>
            </div>

            {/* PVM */}
            <div className="rounded-xl border border-border bg-card p-4 space-y-1.5 shadow-xs hover:border-emerald-500/40 transition-all">
              <div className="flex items-center justify-between">
                <span className="font-bold text-sm text-foreground font-mono text-emerald-400">PVM (Python Virtual Machine)</span>
                <Badge tone="good" className="text-[10px] hover:scale-105 hover:bg-good/25 transition-all cursor-default">The Runner</Badge>
              </div>
              <p className="text-sm text-foreground/85 leading-relaxed">
                The software engine inside Python that reads the bytecode instructions one-by-one and directs your computer hardware to execute each calculation and print your results.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* -------------------------------------------------------------
          02 / LANGUAGE SPECTRUM: Machine vs. Human Convenience
      ------------------------------------------------------------- */}
      <section className="space-y-6">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-primary">
          <Layers size={14} />
          <span>02 / Language Spectrum</span>
        </div>

        <div className="space-y-3">
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
            Machine Convenience vs. Human Convenience
          </h2>
          <p className="text-base sm:text-lg text-foreground/90 leading-relaxed">
            Programming languages are tools created for different purposes. Some languages (like C, C++, or Rust) are <strong>low-level</strong>: they give you direct control over hardware and memory, but require lots of manual setup. Python is a <strong>high-level language</strong>: it handles the messy hardware details for you so you can write clear, human-like instructions and see results immediately.
          </p>
        </div>

        {/* 2. Nuanced Language Spectrum Matrix Card with Sticky Header */}
        <div className="relative rounded-2xl border border-border bg-card shadow-xs">
          <div className="sticky top-14 z-20 rounded-t-2xl border-b border-border bg-card/95 backdrop-blur-md px-5 sm:px-6 py-3.5 shadow-xs transition-shadow">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-bold text-foreground text-base">
                  How Python Compares to Low-Level Languages
                </h3>
                <p className="text-xs sm:text-sm text-muted-fg">
                  Understanding what Python does for you compared to languages like C or Rust
                </p>
              </div>
              <Badge tone="neutral" className="text-xs font-mono">5 Core Differences</Badge>
            </div>

            {/* Table Column Headers */}
            <div className="hidden lg:grid grid-cols-[200px_1fr_1fr] gap-4 sm:gap-5 pt-3 mt-3 border-t border-border/60 text-xs font-bold uppercase tracking-wider items-center">
              <div className="text-muted-fg">
                Comparison Dimension
              </div>
              <div className="text-muted-fg flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-muted-fg/40 shrink-0" />
                Low-Level (C, C++, Rust)
              </div>
              <div className="text-primary flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-primary shrink-0" />
                High-Level (Python)
              </div>
            </div>

            {/* Mobile Column Legend */}
            <div className="flex lg:hidden items-center justify-between pt-2.5 mt-2.5 border-t border-border/60 text-xs font-bold uppercase tracking-wider">
              <span className="text-muted-fg flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-muted-fg/40 shrink-0" />
                Low-Level (C, C++, Rust)
              </span>
              <span className="text-primary flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-primary shrink-0" />
                High-Level (Python)
              </span>
            </div>
          </div>

          <div className="divide-y divide-border text-sm">
            {/* Dimension 1: Memory */}
            <div className="p-4 sm:p-5 grid grid-cols-1 lg:grid-cols-[200px_1fr_1fr] gap-4 sm:gap-5 items-stretch hover:bg-bg-subtle/20 transition-colors">
              <div className="space-y-0.5 flex flex-col justify-center">
                <span className="text-sm font-bold text-foreground flex items-center gap-2">
                  <span className="h-2 w-2 rounded-full bg-primary shrink-0" />
                  Memory Management
                </span>
                <p className="text-xs text-muted-fg">Who manages computer RAM?</p>
              </div>
              <div className="rounded-xl border border-border/80 bg-bg-subtle/40 p-3.5 h-full flex flex-col justify-center">
                <p className="text-sm text-foreground/90 leading-relaxed">
                  <strong>Manual Allocation:</strong> You must request RAM and delete it when done, or the app crashes.
                </p>
              </div>
              <div className="rounded-xl border border-primary/20 bg-primary/5 p-3.5 h-full flex flex-col justify-center">
                <p className="text-sm text-foreground/90 leading-relaxed">
                  <strong>100% Automatic:</strong> Python allocates memory and frees it automatically via garbage collection.
                </p>
              </div>
            </div>

            {/* Dimension 2: Execution Model */}
            <div className="p-4 sm:p-5 grid grid-cols-1 lg:grid-cols-[200px_1fr_1fr] gap-4 sm:gap-5 items-stretch hover:bg-bg-subtle/20 transition-colors">
              <div className="space-y-0.5 flex flex-col justify-center">
                <span className="text-sm font-bold text-foreground flex items-center gap-2">
                  <span className="h-2 w-2 rounded-full bg-violet-500 shrink-0" />
                  How Code Runs
                </span>
                <p className="text-xs text-muted-fg">From your words to the computer</p>
              </div>
              <div className="rounded-xl border border-border/80 bg-bg-subtle/40 p-3.5 h-full flex flex-col justify-center">
                <p className="text-sm text-foreground/90 leading-relaxed">
                  <strong>Compiled to Binary:</strong> Code is built into raw machine 0s and 1s for one specific CPU chip.
                </p>
              </div>
              <div className="rounded-xl border border-violet-500/20 bg-violet-500/5 p-3.5 h-full flex flex-col justify-center">
                <p className="text-sm text-foreground/90 leading-relaxed">
                  <strong>Bytecode + VM:</strong> Python compiles to virtual instructions on the fly that run anywhere instantly.
                </p>
              </div>
            </div>

            {/* Dimension 3: Syntax & Abstraction */}
            <div className="p-4 sm:p-5 grid grid-cols-1 lg:grid-cols-[200px_1fr_1fr] gap-4 sm:gap-5 items-stretch hover:bg-bg-subtle/20 transition-colors">
              <div className="space-y-0.5 flex flex-col justify-center">
                <span className="text-sm font-bold text-foreground flex items-center gap-2">
                  <span className="h-2 w-2 rounded-full bg-amber-400 shrink-0" />
                  Simplicity of Syntax
                </span>
                <p className="text-xs text-muted-fg">How easy is it to write?</p>
              </div>
              <div className="rounded-xl border border-border/80 bg-bg-subtle/40 p-3.5 h-full flex flex-col justify-center">
                <p className="text-sm text-foreground/90 leading-relaxed">
                  <strong>Strict &amp; Verbose:</strong> Requires declaring strict data types, headers, and setup boilerplate.
                </p>
              </div>
              <div className="rounded-xl border border-amber-500/20 bg-amber-500/5 p-3.5 h-full flex flex-col justify-center">
                <p className="text-sm text-foreground/90 leading-relaxed">
                  <strong>Simple &amp; Expressive:</strong> Reads like plain English—20 lines of C fit into 2 lines of Python!
                </p>
              </div>
            </div>

            {/* Dimension 4: Velocity */}
            <div className="p-4 sm:p-5 grid grid-cols-1 lg:grid-cols-[200px_1fr_1fr] gap-4 sm:gap-5 items-stretch hover:bg-bg-subtle/20 transition-colors">
              <div className="space-y-0.5 flex flex-col justify-center">
                <span className="text-sm font-bold text-foreground flex items-center gap-2">
                  <span className="h-2 w-2 rounded-full bg-emerald-400 shrink-0" />
                  Development Speed
                </span>
                <p className="text-xs text-muted-fg">From idea to working app</p>
              </div>
              <div className="rounded-xl border border-border/80 bg-bg-subtle/40 p-3.5 h-full flex flex-col justify-center">
                <p className="text-sm text-foreground/90 leading-relaxed">
                  <strong>Slower Iteration:</strong> Writing and testing takes longer because you manage hardware details manually.
                </p>
              </div>
              <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-3.5 h-full flex flex-col justify-center">
                <p className="text-sm text-foreground/90 leading-relaxed">
                  <strong>Rapid Prototyping:</strong> Test code interactively, experiment freely, and build solutions in minutes.
                </p>
              </div>
            </div>

            {/* Dimension 5: Primary Domains */}
            <div className="p-4 sm:p-5 grid grid-cols-1 lg:grid-cols-[200px_1fr_1fr] gap-4 sm:gap-5 items-stretch hover:bg-bg-subtle/20 transition-colors">
              <div className="space-y-0.5 flex flex-col justify-center">
                <span className="text-sm font-bold text-foreground flex items-center gap-2">
                  <span className="h-2 w-2 rounded-full bg-cyan-400 shrink-0" />
                  Best Suited For
                </span>
                <p className="text-xs text-muted-fg">Where each language shines</p>
              </div>
              <div className="rounded-xl border border-border/80 bg-bg-subtle/40 p-3.5 h-full flex flex-col justify-center">
                <p className="text-sm text-foreground/90 leading-relaxed">
                  <strong>Low-Level Systems:</strong> Operating systems, 3D game engines, device drivers, and microcontrollers.
                </p>
              </div>
              <div className="rounded-xl border border-cyan-500/20 bg-cyan-500/5 p-3.5 h-full flex flex-col justify-center">
                <p className="text-sm text-foreground/90 leading-relaxed">
                  <strong>Modern Applications:</strong> Artificial Intelligence, Data Science, Web APIs, and automation scripts.
                </p>
              </div>
            </div>
          </div>

          <div className="border-t border-border bg-bg-subtle/40 px-5 sm:px-6 py-3 text-xs sm:text-sm text-foreground/85 leading-relaxed rounded-b-2xl flex items-center gap-2">
            <Lightbulb className="text-sky-500 shrink-0" size={16} />
            <span>
              <strong>Beginner Takeaway:</strong> You don&apos;t have to choose between &ldquo;fast&rdquo; or &ldquo;easy&rdquo;—modern software combines both! In Python, you write clean, easy-to-read code, while high-performance libraries (like NumPy and PyTorch) run lightning-fast C code underneath for heavy calculations.
            </span>
          </div>
        </div>
      </section>

      {/* -------------------------------------------------------------
          03 / UNDER THE HOOD: CPython Architecture & Execution Flow
          4. Enhanced Hybrid Pipeline (Interconnected visual flow)
      ------------------------------------------------------------- */}
      <section className="space-y-6">
        <div className="flex flex-wrap items-center gap-2 text-xs font-bold uppercase tracking-widest text-primary">
          <Cpu size={14} />
          <span>03 / Under the Hood</span>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-sky-500/10 text-sky-700 dark:text-sky-300 border border-sky-500/25 ml-2 normal-case tracking-normal">
            <Lightbulb size={12} className="text-sky-500 shrink-0" />
            <span>Good to Know · Behind the Scenes</span>
          </span>
        </div>

        <div className="space-y-3">
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
            How Python Actually Runs Your Code
          </h2>
          <p className="text-base sm:text-lg text-foreground/90 leading-relaxed">
            Beginners often picture Python working like a human reading a book—reading one line of text at a time as it runs. In reality, Python is much faster and smarter: it first <strong>translates your code into compact instructions called bytecode</strong>, and then a high-speed engine (the <strong>Python Virtual Machine</strong>) executes those instructions step-by-step.
          </p>

          {/* Reassuring Note for Beginners */}
          <div className="rounded-2xl border border-sky-500/25 bg-sky-500/5 p-4 sm:p-5 flex items-start gap-3.5 shadow-xs">
            <Lightbulb className="text-sky-500 shrink-0 mt-0.5" size={18} />
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-sky-600 dark:text-sky-400">
                  Beginner Note · Good to Know
                </span>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-sky-500/10 text-sky-600 dark:text-sky-300 border border-sky-500/20">
                  Upcoming Concepts Preview
                </span>
              </div>
              <p className="text-xs sm:text-sm text-foreground/90 leading-relaxed">
                <strong>No worries if you don&apos;t understand this now;</strong> you can do it later once you are halfway through the course, or when you are ready to finish it. You don&apos;t need to memorize bytecode or virtual machines to write your first programs—this section is here so you know what is happening behind the scenes as your skills grow!
              </p>
            </div>
          </div>
        </div>

        {/* Visual CPython Runtime Pipeline Card */}
        <div className="rounded-2xl border border-border bg-card p-5 sm:p-7 shadow-xs space-y-6">
          {/* Pipeline Header */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
            <div className="flex items-center gap-2">
              <span className="inline-flex h-2 w-2 rounded-full bg-primary animate-pulse" />
              <span className="text-xs font-bold uppercase tracking-wider text-muted-fg font-mono">
                CPython Execution Flow
              </span>
            </div>
            <div className="flex items-center gap-1.5 text-xs font-mono text-muted-fg bg-bg-subtle/80 px-3 py-1 rounded-lg border border-border">
              <span>Source Code</span>
              <span className="text-primary font-bold">➔</span>
              <span>Bytecode</span>
              <span className="text-primary font-bold">➔</span>
              <span>Virtual Machine</span>
              <span className="text-primary font-bold">➔</span>
              <span>Screen Output</span>
            </div>
          </div>

          {/* Interactive Pipeline Stages */}
          <div className="space-y-1">
            {/* Stage 1 */}
            <div className="rounded-2xl border border-cyan-500/25 bg-cyan-500/10 dark:bg-cyan-500/15 hover:bg-cyan-500/[0.14] transition-all p-4 sm:p-5 shadow-xs border-l-4 border-l-cyan-400">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start sm:items-center gap-3.5">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-cyan-500/20 text-cyan-600 dark:text-cyan-300 font-mono font-bold text-sm border border-cyan-500/30">
                    1
                  </span>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-bold text-foreground text-sm sm:text-base">
                        Stage 1: Python Source Code
                      </h3>
                      <Badge tone="primary" className="text-[10px] font-mono hover:scale-105 hover:bg-primary/20 transition-all cursor-default shadow-2xs">your_script.py</Badge>
                    </div>
                    <p className="text-sm font-medium text-foreground/90 mt-1">
                      You write clean, readable Python code and save it as a text file.
                    </p>
                    <p className="text-xs sm:text-sm text-muted-fg mt-0.5">
                      Simple, human-friendly instructions telling the computer what you want to achieve.
                    </p>
                  </div>
                </div>
                <div className="shrink-0 self-start sm:self-center">
                  <div className="rounded-xl border border-cyan-500/30 bg-card/85 dark:bg-bg/85 hover:bg-card hover:border-cyan-500/50 hover:scale-102 px-3.5 py-2 font-mono text-xs text-cyan-600 dark:text-cyan-300 shadow-2xs flex items-center gap-2 transition-all cursor-default">
                    <span className="h-1.5 w-1.5 rounded-full bg-cyan-400" />
                    <span>print(&quot;Hello, CPython!&quot;)</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Connector 1 */}
            <div className="flex flex-col items-center py-1">
              <div className="h-4 w-0.5 bg-border" />
              <div className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-3.5 py-1 text-xs text-muted-fg font-medium shadow-2xs">
                <ArrowDown size={13} className="text-cyan-400 shrink-0" />
                <span>Compiler: Checks syntax for errors &amp; translates code to Bytecode</span>
              </div>
              <div className="h-4 w-0.5 bg-border" />
            </div>

            {/* Stage 2 */}
            <div className="rounded-2xl border border-violet-500/25 bg-violet-500/10 dark:bg-violet-500/15 hover:bg-violet-500/[0.14] transition-all p-4 sm:p-5 shadow-xs border-l-4 border-l-violet-500">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start sm:items-center gap-3.5">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-violet-500/20 text-violet-600 dark:text-violet-300 font-mono font-bold text-sm border border-violet-500/30">
                    2
                  </span>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-bold text-foreground text-sm sm:text-base">
                        Stage 2: Bytecode Instructions
                      </h3>
                      <span className="inline-flex items-center rounded-full font-mono font-medium text-[10px] px-2 py-0.5 border border-violet-500/30 bg-violet-500/15 text-violet-600 dark:text-violet-300 hover:scale-105 hover:bg-violet-500/25 hover:border-violet-500/40 transition-all cursor-default shadow-2xs">
                        .pyc
                      </span>
                    </div>
                    <p className="text-sm font-medium text-foreground/90 mt-1">
                      Python translates your code into compact virtual instructions (bytecode).
                    </p>
                    <p className="text-xs sm:text-sm text-muted-fg mt-0.5">
                      Saved in <code className="font-mono text-xs text-violet-600 dark:text-violet-300 bg-violet-500/10 hover:bg-violet-500/20 hover:border-violet-500/30 hover:scale-105 px-1.5 py-0.5 rounded border border-violet-500/20 transition-all cursor-default inline-block">__pycache__</code> so your program starts much faster on future runs.
                    </p>
                  </div>
                </div>
                <div className="shrink-0 self-start sm:self-center">
                  <div className="rounded-xl border border-violet-500/30 bg-card/85 dark:bg-bg/85 hover:bg-card hover:border-violet-500/50 hover:scale-102 px-3.5 py-2 font-mono text-xs text-violet-600 dark:text-violet-300 shadow-2xs flex items-center gap-2 transition-all cursor-default">
                    <span className="h-1.5 w-1.5 rounded-full bg-violet-400" />
                    <span>LOAD_NAME · CALL</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Connector 2 */}
            <div className="flex flex-col items-center py-1">
              <div className="h-4 w-0.5 bg-border" />
              <div className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-3.5 py-1 text-xs text-muted-fg font-medium shadow-2xs">
                <ArrowDown size={13} className="text-violet-400 shrink-0" />
                <span>Python Virtual Machine (PVM): Reads and runs instructions step-by-step</span>
              </div>
              <div className="h-4 w-0.5 bg-border" />
            </div>

            {/* Stage 3 */}
            <div className="rounded-2xl border border-amber-500/25 bg-amber-500/10 dark:bg-amber-500/15 hover:bg-amber-500/[0.14] transition-all p-4 sm:p-5 shadow-xs border-l-4 border-l-amber-500">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start sm:items-center gap-3.5">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-amber-500/20 text-amber-600 dark:text-amber-300 font-mono font-bold text-sm border border-amber-500/30">
                    3
                  </span>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-bold text-foreground text-sm sm:text-base">
                        Stage 3: CPython Virtual Machine
                      </h3>
                      <Badge tone="warn" className="text-[10px] font-mono hover:scale-105 hover:bg-warn/25 transition-all cursor-default shadow-2xs">PVM</Badge>
                    </div>
                    <p className="text-sm font-medium text-foreground/90 mt-1">
                      The Python engine reads each instruction and runs the matching fast C routines.
                    </p>
                    <p className="text-xs sm:text-sm text-muted-fg mt-0.5">
                      It manages your data in memory, tracks variables, and frees memory automatically.
                    </p>
                  </div>
                </div>
                <div className="shrink-0 self-start sm:self-center">
                  <div className="rounded-xl border border-amber-500/30 bg-card/85 dark:bg-bg/85 hover:bg-card hover:border-amber-500/50 hover:scale-102 px-3.5 py-2 font-mono text-xs text-amber-600 dark:text-amber-300 shadow-2xs flex items-center gap-2 transition-all cursor-default">
                    <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />
                    <span>Stack Pop ➔ C Call</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Connector 3 */}
            <div className="flex flex-col items-center py-1">
              <div className="h-4 w-0.5 bg-border" />
              <div className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-3.5 py-1 text-xs text-muted-fg font-medium shadow-2xs">
                <ArrowDown size={13} className="text-amber-400 shrink-0" />
                <span>Operating System: Sends machine commands directly to CPU hardware</span>
              </div>
              <div className="h-4 w-0.5 bg-border" />
            </div>

            {/* Stage 4 */}
            <div className="rounded-2xl border border-emerald-500/25 bg-emerald-500/10 dark:bg-emerald-500/15 hover:bg-emerald-500/[0.14] transition-all p-4 sm:p-5 shadow-xs border-l-4 border-l-emerald-500">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start sm:items-center gap-3.5">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-emerald-500/20 text-emerald-600 dark:text-emerald-300 font-mono font-bold text-sm border border-emerald-500/30">
                    4
                  </span>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-bold text-foreground text-sm sm:text-base">
                        Stage 4: Computer Hardware &amp; Screen Output
                      </h3>
                      <Badge tone="good" className="text-[10px] font-mono hover:scale-105 hover:bg-good/25 transition-all cursor-default shadow-2xs">CPU &amp; Screen</Badge>
                    </div>
                    <p className="text-sm font-medium text-foreground/90 mt-1">
                      Your computer&apos;s physical processor (CPU) executes the real machine calculations.
                    </p>
                    <p className="text-xs sm:text-sm text-muted-fg mt-0.5">
                      The operating system displays the output directly on your terminal screen.
                    </p>
                  </div>
                </div>
                <div className="shrink-0 self-start sm:self-center">
                  <div className="rounded-xl border border-emerald-500/30 bg-card/85 dark:bg-bg/85 hover:bg-card hover:border-emerald-500/50 hover:scale-102 px-3.5 py-2 font-mono text-xs text-emerald-600 dark:text-emerald-300 shadow-2xs flex items-center gap-2 transition-all cursor-default">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                    <span>Stdout: Hello, CPython!</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Bottom Takeaway */}
          <div className="border-t border-border bg-bg-subtle/40 -mx-5 -mb-5 sm:-mx-7 sm:-mb-7 px-5 sm:px-7 py-3 text-xs sm:text-sm text-foreground/85 leading-relaxed rounded-b-2xl flex items-center gap-2">
            <Lightbulb className="text-sky-500 shrink-0" size={16} />
            <span>
              <strong>Key Takeaway:</strong> You never have to compile Python manually! When you click Run, CPython seamlessly coordinates all 4 stages in milliseconds—checking your code, building bytecode, executing C functions, and displaying your output.
            </span>
          </div>
        </div>
      </section>

      {/* -------------------------------------------------------------
          04 / ECOSYSTEM DOMINANCE & TRADE-OFFS
      ------------------------------------------------------------- */}
      <section className="space-y-8">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-primary">
          <Globe size={14} />
          <span>04 / Ecosystem Dominance</span>
        </div>

        <div className="space-y-4">
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
            Where Python Rules the Industry
          </h2>
          <p className="text-base sm:text-lg text-foreground/90 leading-relaxed">
            Python has become the world&apos;s most popular programming language across modern, high-growth technology fields:
          </p>
        </div>

        {/* 5 Domain Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          <div className="rounded-2xl border border-border bg-card p-5 space-y-2 shadow-xs">
            <div className="flex items-center gap-2 text-primary font-bold text-sm">
              <Zap size={16} /> AI &amp; Machine Learning
            </div>
            <p className="text-sm text-foreground/85 leading-relaxed">
              Teaching computers to understand images, text, and data using leading AI libraries like <strong>PyTorch</strong>, <strong>TensorFlow</strong>, and <strong>Hugging Face</strong>.
            </p>
          </div>

          <div className="rounded-2xl border border-border bg-card p-5 space-y-2 shadow-xs">
            <div className="flex items-center gap-2 text-good font-bold text-sm">
              <Activity size={16} /> Data Science &amp; Analytics
            </div>
            <p className="text-sm text-foreground/85 leading-relaxed">
              Cleaning numbers, exploring patterns, and turning large datasets into interactive charts using <strong>Pandas</strong>, <strong>NumPy</strong>, and <strong>Polars</strong>.
            </p>
          </div>

          <div className="rounded-2xl border border-border bg-card p-5 space-y-2 shadow-xs">
            <div className="flex items-center gap-2 text-violet-400 font-bold text-sm">
              <Server size={16} /> Web Applications &amp; APIs
            </div>
            <p className="text-sm text-foreground/85 leading-relaxed">
              Powering the websites and mobile backends you use every day with fast, modern web frameworks like <strong>FastAPI</strong> and <strong>Django</strong>.
            </p>
          </div>

          <div className="rounded-2xl border border-border bg-card p-5 space-y-2 shadow-xs">
            <div className="flex items-center gap-2 text-warn font-bold text-sm">
              <Terminal size={16} /> Cloud Automation &amp; DevOps
            </div>
            <p className="text-sm text-foreground/85 leading-relaxed">
              Writing quick scripts to automate repetitive daily tasks, organize files, manage cloud servers, and schedule backups.
            </p>
          </div>

          <div className="rounded-2xl border border-border bg-card p-5 space-y-2 shadow-xs md:col-span-2 lg:col-span-2">
            <div className="flex items-center gap-2 text-cyan-400 font-bold text-sm">
              <Layers3 size={16} /> Rapid Prototyping
            </div>
            <p className="text-sm text-foreground/85 leading-relaxed">
              Testing new ideas and turning concepts into working software in an afternoon, without fighting complicated setup code.
            </p>
          </div>
        </div>

        {/* When NOT to Use Python */}
        <div className="rounded-2xl border border-bad/30 bg-bad/5 p-6 space-y-4">
          <div className="flex items-center gap-2 text-bad font-bold text-sm">
            <ShieldAlert size={18} />
            <span>Engineering Trade-Offs: When Other Tools Are Better</span>
          </div>
          <p className="text-sm text-foreground/90 leading-relaxed">
            No single language is best for everything. Here are scenarios where developers intentionally pick lower-level languages:
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <div className="rounded-xl border border-bad/20 bg-card p-3.5 space-y-1.5">
              <span className="font-bold text-sm text-foreground">Hard Real-Time Systems</span>
              <p className="text-xs sm:text-sm text-foreground/85 leading-relaxed">Pacemakers, automotive brakes, or medical robotics where code cannot pause even for a millisecond.</p>
            </div>
            <div className="rounded-xl border border-bad/20 bg-card p-3.5 space-y-1.5">
              <span className="font-bold text-sm text-foreground">Native Mobile Applications</span>
              <p className="text-xs sm:text-sm text-foreground/85 leading-relaxed">iOS and Android smartphone apps (Swift and Kotlin offer much better mobile responsiveness and UI tools).</p>
            </div>
            <div className="rounded-xl border border-bad/20 bg-card p-3.5 space-y-1.5">
              <span className="font-bold text-sm text-foreground">Tiny Microcontrollers</span>
              <p className="text-xs sm:text-sm text-foreground/85 leading-relaxed">Microchips with mere kilobytes of RAM that cannot fit Python&apos;s runtime engine in memory.</p>
            </div>
            <div className="rounded-xl border border-bad/20 bg-card p-3.5 space-y-1.5">
              <span className="font-bold text-sm text-foreground">AAA Game Engines</span>
              <p className="text-xs sm:text-sm text-foreground/85 leading-relaxed">Demanding 3D game engines (like Unreal Engine) that require direct, frame-by-frame graphics card control (C++).</p>
            </div>
          </div>
        </div>

        {/* Netflix Callout */}
        <div className="rounded-2xl border border-border bg-card p-5 sm:p-6 space-y-2 shadow-xs">
          <div className="flex items-center gap-2 text-primary font-bold text-sm">
            <Server size={16} /> Real-World Scale: How Netflix Uses Python
          </div>
          <p className="text-xs sm:text-sm text-foreground/90 leading-relaxed">
            At <strong>Netflix</strong>, Python automates regional cloud servers and powers the movie recommendations for over <strong>260 million subscribers</strong>. It proves that clean, beginner-friendly Python code can run the biggest and most reliable services on Earth!
          </p>
        </div>
      </section>

      {/* -------------------------------------------------------------
          05 / ESSENTIAL RUNTIME INSPECTION SYNTAX
          6. Broken down section-by-section with colorful mini-cards
      ------------------------------------------------------------- */}
      <section className="space-y-8">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-primary">
          <Terminal size={14} />
          <span>05 / Syntax Reference</span>
        </div>

        <div className="space-y-3">
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
            Essential Python Tools &amp; Syntax
          </h2>
          <p className="text-base sm:text-lg text-foreground/90 leading-relaxed">
            Here are 5 built-in Python features you can try right now to explore how Python thinks, inspect variables, and test simple ideas in your terminal:
          </p>
        </div>

        <div className="space-y-6">
          {/* Card 1: The Zen */}
          <div className="rounded-2xl border border-primary/30 bg-card p-5 sm:p-6 space-y-4 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
              <div className="flex items-center gap-2 font-bold text-foreground text-sm sm:text-base">
                <span className="h-2 w-2 rounded-full bg-primary shrink-0" />
                <span>1. Python&apos;s Guiding Design Philosophy</span>
              </div>
              <Badge tone="primary" className="text-[10px]">PEP 20</Badge>
            </div>
            <p className="text-sm text-foreground/85 leading-relaxed">
              The built-in Zen of Python: 19 simple guidelines written by Python&apos;s creators. Whenever you want advice on writing clean code, type <code className="text-primary font-semibold">import this</code> in Python!
            </p>
            <CodeCard
              code={`# 1. Reading the foundational design philosophy\nimport this`}
              caption="PEP 20 Easter egg inside Python"
              runnable={true}
              expectedOutput={`The Zen of Python, by Tim Peters\n\nBeautiful is better than ugly.\nExplicit is better than implicit.\nSimple is better than complex.\nReadability counts.\n`}
            />
          </div>

          {/* Card 2: Environment Diagnostics */}
          <div className="rounded-2xl border border-cyan-500/30 bg-card p-5 sm:p-6 space-y-4 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
              <div className="flex items-center gap-2 font-bold text-foreground text-sm sm:text-base">
                <span className="h-2 w-2 rounded-full bg-cyan-400 shrink-0" />
                <span>2. Check Your Computer &amp; Python Details</span>
              </div>
              <Badge tone="primary" className="text-[10px]">sys &amp; platform</Badge>
            </div>
            <p className="text-sm text-foreground/85 leading-relaxed">
              Built-in system tools: Check which Python version is installed and what operating system you are running on:
            </p>
            <CodeCard
              code={`import sys\nimport platform\n\nprint("Python Version:", sys.version.split()[0])\nprint("System Platform:", platform.platform())\nprint("Architecture:", platform.machine())\nprint("Implementation:", platform.python_implementation())  # Usually 'CPython'`}
              caption="System diagnostic utilities from Python's standard library"
              runnable={true}
              expectedOutput={`Python Version: 3.12.0\nSystem Platform: Windows-10\nArchitecture: AMD64\nImplementation: CPython\n`}
            />
          </div>

          {/* Card 3: Interactive Inspection */}
          <div className="rounded-2xl border border-violet-500/30 bg-card p-5 sm:p-6 space-y-4 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
              <div className="flex items-center gap-2 font-bold text-foreground text-sm sm:text-base">
                <span className="h-2 w-2 rounded-full bg-violet-500 shrink-0" />
                <span>3. Inspect Any Module (dir &amp; help)</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-sky-500/10 text-sky-700 dark:text-sky-300 border border-sky-500/25">
                  <Lightbulb size={11} className="text-sky-500 shrink-0" /> Good to Know · Upcoming Tool
                </span>
                <Badge tone="neutral" className="text-[10px]">dir() &amp; help()</Badge>
              </div>
            </div>
            <p className="text-sm text-foreground/85 leading-relaxed">
              Peek inside Python tools: <code className="font-mono text-xs">dir()</code> lists all functions available inside a module, and <code className="font-mono text-xs">help()</code> shows how to use them:
            </p>
            <CodeCard
              code={`import math\n\n# Query the first 5 attributes available in the math module\nprint("Available math functions:", dir(math)[:5])\n\n# Access documentation docstrings directly\n# help(math.sqrt)  # Opens C-level docstring`}
              caption="Runtime introspection using built-in Python tools"
              runnable={true}
              expectedOutput={`Available math functions: ['__doc__', '__loader__', '__name__', '__package__', '__spec__']\n`}
            />
          </div>

          {/* Card 4: Dynamic Typing & Memory */}
          <div className="rounded-2xl border border-amber-500/30 bg-card p-5 sm:p-6 space-y-4 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
              <div className="flex items-center gap-2 font-bold text-foreground text-sm sm:text-base">
                <span className="h-2 w-2 rounded-full bg-amber-400 shrink-0" />
                <span>4. Variables as Friendly Labels in Memory</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-sky-500/10 text-sky-700 dark:text-sky-300 border border-sky-500/25">
                  <Lightbulb size={11} className="text-sky-500 shrink-0" /> Good to Know · Memory Model
                </span>
                <Badge tone="warn" className="text-[10px]">type() &amp; id()</Badge>
              </div>
            </div>
            <p className="text-sm text-foreground/85 leading-relaxed">
              In Python, variables are friendly tags attached to data in memory. Watch how <code className="font-mono text-xs">x</code> smoothly changes from a number to a word without errors:
            </p>
            <CodeCard
              code={`x = 100        # x is bound to an integer PyObject\nprint("Type:", type(x), "| Memory ID:", id(x))\n\nx = "Python"   # x is now bound to a string PyObject\nprint("Type:", type(x), "| Memory ID:", id(x))`}
              caption="Dynamic type reassignment and memory inspection"
              runnable={true}
              expectedOutput={`Type: <class 'int'> | Memory ID: 14073528\nType: <class 'str'> | Memory ID: 14073992\n`}
            />
          </div>

          {/* Card 5: Operators & Expressions */}
          <div className="rounded-2xl border border-emerald-500/30 bg-card p-5 sm:p-6 space-y-4 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
              <div className="flex items-center gap-2 font-bold text-foreground text-sm sm:text-base">
                <span className="h-2 w-2 rounded-full bg-emerald-400 shrink-0" />
                <span>5. Fast Math Calculations &amp; String Magic</span>
              </div>
              <Badge tone="good" className="text-[10px]">Expressions</Badge>
            </div>
            <p className="text-sm text-foreground/85 leading-relaxed">
              Python works like a powerful calculator and text tool right out of the box—evaluate math and repeat words instantly:
            </p>
            <CodeCard
              code={`# String repetition operator (*)\nbanner = "=" * 35\nprint(banner)\n\n# Multi-term arithmetic evaluation\nseconds_in_day = 60 * 60 * 24\nprint("Seconds in a 24-hour day:", seconds_in_day)\nprint(banner)`}
              caption="String manipulation and mathematical operations"
              runnable={true}
              expectedOutput={`===================================\nSeconds in a 24-hour day: 86400\n===================================\n`}
            />
          </div>
        </div>
      </section>

      {/* -------------------------------------------------------------
          06 / HANDS-ON DIAGNOSTIC WORKED EXAMPLES
          7. Presented one at a time with readable step-by-step breakdowns
      ------------------------------------------------------------- */}
      <section className="space-y-8">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-primary">
          <BookOpen size={14} />
          <span>06 / Hands-on Examples</span>
        </div>

        <div className="space-y-3">
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
            Worked Hands-on Examples
          </h2>
          <p className="text-base sm:text-lg text-foreground/90 leading-relaxed">
            Follow these step-by-step examples progressing from your first system checks to real-world sentiment classification. Each example includes a problem scenario, runnable code, and an easy-to-understand breakdown:
          </p>
        </div>

        {/* Displayed ONE AT A TIME */}
        <div className="space-y-12">
          {workedExamples.map((ex: any, idx: number) => {
            const parsed = parseTierHeading(ex.title);
            const defaultBadges = [
              { label: "Level 1 · Beginner", className: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/25" },
              { label: "Level 2 · Intermediate", className: "bg-amber-500/10 text-amber-700 dark:text-amber-400 border border-amber-500/25" },
              { label: "Level 3 · Advanced", className: "bg-violet-500/15 text-violet-700 dark:text-violet-300 border border-violet-500/30" },
            ];
            const tierBadge = parsed.tier || defaultBadges[idx] || { label: `Level 0${idx + 1}`, className: "bg-primary/10 text-primary border border-primary/20" };
            const cleanTitle = parsed.cleanTitle || cleanHeading(ex.title);

            return (
              <div
                key={idx}
                className="rounded-3xl border border-border bg-card p-6 sm:p-8 space-y-6 shadow-xs"
              >
                {/* Header */}
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold ${tierBadge.className}`}>
                        {tierBadge.label}
                      </span>
                      {idx === 1 || tierBadge.label.includes("Level 2") ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-sky-500/10 text-sky-700 dark:text-sky-300 border border-sky-500/25">
                          <Lightbulb size={12} className="text-sky-500 shrink-0" /> Good to Know · Domain Simulation
                        </span>
                      ) : null}
                      {idx === 2 || tierBadge.label.includes("Level 3") ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-sky-500/10 text-sky-700 dark:text-sky-300 border border-sky-500/25">
                          <Lightbulb size={12} className="text-sky-500 shrink-0" /> Good to Know · Advanced Preview
                        </span>
                      ) : null}
                    </div>
                    <h3 className="text-lg sm:text-xl font-bold text-foreground">
                      {cleanTitle}
                    </h3>
                  </div>
                  <Badge tone="neutral" className="text-xs">{ex.difficulty}</Badge>
                </div>

                {/* Problem Statement Card */}
                <div className="rounded-2xl border border-border bg-bg-subtle/50 p-4 sm:p-5 space-y-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-muted-fg flex items-center gap-1.5">
                    <HelpCircle size={14} className="text-primary" /> Problem Scenario
                  </span>
                  <p className="text-sm text-foreground/90 leading-relaxed">
                    {ex.problem}
                  </p>
                </div>

                {/* Reassuring Note for Intermediate & Advanced Worked Examples */}
                {idx === 1 || tierBadge.label.includes("Level 2") ? (
                  <div className="rounded-2xl border border-sky-500/20 bg-sky-500/5 p-4 flex items-start gap-3 shadow-2xs">
                    <Lightbulb size={16} className="text-sky-500 shrink-0 mt-0.5" />
                    <p className="text-xs sm:text-sm text-foreground/85 leading-relaxed">
                      <strong>Good to know for beginners:</strong> This Level 2 example previews functions, loops, and lists. Don&apos;t worry about memorizing these patterns yet—you will practice them step-by-step in upcoming lessons!
                    </p>
                  </div>
                ) : null}
                {idx === 2 || tierBadge.label.includes("Level 3") ? (
                  <div className="rounded-2xl border border-sky-500/20 bg-sky-500/5 p-4 flex items-start gap-3 shadow-2xs">
                    <Lightbulb size={16} className="text-sky-500 shrink-0 mt-0.5" />
                    <p className="text-xs sm:text-sm text-foreground/85 leading-relaxed">
                      <strong>Good to know for beginners:</strong> This Level 3 example peeks directly under the hood at internal bytecode instructions (<code className="font-mono text-xs text-primary">dis</code>). No worries if you don&apos;t understand this now; you can do it later once you are halfway through the course, or when you are ready to finish it!
                    </p>
                  </div>
                ) : null}

                {/* Code Solution */}
                <div className="space-y-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-muted-fg flex items-center gap-1.5">
                    <Code2 size={14} className="text-good" /> Executable Solution
                  </span>
                  <CodeCard
                    code={ex.solution}
                    caption={cleanTitle}
                    runnable={true}
                    expectedOutput={ex.output}
                  />
                </div>

                {/* Readable Explanation Breakdown */}
                <div className="rounded-2xl border border-border bg-card p-5 space-y-3">
                  <span className="text-xs font-bold uppercase tracking-wider text-muted-fg flex items-center gap-1.5">
                    <Zap size={14} className="text-primary" /> Step-by-Step Explanation
                  </span>
                  <div className="text-sm text-foreground/90 leading-relaxed space-y-3">
                    {ex.explanation.split("\n\n").map((para: string, pIdx: number) => (
                      <p key={pIdx}>{para}</p>
                    ))}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* -------------------------------------------------------------
          07 / TRAPS TO AVOID: Common Pitfalls
          8. Clean 2-column or stacked comparison cards
      ------------------------------------------------------------- */}
      <section className="space-y-8">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-primary">
          <Bug size={14} />
          <span>07 / Traps to Avoid</span>
        </div>

        <div className="space-y-3">
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
            Common Traps &amp; How to Avoid Them
          </h2>
          <p className="text-base sm:text-lg text-foreground/90 leading-relaxed">
            Every developer hits these exact stumbling blocks when starting out. Understanding why they happen removes the confusion and builds your confidence:
          </p>
        </div>

        <div className="space-y-6">
          {pitfalls.map((pit: any, idx: number) => {
            const parsed = parseTierHeading(pit.name);
            return (
              <div
                key={idx}
                className="rounded-3xl border border-border bg-card p-6 sm:p-8 space-y-6 shadow-xs"
              >
                {/* Pitfall Title */}
                <div className="flex items-center justify-between border-b border-border pb-3">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <AlertTriangle className="text-warn shrink-0" size={18} />
                    {parsed.tier ? (
                      <span className={parsed.tier.className}>
                        {parsed.tier.label}
                      </span>
                    ) : null}
                    {parsed.tier?.label.includes("Intermediate") || parsed.tier?.label.includes("Advanced") ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold bg-sky-500/10 text-sky-700 dark:text-sky-300 border border-sky-500/25">
                        <Lightbulb size={12} className="text-sky-500 shrink-0" /> Good to Know · Upcoming Concept
                      </span>
                    ) : null}
                    <h3 className="font-bold text-foreground text-base sm:text-lg">
                      {parsed.cleanTitle || cleanHeading(pit.name)}
                    </h3>
                  </div>
                  <Badge tone="warn" className="text-[10px] font-mono">TRAP #{idx + 1}</Badge>
                </div>

                {/* Split Comparison: Buggy Code vs Clean Fix (Zero scrollbars, uniform 2 lines) */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  {/* Left: Buggy Code & Error */}
                  <div className="rounded-2xl border border-bad/30 bg-bad/5 p-4 sm:p-5 space-y-3">
                    <div className="flex items-center justify-between text-bad text-xs font-bold uppercase tracking-wider">
                      <span>❌ The Mistake</span>
                      <span className="text-[11px] font-mono">Buggy Code</span>
                    </div>
                    <div className="h-14 flex items-center rounded-xl border border-bad/20 bg-bg px-3 py-2 font-mono text-xs text-bad overflow-hidden">
                      <code className="whitespace-pre-wrap break-words line-clamp-2 leading-tight">{pit.buggy_code}</code>
                    </div>
                    <div className="space-y-1">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-muted-fg">What Happens:</span>
                      <div className="h-14 flex items-center rounded-lg border border-border bg-bg-subtle/80 px-2.5 py-1.5 font-mono text-xs text-foreground/80 overflow-hidden">
                        <span className="break-words line-clamp-2 leading-tight">{pit.error_behavior}</span>
                      </div>
                    </div>
                  </div>

                  {/* Right: The Solution */}
                  <div className="rounded-2xl border border-good/30 bg-good/5 p-4 sm:p-5 space-y-3">
                    <div className="flex items-center justify-between text-good text-xs font-bold uppercase tracking-wider">
                      <span>✅ The Clean Fix</span>
                      <span className="text-[11px] font-mono">Corrected Code</span>
                    </div>
                    <div className="h-14 flex items-center rounded-xl border border-good/20 bg-bg px-3 py-2 font-mono text-xs text-good overflow-hidden">
                      <code className="whitespace-pre-wrap break-words line-clamp-2 leading-tight">{pit.how_to_fix}</code>
                    </div>
                    <div className="space-y-1">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-muted-fg">Recommended Practice:</span>
                      <div className="h-14 flex items-center rounded-lg border border-border bg-bg-subtle/80 px-2.5 py-1.5 text-xs text-foreground/80 overflow-hidden">
                        <span className="break-words line-clamp-2 leading-tight">Follow Python 3 standards and handle exceptions gracefully.</span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Why it happens */}
                <div className="rounded-2xl border border-border bg-bg-subtle/40 p-4 sm:p-5 space-y-1.5">
                  <span className="text-xs font-bold uppercase tracking-wider text-primary flex items-center gap-1.5">
                    <Zap size={13} /> Why It Happens
                  </span>
                  <p className="text-xs sm:text-sm text-foreground/90 leading-relaxed">
                    {pit.why_it_happens}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* -------------------------------------------------------------
          08 / PRODUCTION IMPLEMENTATIONS IN THE WILD
          9. Displayed one at a time, laid out left-to-right, stacked vertically
      ------------------------------------------------------------- */}
      <section className="space-y-8">
        <div className="flex flex-wrap items-center gap-2 text-xs font-bold uppercase tracking-widest text-primary">
          <Server size={14} />
          <span>08 / Real-World Systems</span>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-sky-500/10 text-sky-700 dark:text-sky-300 border border-sky-500/25 ml-2 normal-case tracking-normal">
            <Lightbulb size={12} className="text-sky-500 shrink-0" /> Good to Know · Scale in Practice
          </span>
        </div>

        <div className="space-y-3">
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
            Real-World Systems in Action
          </h2>
          <p className="text-base sm:text-lg text-foreground/90 leading-relaxed">
            See how world-class engineering teams use Python to build reliable software at global scale. No worries if you don&apos;t understand everything about high-scale services yet—these examples are designed to show you what is possible as you advance through the curriculum.
          </p>
        </div>

        {/* Stacked Cards: Organization Context | Why Python Works Here, followed by Production Code Wrapper */}
        <div className="space-y-8">
          {realWorld.map((rw: any, idx: number) => {
            const parsed = parseTierHeading(rw.title);
            const cleanTitle = parsed.cleanTitle || cleanHeading(rw.title);
            return (
              <div
                key={idx}
                className="rounded-3xl border border-border bg-card p-6 sm:p-8 space-y-6 shadow-xs"
              >
                {/* Header: Industry & Title */}
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge tone="primary" className="text-[10px] font-mono tracking-wider uppercase">
                        {rw.industry}
                      </Badge>
                      {parsed.tier ? (
                        <span className={parsed.tier.className}>
                          {parsed.tier.label}
                        </span>
                      ) : null}
                    </div>
                    <h3 className="text-lg sm:text-xl font-bold text-foreground">
                      {cleanTitle}
                    </h3>
                  </div>
                  <Badge tone="neutral" className="text-xs font-mono">
                    SYSTEM #{idx + 1}
                  </Badge>
                </div>

                {/* Row 1: Side-by-Side: Organization Context | Why Python Works Here */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* Organization Context */}
                  <div className="rounded-2xl border border-border bg-bg-subtle/50 p-4 sm:p-5 space-y-2">
                    <span className="text-xs font-bold uppercase tracking-wider text-muted-fg flex items-center gap-1.5">
                      <Globe size={14} className="text-primary" /> Organization Context
                    </span>
                    <p className="text-xs sm:text-sm text-foreground/90 leading-relaxed">
                      {rw.company_context}
                    </p>
                  </div>

                  {/* Why Python Works Here */}
                  <div className="rounded-2xl border border-primary/25 bg-primary/5 p-4 sm:p-5 space-y-2">
                    <span className="text-xs font-bold uppercase tracking-wider text-primary flex items-center gap-1.5">
                      <Zap size={14} /> Why Python Works Here
                    </span>
                    <p className="text-xs sm:text-sm text-foreground/90 leading-relaxed">
                      {rw.explanation}
                    </p>
                  </div>
                </div>

                {/* Row 2: Full-Width Production Code Wrapper */}
                <div className="space-y-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-muted-fg flex items-center gap-1.5">
                    <Code2 size={14} className="text-good" /> Production Code Wrapper
                  </span>
                  <CodeCard
                    code={rw.code}
                    caption={cleanTitle}
                    runnable={true}
                    expectedOutput={rw.output}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* -------------------------------------------------------------
          09 / DEEP DIVE CASE STUDY: Google
          10. Clean typography with highlighted quotes and takeaway chips
      ------------------------------------------------------------- */}
      {caseStudy ? (
        <section className="rounded-3xl border border-border bg-card p-6 sm:p-10 space-y-6 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-2xl bg-primary/10 flex items-center justify-center text-primary font-bold text-lg">
                G
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-xl font-extrabold text-foreground">
                    Industry Case Study: How Google Uses Python
                  </h3>
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-sky-500/10 text-sky-700 dark:text-sky-300 border border-sky-500/25">
                    <Lightbulb size={12} className="text-sky-500 shrink-0" /> Good to Know · Architecture Preview
                  </span>
                </div>
                <p className="text-xs text-muted-fg mt-0.5">
                  How Google combines Python&apos;s developer speed with C++ performance for billions of users
                </p>
              </div>
            </div>
            <Badge tone="neutral" className="text-xs font-mono">
              Enterprise Scale
            </Badge>
          </div>

          {/* Reassuring Banner for Beginners */}
          <div className="rounded-2xl border border-sky-500/20 bg-sky-500/5 p-4 flex items-start gap-3 shadow-2xs">
            <Lightbulb size={16} className="text-sky-500 shrink-0 mt-0.5" />
            <p className="text-xs sm:text-sm text-foreground/85 leading-relaxed">
              <strong>Good to know for beginners:</strong> You don&apos;t need to write enterprise C++ or complex machine learning code today! This case study is simply here to inspire you and show how Python scales up to run the biggest systems in tech.
            </p>
          </div>

          {/* Highlighted Core Philosophy Callout */}
          <div className="rounded-2xl border border-primary/30 bg-gradient-to-r from-primary/10 via-card to-card p-5 sm:p-6 shadow-xs">
            <span className="text-xs font-bold uppercase tracking-widest text-primary">
              The Guiding Engineering Rule
            </span>
            <p className="mt-1 text-lg sm:text-xl font-bold text-foreground italic">
              &ldquo;Python where we can, C++ where we must.&rdquo;
            </p>
            <p className="mt-2 text-xs sm:text-sm text-muted-fg">
              From early web search indexing to YouTube and artificial intelligence (TensorFlow), Google engineers orchestrate complex systems using intuitive Python interfaces over high-speed native code.
            </p>
          </div>

          {/* Scale & Mechanics */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="rounded-2xl border border-border bg-bg-subtle/50 p-5 space-y-2">
              <span className="text-xs font-bold uppercase tracking-wider text-muted-fg">
                Operational Scale
              </span>
              <p className="text-xs sm:text-sm text-foreground/90 leading-relaxed font-medium">
                {caseStudy.scale}
              </p>
            </div>

            <div className="rounded-2xl border border-border bg-bg-subtle/50 p-5 space-y-2">
              <span className="text-xs font-bold uppercase tracking-wider text-muted-fg">
                TensorFlow Architecture Pattern
              </span>
              <p className="text-xs sm:text-sm text-foreground/90 leading-relaxed">
                Tensor math executes on GPUs compiled in <strong>C++ and CUDA</strong>, while AI researchers interact exclusively via intuitive <strong>Python APIs</strong>.
              </p>
            </div>
          </div>

          {/* Case Study Code Pattern */}
          <div className="space-y-2">
            <span className="text-xs font-bold uppercase tracking-wider text-muted-fg flex items-center gap-1.5">
              <Code2 size={14} className="text-good" /> High-Level Orchestration Pattern
            </span>
            <CodeCard
              code={caseStudy.code_pattern}
              caption="Python wrapper coordinating computational backend"
              runnable={true}
              expectedOutput="Tensor [1024x2048] initialized with 2,097,152 parameters.\n"
            />
          </div>

          {/* 3 Key Takeaways as formatted visual chips */}
          <div className="space-y-3 pt-2">
            <span className="text-xs font-bold uppercase tracking-wider text-primary">
              Core Architectural Lessons from Google
            </span>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {caseStudy.key_takeaways.map((takeaway: string, idx: number) => (
                <div
                  key={idx}
                  className="rounded-xl border border-border bg-card p-4 space-y-2 shadow-xs flex flex-col justify-between"
                >
                  <div className="flex items-center gap-2">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary text-xs font-bold">
                      {idx + 1}
                    </span>
                    <span className="text-xs sm:text-sm font-bold text-foreground">
                      {idx === 0 ? "Orchestration Layer" : idx === 1 ? "Developer Velocity" : "Team Collaboration"}
                    </span>
                  </div>
                  <p className="text-xs sm:text-sm text-foreground/85 leading-relaxed">
                    {takeaway}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>
      ) : null}

      {/* -------------------------------------------------------------
          10 / LESSON FOOTNOTE, TIPS & REFERENCE HUB
      ------------------------------------------------------------- */}
      <section className="space-y-8 pt-8 border-t border-border/80">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-primary">
              <Compass size={14} />
              <span>Lesson Footnote &amp; Study Guide</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
              How to Excel in This Lesson &amp; Beyond
            </h2>
          </div>
          <Badge tone="primary" className="text-xs font-mono">
            Pro Tips &amp; References
          </Badge>
        </div>

        {/* Reassuring Banner for Beginners */}
        <div className="rounded-3xl border border-sky-500/30 bg-gradient-to-r from-sky-500/10 via-card to-card p-6 sm:p-7 shadow-xs space-y-3">
          <div className="flex items-center gap-2.5 text-sky-600 dark:text-sky-400 font-bold text-sm sm:text-base">
            <Lightbulb size={20} className="text-sky-500 shrink-0" />
            <span>A Reassuring Note for Beginners</span>
          </div>
          <p className="text-sm sm:text-base text-foreground/90 leading-relaxed">
            Every master programmer was once a beginner staring at unfamiliar syntax. <strong>No worries if you don&apos;t understand this now; you can do it later once you are halfway through the course, or when you are ready to finish it.</strong> Programming intuition builds in layers—each time you run a snippet or see a function again in upcoming lessons, the pieces will naturally click together.
          </p>
        </div>

        {/* Pro Tips Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Tip 1: Reading */}
          <div className="rounded-2xl border border-border bg-card p-5 sm:p-6 space-y-3 shadow-xs">
            <div className="flex items-center gap-2 text-sm font-bold text-foreground">
              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary border border-primary/25">
                <BookOpen size={16} />
              </div>
              <span>1. Read Each Section Carefully First</span>
            </div>
            <p className="text-xs sm:text-sm text-foreground/85 leading-relaxed">
              Don&apos;t rush straight to the code. Reading each explanation gives you the &ldquo;why&rdquo; behind the syntax. When you understand the idea first, the code makes complete sense instead of feeling like random commands.
            </p>
          </div>

          {/* Tip 2: Type & Run */}
          <div className="rounded-2xl border border-border bg-card p-5 sm:p-6 space-y-3 shadow-xs">
            <div className="flex items-center gap-2 text-sm font-bold text-foreground">
              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/25">
                <Play size={16} />
              </div>
              <span>2. Type the Code &amp; Click the &ldquo;Run&rdquo; Button</span>
            </div>
            <p className="text-xs sm:text-sm text-foreground/85 leading-relaxed">
              Every code card has an interactive editor and a green <strong>Run</strong> button. Type statements by hand to build muscle memory, then hit <strong>Run</strong>: your code executes right in your browser and displays real-time output underneath!
            </p>
          </div>

          {/* Tip 3: Traceback Diagnostics */}
          <div className="rounded-2xl border border-border bg-card p-5 sm:p-6 space-y-3 shadow-xs">
            <div className="flex items-center gap-2 text-sm font-bold text-foreground">
              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-amber-500/10 text-amber-700 dark:text-amber-400 border border-amber-500/25">
                <Stethoscope size={16} />
              </div>
              <span>3. Tracebacks Are Friendly Guides</span>
            </div>
            <p className="text-xs sm:text-sm text-foreground/85 leading-relaxed">
              When an error pops up in red, don&apos;t panic! A traceback is Python diagnosing what happened: it points directly to the line number and names the exact issue (like <code className="font-mono text-xs">SyntaxError</code>). Treat it like an assistant telling you what to fix.
            </p>
          </div>

          {/* Tip 4: References & One Step at a Time */}
          <div className="rounded-2xl border border-border bg-card p-5 sm:p-6 space-y-3 shadow-xs">
            <div className="flex items-center gap-2 text-sm font-bold text-foreground">
              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-violet-500/15 text-violet-700 dark:text-violet-300 border border-violet-500/30">
                <Layers size={16} />
              </div>
              <span>4. Check References &amp; Take It Step-by-Step</span>
            </div>
            <p className="text-xs sm:text-sm text-foreground/85 leading-relaxed">
              Use the built-in reference cards below anytime you forget a function name or parameter. Level 1 basics are all you need today; intermediate and advanced concepts are labeled &ldquo;Good to know&rdquo; previews for when you are ready.
            </p>
          </div>
        </div>

        {/* What Else You Can Search For (Search Queries) */}
        <div className="rounded-3xl border border-border bg-card p-6 sm:p-7 space-y-4 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
            <div className="flex items-center gap-2 font-bold text-foreground text-sm sm:text-base">
              <Search size={16} className="text-primary" />
              <span>What Else You Can Search For &amp; Explore</span>
            </div>
            <span className="text-xs text-muted-fg font-mono">Curated Beginner Searches</span>
          </div>
          <p className="text-xs sm:text-sm text-foreground/85 leading-relaxed">
            Curious to dive deeper? Here are high-yield search terms that explain these exact concepts with beginner-friendly diagrams and tutorials:
          </p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {[
              {
                query: "Python 3 print sep and end parameters",
                desc: "Discover how to format terminal output with custom commas, tabs, and line endings without extra code.",
              },
              {
                query: "The Zen of Python PEP 20 beginner guide",
                desc: "Read the 19 core design aphorisms that shaped Python into the world's most readable language.",
              },
              {
                query: "CPython vs PyPy simple explanation",
                desc: "Learn why standard Python is built in C and how Just-In-Time (JIT) compilers optimize loop execution.",
              },
              {
                query: "Python memory model variables as name tags",
                desc: "A crystal-clear visual mental model explaining how variables point to objects rather than storing raw values.",
              },
              {
                query: "Python official tutorial docs.python.org 3",
                desc: "The timeless tutorial crafted by Python's creator Guido van Rossum and the core development team.",
              },
              {
                query: "Understanding Python Traceback for beginners",
                desc: "How to read stack traces from bottom to top to identify typos and logic bugs in seconds.",
              },
            ].map((item, idx) => (
              <a
                key={idx}
                href={`https://www.google.com/search?q=${encodeURIComponent(item.query)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="group flex flex-col justify-between rounded-2xl border border-border bg-bg-subtle/40 hover:border-primary/50 hover:bg-card hover:shadow-xs transition-all p-4 space-y-2"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs sm:text-sm font-bold text-primary group-hover:underline">
                      <Globe size={13} className="text-primary/70 group-hover:text-primary shrink-0 transition-colors" />
                      <span>&ldquo;{item.query}&rdquo;</span>
                    </div>
                    <ExternalLink size={12} className="text-muted-fg group-hover:text-primary shrink-0 transition-colors" />
                  </div>
                  <p className="text-xs text-muted-fg leading-relaxed">
                    {item.desc}
                  </p>
                </div>
                <div className="flex items-center gap-1 text-[11px] font-semibold text-primary/80 group-hover:text-primary pt-1">
                  <span>Search on Google</span>
                  <ExternalLink size={11} className="transition-transform group-hover:translate-x-0.5" />
                </div>
              </a>
            ))}
          </div>
        </div>

        {/* Related References You Can Look Up Right Here */}
        <div className="rounded-3xl border border-border bg-card p-6 sm:p-7 space-y-4 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
            <div className="flex items-center gap-2 font-bold text-foreground text-sm sm:text-base">
              <BookOpen size={16} className="text-primary" />
              <span>Related Built-in References Right Here</span>
            </div>
            <span className="text-xs text-muted-fg font-mono">PyLabs Library Docs</span>
          </div>
          <p className="text-xs sm:text-sm text-foreground/85 leading-relaxed">
            Explore comprehensive syntax breakdowns, parameter tables, and runnable examples right inside this platform:
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {[
              {
                name: "print()",
                href: "/reference/builtin/builtin-print",
                badge: "I/O Stream",
                desc: "Output text, format separators, and control console flushing.",
              },
              {
                name: "type()",
                href: "/reference/builtin/builtin-type",
                badge: "Introspection",
                desc: "Inspect runtime data types and object class hierarchies.",
              },
              {
                name: "dir()",
                href: "/reference/builtin/builtin-dir",
                badge: "Reflection",
                desc: "List all attributes, methods, and functions in any module.",
              },
              {
                name: "id()",
                href: "/reference/builtin/builtin-id",
                badge: "Memory",
                desc: "Inspect unique integer memory addresses assigned to PyObjects.",
              },
            ].map((ref, idx) => (
              <Link
                key={idx}
                href={ref.href}
                className="group flex flex-col justify-between rounded-2xl border border-border bg-bg-subtle/30 hover:border-primary/50 hover:bg-card p-4 space-y-2 transition-all shadow-2xs"
              >
                <div className="space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-sm font-bold text-primary group-hover:underline">
                      {ref.name}
                    </span>
                    <Badge tone="neutral" className="text-[10px] font-mono">
                      {ref.badge}
                    </Badge>
                  </div>
                  <p className="text-xs text-muted-fg leading-relaxed">
                    {ref.desc}
                  </p>
                </div>
                <div className="flex items-center gap-1 text-[11px] font-semibold text-primary/80 group-hover:text-primary pt-1">
                  <span>View reference</span>
                  <ArrowRight size={12} className="transition-transform group-hover:translate-x-0.5" />
                </div>
              </Link>
            ))}
          </div>

          {/* External Authoritative Documentation Links */}
          <div className="flex flex-wrap items-center gap-3 pt-2">
            <span className="text-xs font-bold uppercase tracking-wider text-muted-fg">
              Official External Guides:
            </span>
            <a
              href="https://docs.python.org/3/tutorial/index.html"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-xs text-primary hover:underline font-medium"
            >
              <span>Python 3 Official Tutorial</span>
              <ExternalLink size={12} />
            </a>
            <span className="text-muted-fg/40 text-xs">·</span>
            <a
              href="https://peps.python.org/pep-0020/"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-xs text-primary hover:underline font-medium"
            >
              <span>PEP 20 – The Zen of Python</span>
              <ExternalLink size={12} />
            </a>
            <span className="text-muted-fg/40 text-xs">·</span>
            <a
              href="https://devguide.python.org/internals/"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-xs text-primary hover:underline font-medium"
            >
              <span>CPython Internals Guide</span>
              <ExternalLink size={12} />
            </a>
          </div>
        </div>
      </section>
    </div>
  );
}
