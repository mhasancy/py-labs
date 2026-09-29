"use client";

/* eslint-disable @typescript-eslint/no-explicit-any */
import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Clock,
  Terminal,
  CheckCircle2,
  Zap,
  Globe,
  Server,
  Code2,
  HelpCircle,
  Bug,
  Compass,
  BookOpen,
  Search,
  ExternalLink,
  Lightbulb,
  ArrowRight,
  Copy,
  Check,
  Sliders,
  XCircle,
  Sparkles,
  ChevronLeft,
  ChevronRight,
  GitBranch,
  Hash,
} from "lucide-react";
import { Badge } from "@/components/ui";
import { CodeCard } from "@/components/code";
import type { LessonSummary } from "@/lib/assessment-contract";
import lessonData from "../../../../content/lessons/dunder-methods.json";
import { parseTierHeading } from "@/lib/level-tiers";

const focusRing =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40";

function renderCodePills(text: string): React.ReactNode {
  const parts = text.split(/(`[^`]+`)/g);
  return parts.map((part, i) => {
    if (part.startsWith("`") && part.endsWith("`")) {
      const code = part.slice(1, -1);
      return (
        <code
          key={i}
          className="mx-0.5 inline-block rounded-md border border-border/80 bg-bg-subtle/80 dark:bg-card/90 px-1.5 py-0.5 font-mono text-xs font-semibold text-foreground shadow-2xs"
        >
          {code}
        </code>
      );
    }
    return <React.Fragment key={i}>{part}</React.Fragment>;
  });
}

export function DunderMethodsView({ lesson }: { lesson: LessonSummary }) {
  const enriched = (lessonData as any).enriched_content || {};
  const workedExamples = (lessonData as any).worked_examples || enriched.worked_examples || [];
  const pitfalls = (lessonData as any).common_pitfalls || enriched.common_pitfalls || [];
  const realWorld = (lessonData as any).real_world_examples || enriched.real_world_examples || [];
  const practiceTasks = (lessonData as any).practice_tasks || enriched.practice_tasks || [];
  const caseStudy = enriched.industry_case_study;
  const quizBooster = (lessonData as any).additional_quiz_questions || enriched.additional_quiz_questions || [];
  const faqList = (lessonData as any).faq || enriched.faq || [];
  const keyTakeaways = (lessonData as any).key_takeaways || enriched.key_takeaways || [];

  const [activeSection, setActiveSection] = useState<string>("foundations");
  const [protocolStep, setProtocolStep] = useState<"repr" | "str" | "operators">("repr");
  const [matrixMode, setMatrixMode] = useState<"cards" | "table">("cards");
  const [copiedSnippet, setCopiedSnippet] = useState<string | null>(null);
  const [isNavHidden, setIsNavHidden] = useState<boolean>(false);

  const copyTimerRef = useRef<number | null>(null);
  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
    };
  }, []);

  useEffect(() => {
    const sections = [
      "foundations",
      "protocol-selector",
      "dunder-matrix",
      "examples",
      "pitfalls",
      "real-world",
      ...(caseStudy ? ["case-study"] : []),
      ...(practiceTasks.length ? ["practice-tasks"] : []),
      "key-takeaways",
      ...(quizBooster.length ? ["quiz-booster"] : []),
      "study-guide",
    ];

    const header = document.getElementById("navigation");
    const checkNavHidden = () => {
      if (header) {
        setIsNavHidden(header.getAttribute("data-nav-hidden") === "true");
      }
    };

    let observer: MutationObserver | null = null;
    if (header && typeof MutationObserver !== "undefined") {
      observer = new MutationObserver(() => checkNavHidden());
      observer.observe(header, { attributes: true, attributeFilter: ["data-nav-hidden"] });
    }

    let raf = 0;
    const handleScroll = () => {
      if (raf) return;
      raf = window.requestAnimationFrame(() => {
        raf = 0;
        checkNavHidden();
        const scrollPos = window.scrollY + 120;
        for (let i = sections.length - 1; i >= 0; i--) {
          const el = document.getElementById(sections[i]);
          if (el && el.offsetTop <= scrollPos) {
            setActiveSection(sections[i]);
            break;
          }
        }
      });
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => {
      if (raf) window.cancelAnimationFrame(raf);
      window.removeEventListener("scroll", handleScroll);
      observer?.disconnect();
    };
  }, [caseStudy, quizBooster.length, practiceTasks.length]);

  const handleCopy = (text: string, id: string) => {
    navigator.clipboard
      .writeText(text)
      .then(() => {
        setCopiedSnippet(id);
        if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
        copyTimerRef.current = window.setTimeout(() => {
          copyTimerRef.current = null;
          setCopiedSnippet(null);
        }, 2000);
      })
      .catch(() => {});
  };

  const scrollToSection = useCallback(
    (sectionId: string) => {
      const el = document.getElementById(sectionId);
      if (!el) return;
      const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const offset = isNavHidden ? 60 : 110;
      const y = el.getBoundingClientRect().top + window.scrollY - offset;
      window.scrollTo({ top: y, behavior: reduceMotion ? "auto" : "smooth" });
    },
    [isNavHidden],
  );

  const navScrollRef = useRef<HTMLDivElement | null>(null);

  const scrollNav = (direction: "left" | "right") => {
    if (navScrollRef.current) {
      const scrollAmount = direction === "left" ? -240 : 240;
      navScrollRef.current.scrollBy({ left: scrollAmount, behavior: "smooth" });
    }
  };

  useEffect(() => {
    if (!activeSection) return;
    const activeBtn = document.getElementById(`nav-tab-${activeSection}`);
    if (activeBtn) {
      activeBtn.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "center" });
    }
  }, [activeSection]);

  const quickNavItems = [
    { id: "foundations", label: "Foundations" },
    { id: "protocol-selector", label: "repr vs str" },
    { id: "dunder-matrix", label: "Protocol Matrix" },
    { id: "examples", label: "Walkthroughs" },
    { id: "pitfalls", label: "Pitfalls" },
    { id: "real-world", label: "Real-World" },
    ...(caseStudy ? [{ id: "case-study", label: "Case Study" }] : []),
    ...(practiceTasks.length ? [{ id: "practice-tasks", label: "Tasks" }] : []),
    { id: "key-takeaways", label: "Takeaways" },
    ...(quizBooster.length ? [{ id: "quiz-booster", label: "Self-Check" }] : []),
    { id: "study-guide", label: "Guide" },
  ];

  const protocolSteps: Record<"repr" | "str" | "operators", { label: string; code: string; desc: string; cls: string }> = {
    repr: {
      label: "repr(obj) -> __repr__",
      code: 'def __repr__(self):\n    return f"Money({self.amount}, {self.currency!r})"',
      desc: "Written for developers: unambiguous, and ideally valid Python that could recreate the object. Implement this one first — str() falls back to it.",
      cls: "border-primary/60 bg-primary/15 text-primary",
    },
    str: {
      label: "str(obj) -> __str__ (or fallback)",
      code: 'def __str__(self):\n    return f"${self.amount:.2f} {self.currency}"',
      desc: "Written for end users: clean, human-readable text. If missing, Python silently reuses __repr__ for str() too.",
      cls: "border-cyan-500/60 bg-cyan-500/15 text-cyan-600 dark:text-cyan-300",
    },
    operators: {
      label: "a + b -> __add__ / NotImplemented",
      code: "def __add__(self, other):\n    if not isinstance(other, Vector2D):\n        return NotImplemented\n    return Vector2D(self.x + other.x, self.y + other.y)",
      desc: "Never raise TypeError for a mismatched operand — return the NotImplemented singleton so Python can try the other side's reflected method.",
      cls: "border-violet-500/60 bg-violet-500/15 text-violet-600 dark:text-violet-300",
    },
  };

  const dunderGroups = {
    representation: {
      label: "String representation",
      icon: Hash,
      color: "text-primary",
      items: [
        { sig: "__repr__(self)", desc: "Developer-facing, unambiguous. Used by REPL, debuggers, and containers displaying items (e.g. inside a list)." },
        { sig: "__str__(self)", desc: "User-facing, readable. Used by str() and print(); falls back to __repr__ if not defined." },
      ],
    },
    sizing: {
      label: "Sizing & truthiness",
      icon: GitBranch,
      color: "text-cyan-600 dark:text-cyan-400",
      items: [
        { sig: "__len__(self) -> int", desc: "Must return a non-negative integer. len() calls this directly; a negative value raises ValueError, a non-integer raises TypeError." },
        { sig: "__bool__(self) -> bool", desc: "Controls truthiness directly. If absent, Python falls back to __len__() == 0 meaning False." },
      ],
    },
    operators: {
      label: "Operator overloading",
      icon: Sliders,
      color: "text-violet-600 dark:text-violet-400",
      items: [
        { sig: "__add__(self, other)", desc: "Handles a + b. Return NotImplemented for incompatible types, never raise TypeError directly." },
        { sig: "__eq__(self, other)", desc: "Handles a == b. Same NotImplemented rule applies so Python can try the other operand's __eq__." },
      ],
    },
  } as const;

  return (
    <div className="space-y-12 sm:space-y-14">
      {/* HERO */}
      <header className="relative overflow-hidden rounded-3xl border border-primary/20 bg-gradient-to-b from-primary/10 via-card to-card p-6 sm:p-10 space-y-6 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="inline-flex items-center gap-2 rounded-full border border-primary/30 bg-primary/15 px-3.5 py-1 text-xs font-bold text-primary">
              <BookOpen size={13} />
              MODULE 09 · LESSON 06
            </div>
          </div>
        </div>

        <div className="space-y-2">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
            {lesson.title}
          </h1>
          <p className="text-sm sm:text-base text-muted-fg leading-relaxed">
            {lesson.summary ||
              "Hook your classes into Python's Data Model: implement __repr__ and __str__ correctly, size collections with __len__, and overload operators safely with NotImplemented."}
          </p>
        </div>

        <div className="pt-2 border-t border-border/50">
          <span className="text-2xs font-bold uppercase tracking-wider text-muted-fg/80 block mb-2">
            Core Learning Milestones:
          </span>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {[
              { label: "__repr__ vs __str__", sub: "Developer vs user-facing" },
              { label: "__len__ Contract", sub: "Non-negative int, or error" },
              { label: "Operator Overloading", sub: "__add__, __eq__, and friends" },
              { label: "NotImplemented", sub: "Never raise TypeError directly" },
            ].map((milestone, idx) => (
              <div
                key={idx}
                className="rounded-xl border border-border/70 bg-bg-subtle/40 p-2.5 space-y-0.5"
              >
                <div className="text-xs font-bold text-foreground flex items-center gap-1.5">
                  <Check size={13} className="text-primary shrink-0" />
                  <span>{milestone.label}</span>
                </div>
                <div className="text-2xs text-muted-fg pl-4">{milestone.sub}</div>
              </div>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 pt-1">
          <div className="rounded-xl border border-border/80 bg-card/90 p-4 shadow-xs">
            <div className="flex items-center gap-2 text-primary text-xs font-semibold uppercase tracking-wider">
              <Clock size={14} /> Estimated Time
            </div>
            <div className="mt-1.5 text-xl font-bold text-foreground tabular-nums">
              {lesson.minutes} Minutes
            </div>
            <div className="text-xs text-muted-fg mt-0.5">Comprehensive deep dive</div>
          </div>
          <div className="rounded-xl border border-border/80 bg-card/90 p-4 shadow-xs">
            <div className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400 text-xs font-semibold uppercase tracking-wider">
              <CheckCircle2 size={14} /> Difficulty Level
            </div>
            <div className="mt-1.5 text-xl font-bold text-foreground">Advanced</div>
            <div className="text-xs text-muted-fg mt-0.5">Builds on Inheritance</div>
          </div>
          <div className="rounded-xl border border-border/80 bg-card/90 p-4 shadow-xs">
            <div className="flex items-center gap-2 text-amber-600 dark:text-amber-400 text-xs font-semibold uppercase tracking-wider">
              <Zap size={14} /> Knowledge Check
            </div>
            <div className="mt-1.5 text-xl font-bold text-foreground tabular-nums">
              {lesson.quizCount} Questions
            </div>
            <div className="text-xs text-muted-fg mt-0.5">
              +{lesson.quizCount * 2 + 5} XP Potential
            </div>
          </div>
        </div>
      </header>

      {/* STICKY SUB-NAV */}
      <nav
        aria-label="Lesson Sections Navigation"
        className={`sticky z-30 py-2 pointer-events-none transition-[top] duration-300 ${
          isNavHidden ? "top-0" : "top-14"
        }`}
      >
        <div className="relative flex items-center group pointer-events-auto">
          <button
            type="button"
            aria-label="Scroll navigation left"
            onClick={() => scrollNav("left")}
            className="hidden sm:flex absolute -left-2 z-10 h-7 w-7 items-center justify-center rounded-full border border-border/80 bg-card/90 text-muted-fg shadow-xs backdrop-blur-md hover:bg-bg-subtle hover:text-foreground cursor-pointer transition-all"
          >
            <ChevronLeft size={14} />
          </button>

          <div
            ref={navScrollRef}
            role="tablist"
            aria-label="Lesson sections"
            className="w-full rounded-2xl border border-border/80 bg-card/90 dark:bg-card/80 backdrop-blur-md p-1.5 shadow-xs flex items-center justify-start gap-1.5 overflow-x-auto [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden scroll-smooth"
          >
            {quickNavItems.map((item) => {
              const isActive = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  id={`nav-tab-${item.id}`}
                  aria-controls={item.id}
                  aria-selected={isActive}
                  onClick={() => {
                    setActiveSection(item.id);
                    scrollToSection(item.id);
                  }}
                  className={`shrink-0 px-3 py-1.5 rounded-xl text-xs font-medium transition-all cursor-pointer whitespace-nowrap border ${focusRing} ${
                    isActive
                      ? "bg-primary text-primary-fg border-primary shadow-xs font-semibold"
                      : "border-border/60 bg-bg-subtle/50 text-muted-fg hover:text-foreground hover:bg-bg-subtle hover:border-border"
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            aria-label="Scroll navigation right"
            onClick={() => scrollNav("right")}
            className="hidden sm:flex absolute -right-2 z-10 h-7 w-7 items-center justify-center rounded-full border border-border/80 bg-card/90 text-muted-fg shadow-xs backdrop-blur-md hover:bg-bg-subtle hover:text-foreground cursor-pointer transition-all"
          >
            <ChevronRight size={14} />
          </button>
        </div>
      </nav>

      {/* 01 / FOUNDATIONS */}
      <section id="foundations" className="space-y-6 scroll-mt-28">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-primary">
          <Compass size={14} />
          <span>01 / Foundations</span>
        </div>

        <div className="space-y-3">
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
            Python&apos;s Data Model: A Secret Handshake With Built-ins
          </h2>
          <div className="text-sm sm:text-base text-foreground/85 leading-relaxed space-y-3">
            <p>
              You never call {renderCodePills("`.size()`")} or {renderCodePills("`.toString()`")} on a Python object. Instead, {renderCodePills("`len(obj)`")}, {renderCodePills("`str(obj)`")} and {renderCodePills("`obj + other`")} all silently dispatch to double-underscore &quot;dunder&quot; methods defined on the class: {renderCodePills("`type(obj).__len__(obj)`")}, {renderCodePills("`type(obj).__str__(obj)`")}, {renderCodePills("`type(obj).__add__(obj, other)`")}.
            </p>
            <p>
              Implement these protocols correctly and your custom class behaves indistinguishably from a built-in {renderCodePills("`list`")}, {renderCodePills("`dict`")}, or {renderCodePills("`int`")}.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-2">
              <div className="rounded-2xl border border-bad/25 bg-bad/[0.03] p-4 sm:p-5 space-y-2">
                <span className="text-xs font-bold text-bad flex items-center gap-1.5">
                  <XCircle size={14} /> Raising TypeError from __eq__
                </span>
                <div className="rounded-lg border border-border/80 bg-card p-3 font-mono text-xs text-foreground/85">
                  {"def __eq__(self, other):"}
                  <br />
                  {"    raise TypeError(...)  # crashes on 'x == 5'"}
                </div>
              </div>
              <div className="rounded-2xl border border-good/25 bg-good/[0.03] p-4 sm:p-5 space-y-2">
                <span className="text-xs font-bold text-good flex items-center gap-1.5">
                  <CheckCircle2 size={14} /> Returning NotImplemented
                </span>
                <div className="rounded-lg border border-border/80 bg-card p-3 font-mono text-xs text-foreground/85">
                  {"def __eq__(self, other):"}
                  <br />
                  {"    if not isinstance(other, Vector2D):"}
                  <br />
                  {"        return NotImplemented"}
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-primary/20 bg-primary/5 p-5 sm:p-6 space-y-2">
          <div className="flex items-center gap-2 text-primary font-bold text-sm">
            <Zap size={16} /> Think of it like this:
          </div>
          <p className="text-sm text-foreground/90 leading-relaxed">
            Dunder methods are like <strong>standardized electrical outlets</strong> — Python&apos;s built-in functions are the appliances, and every object that implements the right &quot;plug shape&quot; ({renderCodePills("`__len__`")}, {renderCodePills("`__add__`")}) just works, no matter who built it.
          </p>
        </div>

        <div className="rounded-3xl border border-border/80 bg-card p-6 sm:p-8 space-y-6 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
            <div className="space-y-1">
              <span className="text-xs font-bold uppercase tracking-wider text-primary">
                Full Contract in Action
              </span>
              <h3 className="text-lg sm:text-xl font-bold text-foreground">
                {workedExamples[0]?.title
                  ? parseTierHeading(workedExamples[0].title).cleanTitle
                  : "Hooking into Python Protocols"}
              </h3>
            </div>
          </div>
          <p className="text-sm text-muted-fg leading-relaxed">
            Run the snippet below to see how {renderCodePills("`str()`")}, {renderCodePills("`repr()`")}, and list display each call a different dunder method:
          </p>
          <CodeCard
            code={workedExamples[0]?.solution ||
              `class Money:\n    def __init__(self, amount, currency="USD"):\n        self.amount = round(float(amount), 2)\n        self.currency = currency\n\n    def __repr__(self):\n        return f"Money({self.amount}, '{self.currency}')"\n\n    def __str__(self):\n        return f"\${self.amount:.2f} {self.currency}"\n\nm = Money(49.95)\nprint("str(m):", str(m))\nprint("repr(m):", repr(m))\nprint("Interactive REPL output:", [m])`}
            caption="dunder_protocols.py — Press 'Run Code' to execute in your browser"
            runnable={true}
            expectedOutput={workedExamples[0]?.output}
          />
        </div>

        <div className="rounded-2xl border border-primary/20 bg-gradient-to-b from-primary/5 to-transparent p-5 sm:p-6 space-y-4 shadow-xs">
          <div className="flex items-center gap-2 text-primary font-bold text-sm tracking-wide uppercase">
            <Zap size={16} /> Dunder Methods Glossary: Core Concepts
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 pt-1">
            <div className="rounded-xl border border-border bg-card p-4 space-y-1.5 shadow-xs hover:border-primary/40 transition-all">
              <div className="flex items-center justify-between">
                <span className="font-bold text-sm text-foreground font-mono text-cyan-500 dark:text-cyan-400">__repr__</span>
                <Badge tone="primary" className="text-3xs">Developer</Badge>
              </div>
              <p className="text-sm text-foreground/85 leading-relaxed">
                Unambiguous debug representation; always implement this first since str() falls back to it.
              </p>
            </div>
            <div className="rounded-xl border border-border bg-card p-4 space-y-1.5 shadow-xs hover:border-amber-500/40 transition-all">
              <div className="flex items-center justify-between">
                <span className="font-bold text-sm text-foreground font-mono text-amber-500 dark:text-amber-400">__str__</span>
                <Badge tone="warn" className="text-3xs">End-user</Badge>
              </div>
              <p className="text-sm text-foreground/85 leading-relaxed">
                Clean, readable text for print() and str() — the polished face of your object.
              </p>
            </div>
            <div className="rounded-xl border border-border bg-card p-4 space-y-1.5 shadow-xs hover:border-violet-500/40 transition-all">
              <div className="flex items-center justify-between">
                <span className="font-bold text-sm text-foreground font-mono text-violet-500 dark:text-violet-400">__len__</span>
                <Badge tone="neutral" className="text-3xs">Sizing</Badge>
              </div>
              <p className="text-sm text-foreground/85 leading-relaxed">
                Must return a non-negative int; also powers automatic truthiness via len(obj) == 0.
              </p>
            </div>
            <div className="rounded-xl border border-border bg-card p-4 space-y-1.5 shadow-xs hover:border-emerald-500/40 transition-all">
              <div className="flex items-center justify-between">
                <span className="font-bold text-sm text-foreground font-mono text-emerald-500 dark:text-emerald-400">NotImplemented</span>
                <Badge tone="good" className="text-3xs">Singleton</Badge>
              </div>
              <p className="text-sm text-foreground/85 leading-relaxed">
                The safe return value from a binary operator method when the other operand&apos;s type is unsupported.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 02 / PROTOCOL SELECTOR */}
      <section id="protocol-selector" className="space-y-6 scroll-mt-28">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-primary">
          <Sliders size={14} />
          <span>02 / Protocol Dispatch Explorer</span>
        </div>

        <div className="rounded-3xl border border-border bg-card p-6 sm:p-8 space-y-6 shadow-xs">
          <div className="space-y-2">
            <h3 className="text-xl font-bold text-foreground">
              See What Each Built-in Actually Calls
            </h3>
            <p className="text-sm text-muted-fg">
              Click through repr, str, and operator dispatch to see the exact method Python invokes:
            </p>
          </div>

          <div
            role="group"
            aria-label="Protocol: select one to inspect"
            className="rounded-2xl border border-border bg-bg-subtle/80 p-4 sm:p-6 flex flex-wrap items-center justify-center gap-2 sm:gap-3 text-xs sm:text-sm font-mono"
          >
            {(["repr", "str", "operators"] as const).map((step) => (
              <button
                key={step}
                type="button"
                aria-pressed={protocolStep === step}
                onClick={() => setProtocolStep(step)}
                className={`px-3 py-1.5 rounded-xl transition-all cursor-pointer border ${focusRing} ${
                  protocolStep === step
                    ? "bg-primary text-primary-fg ring-4 ring-primary/20 scale-105 shadow-md font-bold border-primary"
                    : "bg-card text-primary hover:bg-card/80 border-border"
                }`}
              >
                {protocolSteps[step].label}
              </button>
            ))}
          </div>

          <div className={`rounded-2xl border p-4 sm:p-5 space-y-3 ${protocolSteps[protocolStep].cls}`}>
            <div className="flex items-center gap-2 font-mono text-sm font-bold">
              <Terminal size={14} />
              <span>{protocolSteps[protocolStep].label}</span>
            </div>
            <div className="rounded-xl border border-border/80 bg-card p-3 font-mono text-xs text-foreground/85 whitespace-pre-wrap">
              {protocolSteps[protocolStep].code}
            </div>
            <p className="text-xs sm:text-sm leading-relaxed text-foreground/90">{protocolSteps[protocolStep].desc}</p>
          </div>
        </div>
      </section>

      {/* 03 / DUNDER PROTOCOL MATRIX */}
      <section id="dunder-matrix" className="space-y-6 scroll-mt-28">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-primary">
            <GitBranch size={14} />
            <span>03 / Dunder Protocol Reference</span>
          </div>
          <div className="flex items-center gap-1.5 bg-bg-subtle/80 p-1 rounded-xl border border-border text-xs">
            <button
              type="button"
              aria-pressed={matrixMode === "cards"}
              onClick={() => setMatrixMode("cards")}
              className={`px-3 py-1.5 rounded-lg font-semibold transition-all cursor-pointer border ${focusRing} ${
                matrixMode === "cards"
                  ? "bg-primary text-primary-fg border-transparent shadow-xs font-bold"
                  : "border-border bg-card text-muted-fg shadow-xs hover:text-foreground"
              }`}
            >
              By Category
            </button>
            <button
              type="button"
              aria-pressed={matrixMode === "table"}
              onClick={() => setMatrixMode("table")}
              className={`px-3 py-1.5 rounded-lg font-semibold transition-all cursor-pointer border ${focusRing} ${
                matrixMode === "table"
                  ? "bg-primary text-primary-fg border-transparent shadow-xs font-bold"
                  : "border-border bg-card text-muted-fg shadow-xs hover:text-foreground"
              }`}
            >
              Full Table
            </button>
          </div>
        </div>

        <div className="space-y-3">
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
            Representation, Sizing, and Operator Protocols
          </h2>
          <p className="text-sm sm:text-base text-muted-fg leading-relaxed">
            These three families cover nearly every dunder method you&apos;ll write in application code.
          </p>
        </div>

        {matrixMode === "cards" ? (
          <div className="rounded-2xl border border-border bg-card p-6 sm:p-8 space-y-6 shadow-xs">
            {(Object.keys(dunderGroups) as Array<keyof typeof dunderGroups>).map((key) => {
              const group = dunderGroups[key];
              const Icon = group.icon;
              return (
                <div key={key} className="space-y-3">
                  <h4 className={`flex items-center gap-1.5 font-mono text-sm font-bold ${group.color}`}>
                    <Icon size={14} />
                    {group.label}
                  </h4>
                  {group.items.map((item, idx) => (
                    <div key={idx} className="rounded-2xl border border-border bg-bg-subtle/40 p-4 sm:p-5 space-y-1.5">
                      <code className={`font-mono text-sm font-bold whitespace-pre-wrap ${group.color}`}>
                        {item.sig}
                      </code>
                      <p className="text-sm text-foreground/85 leading-relaxed">{item.desc}</p>
                    </div>
                  ))}
                </div>
              );
            })}
          </div>
        ) : (
          <div className="relative rounded-2xl border border-border bg-card shadow-xs overflow-hidden">
            <div className="border-b border-border bg-bg-subtle/40 px-5 sm:px-6 py-4">
              <h3 className="font-bold text-foreground text-base">Complete Dunder Method Reference</h3>
              <p className="text-xs sm:text-sm text-muted-fg">Every protocol across all three categories</p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead>
                  <tr className="border-b border-border bg-bg-subtle/60 text-muted-fg text-xs uppercase font-mono">
                    <th className="p-4">Category</th>
                    <th className="p-4">Method</th>
                    <th className="p-4">Notes</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {(Object.keys(dunderGroups) as Array<keyof typeof dunderGroups>).flatMap((key) =>
                    dunderGroups[key].items.map((item, idx) => (
                      <tr key={`${key}-${idx}`} className="hover:bg-bg-subtle/30">
                        <td className="p-4 text-muted-fg">{idx === 0 ? dunderGroups[key].label : ""}</td>
                        <td className={`p-4 font-mono font-bold whitespace-pre-wrap ${dunderGroups[key].color}`}>{item.sig}</td>
                        <td className="p-4 text-muted-fg">{item.desc}</td>
                      </tr>
                    )),
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>

      {/* 04 / WORKED EXAMPLES */}
      <section id="examples" className="space-y-6 scroll-mt-28">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-primary">
          <BookOpen size={14} />
          <span>04 / Hands-on Examples</span>
        </div>

        <div className="space-y-3">
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
            Worked Hands-on Walkthroughs
          </h2>
          <p className="text-sm sm:text-base text-muted-fg leading-relaxed">
            Progress step-by-step from basic string protocols through fallback behavior to full operator overloading:
          </p>
        </div>

        <div className="space-y-8">
          {workedExamples.map((ex: any, idx: number) => {
            const parsed = parseTierHeading(ex.title);
            const meta = [
              { label: "Walkthrough 01", sub: "Foundation", tag: "Representation" },
              { label: "Walkthrough 02", sub: "Building Up", tag: "Fallback" },
              { label: "Walkthrough 03", sub: "Mastery", tag: "Operators" },
            ][idx] || { label: `Walkthrough 0${idx + 1}`, sub: "Practice", tag: "Practice" };

            return (
              <div key={idx} className="rounded-3xl border border-border/80 bg-card p-6 sm:p-8 space-y-6 shadow-xs">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-primary/10 text-primary border border-primary/25">
                        {meta.label} · {meta.sub}
                      </span>
                      {parsed.tier ? (
                        <span className={parsed.tier.className}>{parsed.tier.label}</span>
                      ) : null}
                    </div>
                    <h3 className="text-lg sm:text-xl font-bold text-foreground">{parsed.cleanTitle}</h3>
                  </div>
                  <Badge tone="neutral" className="text-xs font-mono">{meta.tag}</Badge>
                </div>

                {ex.problem ? (
                  <div className="rounded-2xl border border-border bg-bg-subtle/50 p-4 sm:p-5 space-y-2">
                    <span className="text-xs font-bold uppercase tracking-wider text-muted-fg flex items-center gap-1.5">
                      <HelpCircle size={14} className="text-primary" /> Problem Scenario
                    </span>
                    <p className="text-sm text-foreground/90 leading-relaxed">{ex.problem}</p>
                  </div>
                ) : null}

                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs text-muted-fg">
                    <span className="font-bold uppercase tracking-wider flex items-center gap-1.5">
                      <Code2 size={14} className="text-good" /> Executable Solution
                    </span>
                    <button
                      type="button"
                      aria-label="Copy code to clipboard"
                      aria-live="polite"
                      onClick={() => handleCopy(ex.solution || ex.code, `ex-${idx}`)}
                      className={`inline-flex items-center gap-1 rounded-md border border-border bg-card px-2 py-1 text-2xs font-medium hover:bg-bg-subtle transition-colors ${focusRing}`}
                    >
                      {copiedSnippet === `ex-${idx}` ? (
                        <>
                          <Check size={12} className="text-good" />
                          <span>Copied!</span>
                        </>
                      ) : (
                        <>
                          <Copy size={12} />
                          <span>Copy code</span>
                        </>
                      )}
                    </button>
                  </div>
                  <CodeCard code={ex.solution || ex.code} caption={parsed.cleanTitle} runnable={true} expectedOutput={ex.output} />
                </div>

                {ex.explanation ? (
                  <div className="rounded-2xl border border-border bg-card p-5 space-y-3">
                    <span className="text-xs font-bold uppercase tracking-wider text-muted-fg flex items-center gap-1.5">
                      <Zap size={14} className="text-primary" /> Step-by-Step Explanation
                    </span>
                    <div className="text-sm text-foreground/90 leading-relaxed space-y-3">
                      {ex.explanation.split("\n\n").map((para: string, pIdx: number) => (
                        <p key={pIdx}>{renderCodePills(para)}</p>
                      ))}
                    </div>
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      </section>

      {/* 05 / PITFALLS */}
      <section id="pitfalls" className="space-y-6 scroll-mt-28">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-primary">
          <Bug size={14} />
          <span>05 / Traps to Avoid</span>
        </div>

        <div className="space-y-3">
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
            Common Traps &amp; How to Avoid Them
          </h2>
          <p className="text-sm sm:text-base text-muted-fg leading-relaxed">
            Study the mistakes and clean fixes below before writing your own dunder methods:
          </p>
        </div>

        <div className="space-y-6">
          {pitfalls.map((pit: any, idx: number) => {
            const parsed = parseTierHeading(pit.name);
            return (
              <div key={idx} className="rounded-3xl border border-border/80 bg-card p-6 sm:p-8 space-y-6 shadow-xs">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
                  <div className="flex items-center gap-2">
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-bad/10 text-bad text-xs font-bold font-mono">!</span>
                    <span className="text-sm sm:text-base font-bold text-foreground">
                      Trap {idx + 1}: {parsed.cleanTitle}
                    </span>
                  </div>
                  {parsed.tier ? <span className={parsed.tier.className}>{parsed.tier.label}</span> : null}
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  <div className="rounded-2xl border border-bad/25 bg-bad/[0.03] p-4 sm:p-5 space-y-3">
                    <div className="flex items-center justify-between text-bad text-xs font-bold uppercase tracking-wider">
                      <span className="flex items-center gap-1.5"><XCircle size={14} /> The Bug (Avoid)</span>
                      <span className="text-2xs font-mono">Buggy Code</span>
                    </div>
                    <div className="rounded-xl border border-bad/20 bg-card p-3 font-mono text-xs text-bad leading-relaxed overflow-x-auto min-h-[52px]">
                      <code className="whitespace-pre-wrap break-words">{pit.buggy_code}</code>
                    </div>
                    {pit.error_behavior ? (
                      <div className="space-y-1">
                        <span className="text-2xs font-bold uppercase tracking-wider text-muted-fg">What Happens:</span>
                        <div className="rounded-lg border border-border/80 bg-bg-subtle/60 px-3 py-2 font-mono text-xs text-foreground/85 leading-relaxed overflow-x-auto">
                          <span className="break-words">{renderCodePills(pit.error_behavior)}</span>
                        </div>
                      </div>
                    ) : null}
                  </div>

                  <div className="rounded-2xl border border-good/25 bg-good/[0.03] p-4 sm:p-5 space-y-3">
                    <div className="flex items-center justify-between text-good text-xs font-bold uppercase tracking-wider">
                      <span className="flex items-center gap-1.5"><CheckCircle2 size={14} /> The Clean Fix</span>
                      <span className="text-2xs font-mono">Corrected Code</span>
                    </div>
                    <div className="rounded-xl border border-good/20 bg-card p-3 font-mono text-xs text-good leading-relaxed overflow-x-auto min-h-[52px]">
                      <code className="whitespace-pre-wrap break-words">{pit.how_to_fix}</code>
                    </div>
                    <div className="space-y-1">
                      <span className="text-2xs font-bold uppercase tracking-wider text-muted-fg">Recommended Practice:</span>
                      <div className="rounded-lg border border-border/80 bg-bg-subtle/60 px-3 py-2 text-xs text-foreground/85 leading-relaxed">
                        <span>Verify identifiers, avoid mutable defaults, and always bound loops that acquire resources.</span>
                      </div>
                    </div>
                  </div>
                </div>

                {pit.why_it_happens ? (
                  <div className="rounded-2xl border border-border bg-bg-subtle/40 p-4 sm:p-5 space-y-1.5">
                    <span className="text-xs font-bold uppercase tracking-wider text-primary flex items-center gap-1.5">
                      <Zap size={13} /> Why It Happens
                    </span>
                    <p className="text-xs sm:text-sm text-foreground/90 leading-relaxed">{renderCodePills(pit.why_it_happens)}</p>
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      </section>

      {/* 06 / REAL-WORLD */}
      <section id="real-world" className="space-y-6 scroll-mt-28">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-primary">
          <Server size={14} />
          <span>06 / Real-World Systems</span>
        </div>

        <div className="space-y-3">
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
            Real-World Systems in Action
          </h2>
          <p className="text-sm sm:text-base text-muted-fg leading-relaxed">
            See how scripts, cloud microservices, and tensor libraries all lean on Python&apos;s Data Model:
          </p>
        </div>

        <div className="space-y-8">
          {realWorld.map((rw: any, idx: number) => {
            const parsed = parseTierHeading(rw.title);
            const cleanTitle = parsed.cleanTitle || rw.title;
            return (
              <div key={idx} className="rounded-3xl border border-border/80 bg-card p-6 sm:p-8 space-y-6 shadow-xs">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge tone="primary" className="text-3xs font-mono tracking-wider uppercase">{rw.industry}</Badge>
                      {parsed.tier ? <span className={parsed.tier.className}>{parsed.tier.label}</span> : null}
                    </div>
                    <h3 className="text-lg sm:text-xl font-bold text-foreground">{cleanTitle}</h3>
                  </div>
                  <Badge tone="neutral" className="text-xs font-mono">SYSTEM #{idx + 1}</Badge>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="rounded-2xl border border-border bg-bg-subtle/50 p-4 sm:p-5 space-y-2">
                    <span className="text-xs font-bold uppercase tracking-wider text-muted-fg flex items-center gap-1.5">
                      <Globe size={14} className="text-primary" /> Organization Context
                    </span>
                    <p className="text-xs sm:text-sm text-foreground/90 leading-relaxed">{rw.company_context}</p>
                  </div>
                  <div className="rounded-2xl border border-primary/25 bg-primary/5 p-4 sm:p-5 space-y-2">
                    <span className="text-xs font-bold uppercase tracking-wider text-primary flex items-center gap-1.5">
                      <Zap size={14} /> Why This Pattern Works Here
                    </span>
                    <p className="text-xs sm:text-sm text-foreground/90 leading-relaxed">{rw.explanation}</p>
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs text-muted-fg">
                    <span className="font-bold uppercase tracking-wider flex items-center gap-1.5">
                      <Code2 size={14} className="text-good" /> Production Code Wrapper
                    </span>
                    <button
                      type="button"
                      aria-label="Copy code to clipboard"
                      aria-live="polite"
                      onClick={() => handleCopy(rw.code, `rw-${idx}`)}
                      className={`inline-flex items-center gap-1 rounded-md border border-border bg-card px-2 py-1 text-2xs font-medium hover:bg-bg-subtle transition-colors ${focusRing}`}
                    >
                      {copiedSnippet === `rw-${idx}` ? (
                        <>
                          <Check size={12} className="text-good" />
                          <span>Copied!</span>
                        </>
                      ) : (
                        <>
                          <Copy size={12} />
                          <span>Copy code</span>
                        </>
                      )}
                    </button>
                  </div>
                  <CodeCard code={rw.code} caption={cleanTitle} runnable={true} expectedOutput={rw.output} />
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 07 / CASE STUDY (optional) */}
      {caseStudy ? (
        <section id="case-study" className="rounded-3xl border border-border/80 bg-card p-6 sm:p-10 space-y-6 shadow-xs scroll-mt-28">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-2xl bg-primary/10 flex items-center justify-center text-primary font-bold text-lg">
                {(caseStudy.company || "?").charAt(0)}
              </div>
              <div>
                <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
                  Industry Case Study: {caseStudy.company}
                </h2>
              </div>
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="rounded-2xl border border-border bg-bg-subtle/50 p-5 space-y-2">
              <span className="text-xs font-bold uppercase tracking-wider text-muted-fg">Operational Scale</span>
              <p className="text-xs sm:text-sm text-foreground/90 leading-relaxed font-medium">{caseStudy.scale}</p>
            </div>
            <div className="rounded-2xl border border-border bg-bg-subtle/50 p-5 space-y-2">
              <span className="text-xs font-bold uppercase tracking-wider text-muted-fg">How They Use It</span>
              <p className="text-xs sm:text-sm text-foreground/90 leading-relaxed">{caseStudy.how_they_use_it}</p>
            </div>
          </div>
        </section>
      ) : null}

      {/* 08 / PRACTICE TASKS (optional) */}
      {practiceTasks.length > 0 ? (
        <section id="practice-tasks" className="space-y-6 scroll-mt-28">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-primary">
            <Terminal size={14} />
            <span>Practice Tasks</span>
          </div>
          <div className="space-y-8">
            {practiceTasks.map((task: any, idx: number) => (
              <div key={idx} className="rounded-3xl border border-border/80 bg-card p-6 sm:p-8 space-y-6 shadow-xs">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
                  <h3 className="text-lg sm:text-xl font-bold text-foreground">{task.title}</h3>
                  <Badge tone="primary" className="text-xs font-mono">CHALLENGE #{idx + 1}</Badge>
                </div>
                <p className="text-sm text-foreground/90 leading-relaxed">{task.description}</p>
                <CodeCard code={task.starterCode} caption={`${(task.title || "task").toLowerCase().replace(/[^a-z0-9]+/g, "_")}.py`} runnable={true} />
              </div>
            ))}
          </div>
        </section>
      ) : null}

      {/* 09 / KEY TAKEAWAYS */}
      <section id="key-takeaways" className="space-y-6 scroll-mt-28">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-primary">
          <CheckCircle2 size={14} />
          <span>Key Takeaways</span>
        </div>
        <div className="space-y-3">
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
            Key Points &amp; Concept Review
          </h2>
        </div>
        <div className="rounded-3xl border border-primary/20 bg-primary/5 p-6 sm:p-8 space-y-4 shadow-xs">
          <ul className="grid grid-cols-1 md:grid-cols-2 gap-3.5 text-sm">
            {keyTakeaways.map((point: string, pIdx: number) => (
              <li key={pIdx} className="flex items-start gap-2.5 rounded-xl border border-border bg-card p-3.5 shadow-2xs">
                <CheckCircle2 size={16} className="text-primary shrink-0 mt-0.5" />
                <span className="text-foreground/90 leading-relaxed font-medium">{renderCodePills(point)}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* 10 / QUIZ BOOSTER (optional) */}
      {quizBooster.length > 0 ? (
        <section id="quiz-booster" className="space-y-6 scroll-mt-28">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-primary">
            <HelpCircle size={14} />
            <span>Interactive Knowledge Check</span>
          </div>
        </section>
      ) : null}

      {/* 11 / STUDY GUIDE & REFERENCES HUB */}
      <section id="study-guide" className="space-y-6 pt-8 border-t border-border/80 scroll-mt-28">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-primary">
              <Compass size={14} />
              <span>Study Guide &amp; References</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
              Frequently Asked Questions &amp; Reference Hub
            </h2>
          </div>
          <Badge tone="primary" className="text-xs font-mono">FAQ &amp; References</Badge>
        </div>

        <div className="rounded-3xl border border-sky-500/30 bg-gradient-to-r from-sky-500/10 via-card to-card p-6 sm:p-7 shadow-xs space-y-3">
          <div className="flex items-center gap-2.5 text-sky-600 dark:text-sky-400 font-bold text-sm sm:text-base">
            <Lightbulb size={20} className="text-sky-500 shrink-0" />
            <span>Growth Mindset: The Data Model Rewards Pattern Recognition</span>
          </div>
          <p className="text-sm sm:text-base text-foreground/90 leading-relaxed">
            Once {renderCodePills("`__repr__`")} vs {renderCodePills("`__str__`")} clicks, every other dunder method — {renderCodePills("`__add__`")}, {renderCodePills("`__eq__`")}, {renderCodePills("`__getitem__`")} — follows the exact same &quot;the operator dispatches to a method&quot; pattern. <strong>You&apos;re not memorizing dozens of rules, just one idea applied dozens of times.</strong>
          </p>
        </div>

        {faqList.length > 0 ? (
          <div className="space-y-4">
            <div className="flex items-center gap-2 font-bold text-foreground text-sm sm:text-base border-b border-border pb-3">
              <HelpCircle size={16} className="text-primary" />
              <span>Frequently Asked Questions &amp; Expert Insights</span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {faqList.map((item: any, fIdx: number) => (
                <div key={fIdx} className="rounded-2xl border border-border/80 bg-card p-5 sm:p-6 space-y-3 shadow-xs hover:border-primary/40 transition-all flex flex-col justify-between">
                  <div className="flex items-start gap-3">
                    <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary border border-primary/25 mt-0.5">
                      <HelpCircle size={15} />
                    </div>
                    <span className="text-xs sm:text-sm font-bold text-foreground leading-snug">{item.question}</span>
                  </div>
                  <p className="text-xs sm:text-sm text-muted-fg leading-relaxed pl-10">{renderCodePills(item.answer)}</p>
                </div>
              ))}
            </div>
          </div>
        ) : null}

        <div className="rounded-3xl border border-border/80 bg-card p-6 sm:p-7 space-y-4 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
            <div className="flex items-center gap-2 font-bold text-foreground text-sm sm:text-base">
              <Search size={16} className="text-primary" />
              <span>What Else You Can Search For &amp; Explore</span>
            </div>
            <span className="text-xs text-muted-fg font-mono">Curated Deep-Dive Searches</span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {[
              { query: "Python __repr__ vs __str__ difference explained", desc: "See exactly when each string protocol is invoked." },
              { query: "Python __len__ truthiness fallback bool", desc: "Understand how len() interacts with truth value testing." },
              { query: "Python operator overloading __add__ __eq__ tutorial", desc: "Learn to implement arithmetic and comparison protocols." },
              { query: "Python NotImplemented vs raise TypeError", desc: "See why returning NotImplemented is the correct pattern." },
              { query: "Python __getitem__ __setitem__ __contains__ container protocol", desc: "Learn to emulate sequences and mappings." },
              { query: "Python dataclass auto generated __init__ __repr__ __eq__", desc: "Compare hand-written dunders against @dataclass." },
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
                  <p className="text-xs text-muted-fg leading-relaxed">{item.desc}</p>
                </div>
                <div className="flex items-center gap-1 text-2xs font-semibold text-primary/80 group-hover:text-primary pt-1">
                  <span>Search on Google</span>
                  <ExternalLink size={11} className="transition-transform group-hover:translate-x-0.5" />
                </div>
              </a>
            ))}
          </div>
        </div>

        <div className="rounded-3xl border border-border/80 bg-card p-6 sm:p-7 space-y-4 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
            <div className="flex items-center gap-2 font-bold text-foreground text-sm sm:text-base">
              <BookOpen size={16} className="text-primary" />
              <span>Related Built-in References Right Here</span>
            </div>
            <span className="text-xs text-muted-fg font-mono">PyLabs Library Docs</span>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <span className="text-xs font-bold uppercase tracking-wider text-muted-fg">Official External Guides:</span>
            <a
              href="https://docs.python.org/3/reference/datamodel.html#special-method-names"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-xs text-primary hover:underline font-medium"
            >
              <span>Python Docs — Data Model: Special Method Names</span>
              <ExternalLink size={12} />
            </a>
            <span className="text-muted-fg/40 text-xs">·</span>
            <a
              href="https://docs.python.org/3/library/functions.html#repr"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-xs text-primary hover:underline font-medium"
            >
              <span>Python Docs — repr()</span>
              <ExternalLink size={12} />
            </a>
          </div>
        </div>
      </section>

      {/* READY FOR ACTION */}
      <section className="rounded-3xl border border-primary/30 bg-gradient-to-b from-primary/10 via-card to-card p-6 sm:p-10 shadow-sm space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border/60 pb-6">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-primary">
              <Sparkles size={14} />
              <span>Ready for Action</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
              You&apos;ve Mastered Python&apos;s Data Model!
            </h2>
            <p className="text-sm text-muted-fg leading-relaxed">
              You understand string representation protocols, sizing, and safe operator overloading. Now lock in your knowledge with hands-on practice.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              const el =
                document.getElementById("practice-section") ||
                document.getElementById("exercise") ||
                document.getElementById("quiz") ||
                document.querySelector("aside");
              if (el) {
                el.scrollIntoView({ behavior: "smooth" });
              } else {
                window.scrollTo({ top: document.body.scrollHeight, behavior: "smooth" });
              }
            }}
            className={`shrink-0 inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-5 py-3 text-sm font-bold text-primary-fg shadow-sm hover:opacity-95 active:scale-[0.98] transition-all cursor-pointer ${focusRing}`}
          >
            <span>Start Practice &amp; Quiz</span>
            <ArrowRight size={16} />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="rounded-xl border border-border/70 bg-bg-subtle/40 p-3.5 space-y-1">
            <div className="flex items-center gap-1.5 text-xs font-bold text-foreground">
              <CheckCircle2 size={13} className="text-primary" />
              <span>Hands-on Code Challenge</span>
            </div>
            <p className="text-xs text-muted-fg">Implement __add__ and __repr__ on a custom Point class.</p>
          </div>
          <div className="rounded-xl border border-border/70 bg-bg-subtle/40 p-3.5 space-y-1">
            <div className="flex items-center gap-1.5 text-xs font-bold text-foreground">
              <Zap size={13} className="text-amber-500" />
              <span>+{lesson.quizCount * 2 + 10} XP Reward</span>
            </div>
            <p className="text-xs text-muted-fg">Earn experience points toward your developer rank as soon as you pass.</p>
          </div>
          <div className="rounded-xl border border-border/70 bg-bg-subtle/40 p-3.5 space-y-1">
            <div className="flex items-center gap-1.5 text-xs font-bold text-foreground">
              <Clock size={13} className="text-emerald-500" />
              <span>~3 Minutes to Complete</span>
            </div>
            <p className="text-xs text-muted-fg">Bite-sized knowledge check with instant explanations for every question.</p>
          </div>
        </div>
      </section>
    </div>
  );
}
