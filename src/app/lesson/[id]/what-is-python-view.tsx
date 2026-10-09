"use client";

import React, { useState } from "react";
import {
  Sparkles,
  Play,
  Terminal,
  CheckCircle2,
  HelpCircle,
  Zap,
  Globe,
  Rocket,
  ArrowRight,
  ChevronDown,
  ChevronUp,
  Cpu,
  BookOpen,
  ListChecks,
  Smile,
  ShieldAlert,
  ExternalLink,
  Award,
  Check,
  Search,
  Clock,
  Gamepad2,
} from "lucide-react";

import { Badge, ButtonLink } from "@/components/ui";
import { CodeCard } from "@/components/code";
import type { LessonSummary } from "@/lib/assessment-contract";


// Pre-configured beginner playground snippets
const BEGINNER_PRESETS = [
  {
    id: "hello",
    label: "👋 Hello World",
    description: "The universal rite of passage for every developer: print a friendly greeting to the world.",
    code: 'print("Hello, World!")\nprint("Welcome to your coding journey with Python!")',
    expectedOutput: "Hello, World!\nWelcome to your coding journey with Python!",
  },
  {
    id: "calculator",
    label: "🧮 Fast Math",
    description: "Computers are math engines at heart. Python calculates complex equations in a fraction of a millisecond.",
    code: 'print("Seconds in 1 day:", 24 * 60 * 60)\nprint("Days in a human century:", 100 * 365)\nprint("Exponential power 2 ** 10 =", 2 ** 10)',
    expectedOutput: "Seconds in 1 day: 86400\nDays in a human century: 36500\nExponential power 2 ** 10 = 1024",
  },
  {
    id: "repetition",
    label: "🎨 String Tricks",
    description: "In Python, you can multiply text strings just like numbers! No tricky loops required.",
    code: 'word = "Python is awesome! "\nprint(word * 3)\nprint("=" * 35)\nprint("Expressive code means happy humans.")',
    expectedOutput: "Python is awesome! Python is awesome! Python is awesome! \n===================================\nExpressive code means happy humans.",
  },
  {
    id: "variable",
    label: "💬 Variables",
    description: "Store text, numbers, or results in labeled boxes called variables, then reuse them anywhere.",
    code: 'learner_name = "Future Developer"\ncurrent_step = 1\n\nprint("Welcome aboard,", learner_name)\nprint("You are on step:", current_step, "of your journey")',
    expectedOutput: "Welcome aboard, Future Developer\nYou are on step: 1 of your journey",
  },
];

// Side-by-side language comparison data
const LANGUAGE_COMPARISONS = {
  java: {
    name: "Java",
    badge: "10 Lines of Ceremony",
    pythonCode: 'print("Hello, World!")',
    otherCode: `public class Main {
    public static void main(String[] args) {
        System.out.println("Hello, World!");
    }
}`,
    explanation:
      "Java forces you to define a class, a public static method signature, string array parameters, and semicolons before printing a single letter. Python gets right to the point.",
  },
  cpp: {
    name: "C++",
    badge: "Headers & Memory Rituals",
    pythonCode: 'print("Hello, World!")',
    otherCode: `#include <iostream>

int main() {
    std::cout << "Hello, World!" << std::endl;
    return 0;
}`,
    explanation:
      "C++ requires linking IO stream header libraries, declaring an int main function with return exit codes, and explicit namespace stream operators. In Python, readable simplicity is default.",
  },
  javascript: {
    name: "JavaScript",
    badge: "Browser Heritage",
    pythonCode: 'print("Hello, World!")',
    otherCode: `console.log("Hello, World!");`,
    explanation:
      "JavaScript is concise here too, but Python uses pure natural English words (print instead of console.log) and doesn't require semicolons or browser console objects.",
  },
};

// Real-world practical superpowers
const DOMAINS = [
  {
    title: "AI & Smart Bots",
    icon: Sparkles,
    tag: "ChatGPT & Vision",
    desc: "Train chatbots, recognize photos, and build smart computer brains.",
  },
  {
    title: "Games & Creative Art",
    icon: Gamepad2,
    tag: "Pygame & 2D Games",
    desc: "Create 2D arcade games, animate characters, and build interactive stories.",
  },
  {
    title: "Websites & Apps",
    icon: Globe,
    tag: "Instagram & Spotify",
    desc: "Power the servers that send photos, playlists, and videos to millions of friends.",
  },
  {
    title: "Space & Science",
    icon: Rocket,
    tag: "NASA Mars Rover",
    desc: "Used by NASA scientists to steer space rovers and analyze distant stars.",
  },
];

// When NOT to Use Python (Practical Engineering Trade-offs)
const TRADEOFFS = [
  {
    title: "Giant 3D Action Games",
    icon: Cpu,
    tag: "Fortnite & Unreal Engine",
    useInstead: "Use C++ or Rust for 120 FPS 3D graphics.",
  },
  {
    title: "Smartphone Phone Apps",
    icon: Globe,
    tag: "Native iPhone & Android",
    useInstead: "Use Swift or Kotlin for native phone apps.",
  },
  {
    title: "Tiny Microchips",
    icon: Terminal,
    tag: "Smart Lightbulbs",
    useInstead: "Use C or MicroPython for tiny computer memory.",
  },
  {
    title: "Instant Safety Systems",
    icon: ShieldAlert,
    tag: "Car Brakes & Surgery",
    useInstead: "Use C or Rust where even a millisecond pause isn't allowed.",
  },
];

