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
  ShieldCheck,
} from "lucide-react";
import { Badge } from "@/components/ui";
import { CodeCard } from "@/components/code";
import type { LessonSummary } from "@/lib/assessment-contract";
import lessonData from "../../../../content/lessons/type-annotations.json";
import { parseTierHeading } from "@/lib/level-tiers";

const focusRing =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-border";

function renderCodePills(text: string): React.ReactNode {
  const parts = text.split(/(`[^`]+`)/g);
  return parts.map((part, i) => {
    if (part.startsWith("`") && part.endsWith("`")) {
      const code = part.slice(1, -1);
      return (
        <code
          key={i}
          className="mx-0.5 inline-block rounded-md border border-border bg-muted px-1.5 py-0.5 font-mono text-xs font-semibold text-foreground shadow-2xs"
        >
          {code}
        </code>
      );
    }
    return <React.Fragment key={i}>{part}</React.Fragment>;
  });
}

export function TypeAnnotationsView({ lesson }: { lesson: LessonSummary }) {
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
  const [typingStep, setTypingStep] = useState<"metadata" | "reflection" | "protocol">("metadata");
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
      "protocol-tracer",
      "protocol-matrix",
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
    { id: "protocol-tracer", label: "Typing Tracer" },
    { id: "protocol-matrix", label: "Typing Reference" },
    { id: "examples", label: "Walkthroughs" },
    { id: "pitfalls", label: "Pitfalls" },
    { id: "real-world", label: "Real-World" },
    ...(caseStudy ? [{ id: "case-study", label: "Case Study" }] : []),
    ...(practiceTasks.length ? [{ id: "practice-tasks", label: "Tasks" }] : []),
    { id: "key-takeaways", label: "Takeaways" },
    ...(quizBooster.length ? [{ id: "quiz-booster", label: "Self-Check" }] : []),
    { id: "study-guide", label: "Guide" },
  ];

  const typingSteps: Record<"metadata" | "reflection" | "protocol", { label: string; code: string; desc: string; cls: string }> = {
    metadata: {
      label: "Non-Enforcing Metadata",
      code: "x: int = 10\nx = \"ten\"\nprint(x)  # 'ten' — no TypeError, CPython never checked",
      desc: "Type hints do not alter bytecode execution. CPython stores them and moves on; only static tools like mypy or pyright flag the mismatch before runtime.",
      cls: "border-primary-border bg-primary-subtle text-primary-text",
    },
    reflection: {
      label: "Runtime Reflection",
      code: "def greet(name: str) -> str:\n    return f\"Hi {name}\"\n\ngreet.__annotations__  # {'name': str, 'return': str}",
      desc: "Every annotated function or class carries a __annotations__ dict. Libraries like Pydantic and FastAPI read it to build validators and serializers automatically.",
      cls: "border-primary-border bg-primary-subtle text-primary-text",
    },
    protocol: {
      label: "Structural Typing (Protocol)",
      code: "@runtime_checkable\nclass Renderable(Protocol):\n    def render(self) -> str: ...\n\nisinstance(Button(), Renderable)  # True — no inheritance needed",
      desc: "A class satisfies a Protocol by matching its shape, not its ancestry. @runtime_checkable additionally enables isinstance() checks against that shape.",
      cls: "border-danger-border bg-danger-subtle text-danger-text",
    },
  };

  const protocolGroups = {
    syntax: {
      label: "Modern syntax (PEP 585/604)",
      icon: ShieldCheck,
      color: "text-primary-text",
      items: [
        { sig: "list[int], dict[str, int]", desc: "Built-in generics since Python 3.9 — no typing.List/typing.Dict import needed." },
        { sig: "int | str, str | None", desc: "Pipe union syntax since Python 3.10, replacing Union[...] and Optional[...]." },
      ],
    },
    reflection: {
      label: "Runtime reflection",
      icon: GitBranch,
      color: "text-primary-text",
      items: [
        { sig: "func.__annotations__", desc: "Dictionary of parameter/return annotations attached to the function object." },
        { sig: "inspect.get_annotations(obj)", desc: "Safely evaluates forward-reference and inherited annotation strings." },
      ],
    },
    constraints: {
      label: "Structural typing & constraints",
      icon: Sliders,
      color: "text-highlight-text",
      items: [
        { sig: "typing.Protocol + @runtime_checkable", desc: "Structural interfaces satisfied by shape, with optional isinstance() support." },
        { sig: "Literal[...] / Final / TypedDict", desc: "Constrain exact literal values, prevent reassignment, and define dict key/value contracts." },
      ],
    },
  } as const;

  return (
    <div className="space-y-12 sm:space-y-14">
      {/* HERO */}
      <header className="relative overflow-hidden rounded-3xl border border-primary-border bg-gradient-to-b from-primary-subtle via-card to-card p-6 sm:p-10 space-y-6 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="inline-flex items-center gap-2 rounded-full border border-primary-border bg-primary-subtle px-3.5 py-1 text-xs font-bold text-primary-text">
              <BookOpen size={13} />
              MODULE 10 · LESSON 05
            </div>
          </div>
        </div>

        <div className="space-y-2">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
            {lesson.title}
          </h1>
          <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
            {lesson.summary ||
              "Annotate function signatures, express union generics, and validate codebase correctness with mypy."}
          </p>
        </div>

        <div className="pt-2 border-t border-border-subtle">
          <span className="text-2xs font-bold uppercase tracking-wider text-muted-foreground block mb-2">
            Core Learning Milestones:
          </span>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {[
              { label: "Gradual Typing", sub: "Metadata, not enforcement" },
              { label: "list[T] / T | None", sub: "PEP 585 & 604 syntax" },
              { label: "__annotations__", sub: "Runtime reflection" },
              { label: "typing.Protocol", sub: "Structural subtyping" },
            ].map((milestone, idx) => (
              <div
                key={idx}
                className="rounded-xl border border-border bg-muted p-2.5 space-y-0.5"
              >
                <div className="text-xs font-bold text-foreground flex items-center gap-1.5">
                  <Check size={13} className="text-primary-text shrink-0" />
                  <span>{milestone.label}</span>
                </div>
                <div className="text-2xs text-muted-foreground pl-4">{milestone.sub}</div>
              </div>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 pt-1">
          <div className="rounded-xl border border-border bg-card p-4 shadow-xs">
            <div className="flex items-center gap-2 text-primary-text text-xs font-semibold uppercase tracking-wider">
              <Clock size={14} /> Estimated Time
            </div>
            <div className="mt-1.5 text-xl font-bold text-foreground tabular-nums">
              {lesson.minutes} Minutes
            </div>
            <div className="text-xs text-muted-foreground mt-0.5">Comprehensive deep dive</div>
          </div>
          <div className="rounded-xl border border-border bg-card p-4 shadow-xs">
            <div className="flex items-center gap-2 text-success-text text-xs font-semibold uppercase tracking-wider">
              <CheckCircle2 size={14} /> Difficulty Level
            </div>
            <div className="mt-1.5 text-xl font-bold text-foreground">Intermediate</div>
            <div className="text-xs text-muted-foreground mt-0.5">Builds on Functions &amp; OOP Classes</div>
          </div>
          <div className="rounded-xl border border-border bg-card p-4 shadow-xs">
            <div className="flex items-center gap-2 text-warning-text text-xs font-semibold uppercase tracking-wider">
              <Zap size={14} /> Knowledge Check
            </div>
            <div className="mt-1.5 text-xl font-bold text-foreground tabular-nums">
              {lesson.quizCount} Questions
            </div>
            <div className="text-xs text-muted-foreground mt-0.5">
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
            className="hidden sm:flex absolute -left-2 z-10 h-7 w-7 items-center justify-center rounded-full border border-border bg-card text-muted-foreground shadow-xs backdrop-blur-md hover:bg-muted hover:text-foreground cursor-pointer transition-all"
          >
            <ChevronLeft size={14} />
          </button>

          <div
            ref={navScrollRef}
            role="tablist"
            aria-label="Lesson sections"
            className="w-full rounded-2xl border border-border bg-card backdrop-blur-md p-1.5 shadow-xs flex items-center justify-start gap-1.5 overflow-x-auto [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden scroll-smooth"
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
                      ? "bg-primary text-primary-foreground border-primary shadow-xs font-semibold"
                      : "border-border-subtle bg-muted text-muted-foreground hover:text-foreground hover:bg-muted hover:border-border"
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
            className="hidden sm:flex absolute -right-2 z-10 h-7 w-7 items-center justify-center rounded-full border border-border bg-card text-muted-foreground shadow-xs backdrop-blur-md hover:bg-muted hover:text-foreground cursor-pointer transition-all"
          >
            <ChevronRight size={14} />
          </button>
        </div>
      </nav>

      {/* 01 / FOUNDATIONS */}
      <section id="foundations" className="space-y-6 scroll-mt-28">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-primary-text">
          <Compass size={14} />
          <span>01 / Foundations</span>
        </div>

        <div className="space-y-3">
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
            Type Hints Are Metadata, Not Runtime Guards
          </h2>
          <div className="text-sm sm:text-base text-foreground leading-relaxed space-y-3">
            <p>
              Python is dynamically typed and supports <strong>gradual typing</strong> (PEP 484). Type annotations don&apos;t change how CPython executes bytecode — they&apos;re machine-readable documentation and contracts checked by static tools like {renderCodePills("`mypy`")} and {renderCodePills("`pyright`")}.
            </p>
            <p>
              Modern syntax simplified things considerably: Python 3.9+ allows {renderCodePills("`list[int]`")} directly (PEP 585, no {renderCodePills("`typing.List`")} import), and Python 3.10+ adds the pipe union operator {renderCodePills("`int | str`")} and {renderCodePills("`str | None`")} (PEP 604).
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-2">
              <div className="rounded-2xl border border-danger-border bg-danger-subtle p-4 sm:p-5 space-y-2">
                <span className="text-xs font-bold text-danger-text flex items-center gap-1.5">
                  <XCircle size={14} /> Legacy typing imports
                </span>
                <div className="rounded-lg border border-border bg-card p-3 font-mono text-xs text-foreground">
                  {"from typing import List, Optional, Union"}
                  <br />
                  {"def f(x: Optional[Union[int, str]]) -> List[int]: ..."}
                </div>
              </div>
              <div className="rounded-2xl border border-success-border bg-success-subtle p-4 sm:p-5 space-y-2">
                <span className="text-xs font-bold text-success-text flex items-center gap-1.5">
                  <CheckCircle2 size={14} /> Python 3.10+ built-in syntax
                </span>
                <div className="rounded-lg border border-border bg-card p-3 font-mono text-xs text-foreground">
                  {"def f(x: int | str | None) -> list[int]: ..."}
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-primary-border bg-primary-subtle p-5 sm:p-6 space-y-2">
          <div className="flex items-center gap-2 text-primary-text font-bold text-sm">
            <Zap size={16} /> Think of it like this:
          </div>
          <p className="text-sm text-foreground leading-relaxed">
            Type hints are <strong>blueprint specifications in engineering</strong> — they tell the construction crew exactly what materials to expect, but the crew (CPython) will still build with whatever shows up on site unless an inspector (mypy) checks the delivery first.
          </p>
        </div>

        <div className="rounded-3xl border border-border bg-card p-6 sm:p-8 space-y-6 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
            <div className="space-y-1">
              <span className="text-xs font-bold uppercase tracking-wider text-primary-text">
                Full Contract in Action
              </span>
              <h3 className="text-lg sm:text-xl font-bold text-foreground">
                {workedExamples[0]?.title
                  ? parseTierHeading(workedExamples[0].title).cleanTitle
                  : "Annotating Functions with Modern Python 3.10+ Syntax"}
              </h3>
            </div>
          </div>
          <p className="text-sm text-muted-foreground leading-relaxed">
            Run the snippet below to see modern union/generic syntax and its recorded metadata:
          </p>
          <CodeCard
            code={workedExamples[0]?.solution ||
              `def process_transaction(\n    account_id: str,\n    amount: float,\n    tags: list[str] | None = None\n) -> dict[str, str | float]:\n    active_tags = tags or []\n    return {"account_id": account_id, "balance_change": amount, "tag_count": len(active_tags)}\n\nprint(process_transaction("ACC-402", 150.75))`}
            caption="type_annotations_intro.py — Press 'Run Code' to execute in your browser"
            runnable={true}
            expectedOutput={workedExamples[0]?.output}
          />
        </div>

        <div className="rounded-2xl border border-primary-border bg-gradient-to-b from-primary-subtle to-transparent p-5 sm:p-6 space-y-4 shadow-xs">
          <div className="flex items-center gap-2 text-primary-text font-bold text-sm tracking-wide uppercase">
            <Zap size={16} /> Typing Glossary: Core Concepts
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 pt-1">
            <div className="rounded-xl border border-border bg-card p-4 space-y-1.5 shadow-xs hover:border-primary-border transition-all">
              <div className="flex items-center justify-between">
                <span className="font-bold text-sm text-foreground font-mono text-primary-text">list[T] / T | None</span>
                <Badge tone="primary" className="text-3xs">PEP 585/604</Badge>
              </div>
              <p className="text-sm text-foreground leading-relaxed">
                Built-in generics and pipe unions replace typing.List/Optional imports.
              </p>
            </div>
            <div className="rounded-xl border border-border bg-card p-4 space-y-1.5 shadow-xs hover:border-warning-border transition-all">
              <div className="flex items-center justify-between">
                <span className="font-bold text-sm text-foreground font-mono text-warning-text">__annotations__</span>
                <Badge tone="warn" className="text-3xs">Reflection</Badge>
              </div>
              <p className="text-sm text-foreground leading-relaxed">
                Dict of parameter/return types attached to every annotated function or class.
              </p>
            </div>
            <div className="rounded-xl border border-border bg-card p-4 space-y-1.5 shadow-xs hover:border-highlight-border transition-all">
              <div className="flex items-center justify-between">
                <span className="font-bold text-sm text-foreground font-mono text-highlight-text">Protocol</span>
                <Badge tone="neutral" className="text-3xs">Structural</Badge>
              </div>
              <p className="text-sm text-foreground leading-relaxed">
                Defines an interface satisfied by shape, not inheritance — &quot;static duck typing&quot;.
              </p>
            </div>
            <div className="rounded-xl border border-border bg-card p-4 space-y-1.5 shadow-xs hover:border-success-border transition-all">
              <div className="flex items-center justify-between">
                <span className="font-bold text-sm text-foreground font-mono text-success-text">Literal / TypedDict</span>
                <Badge tone="good" className="text-3xs">Constraint</Badge>
              </div>
              <p className="text-sm text-foreground leading-relaxed">
                Restrict values to exact literals or enforce precise dictionary key/value contracts.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 02 / TYPING TRACER */}
      <section id="protocol-tracer" className="space-y-6 scroll-mt-28">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-primary-text">
          <Sliders size={14} />
          <span>02 / Typing Behavior Tracer</span>
        </div>

        <div className="rounded-3xl border border-border bg-card p-6 sm:p-8 space-y-6 shadow-xs">
          <div className="space-y-2">
            <h3 className="text-xl font-bold text-foreground">
              Trace How Python Actually Treats Type Hints
            </h3>
            <p className="text-sm text-muted-foreground">
              Click through each behavior to see what really happens at runtime:
            </p>
          </div>

          <div
            role="group"
            aria-label="Typing behavior: select one to inspect"
            className="rounded-2xl border border-border bg-muted p-4 sm:p-6 flex flex-wrap items-center justify-center gap-2 sm:gap-3 text-xs sm:text-sm font-mono"
          >
            {(["metadata", "reflection", "protocol"] as const).map((step) => (
              <button
                key={step}
                type="button"
                aria-pressed={typingStep === step}
                onClick={() => setTypingStep(step)}
                className={`px-3 py-1.5 rounded-xl transition-all cursor-pointer border ${focusRing} ${
                  typingStep === step
                    ? "bg-primary text-primary-foreground ring-4 ring-primary-border scale-105 shadow-md font-bold border-primary"
                    : "bg-card text-primary-text hover:bg-card border-border"
                }`}
              >
                {typingSteps[step].label}
              </button>
            ))}
          </div>

          <div className={`rounded-2xl border p-4 sm:p-5 space-y-3 ${typingSteps[typingStep].cls}`}>
            <div className="flex items-center gap-2 font-mono text-sm font-bold">
              <Terminal size={14} />
              <span>{typingSteps[typingStep].label}</span>
            </div>
            <div className="rounded-xl border border-border bg-card p-3 font-mono text-xs text-foreground whitespace-pre-wrap">
              {typingSteps[typingStep].code}
            </div>
            <p className="text-xs sm:text-sm leading-relaxed text-foreground">{typingSteps[typingStep].desc}</p>
          </div>
        </div>
      </section>

      {/* 03 / PROTOCOL MATRIX */}
      <section id="protocol-matrix" className="space-y-6 scroll-mt-28">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-primary-text">
            <GitBranch size={14} />
            <span>03 / Typing Reference</span>
          </div>
          <div className="flex items-center gap-1.5 bg-muted p-1 rounded-xl border border-border text-xs">
            <button
              type="button"
              aria-pressed={matrixMode === "cards"}
              onClick={() => setMatrixMode("cards")}
              className={`px-3 py-1.5 rounded-lg font-semibold transition-all cursor-pointer border ${focusRing} ${
                matrixMode === "cards"
                  ? "bg-primary text-primary-foreground border-transparent shadow-xs font-bold"
                  : "border-border bg-card text-muted-foreground shadow-xs hover:text-foreground"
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
                  ? "bg-primary text-primary-foreground border-transparent shadow-xs font-bold"
                  : "border-border bg-card text-muted-foreground shadow-xs hover:text-foreground"
              }`}
            >
              Full Table
            </button>
          </div>
        </div>

        <div className="space-y-3">
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
            Syntax, Reflection, and Structural Constraints
          </h2>
          <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
            These three families cover nearly every typing pattern you&apos;ll use in production code.
          </p>
        </div>

        {matrixMode === "cards" ? (
          <div className="rounded-2xl border border-border bg-card p-6 sm:p-8 space-y-6 shadow-xs">
            {(Object.keys(protocolGroups) as Array<keyof typeof protocolGroups>).map((key) => {
              const group = protocolGroups[key];
              const Icon = group.icon;
              return (
                <div key={key} className="space-y-3">
                  <h4 className={`flex items-center gap-1.5 font-mono text-sm font-bold ${group.color}`}>
                    <Icon size={14} />
                    {group.label}
                  </h4>
                  {group.items.map((item, idx) => (
                    <div key={idx} className="rounded-2xl border border-border bg-muted p-4 sm:p-5 space-y-1.5">
                      <code className={`font-mono text-sm font-bold whitespace-pre-wrap ${group.color}`}>
                        {item.sig}
                      </code>
                      <p className="text-sm text-foreground leading-relaxed">{item.desc}</p>
                    </div>
                  ))}
                </div>
              );
            })}
          </div>
        ) : (
          <div className="relative rounded-2xl border border-border bg-card shadow-xs overflow-hidden">
            <div className="border-b border-border bg-muted px-5 sm:px-6 py-4">
              <h3 className="font-bold text-foreground text-base">Complete Typing Reference</h3>
              <p className="text-xs sm:text-sm text-muted-foreground">Every construct across all three categories</p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead>
                  <tr className="border-b border-border bg-muted text-muted-foreground text-xs uppercase font-mono">
                    <th className="p-4">Category</th>
                    <th className="p-4">Signature</th>
                    <th className="p-4">Notes</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {(Object.keys(protocolGroups) as Array<keyof typeof protocolGroups>).flatMap((key) =>
                    protocolGroups[key].items.map((item, idx) => (
                      <tr key={`${key}-${idx}`} className="hover:bg-muted">
                        <td className="p-4 text-muted-foreground">{idx === 0 ? protocolGroups[key].label : ""}</td>
                        <td className={`p-4 font-mono font-bold whitespace-pre-wrap ${protocolGroups[key].color}`}>{item.sig}</td>
                        <td className="p-4 text-muted-foreground">{item.desc}</td>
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
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-primary-text">
          <BookOpen size={14} />
          <span>04 / Hands-on Examples</span>
        </div>

        <div className="space-y-3">
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
            Worked Hands-on Walkthroughs
          </h2>
          <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
            Progress step-by-step from modern annotation syntax through runtime reflection to precise constraint types:
          </p>
        </div>

        <div className="space-y-8">
          {workedExamples.map((ex: any, idx: number) => {
            const parsed = parseTierHeading(ex.title);
            const meta = [
              { label: "Walkthrough 01", sub: "Foundation", tag: "Modern Syntax" },
              { label: "Walkthrough 02", sub: "Building Up", tag: "Reflection" },
              { label: "Walkthrough 03", sub: "Mastery", tag: "Literal & TypedDict" },
            ][idx] || { label: `Walkthrough 0${idx + 1}`, sub: "Practice", tag: "Practice" };

            return (
              <div key={idx} className="rounded-3xl border border-border bg-card p-6 sm:p-8 space-y-6 shadow-xs">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-primary-subtle text-primary-text border border-primary-border">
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
                  <div className="rounded-2xl border border-border bg-muted p-4 sm:p-5 space-y-2">
                    <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                      <HelpCircle size={14} className="text-primary-text" /> Problem Scenario
                    </span>
                    <p className="text-sm text-foreground leading-relaxed">{ex.problem}</p>
                  </div>
                ) : null}

                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs text-muted-foreground">
                    <span className="font-bold uppercase tracking-wider flex items-center gap-1.5">
                      <Code2 size={14} className="text-success-text" /> Executable Solution
                    </span>
                    <button
                      type="button"
                      aria-label="Copy code to clipboard"
                      aria-live="polite"
                      onClick={() => handleCopy(ex.solution || ex.code, `ex-${idx}`)}
                      className={`inline-flex items-center gap-1 rounded-md border border-border bg-card px-2 py-1 text-2xs font-medium hover:bg-muted transition-colors ${focusRing}`}
                    >
                      {copiedSnippet === `ex-${idx}` ? (
                        <>
                          <Check size={12} className="text-success-text" />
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
                    <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                      <Zap size={14} className="text-primary-text" /> Step-by-Step Explanation
                    </span>
                    <div className="text-sm text-foreground leading-relaxed space-y-3">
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
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-primary-text">
          <Bug size={14} />
          <span>05 / Traps to Avoid</span>
        </div>

        <div className="space-y-3">
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
            Common Traps &amp; How to Avoid Them
          </h2>
          <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
            Study the mistakes and clean fixes below before relying on type hints in your own code:
          </p>
        </div>

        <div className="space-y-6">
          {pitfalls.map((pit: any, idx: number) => {
            const parsed = parseTierHeading(pit.name);
            return (
              <div key={idx} className="rounded-3xl border border-border bg-card p-6 sm:p-8 space-y-6 shadow-xs">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
                  <div className="flex items-center gap-2">
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-danger-subtle text-danger-text text-xs font-bold font-mono">!</span>
                    <span className="text-sm sm:text-base font-bold text-foreground">
                      Trap {idx + 1}: {parsed.cleanTitle}
                    </span>
                  </div>
                  {parsed.tier ? <span className={parsed.tier.className}>{parsed.tier.label}</span> : null}
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  <div className="rounded-2xl border border-danger-border bg-danger-subtle p-4 sm:p-5 space-y-3">
                    <div className="flex items-center justify-between text-danger-text text-xs font-bold uppercase tracking-wider">
                      <span className="flex items-center gap-1.5"><XCircle size={14} /> The Bug (Avoid)</span>
                      <span className="text-2xs font-mono">Buggy Code</span>
                    </div>
                    <div className="rounded-xl border border-danger-border bg-card p-3 font-mono text-xs text-danger-text leading-relaxed overflow-x-auto min-h-[52px]">
                      <code className="whitespace-pre-wrap break-words">{pit.buggy_code}</code>
                    </div>
                    {pit.error_behavior ? (
                      <div className="space-y-1">
                        <span className="text-2xs font-bold uppercase tracking-wider text-muted-foreground">What Happens:</span>
                        <div className="rounded-lg border border-border bg-muted px-3 py-2 font-mono text-xs text-foreground leading-relaxed overflow-x-auto">
                          <span className="break-words">{renderCodePills(pit.error_behavior)}</span>
                        </div>
                      </div>
                    ) : null}
                  </div>

                  <div className="rounded-2xl border border-success-border bg-success-subtle p-4 sm:p-5 space-y-3">
                    <div className="flex items-center justify-between text-success-text text-xs font-bold uppercase tracking-wider">
                      <span className="flex items-center gap-1.5"><CheckCircle2 size={14} /> The Clean Fix</span>
                      <span className="text-2xs font-mono">Corrected Code</span>
                    </div>
                    <div className="rounded-xl border border-success-border bg-card p-3 font-mono text-xs text-success-text leading-relaxed overflow-x-auto min-h-[52px]">
                      <code className="whitespace-pre-wrap break-words">{pit.how_to_fix}</code>
                    </div>
                    <div className="space-y-1">
                      <span className="text-2xs font-bold uppercase tracking-wider text-muted-foreground">Recommended Practice:</span>
                      <div className="rounded-lg border border-border bg-muted px-3 py-2 text-xs text-foreground leading-relaxed">
                        <span>Run mypy or pyright in CI — annotations alone never block a bad value at runtime.</span>
                      </div>
                    </div>
                  </div>
                </div>

                {pit.why_it_happens ? (
                  <div className="rounded-2xl border border-border bg-muted p-4 sm:p-5 space-y-1.5">
                    <span className="text-xs font-bold uppercase tracking-wider text-primary-text flex items-center gap-1.5">
                      <Zap size={13} /> Why It Happens
                    </span>
                    <p className="text-xs sm:text-sm text-foreground leading-relaxed">{renderCodePills(pit.why_it_happens)}</p>
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      </section>

      {/* 06 / REAL-WORLD */}
      <section id="real-world" className="space-y-6 scroll-mt-28">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-primary-text">
          <Server size={14} />
          <span>06 / Real-World Systems</span>
        </div>

        <div className="space-y-3">
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
            Real-World Systems in Action
          </h2>
          <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
            See how scripts, backend services, and large engineering orgs all lean on type hints for maintainability at scale:
          </p>
        </div>

        <div className="space-y-8">
          {realWorld.map((rw: any, idx: number) => {
            const parsed = parseTierHeading(rw.title);
            const cleanTitle = parsed.cleanTitle || rw.title;
            return (
              <div key={idx} className="rounded-3xl border border-border bg-card p-6 sm:p-8 space-y-6 shadow-xs">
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
                  <div className="rounded-2xl border border-border bg-muted p-4 sm:p-5 space-y-2">
                    <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                      <Globe size={14} className="text-primary-text" /> Organization Context
                    </span>
                    <p className="text-xs sm:text-sm text-foreground leading-relaxed">{rw.company_context}</p>
                  </div>
                  <div className="rounded-2xl border border-primary-border bg-primary-subtle p-4 sm:p-5 space-y-2">
                    <span className="text-xs font-bold uppercase tracking-wider text-primary-text flex items-center gap-1.5">
                      <Zap size={14} /> Why This Pattern Works Here
                    </span>
                    <p className="text-xs sm:text-sm text-foreground leading-relaxed">{rw.explanation}</p>
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs text-muted-foreground">
                    <span className="font-bold uppercase tracking-wider flex items-center gap-1.5">
                      <Code2 size={14} className="text-success-text" /> Production Code Wrapper
                    </span>
                    <button
                      type="button"
                      aria-label="Copy code to clipboard"
                      aria-live="polite"
                      onClick={() => handleCopy(rw.code, `rw-${idx}`)}
                      className={`inline-flex items-center gap-1 rounded-md border border-border bg-card px-2 py-1 text-2xs font-medium hover:bg-muted transition-colors ${focusRing}`}
                    >
                      {copiedSnippet === `rw-${idx}` ? (
                        <>
                          <Check size={12} className="text-success-text" />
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
        <section id="case-study" className="rounded-3xl border border-border bg-card p-6 sm:p-10 space-y-6 shadow-xs scroll-mt-28">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-2xl bg-primary-subtle flex items-center justify-center text-primary-text font-bold text-lg">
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
            <div className="rounded-2xl border border-border bg-muted p-5 space-y-2">
              <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Operational Scale</span>
              <p className="text-xs sm:text-sm text-foreground leading-relaxed font-medium">{caseStudy.scale}</p>
            </div>
            <div className="rounded-2xl border border-border bg-muted p-5 space-y-2">
              <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">How They Use It</span>
              <p className="text-xs sm:text-sm text-foreground leading-relaxed">{caseStudy.how_they_use_it}</p>
            </div>
          </div>
        </section>
      ) : null}

      {/* 08 / PRACTICE TASKS (optional) */}
      {practiceTasks.length > 0 ? (
        <section id="practice-tasks" className="space-y-6 scroll-mt-28">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-primary-text">
            <Terminal size={14} />
            <span>Practice Tasks</span>
          </div>
          <div className="space-y-8">
            {practiceTasks.map((task: any, idx: number) => (
              <div key={idx} className="rounded-3xl border border-border bg-card p-6 sm:p-8 space-y-6 shadow-xs">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
                  <h3 className="text-lg sm:text-xl font-bold text-foreground">{task.title}</h3>
                  <Badge tone="primary" className="text-xs font-mono">CHALLENGE #{idx + 1}</Badge>
                </div>
                <p className="text-sm text-foreground leading-relaxed">{task.description}</p>
                <CodeCard code={task.starterCode} caption={`${(task.title || "task").toLowerCase().replace(/[^a-z0-9]+/g, "_")}.py`} runnable={true} />
              </div>
            ))}
          </div>
        </section>
      ) : null}

      {/* 09 / KEY TAKEAWAYS */}
      <section id="key-takeaways" className="space-y-6 scroll-mt-28">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-primary-text">
          <CheckCircle2 size={14} />
          <span>Key Takeaways</span>
        </div>
        <div className="space-y-3">
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
            Key Points &amp; Concept Review
          </h2>
        </div>
        <div className="rounded-3xl border border-primary-border bg-primary-subtle p-6 sm:p-8 space-y-4 shadow-xs">
          <ul className="grid grid-cols-1 md:grid-cols-2 gap-3.5 text-sm">
            {keyTakeaways.map((point: string, pIdx: number) => (
              <li key={pIdx} className="flex items-start gap-2.5 rounded-xl border border-border bg-card p-3.5 shadow-2xs">
                <CheckCircle2 size={16} className="text-primary-text shrink-0 mt-0.5" />
                <span className="text-foreground leading-relaxed font-medium">{renderCodePills(point)}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* 10 / QUIZ BOOSTER (optional) */}
      {quizBooster.length > 0 ? (
        <section id="quiz-booster" className="space-y-6 scroll-mt-28">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-primary-text">
            <HelpCircle size={14} />
            <span>Interactive Knowledge Check</span>
          </div>
        </section>
      ) : null}

      {/* 11 / STUDY GUIDE & REFERENCES HUB */}
      <section id="study-guide" className="space-y-6 pt-8 border-t border-border scroll-mt-28">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-primary-text">
              <Compass size={14} />
              <span>Study Guide &amp; References</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
              Frequently Asked Questions &amp; Reference Hub
            </h2>
          </div>
          <Badge tone="primary" className="text-xs font-mono">FAQ &amp; References</Badge>
        </div>

        <div className="rounded-3xl border border-info-border bg-gradient-to-r from-info-subtle via-card to-card p-6 sm:p-7 shadow-xs space-y-3">
          <div className="flex items-center gap-2.5 text-info-text font-bold text-sm sm:text-base">
            <Lightbulb size={20} className="text-info-text shrink-0" />
            <span>Growth Mindset: Run a Type Checker Before You Trust a Hint</span>
          </div>
          <p className="text-sm sm:text-base text-foreground leading-relaxed">
            An annotation you never check with {"mypy"} or {"pyright"} is just a comment with extra syntax. <strong>Wiring a type checker into your editor or CI is what turns annotations into a real safety net</strong> instead of hopeful documentation.
          </p>
        </div>

        {faqList.length > 0 ? (
          <div className="space-y-4">
            <div className="flex items-center gap-2 font-bold text-foreground text-sm sm:text-base border-b border-border pb-3">
              <HelpCircle size={16} className="text-primary-text" />
              <span>Frequently Asked Questions &amp; Expert Insights</span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {faqList.map((item: any, fIdx: number) => (
                <div key={fIdx} className="rounded-2xl border border-border bg-card p-5 sm:p-6 space-y-3 shadow-xs hover:border-primary-border transition-all flex flex-col justify-between">
                  <div className="flex items-start gap-3">
                    <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-primary-subtle text-primary-text border border-primary-border mt-0.5">
                      <HelpCircle size={15} />
                    </div>
                    <span className="text-xs sm:text-sm font-bold text-foreground leading-snug">{item.question}</span>
                  </div>
                  <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed pl-10">{renderCodePills(item.answer)}</p>
                </div>
              ))}
            </div>
          </div>
        ) : null}

        <div className="rounded-3xl border border-border bg-card p-6 sm:p-7 space-y-4 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
            <div className="flex items-center gap-2 font-bold text-foreground text-sm sm:text-base">
              <Search size={16} className="text-primary-text" />
              <span>What Else You Can Search For &amp; Explore</span>
            </div>
            <span className="text-xs text-muted-foreground font-mono">Curated Deep-Dive Searches</span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {[
              { query: "Python type hints PEP 484 tutorial", desc: "The foundational proposal that introduced type hints to Python." },
              { query: "Python PEP 604 union types tutorial", desc: "See the pipe union operator syntax introduced in Python 3.10." },
              { query: "Python typing Protocol runtime_checkable tutorial", desc: "Learn structural subtyping and when to use @runtime_checkable." },
              { query: "Python mypy static type checker getting started", desc: "Set up mypy to catch type errors before they reach production." },
              { query: "Python typing Literal TypedDict Final explained", desc: "Understand precise value and dictionary-shape constraints." },
              { query: "Python __annotations__ inspect.get_annotations", desc: "See how libraries read annotations for runtime validation." },
            ].map((item, idx) => (
              <a
                key={idx}
                href={`https://www.google.com/search?q=${encodeURIComponent(item.query)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="group flex flex-col justify-between rounded-2xl border border-border bg-muted hover:border-primary-border hover:bg-card hover:shadow-xs transition-all p-4 space-y-2"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs sm:text-sm font-bold text-primary-text group-hover:underline">
                      <Globe size={13} className="text-primary-text group-hover:text-primary-text shrink-0 transition-colors" />
                      <span>&ldquo;{item.query}&rdquo;</span>
                    </div>
                    <ExternalLink size={12} className="text-muted-foreground group-hover:text-primary-text shrink-0 transition-colors" />
                  </div>
                  <p className="text-xs text-muted-foreground leading-relaxed">{item.desc}</p>
                </div>
                <div className="flex items-center gap-1 text-2xs font-semibold text-primary-text group-hover:text-primary-text pt-1">
                  <span>Search on Google</span>
                  <ExternalLink size={11} className="transition-transform group-hover:translate-x-0.5" />
                </div>
              </a>
            ))}
          </div>
        </div>

        <div className="rounded-3xl border border-border bg-card p-6 sm:p-7 space-y-4 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
            <div className="flex items-center gap-2 font-bold text-foreground text-sm sm:text-base">
              <BookOpen size={16} className="text-primary-text" />
              <span>Related Built-in References Right Here</span>
            </div>
            <span className="text-xs text-muted-foreground font-mono">PyLabs Library Docs</span>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Official External Guides:</span>
            <a
              href="https://docs.python.org/3/library/typing.html"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-xs text-primary-text hover:underline font-medium"
            >
              <span>Python Docs — typing</span>
              <ExternalLink size={12} />
            </a>
            <span className="text-muted-foreground text-xs">·</span>
            <a
              href="https://peps.python.org/pep-0484/"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-xs text-primary-text hover:underline font-medium"
            >
              <span>PEP 484 — Type Hints</span>
              <ExternalLink size={12} />
            </a>
          </div>
        </div>
      </section>

      {/* READY FOR ACTION */}
      <section className="rounded-3xl border border-primary-border bg-gradient-to-b from-primary-subtle via-card to-card p-6 sm:p-10 shadow-sm space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border-subtle pb-6">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-primary-text">
              <Sparkles size={14} />
              <span>Ready for Action</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
              You&apos;ve Mastered Type Hints &amp; Static Verification!
            </h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              You understand gradual typing, modern generic syntax, runtime reflection, and structural subtyping with Protocol. Now lock in your knowledge with hands-on practice.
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
            className={`shrink-0 inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-5 py-3 text-sm font-bold text-primary-foreground shadow-sm hover:opacity-95 active:scale-[0.98] transition-all cursor-pointer ${focusRing}`}
          >
            <span>Start Practice &amp; Quiz</span>
            <ArrowRight size={16} />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="rounded-xl border border-border bg-muted p-3.5 space-y-1">
            <div className="flex items-center gap-1.5 text-xs font-bold text-foreground">
              <CheckCircle2 size={13} className="text-primary-text" />
              <span>Hands-on Code Challenge</span>
            </div>
            <p className="text-xs text-muted-foreground">Write a fully type-hinted format_price function and verify its output.</p>
          </div>
          <div className="rounded-xl border border-border bg-muted p-3.5 space-y-1">
            <div className="flex items-center gap-1.5 text-xs font-bold text-foreground">
              <Zap size={13} className="text-warning-text" />
              <span>+{lesson.quizCount * 2 + 10} XP Reward</span>
            </div>
            <p className="text-xs text-muted-foreground">Earn experience points toward your developer rank as soon as you pass.</p>
          </div>
          <div className="rounded-xl border border-border bg-muted p-3.5 space-y-1">
            <div className="flex items-center gap-1.5 text-xs font-bold text-foreground">
              <Clock size={13} className="text-success-text" />
              <span>~3 Minutes to Complete</span>
            </div>
            <p className="text-xs text-muted-foreground">Bite-sized knowledge check with instant explanations for every question.</p>
          </div>
        </div>
      </section>
    </div>
  );
}