// Key points for concept review
const KEY_POINTS = [
  {
    title: "Human Readability First",
    desc: "Guido van Rossum created Python in 1989 with a philosophy that code should read like clear English, without confusing punctuation.",
  },
  {
    title: "Named After British Comedy",
    desc: "Python takes its name from 'Monty Python's Flying Circus'—not a scary snake! Coding should be fun, creative, and joyful.",
  },
  {
    title: "Smart Behind the Scenes",
    desc: "Python translates your English instructions step-by-step so your computer executes them smoothly without you managing memory.",
  },
  {
    title: "Super Friendly & Flexible",
    desc: "You can create numbers, words, or lists right away. Python automatically understands what you mean without extra ceremony.",
  },
  {
    title: "Friendly Clues (Tracebacks)",
    desc: "When code has a typo, Python doesn't break silently—it gives you a friendly hint pointing right to the line so you can fix it like a puzzle.",
  },
  {
    title: "Superpowers for Everything",
    desc: "From coding small animations and text games to controlling space rovers at NASA, Python is your passport to building whatever you imagine.",
  },
];

// Beginner mythbusters
const MYTHS = [
  {
    question: "Do I need to be a math genius to learn Python?",
    myth: "You must be great at calculus, trigonometry, and advanced algebra to code.",
    reality:
      "No! 95% of programming uses basic arithmetic (+, -, *, /) and clear logical thinking. If you can follow a recipe or sort books on a shelf, you can write great Python code.",
  },
  {
    question: "Is Python too slow for real companies?",
    myth: "Python is an interpreted toy language that can't handle high performance.",
    reality:
      "Python is an orchestrator. Computation-heavy engines (like PyTorch, NumPy, and databases) are written in C/C++ underneath. Python gives humans a readable steering wheel while running at hardware speeds.",
  },
  {
    question: "Will it take months before I can build anything useful?",
    myth: "You must spend a year reading heavy textbooks before building real things.",
    reality:
      "In your very first week, you will be able to automate desktop files, query web APIs, and write interactive text games with fewer than 25 lines of code.",
  },
  {
    question: "What's the difference between Python 2 and Python 3?",
    myth: "I might accidentally learn an outdated version.",
    reality:
      "Python 2 was permanently retired in 2020. Everything taught in PyLabs and the modern world is modern Python 3. You can safely ignore Python 2.",
  },
];

export function WhatIsPythonView({ lesson }: { lesson: LessonSummary }) {
  const [activePreset, setActivePreset] = useState(0);
  const [activeToken, setActiveToken] = useState<"func" | "parens" | "arg">("func");
  const [activeLang, setActiveLang] = useState<"java" | "cpp" | "javascript">("java");
  const [openMyth, setOpenMyth] = useState<number | null>(null);

  // Quick In-Page Comprehension Instinct Checks
  const [quiz1Answer, setQuiz1Answer] = useState<number | null>(null);
  const [quiz2Answer, setQuiz2Answer] = useState<number | null>(null);

  const selectedPreset = BEGINNER_PRESETS[activePreset];
  const selectedLangComparison = LANGUAGE_COMPARISONS[activeLang];

  return (
    <div className="space-y-12 sm:space-y-14 pb-12">
      {/* -------------------------------------------------------------
          HERO & OVERVIEW SECTION (Matches Course Design Theme)
      ------------------------------------------------------------- */}
      <header className="relative overflow-hidden rounded-3xl border border-primary/20 bg-gradient-to-b from-primary/10 via-card to-card p-6 sm:p-10 space-y-6 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="inline-flex items-center gap-2 rounded-full border border-primary/30 bg-primary/15 px-3.5 py-1 text-xs font-bold text-primary">
              <BookOpen size={13} />
              MODULE 01 · LESSON 01
            </div>
          </div>
        </div>

        <div className="space-y-2">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
            {lesson.title || "What is Python?"}
          </h1>
          <p className="text-sm sm:text-base text-muted-fg leading-relaxed">
            Python is an open-source, high-level, general-purpose programming language. Welcome to coding—discover why Python is the world&apos;s favorite language for beginners, game creators, roboticists, and NASA scientists!
          </p>
        </div>

        {/* Core Learning Milestones Bar */}
        <div className="pt-2 border-t border-border/50">
          <span className="text-2xs font-bold uppercase tracking-wider text-muted-fg/80 block mb-2">
            CORE LEARNING MILESTONES:
          </span>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {[
              { label: "What Python Is", sub: "High-level language created in 1989" },
              { label: "The print() Command", sub: "How code outputs text to a screen" },
              { label: "Readable Advantage", sub: "1 clean line vs 6 in Java or C++" },
              { label: "Real-World Uses", sub: "AI, games, web & trade-offs" },
            ].map((milestone, idx) => (
              <div
                key={idx}
                className="rounded-2xl border border-border/80 dark:border-white/10 bg-card p-3 sm:p-3.5 space-y-1 shadow-2xs"
              >
                <div className="text-xs sm:text-sm font-bold text-foreground flex items-center gap-1.5">
                  <Check size={14} className="text-primary shrink-0" />
                  <span>{milestone.label}</span>
                </div>
                <div className="text-2xs sm:text-xs text-muted-fg pl-5">{milestone.sub}</div>
              </div>
            ))}
          </div>
        </div>

        {/* 3-Stat Metric Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 pt-1">
          <div className="rounded-2xl border border-border/80 dark:border-white/10 bg-card p-4 sm:p-5 shadow-xs">
            <div className="flex items-center gap-2 text-primary text-xs font-semibold uppercase tracking-wider">
              <Clock size={14} /> ESTIMATED TIME
            </div>
            <div className="mt-1.5 text-xl sm:text-2xl font-bold text-foreground tabular-nums">
              {lesson.minutes || 10} Minutes
            </div>
            <div className="text-xs text-muted-fg mt-0.5">Self-paced reading &amp; testing</div>
          </div>
          <div className="rounded-2xl border border-border/80 dark:border-white/10 bg-card p-4 sm:p-5 shadow-xs">
            <div className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400 text-xs font-semibold uppercase tracking-wider">
              <CheckCircle2 size={14} /> DIFFICULTY LEVEL
            </div>
            <div className="mt-1.5 text-xl sm:text-2xl font-bold text-foreground">Grade 6+ Friendly</div>
            <div className="text-xs text-muted-fg mt-0.5">Zero prior coding needed</div>
          </div>
          <div className="rounded-2xl border border-border/80 dark:border-white/10 bg-card p-4 sm:p-5 shadow-xs">
            <div className="flex items-center gap-2 text-amber-600 dark:text-amber-400 text-xs font-semibold uppercase tracking-wider">
              <Zap size={14} /> KNOWLEDGE CHECK
            </div>
            <div className="mt-1.5 text-xl sm:text-2xl font-bold text-foreground tabular-nums">
              {lesson.quizCount || 5} Questions
            </div>
            <div className="text-xs text-muted-fg mt-0.5">
              Quick quiz check to earn XP
            </div>
          </div>
        </div>
      </header>

      {/* Python's Golden Rule Banner */}
      <div className="flex items-start gap-3 rounded-2xl border border-primary/20 bg-gradient-to-r from-primary/10 via-card to-card p-5 sm:p-6 shadow-xs text-sm text-foreground">
        <Smile className="mt-0.5 h-6 w-6 shrink-0 text-primary" />
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="font-bold text-primary text-sm sm:text-base">Python&apos;s Golden Rule</span>
            <Badge tone="primary" className="text-3xs font-mono">The Core Philosophy</Badge>
          </div>
          <p className="text-sm sm:text-base italic text-foreground/90 font-medium">
            &ldquo;Simple is better than complex. Readability counts.&rdquo;
          </p>
          <p className="text-xs sm:text-sm text-muted-fg leading-relaxed">
            Python was created with one big rule: <strong>code should be as clear and readable as plain English</strong>. If you can read English sentences, you can learn to write Python!
          </p>
        </div>
      </div>

      {/* =========================================================================
          SECTION 1: THE 30-SECOND STORY
      ========================================================================= */}
      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <BookOpen className="h-5 w-5 text-primary" />
          <h2 className="text-2xl font-bold tracking-tight text-foreground">
            The 30-Second Story
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="rounded-xl border border-border bg-card p-5 shadow-2xs hover:border-primary/40 transition-colors">
            <div className="h-8 w-8 rounded-lg bg-primary/10 flex items-center justify-center text-primary font-bold mb-3">
              1989
            </div>
            <h3 className="font-semibold text-foreground text-base">Conceived for Humans</h3>
            <p className="text-sm text-muted-fg mt-1.5 leading-relaxed">
              Python is an open-source, high-level, general-purpose programming language created by Dutch engineer Guido van Rossum in 1989 with one core goal: code should be understandable and natural on first glance.
            </p>
          </div>

          <div className="rounded-xl border border-border bg-card p-5 shadow-2xs hover:border-primary/40 transition-colors">
            <div className="h-8 w-8 rounded-lg bg-primary/10 flex items-center justify-center text-primary font-bold mb-3">
              🎪
            </div>
            <h3 className="font-semibold text-foreground text-base">Named After Comedy</h3>
            <p className="text-sm text-muted-fg mt-1.5 leading-relaxed">
              Named not after the scary snake, but after the British comedy show <em>Monty Python&apos;s Flying Circus</em>.
              Coding should be fun and creative, never painful!
            </p>
          </div>

          <div className="rounded-xl border border-border bg-card p-5 shadow-2xs hover:border-primary/40 transition-colors">
            <div className="h-8 w-8 rounded-lg bg-primary/10 flex items-center justify-center text-primary font-bold mb-3">
              ✨
            </div>
            <h3 className="font-semibold text-foreground text-base">Ready Out of the Box</h3>
            <p className="text-sm text-muted-fg mt-1.5 leading-relaxed">
              Python comes packed with rich tools for math, files, web data, and dates straight out of the box—no complex installation ceremonies needed.
            </p>
          </div>
        </div>
      </section>

      {/* =========================================================================
          SECTION 2: INTERACTIVE ANATOMY OF A PYTHON LINE
      ========================================================================= */}
      <section className="rounded-2xl border border-border bg-card p-6 sm:p-8 shadow-sm space-y-6">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider text-primary font-mono">
            Interactive Breakdown
          </span>
          <h2 className="text-2xl font-bold tracking-tight text-foreground mt-1">
            Anatomy of Your First Python Line
          </h2>
          <p className="text-sm text-muted-fg mt-1">
            Click on each highlighted part below to see what it actually tells the computer:
          </p>
        </div>

        {/* Visual Token Ribbon */}
        <div className="rounded-xl border border-border bg-bg-subtle/80 p-6 flex flex-wrap items-center justify-center gap-2 sm:gap-3 text-lg sm:text-2xl font-mono">
          <button
            type="button"
            onClick={() => setActiveToken("func")}
            className={`cursor-pointer rounded-lg px-3 py-1.5 font-bold transition-all ${
              activeToken === "func"
                ? "bg-primary text-primary-fg ring-4 ring-primary/20 scale-105 shadow-md"
                : "bg-primary/10 text-primary hover:bg-primary/20"
            }`}
          >
            print
          </button>

          <button
            type="button"
            onClick={() => setActiveToken("parens")}
            className={`cursor-pointer rounded-lg px-2.5 py-1.5 font-bold transition-all ${
              activeToken === "parens"
                ? "bg-amber-500 text-white ring-4 ring-amber-500/20 scale-105 shadow-md"
                : "bg-amber-500/10 text-amber-600 dark:text-amber-400 hover:bg-amber-500/20"
            }`}
          >
            (
          </button>

          <button
            type="button"
            onClick={() => setActiveToken("arg")}
            className={`cursor-pointer rounded-lg px-3 py-1.5 font-bold transition-all ${
              activeToken === "arg"
                ? "bg-emerald-500 text-white ring-4 ring-emerald-500/20 scale-105 shadow-md"
                : "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/20"
            }`}
          >
            &quot;Welcome to Python!&quot;
          </button>

          <button
            type="button"
            onClick={() => setActiveToken("parens")}
            className={`cursor-pointer rounded-lg px-2.5 py-1.5 font-bold transition-all ${
              activeToken === "parens"
                ? "bg-amber-500 text-white ring-4 ring-amber-500/20 scale-105 shadow-md"
                : "bg-amber-500/10 text-amber-600 dark:text-amber-400 hover:bg-amber-500/20"
            }`}
          >
            )
          </button>
        </div>

        {/* Dynamic Token Explanation Box */}
        <div className="rounded-xl border border-border/80 bg-bg p-5 transition-all">
          {activeToken === "func" && (
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <span className="rounded bg-primary/20 px-2 py-0.5 font-mono text-xs font-bold text-primary">
                  The Command (Function)
                </span>
                <span className="text-sm font-semibold text-foreground">print</span>
              </div>
              <p className="text-sm text-muted-fg leading-relaxed">
                This is a built-in Python action verb. It instructs the computer:
                <em> &ldquo;Take whatever is inside my parentheses and display it on the screen.&rdquo;</em>
              </p>
              <p className="text-xs text-primary font-mono bg-primary/5 p-2 rounded border border-primary/20">
                💡 Mental Model: Like the megaphone of Python. Whatever you hand to it gets announced to the user.
              </p>
            </div>
          )}

          {activeToken === "parens" && (
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <span className="rounded bg-amber-500/20 px-2 py-0.5 font-mono text-xs font-bold text-amber-600 dark:text-amber-400">
                  The Container (Parentheses)
                </span>
                <span className="text-sm font-semibold text-foreground">( ... )</span>
              </div>
              <p className="text-sm text-muted-fg leading-relaxed">
                Parentheses are the delivery envelope. They hold the data (called <strong>arguments</strong>)
                that you want to pass into the function.
              </p>
              <p className="text-xs text-amber-600 dark:text-amber-400 font-mono bg-amber-500/5 p-2 rounded border border-amber-500/20">
                💡 Rule: Whenever you ask a function to do something, always open with &lsquo;(&rsquo; and close with &lsquo;)&rsquo;.
              </p>
            </div>
          )}

          {activeToken === "arg" && (
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <span className="rounded bg-emerald-500/20 px-2 py-0.5 font-mono text-xs font-bold text-emerald-600 dark:text-emerald-400">
                  Text Data (String Literal)
                </span>
                <span className="text-sm font-semibold text-foreground">&quot;Welcome to Python!&quot;</span>
              </div>
              <p className="text-sm text-muted-fg leading-relaxed">
                Quotation marks tell Python: <em>&ldquo;This is literal human text, not programming code!&rdquo;</em>
                Without quotes, Python would search in vain for programming commands named &lsquo;Welcome&rsquo; and &lsquo;to&rsquo;.
              </p>
              <p className="text-xs text-emerald-600 dark:text-emerald-400 font-mono bg-emerald-500/5 p-2 rounded border border-emerald-500/20">
                💡 Rule: Text in programming is called a <strong>string</strong>. You can wrap it in double quotes (&quot;...&quot;) or single quotes (&apos;...&apos;).
              </p>
            </div>
          )}
        </div>
      </section>

      {/* =========================================================================
          SECTION 3: LIVE INTERACTIVE PLAYGROUND (TRY YOUR FIRST CODE)
      ========================================================================= */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              <Play className="h-5 w-5 text-primary" />
              <h2 className="text-2xl font-bold tracking-tight text-foreground">
                Try Your First Python Code
              </h2>
            </div>
            <p className="text-sm text-muted-fg mt-1">
              Select a starter preset below or freely edit the code, then click <strong>Run</strong> to see it execute right inside your browser!
            </p>
          </div>
          <Badge tone="good">100% In-Browser · Fast & Safe</Badge>
        </div>

        {/* Preset Selector Tabs */}
        <div className="flex flex-wrap gap-2">
          {BEGINNER_PRESETS.map((preset, idx) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => setActivePreset(idx)}
              className={`cursor-pointer rounded-lg px-3.5 py-1.5 text-xs font-medium transition-all ${
                activePreset === idx
                  ? "bg-primary text-primary-fg shadow-xs font-semibold"
                  : "bg-card border border-border text-muted-fg hover:text-foreground hover:bg-bg-subtle"
              }`}
            >
              {preset.label}
            </button>
          ))}
        </div>

        <p className="text-xs text-muted-fg font-mono italic">
          ℹ️ {selectedPreset.description}
        </p>

        {/* Live CodeCard Runner */}
        <div key={selectedPreset.id}>
          <CodeCard
            code={selectedPreset.code}
            caption={selectedPreset.label}
            expectedOutput={selectedPreset.expectedOutput}
            runnable={true}
          />
        </div>
      </section>

      {/* =========================================================================
          SECTION 4: THE READABILITY SHOWDOWN (PYTHON VS OTHER LANGUAGES)
      ========================================================================= */}
      <section className="rounded-2xl border border-border bg-card p-6 sm:p-8 shadow-sm space-y-6">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider text-primary font-mono">
            Direct Comparison
          </span>
          <h2 className="text-2xl font-bold tracking-tight text-foreground mt-1">
            Why Do Programmers Love Python?
          </h2>
          <p className="text-sm text-muted-fg mt-1">
            Compare Python side-by-side with other languages performing the exact same introductory task:
          </p>
        </div>

        {/* Language Tabs */}
        <div className="flex gap-2 border-b border-border pb-3">
          {(["java", "cpp", "javascript"] as const).map((langKey) => (
            <button
              key={langKey}
              type="button"
              onClick={() => setActiveLang(langKey)}
              className={`cursor-pointer rounded-lg px-4 py-1.5 text-sm font-medium transition-colors ${
                activeLang === langKey
                  ? "bg-primary text-primary-fg font-semibold shadow-xs"
                  : "text-muted-fg hover:text-foreground hover:bg-bg-subtle"
              }`}
            >
              Python vs {LANGUAGE_COMPARISONS[langKey].name}
            </button>
          ))}
        </div>

        {/* Side-by-Side Comparison Box */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Python Side */}
          <div className="rounded-xl border-2 border-emerald-500/40 bg-emerald-500/5 p-4 space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-emerald-600 dark:text-emerald-400 text-sm flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4" /> Python 3
              </span>
              <span className="text-xs font-mono bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 px-2 py-0.5 rounded">
                1 Clean Line
              </span>
            </div>
            <pre className="overflow-x-auto rounded-lg bg-bg p-3 text-xs font-mono text-foreground border border-border">
              <code>{selectedLangComparison.pythonCode}</code>
            </pre>
            <p className="text-xs text-muted-fg">
              Instant readability. No mental tax, no memorizing cryptic boilerplate signatures.
            </p>
          </div>

          {/* Other Language Side */}
          <div className="rounded-xl border border-border bg-bg-subtle p-4 space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-foreground text-sm">
                {selectedLangComparison.name}
              </span>
              <span className="text-xs font-mono bg-border px-2 py-0.5 rounded text-muted-fg">
                {selectedLangComparison.badge}
              </span>
            </div>
            <pre className="overflow-x-auto rounded-lg bg-bg p-3 text-xs font-mono text-muted-fg border border-border">
              <code>{selectedLangComparison.otherCode}</code>
            </pre>
            <p className="text-xs text-muted-fg">
              {selectedLangComparison.explanation}
            </p>
          </div>
        </div>
      </section>

      {/* =========================================================================
          SECTION 5: WHAT CAN YOU ACTUALLY BUILD WITH PYTHON?
      ========================================================================= */}
      <section className="space-y-4">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider text-primary font-mono">
            Practical Superpowers
          </span>
          <h2 className="text-2xl font-bold tracking-tight text-foreground mt-1">
            What Can You Actually Build With Python?
          </h2>
          <p className="text-sm text-muted-fg mt-1">
            Python is the world&apos;s most popular beginner-friendly language. Here are 4 exciting things you can build:
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {DOMAINS.map((domain, idx) => {
            const Icon = domain.icon;
            return (
              <div
                key={idx}
                className="rounded-2xl border border-border bg-card p-4 space-y-2 hover:border-primary/40 transition-colors shadow-2xs"
              >
                <div className="flex items-center justify-between">
                  <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-primary/10 text-primary border border-primary/20">
                    <Icon className="h-4 w-4" />
                  </div>
                  <span className="text-[11px] font-mono bg-bg-subtle text-muted-fg px-2 py-0.5 rounded-full border border-border/80">
                    {domain.tag}
                  </span>
                </div>
                <h3 className="font-bold text-sm text-foreground">{domain.title}</h3>
                <p className="text-xs text-muted-fg leading-relaxed">{domain.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* =========================================================================
          SECTION 6: WHEN NOT TO USE PYTHON: PRACTICAL ENGINEERING TRADE-OFFS
      ========================================================================= */}
      <section className="rounded-2xl border border-border bg-card p-5 sm:p-6 space-y-4 shadow-2xs">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider text-amber-600 dark:text-amber-400 font-mono">
            Engineering Honesty
          </span>
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground mt-1">
            When NOT to Use Python: Practical Engineering Trade-Offs
          </h2>
          <p className="text-sm text-muted-fg mt-1">
            No single programming language is ideal for every task. Here is when engineers reach for another tool:
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {TRADEOFFS.map((item, idx) => {
            const Icon = item.icon;
            return (
              <div
                key={idx}
                className="rounded-xl border border-border bg-bg-subtle/50 p-3.5 space-y-2 hover:border-amber-500/40 transition-colors"
              >
                <div className="flex items-center justify-between">
                  <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20">
                    <Icon className="h-4 w-4" />
                  </div>
                  <span className="text-[10px] font-mono text-muted-fg bg-bg px-1.5 py-0.5 rounded border border-border">
                    {item.tag}
                  </span>
                </div>
                <h3 className="font-semibold text-xs text-foreground">{item.title}</h3>
                <p className="text-[11px] text-muted-fg leading-snug">
                  👉 <span className="font-medium text-foreground">{item.useInstead}</span>
                </p>
              </div>
            );
          })}
        </div>

        <div className="rounded-xl border border-primary/20 bg-primary/5 p-3 text-xs text-muted-fg leading-relaxed">
          💡 <strong>Key Takeaway:</strong> Python is the ultimate language for learning and building quickly. When extreme hardware speed is needed, engineers pair Python with C++ or Rust!
        </div>
      </section>

      {/* =========================================================================
          SECTION 7: QUICK INSTINCT CHECKS (INTERACTIVE IN-PAGE CHECKS)
      ========================================================================= */}
      <section className="rounded-2xl border border-border bg-gradient-to-b from-card to-bg-subtle p-6 sm:p-8 shadow-sm space-y-6">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider text-primary font-mono">
            Check Your Instincts
          </span>
          <h2 className="text-2xl font-bold tracking-tight text-foreground mt-1">
            2 Quick Understanding Checks
          </h2>
          <p className="text-sm text-muted-fg mt-1">
            Test what you just read! Click an option to see immediate instant feedback:
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {/* Question 1 */}
          <div className="rounded-xl border border-border bg-card p-5 space-y-3 flex flex-col justify-between h-full">
            <div className="space-y-1.5">
              <span className="text-xs font-mono font-semibold text-primary">Question 1</span>
              <div className="min-h-[44px] flex items-start">
                <p className="text-sm font-semibold text-foreground">
                  What was the primary design philosophy when Guido van Rossum created Python in 1989?
                </p>
              </div>
            </div>

            <div className="space-y-2">
              {[
                { label: "Direct control over raw hardware bits & bytes", correct: false, explain: "Incorrect. That describes low-level languages like C and Assembly." },
                { label: "Code should be as readable and clear as plain English", correct: true, explain: "Spot on! Guido prioritized human readability above everything else." },
                { label: "Exclusively building smartphone video games", correct: false, explain: "Incorrect. Python was designed as a general-purpose language." },
              ].map((opt, oIdx) => (
                <button
                  key={oIdx}
                  type="button"
                  onClick={() => setQuiz1Answer(oIdx)}
                  className={`w-full text-left rounded-lg p-3 text-xs font-medium border transition-all cursor-pointer ${
                    quiz1Answer === oIdx
                      ? opt.correct
                        ? "border-emerald-500 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 font-semibold"
                        : "border-rose-500 bg-rose-500/10 text-rose-700 dark:text-rose-300"
                      : "border-border bg-bg-subtle/50 hover:bg-bg-subtle text-foreground"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span>{opt.label}</span>
                    {quiz1Answer === oIdx && (
                      opt.correct ? <Check className="h-4 w-4 text-emerald-500 shrink-0" /> : <ShieldAlert className="h-4 w-4 text-rose-500 shrink-0" />
                    )}
                  </div>
                  {quiz1Answer === oIdx && (
                    <p className="mt-1.5 pt-1.5 border-t border-current/20 text-[11px] font-normal">
                      {opt.explain}
                    </p>
                  )}
                </button>
              ))}
            </div>
          </div>

          {/* Question 2 */}
          <div className="rounded-xl border border-border bg-card p-5 space-y-3 flex flex-col justify-between h-full">
            <div className="space-y-1.5">
              <span className="text-xs font-mono font-semibold text-primary">Question 2</span>
              <div className="min-h-[44px] flex items-start">
                <p className="text-sm font-semibold text-foreground">
                  What does the command <code>print(&quot;Hello&quot;)</code> do?
                </p>
              </div>
            </div>

            <div className="space-y-2">
              {[
                { label: "Sends a physical document to an office paper printer", correct: false, explain: "Incorrect! In computing, 'print' displays text on your computer screen." },
                { label: "Outputs the text 'Hello' to the terminal screen", correct: true, explain: "Correct! print() is the built-in way Python outputs text to your screen." },
                { label: "Stores 'Hello' secretly without showing it", correct: false, explain: "Incorrect. Variables store data; print() displays it." },
              ].map((opt, oIdx) => (
                <button
                  key={oIdx}
                  type="button"
                  onClick={() => setQuiz2Answer(oIdx)}
                  className={`w-full text-left rounded-lg p-3 text-xs font-medium border transition-all cursor-pointer ${
                    quiz2Answer === oIdx
                      ? opt.correct
                        ? "border-emerald-500 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 font-semibold"
                        : "border-rose-500 bg-rose-500/10 text-rose-700 dark:text-rose-300"
                      : "border-border bg-bg-subtle/50 hover:bg-bg-subtle text-foreground"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span>{opt.label}</span>
                    {quiz2Answer === oIdx && (
                      opt.correct ? <Check className="h-4 w-4 text-emerald-500 shrink-0" /> : <ShieldAlert className="h-4 w-4 text-rose-500 shrink-0" />
                    )}
                  </div>
                  {quiz2Answer === oIdx && (
                    <p className="mt-1.5 pt-1.5 border-t border-current/20 text-[11px] font-normal">
                      {opt.explain}
                    </p>
                  )}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* =========================================================================
          SECTION 8: KEY POINTS & CONCEPT REVIEW
      ========================================================================= */}
      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <Award className="h-5 w-5 text-primary" />
          <h2 className="text-2xl font-bold tracking-tight text-foreground">
            Key Points & Concept Review
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {KEY_POINTS.map((item, idx) => (
            <div
              key={idx}
              className="rounded-xl border border-border bg-card p-5 shadow-2xs hover:border-primary/40 transition-colors space-y-2"
            >
              <div className="flex items-center gap-2">
                <span className="h-6 w-6 rounded-full bg-primary/10 text-primary text-xs font-bold flex items-center justify-center shrink-0">
                  {idx + 1}
                </span>
                <h3 className="font-semibold text-foreground text-sm">{item.title}</h3>
              </div>
              <p className="text-xs text-muted-fg leading-relaxed pl-8">
                {item.desc}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* =========================================================================
          SECTION 9: BEGINNER MYTHBUSTERS
      ========================================================================= */}
      <section className="space-y-4">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider text-primary font-mono">
            Common Doubts Answered
          </span>
          <h2 className="text-2xl font-bold tracking-tight text-foreground mt-1">
            Beginner Mythbusters
          </h2>
          <p className="text-sm text-muted-fg mt-1">
            Questions that almost every first-time learner asks before writing their first script:
          </p>
        </div>

        <div className="space-y-3">
          {MYTHS.map((item, idx) => {
            const isOpen = openMyth === idx;
            return (
              <div
                key={idx}
                className="overflow-hidden rounded-xl border border-border bg-card transition-colors"
              >
                <button
                  type="button"
                  onClick={() => setOpenMyth(isOpen ? null : idx)}
                  className="w-full flex items-center justify-between p-4 text-left font-semibold text-foreground text-sm cursor-pointer hover:bg-bg-subtle transition-colors"
                >
                  <span className="flex items-center gap-2.5">
                    <HelpCircle className="h-4 w-4 text-primary shrink-0" />
                    {item.question}
                  </span>
                  {isOpen ? (
                    <ChevronUp className="h-4 w-4 text-muted-fg shrink-0" />
                  ) : (
                    <ChevronDown className="h-4 w-4 text-muted-fg shrink-0" />
                  )}
                </button>

                {isOpen && (
                  <div className="border-t border-border bg-bg-subtle/50 p-4 space-y-2.5 text-sm">
                    <div className="flex items-start gap-2 text-rose-600 dark:text-rose-400">
                      <span className="font-bold text-xs uppercase tracking-wider shrink-0 mt-0.5">The Myth:</span>
                      <p className="italic text-xs">{item.myth}</p>
                    </div>
                    <div className="flex items-start gap-2 text-foreground">
                      <span className="font-bold text-xs uppercase tracking-wider text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5">The Truth:</span>
                      <p className="text-muted-fg text-sm leading-relaxed">{item.reality}</p>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* =========================================================================
          SECTION 10: 3 FRIENDLY TIPS FOR BEGINNERS & CURATED EXPLORATION
      ========================================================================= */}
      <section id="study-guide" className="space-y-6 pt-6 border-t border-border/80 scroll-mt-28">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider text-primary font-mono">
            Helpful Advice
          </span>
          <h2 className="text-2xl font-bold tracking-tight text-foreground mt-1">
            3 Friendly Tips for Beginners
          </h2>
          <p className="text-sm text-muted-fg mt-1">
            Learning to code is like learning a new superpower. Keep these 3 simple habits in mind:
          </p>
        </div>

        {/* 3 Simple Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="rounded-2xl border border-border bg-card p-5 space-y-2.5 shadow-2xs hover:border-primary/40 transition-colors">
            <div className="flex items-center gap-3">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary border border-primary/20">
                <BookOpen size={16} />
              </div>
              <h3 className="font-bold text-sm text-foreground">1. Read First</h3>
            </div>
            <p className="text-xs text-muted-fg leading-relaxed">
              Take a moment to read what each code example is trying to do. Understanding the goal makes the code easy and logical.
            </p>
          </div>

          <div className="rounded-2xl border border-border bg-card p-5 space-y-2.5 shadow-2xs hover:border-emerald-500/40 transition-colors">
            <div className="flex items-center gap-3">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                <Play size={16} />
              </div>
              <h3 className="font-bold text-sm text-foreground">2. Click Run Often</h3>
            </div>
            <p className="text-xs text-muted-fg leading-relaxed">
              Don&apos;t be afraid to experiment! Click the green Run button to test code instantly and see real output right on your screen.
            </p>
          </div>

          <div className="rounded-2xl border border-border bg-card p-5 space-y-2.5 shadow-2xs hover:border-amber-500/40 transition-colors">
            <div className="flex items-center gap-3">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20">
                <HelpCircle size={16} />
              </div>
              <h3 className="font-bold text-sm text-foreground">3. Errors Are Just Clues</h3>
            </div>
            <p className="text-xs text-muted-fg leading-relaxed">
              If an error appears in red, treat it like a friendly puzzle clue. It tells you the exact line number so you can fix it easily.
            </p>
          </div>
        </div>

        {/* 2 Simple Curated Search Cards */}
        <div className="rounded-2xl border border-border/80 bg-card p-5 space-y-3 shadow-2xs">
          <div className="flex items-center gap-2 font-bold text-foreground text-sm">
            <Search size={16} className="text-primary" />
            <span>Fun Things You Can Search on Google</span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {[
              {
                query: "Fun Python games made with Pygame",
                desc: "Discover how kids and beginners build classic arcade games like Snake, Flappy Bird, and Pong.",
              },
              {
                query: "How NASA uses Python on Mars Rover",
                desc: "Explore how real space scientists use Python code to steer rovers and explore outer space.",
              },
            ].map((item, idx) => (
              <a
                key={idx}
                href={`https://www.google.com/search?q=${encodeURIComponent(item.query)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="group flex flex-col justify-between rounded-xl border border-border bg-bg-subtle/40 hover:border-primary/50 hover:bg-card p-3.5 space-y-2 transition-all"
              >
                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-primary group-hover:underline">
                      <Globe size={13} className="text-primary/70 shrink-0" />
                      <span>&ldquo;{item.query}&rdquo;</span>
                    </div>
                    <ExternalLink size={12} className="text-muted-fg group-hover:text-primary shrink-0 transition-colors" />
                  </div>
                  <p className="text-xs text-muted-fg leading-relaxed">
                    {item.desc}
                  </p>
                </div>
                <div className="flex items-center gap-1 text-[11px] font-semibold text-primary/80 group-hover:text-primary pt-0.5">
                  <span>Search on Google</span>
                  <ExternalLink size={10} className="transition-transform group-hover:translate-x-0.5" />
                </div>
              </a>
            ))}
          </div>
        </div>
      </section>

      {/* =========================================================================
          SECTION 12: GUIDED NEXT STEPS (NO LAB IN LESSON 1, ONLY QUIZ + PREVIEW)
      ========================================================================= */}
      <section className="space-y-6 pt-6 border-t border-border">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider text-primary font-mono">
            Check Your Understanding
          </span>
          <h2 className="text-2xl font-bold tracking-tight text-foreground mt-1">
            Ready for Your Next Step?
          </h2>
          <p className="text-sm text-muted-fg mt-1">
            As this is an introductory overview, there are no mandatory coding exercises for this lesson. Simply test your understanding with the quick quiz, then jump straight into writing your first program!
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {/* Card 1: Practice Quiz (The Only Active Checkpoint) */}
          <div className="flex flex-col justify-between rounded-2xl border-2 border-primary/40 bg-card p-6 sm:p-7 shadow-sm hover:border-primary transition-all">
            <div className="space-y-3">
              <div className="h-10 w-10 rounded-xl bg-primary/10 flex items-center justify-center text-primary">
                <ListChecks className="h-5 w-5" />
              </div>
              <div>
                <span className="text-xs font-mono font-semibold text-primary">The Immediate Step</span>
                <h3 className="text-xl font-bold text-foreground">Take the Lesson Quiz</h3>
              </div>
              <p className="text-sm text-muted-fg leading-relaxed">
                Take the quick comprehension quiz on a clean, dedicated page with instant explanations. 100% beginner friendly!
              </p>
            </div>
            <div className="mt-6 pt-4 border-t border-border/80">
              <ButtonLink
                href="/quiz/what-is-python"
                className="w-full justify-center text-base py-2.5"
              >
                Take Lesson Quiz <ArrowRight className="ml-1.5 h-4 w-4" />
              </ButtonLink>
            </div>
          </div>

          {/* Card 2: Coding Practice Announcement + Next Lesson */}
          <div className="flex flex-col justify-between rounded-2xl border border-border bg-card p-6 sm:p-7 shadow-sm hover:border-border/80 transition-all">
            <div className="space-y-3">
              <div className="h-10 w-10 rounded-xl bg-purple-500/10 flex items-center justify-center text-purple-600 dark:text-purple-400">
                <Rocket className="h-5 w-5" />
              </div>
              <div>
                <span className="text-xs font-mono font-semibold text-purple-600 dark:text-purple-400">Coming Up in Lesson 2</span>
                <h3 className="text-xl font-bold text-foreground">Interactive Labs Begin Next!</h3>
              </div>
              <p className="text-sm text-muted-fg leading-relaxed">
                Hands-on coding exercises and lab challenges start in Lesson 2: <strong>&ldquo;Your First Python Program&rdquo;</strong> once you learn how to craft full scripts.
              </p>
            </div>
            <div className="mt-6 pt-4 border-t border-border/80">
              <ButtonLink
                href="/lesson/first-program"
                variant="outline"
                className="w-full justify-center text-base py-2.5"
              >
                Proceed to Lesson 2 <ArrowRight className="ml-1.5 h-4 w-4" />
              </ButtonLink>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
