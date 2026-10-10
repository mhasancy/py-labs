"use client";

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
  Lightbulb,
  Copy,
  Check,
  XCircle,
  Sparkles,
  Eye,
  EyeOff,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { Badge } from "@/components/ui";
import { CodeCard } from "@/components/code";
import type { LessonSummary } from "@/lib/assessment-contract";
import type { EnrichedContent } from "@/content";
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

function stripCodeFences(code?: string): string {
  if (!code) return "";
  let c = code.trim();
  if (c.startsWith("```python")) c = c.slice(9);
  else if (c.startsWith("```py")) c = c.slice(5);
  else if (c.startsWith("```")) c = c.slice(3);
  if (c.endsWith("```")) c = c.slice(0, -3);
  return c.trim();
}

export function EnrichedLessonView({
  lesson,
  enriched,
  moduleNumber = 1,
  lessonNumber = 1,
}: {
  lesson: LessonSummary;
  enriched: EnrichedContent;
  moduleNumber?: number;
  lessonNumber?: number;
}) {
  const workedExamples = enriched.worked_examples || [];
  const pitfalls = enriched.common_pitfalls || [];
  const realWorld = enriched.real_world_examples || [];
  const practiceTasks = enriched.practice_tasks || [];
  const caseStudy = enriched.industry_case_study;
  const keyTakeaways = enriched.key_takeaways || [];
  const faq = enriched.faq || [];
  const guidedExercises = enriched.guided_exercises || [];
  const quizBooster = enriched.additional_quiz_questions || [];

  // Interactive UI state matching Lesson 1
  const [activeSection, setActiveSection] = useState<string>("foundations");
  const [conceptMode, setConceptMode] = useState<"stepper" | "reading">("stepper");
  const [activeStage, setActiveStage] = useState<number>(0);
  const [systemFilter, setSystemFilter] = useState<number | "all">("all");
  const [revealedSolutions, setRevealedSolutions] = useState<Record<number, boolean>>({});
  const [revealedExerciseSolutions, setRevealedExerciseSolutions] = useState<Record<number, boolean>>({});
  const [revealedHints, setRevealedHints] = useState<Record<number, boolean>>({});
  const [selectedQuizAnswers, setSelectedQuizAnswers] = useState<Record<number, number>>({});
  const [activeQuizIndex, setActiveQuizIndex] = useState<number>(0);
  const [copiedSnippet, setCopiedSnippet] = useState<string | null>(null);
  const [isNavHidden, setIsNavHidden] = useState<boolean>(false);

  const toggleSolution = (idx: number) => {
    setRevealedSolutions((prev) => ({ ...prev, [idx]: !prev[idx] }));
  };

  const toggleExerciseSolution = (idx: number) => {
    setRevealedExerciseSolutions((prev) => ({ ...prev, [idx]: !prev[idx] }));
  };

  const toggleHint = (idx: number) => {
    setRevealedHints((prev) => ({ ...prev, [idx]: !prev[idx] }));
  };

  const handleQuizAnswer = (qIdx: number, optIdx: number) => {
    setSelectedQuizAnswers((prev) => ({ ...prev, [qIdx]: optIdx }));
  };

  const copyTimerRef = useRef<number | null>(null);
  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
    };
  }, []);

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

  useEffect(() => {
    const sections = [
      "foundations",
      ...(enriched.syntax_reference ? ["syntax-reference"] : []),
      ...(workedExamples.length ? ["examples"] : []),
      ...(pitfalls.length ? ["pitfalls"] : []),
      ...(realWorld.length ? ["real-world"] : []),
      ...(caseStudy ? ["case-study"] : []),
      ...(guidedExercises.length ? ["guided-exercises"] : []),
      ...(practiceTasks.length ? ["practice-tasks"] : []),
      ...(quizBooster.length ? ["quiz-booster"] : []),
      ...(keyTakeaways.length ? ["key-takeaways"] : []),
      ...(faq.length ? ["study-guide"] : []),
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
  }, [enriched.syntax_reference, workedExamples.length, pitfalls.length, realWorld.length, caseStudy, guidedExercises.length, practiceTasks.length, quizBooster.length, keyTakeaways.length, faq.length]);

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
    ...(enriched.syntax_reference ? [{ id: "syntax-reference", label: "Syntax" }] : []),
    ...(workedExamples.length ? [{ id: "examples", label: "Examples" }] : []),
    ...(pitfalls.length ? [{ id: "pitfalls", label: "Pitfalls" }] : []),
    ...(realWorld.length ? [{ id: "real-world", label: "Real-World" }] : []),
    ...(caseStudy ? [{ id: "case-study", label: "Case Study" }] : []),
    ...(guidedExercises.length ? [{ id: "guided-exercises", label: "Guided Labs" }] : []),
    ...(practiceTasks.length ? [{ id: "practice-tasks", label: "Tasks" }] : []),
    ...(quizBooster.length ? [{ id: "quiz-booster", label: "Quiz Booster" }] : []),
    ...(keyTakeaways.length ? [{ id: "key-takeaways", label: "Takeaways" }] : []),
    ...(faq.length ? [{ id: "study-guide", label: "Guide & FAQ" }] : []),
  ];

  // Core Learning Milestones from key takeaways
  const milestones = keyTakeaways.slice(0, 4).map((item, idx) => {
    const clean = item.replace(/^[0-9.]+\s*/, "").replace(/[`*]/g, "").trim();
    const parts = clean.split(/[:-]/);
    const label = parts[0]?.trim() || `Milestone 0${idx + 1}`;
    const sub = parts[1]?.trim() || "Core concept";
    return { label: label.length > 28 ? label.slice(0, 25) + "..." : label, sub: sub.length > 32 ? sub.slice(0, 29) + "..." : sub };
  });

  const modulePillText = `MODULE ${String(moduleNumber).padStart(2, "0")} · LESSON ${String(lessonNumber).padStart(2, "0")}`;

  // Interactive Stage Stepper configurations for Foundations
  const conceptStages = [
    {
      step: 1,
      badge: "Level 1",
      title: "Core Foundation & Mental Model",
      subtitle: "The primary definitions, core ideas, and conceptual framework",
      pillClass: "border-primary-border bg-primary-subtle text-primary-text",
      dotClass: "bg-primary",
      activeTabClass: "border-primary-border bg-primary-subtle ring-2 ring-primary-border shadow-xs text-primary-text font-bold",
      accentBorder: "border-primary-border border-l-4 border-l-primary bg-primary-subtle",
      summary: "Understand the high-level intent, foundational concepts, and real-world intuition before diving into code mechanics.",
    },
    {
      step: 2,
      badge: "Level 2",
      title: "Core Mechanics & Working Syntax",
      subtitle: "How statements execute, expressions evaluate, and patterns behave",
      pillClass: "border-highlight-border bg-highlight-subtle text-highlight-text",
      dotClass: "bg-highlight",
      activeTabClass: "border-highlight-border bg-highlight-subtle ring-2 ring-highlight-border shadow-xs text-highlight-text font-bold",
      accentBorder: "border-highlight-border border-l-4 border-l-highlight bg-highlight-subtle",
      summary: "Observe how Python executes these statements line-by-line, allocates memory, and handles variables and expressions.",
    },
    {
      step: 3,
      badge: "Level 3",
      title: "Deep Dive Architecture & Production Mastery",
      subtitle: "Under-the-hood engine dynamics, memory lifecycle, and professional conventions",
      pillClass: "border-warning-border bg-warning-subtle text-warning-text",
      dotClass: "bg-warning",
      activeTabClass: "border-warning-border bg-warning-subtle ring-2 ring-warning-border shadow-xs text-warning-text font-bold",
      accentBorder: "border-warning-border border-l-4 border-l-warning bg-warning-subtle",
      summary: "Master enterprise best practices, avoid performance bottlenecks, and understand CPython internals and edge cases.",
    },
  ];

  return (
    <div className="space-y-12 sm:space-y-14">
      {/* -------------------------------------------------------------
          HERO & OVERVIEW SECTION (Card wrapped with Primary Gradient)
      ------------------------------------------------------------- */}
      <header className="relative overflow-hidden rounded-3xl border border-primary-border bg-gradient-to-b from-primary-subtle via-card to-card p-6 sm:p-10 space-y-6 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="inline-flex items-center gap-2 rounded-full border border-primary-border bg-primary-subtle px-3.5 py-1 text-xs font-bold text-primary-text">
              <BookOpen size={13} />
              {modulePillText}
            </div>
          </div>
        </div>

        <div className="space-y-2">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
            {lesson.title}
          </h1>
          <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
            {lesson.summary}
          </p>
        </div>

        {/* Core Learning Milestones Bar */}
        {milestones.length > 0 && (
          <div className="pt-2 border-t border-border-subtle">
            <span className="text-2xs font-bold uppercase tracking-wider text-muted-foreground block mb-2">
              Core Learning Milestones:
            </span>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {milestones.map((milestone, idx) => (
                <div
                  key={idx}
                  className="rounded-xl border border-border bg-muted p-2.5 space-y-0.5"
                >
                  <div className="text-xs font-bold text-foreground flex items-center gap-1.5">
                    <Check size={13} className="text-primary-text shrink-0" />
                    <span className="truncate">{milestone.label}</span>
                  </div>
                  <div className="text-2xs text-muted-foreground pl-4 truncate">{milestone.sub}</div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 3-Stat Metric Cards */}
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
            <div className="mt-1.5 text-xl font-bold text-foreground">Beginner Friendly</div>
            <div className="text-xs text-muted-foreground mt-0.5">Step-by-step guidance</div>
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

      {/* -------------------------------------------------------------
          STICKY SUB-NAV BAR (ScrollSpy)
      ------------------------------------------------------------- */}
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

      {/* -------------------------------------------------------------
          01 / FOUNDATIONS: Concept Explanation & Stepper
      ------------------------------------------------------------- */}
      <section id="foundations" className="space-y-6 scroll-mt-28">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-primary-text">
            <Compass size={14} />
            <span>01 / Foundations</span>
          </div>

          {/* Stepper vs Reading View Switcher */}
          <div className="flex items-center gap-1.5 bg-muted p-1 rounded-xl border border-border text-xs">
            <button
              type="button"
              aria-pressed={conceptMode === "stepper"}
              onClick={() => setConceptMode("stepper")}
              className={`px-3 py-1.5 rounded-lg font-semibold transition-all cursor-pointer border ${focusRing} ${
                conceptMode === "stepper"
                  ? "bg-primary text-primary-foreground border-transparent shadow-xs font-bold"
                  : "border-border bg-card text-muted-foreground shadow-xs hover:text-foreground"
              }`}
            >
              Interactive Stepper
            </button>
            <button
              type="button"
              aria-pressed={conceptMode === "reading"}
              onClick={() => setConceptMode("reading")}
              className={`px-3 py-1.5 rounded-lg font-semibold transition-all cursor-pointer border ${focusRing} ${
                conceptMode === "reading"
                  ? "bg-primary text-primary-foreground border-transparent shadow-xs font-bold"
                  : "border-border bg-card text-muted-foreground shadow-xs hover:text-foreground"
              }`}
            >
              Full Reading Mode
            </button>
          </div>
        </div>

        <div className="space-y-3">
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
            Core Concepts &amp; Mental Models
          </h2>
          <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
            Build strong mental models of how this topic functions in Python, from foundational principles to under-the-hood mechanics:
          </p>
        </div>

        {/* Architecture Insight · Growth Mindset */}
        <div className="rounded-2xl border border-info-border bg-info-subtle p-4 sm:p-5 flex items-start gap-3.5 shadow-xs">
          <Lightbulb className="text-info-text shrink-0 mt-0.5" size={18} />
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-info-text">
                Architecture Insight · Key Perspective
              </span>
              <span className="text-3xs font-mono px-2 py-0.5 rounded-full bg-info-subtle text-info-text border border-info-border">
                Progression Ladder
              </span>
            </div>
            <p className="text-xs sm:text-sm text-foreground leading-relaxed">
              <strong>Growth Mindset: Intuition builds in layers.</strong> As you interact with real code examples and progress through the guided exercises, each concept will naturally solidify into muscle memory.
            </p>
          </div>
        </div>

        {/* Interactive 3-Stage Stepper View */}
        {conceptMode === "stepper" ? (
          <div className="rounded-3xl border border-border bg-card p-6 sm:p-8 space-y-6 shadow-xs">
            {/* Header & Mini Flow */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
              <div className="flex items-center gap-2">
                <span className="inline-flex h-2 w-2 rounded-full bg-primary animate-pulse" />
                <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground font-mono">
                  Concept Progression Ladder
                </span>
              </div>

              {/* Color-Coded Mini Flow */}
              <div className="flex items-center gap-1.5 text-xs font-mono bg-muted px-3 py-1.5 rounded-xl border border-border overflow-x-auto">
                <span className="text-primary-text font-bold flex items-center gap-1">
                  <span className="h-1.5 w-1.5 rounded-full bg-primary" /> 1. Foundation
                </span>
                <span className="text-muted-foreground font-bold">➔</span>
                <span className="text-highlight-text font-bold flex items-center gap-1">
                  <span className="h-1.5 w-1.5 rounded-full bg-highlight" /> 2. Mechanics
                </span>
                <span className="text-muted-foreground font-bold">➔</span>
                <span className="text-warning-text font-bold flex items-center gap-1">
                  <span className="h-1.5 w-1.5 rounded-full bg-warning" /> 3. Mastery
                </span>
              </div>
            </div>

            {/* Stage Selector Pills */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {conceptStages.map((stage, idx) => {
                const isSelected = activeStage === idx;
                return (
                  <button
                    key={idx}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => setActiveStage(idx)}
                    className={`p-3.5 rounded-2xl border text-left transition-all cursor-pointer flex flex-col justify-between gap-2 ${focusRing} ${
                      isSelected
                        ? stage.activeTabClass
                        : "border-border bg-muted hover:bg-card text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-mono font-bold uppercase tracking-wider">
                        Stage 0{stage.step}
                      </span>
                      <span className={`h-2 w-2 rounded-full ${stage.dotClass}`} />
                    </div>
                    <div className="text-xs sm:text-sm font-bold text-foreground">
                      {stage.title}
                    </div>
                    <div className="text-2xs text-muted-foreground line-clamp-1">
                      {stage.subtitle}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Active Stage Detail Card */}
            <div className={`rounded-2xl p-5 sm:p-6 space-y-4 ${conceptStages[activeStage].accentBorder}`}>
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border-subtle pb-3">
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2">
                    <span className={`h-2.5 w-2.5 rounded-full ${conceptStages[activeStage].dotClass}`} />
                    <span className="text-xs font-mono font-bold uppercase tracking-wider text-muted-foreground">
                      STAGE 0{conceptStages[activeStage].step} OF 03
                    </span>
                  </div>
                  <h3 className="text-lg sm:text-xl font-bold text-foreground">
                    {conceptStages[activeStage].title}
                  </h3>
                </div>
                <Badge tone="primary" className="text-xs font-mono">
                  {conceptStages[activeStage].badge}
                </Badge>
              </div>

              <p className="text-sm sm:text-base text-foreground leading-relaxed font-medium">
                {conceptStages[activeStage].summary}
              </p>

              <div className="rounded-xl border border-border bg-card p-4 space-y-2">
                <span className="text-xs font-bold uppercase tracking-wider text-primary-text flex items-center gap-1.5">
                  <Lightbulb size={14} /> Stage Mental Model
                </span>
                <p className="text-xs sm:text-sm text-foreground leading-relaxed">
                  {activeStage === 0
                    ? "In everyday terms, Python code is designed to read like conversational English while maintaining rock-solid mathematical precision. Establish your intuition before worrying about edge cases."
                    : activeStage === 1
                    ? "Under the hood, statements evaluate systematically according to Python's language grammar. Every variable binding, operator precedence, and control flow decision follows clear, reproducible rules."
                    : "At enterprise scale, high-throughput applications leverage Python's battle-tested runtime optimizations, type annotations, and clean architectural boundaries to handle millions of requests reliably."}
                </p>
              </div>

              {/* Stepper Navigation Actions */}
              <div className="flex items-center justify-between pt-2">
                <button
                  type="button"
                  disabled={activeStage === 0}
                  onClick={() => setActiveStage((prev) => Math.max(0, prev - 1))}
                  className="px-3.5 py-1.5 rounded-xl border border-border bg-card text-xs font-semibold text-muted-foreground hover:text-foreground disabled:opacity-30 disabled:pointer-events-none transition-all cursor-pointer"
                >
                  ◀ Previous Stage
                </button>
                {activeStage < 2 ? (
                  <button
                    type="button"
                    onClick={() => setActiveStage((prev) => Math.min(2, prev + 1))}
                    className="px-4 py-1.5 rounded-xl border border-primary bg-primary text-primary-foreground text-xs font-bold hover:opacity-90 transition-all cursor-pointer flex items-center gap-1 shadow-xs"
                  >
                    <span>Next Stage</span>
                    <ChevronRight size={14} />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setConceptMode("reading");
                    }}
                    className="px-4 py-1.5 rounded-xl border border-primary bg-primary text-primary-foreground text-xs font-bold hover:opacity-90 transition-all cursor-pointer flex items-center gap-1 shadow-xs"
                  >
                    <span>Read Full Material</span>
                    <BookOpen size={14} />
                  </button>
                )}
              </div>
            </div>
          </div>
        ) : null}

        {/* Complete Formatted Concept HTML */}
        <div
          className="prose-lesson space-y-4 text-foreground leading-relaxed text-sm sm:text-base pt-2"
          dangerouslySetInnerHTML={{ __html: enriched.concept_html }}
        />
      </section>

      {/* -------------------------------------------------------------
          02 / SYNTAX REFERENCE
      ------------------------------------------------------------- */}
      {enriched.syntax_reference ? (
        <section id="syntax-reference" className="space-y-6 scroll-mt-28">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-primary-text">
            <Terminal size={14} />
            <span>02 / Syntax Reference</span>
          </div>

          <div className="space-y-3">
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
              Essential Syntax &amp; Language Grammar
            </h2>
            <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
              Standard Python syntax rules, statement structures, and key idioms for this topic:
            </p>
          </div>

          <div className="rounded-3xl border border-primary-border bg-card p-6 sm:p-7 space-y-4 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
              <div className="flex items-center gap-2 font-bold text-foreground text-sm sm:text-base">
                <Code2 size={16} className="text-primary-text" />
                <span>Language Reference Pattern</span>
              </div>
              <Badge tone="primary" className="text-3xs font-mono">Python 3</Badge>
            </div>
            <CodeCard
              code={stripCodeFences(enriched.syntax_reference)}
              caption="Syntax reference specification"
              runnable={true}
            />
          </div>
        </section>
      ) : null}

      {/* -------------------------------------------------------------
          03 / WORKED EXAMPLES
      ------------------------------------------------------------- */}
      {workedExamples.length > 0 ? (
        <section id="examples" className="space-y-6 scroll-mt-28">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-primary-text">
            <BookOpen size={14} />
            <span>03 / Worked Examples</span>
          </div>

          <div className="space-y-3">
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
              Step-by-Step Hands-on Walkthroughs
            </h2>
            <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
              Progress step-by-step through practical implementations, from baseline foundation to advanced real-world patterns:
            </p>
          </div>

          <div className="space-y-8">
            {workedExamples.map((ex, idx) => {
              const parsed = parseTierHeading(ex.title);
              const difficultyPill =
                ex.difficulty?.toLowerCase() === "advanced"
                  ? "bg-danger-subtle text-danger-text border-danger-border"
                  : ex.difficulty?.toLowerCase() === "intermediate"
                  ? "bg-warning-subtle text-warning-text border-warning-border"
                  : "bg-success-subtle text-success-text border-success-border";

              return (
                <div
                  key={idx}
                  className="rounded-3xl border border-border bg-card p-6 sm:p-8 space-y-6 shadow-xs"
                >
                  {/* Header */}
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold border ${difficultyPill}`}>
                          Walkthrough 0{idx + 1} · {ex.difficulty || "Practice"}
                        </span>
                        {parsed.tier ? (
                          <span className={parsed.tier.className}>
                            {parsed.tier.label}
                          </span>
                        ) : null}
                      </div>
                      <h3 className="text-lg sm:text-xl font-bold text-foreground">
                        {parsed.cleanTitle}
                      </h3>
                    </div>
                    <Badge tone="neutral" className="text-xs font-mono">Example #{idx + 1}</Badge>
                  </div>

                  {/* Problem Statement Card */}
                  {ex.problem ? (
                    <div className="rounded-2xl border border-border bg-muted p-4 sm:p-5 space-y-2">
                      <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                        <HelpCircle size={14} className="text-primary-text" /> Problem Scenario
                      </span>
                      <p className="text-sm text-foreground leading-relaxed">
                        {ex.problem}
                      </p>
                    </div>
                  ) : null}

                  {/* Code Solution with Copy Helper */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs text-muted-foreground">
                      <span className="font-bold uppercase tracking-wider flex items-center gap-1.5">
                        <Code2 size={14} className="text-success-text" /> Executable Solution
                      </span>
                      <button
                        type="button"
                        aria-label="Copy code to clipboard"
                        onClick={() => handleCopy(ex.code, `ex-${idx}`)}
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
                    <CodeCard
                      code={ex.code}
                      caption={parsed.cleanTitle}
                      runnable={true}
                      expectedOutput={ex.output}
                    />
                  </div>

                  {/* Step-by-Step Explanation */}
                  {ex.explanation ? (
                    <div className="rounded-2xl border border-border bg-card p-5 space-y-3">
                      <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                        <Zap size={14} className="text-primary-text" /> Step-by-Step Explanation
                      </span>
                      <div className="text-sm text-foreground leading-relaxed space-y-3">
                        {ex.explanation.split("\n\n").map((para, pIdx) => (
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
      ) : null}

      {/* -------------------------------------------------------------
          04 / TRAPS TO AVOID (Common Pitfalls)
      ------------------------------------------------------------- */}
      {pitfalls.length > 0 ? (
        <section id="pitfalls" className="space-y-6 scroll-mt-28">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-danger-text">
            <Bug size={14} />
            <span>04 / Common Traps to Avoid</span>
          </div>

          <div className="space-y-3">
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
              Frequent Traps &amp; How to Avoid Them
            </h2>
            <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
              Study the most common mistakes beginners and intermediate developers encounter, along with defensive fixes:
            </p>
          </div>

          <div className="space-y-6">
            {pitfalls.map((pit, idx) => {
              const parsed = parseTierHeading(pit.name);

              return (
                <div
                  key={idx}
                  className="rounded-3xl border border-border bg-card p-6 sm:p-8 space-y-6 shadow-xs"
                >
                  {/* Pitfall Title */}
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
                    <div className="flex items-center gap-2">
                      <span className="flex h-6 w-6 items-center justify-center rounded-full bg-danger-subtle text-danger-text text-xs font-bold font-mono">
                        !
                      </span>
                      <span className="text-sm sm:text-base font-bold text-foreground">
                        Trap {idx + 1}: {parsed.cleanTitle}
                      </span>
                    </div>
                    {parsed.tier ? (
                      <span className={parsed.tier.className}>
                        {parsed.tier.label}
                      </span>
                    ) : null}
                  </div>

                  {/* Bad vs Good Code Comparison */}
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                    {/* Left: Buggy Code & Error */}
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

                    {/* Right: The Solution */}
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
                          <span>Follow Python standards and write defensive, explicit code.</span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Why it happens */}
                  {pit.why_it_happens ? (
                    <div className="rounded-2xl border border-border bg-muted p-4 sm:p-5 space-y-1.5">
                      <span className="text-xs font-bold uppercase tracking-wider text-primary-text flex items-center gap-1.5">
                        <Zap size={13} /> Why It Happens
                      </span>
                      <p className="text-xs sm:text-sm text-foreground leading-relaxed">
                        {renderCodePills(pit.why_it_happens)}
                      </p>
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
        </section>
      ) : null}

      {/* -------------------------------------------------------------
          05 / REAL-WORLD SYSTEMS
      ------------------------------------------------------------- */}
      {realWorld.length > 0 ? (
        <section id="real-world" className="space-y-6 scroll-mt-28">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-primary-text">
              <Server size={14} />
              <span>05 / Real-World Systems</span>
            </div>

            {/* System Filter / View Switcher matching Lesson 1 */}
            <div className="flex items-center gap-1.5 bg-muted p-1 rounded-xl border border-border text-xs overflow-x-auto">
              <button
                type="button"
                aria-pressed={systemFilter === "all"}
                onClick={() => setSystemFilter("all")}
                className={`px-3 py-1.5 rounded-lg font-semibold transition-all cursor-pointer border ${focusRing} ${
                  systemFilter === "all"
                    ? "bg-primary text-primary-foreground border-transparent shadow-xs font-bold"
                    : "border-border bg-card text-muted-foreground shadow-xs hover:text-foreground"
                }`}
              >
                All Systems ({realWorld.length})
              </button>
              {realWorld.map((rw, idx) => {
                const isSelected = systemFilter === idx;
                const shortLabel = rw.industry || `System #${idx + 1}`;
                return (
                  <button
                    key={idx}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => setSystemFilter(idx)}
                    className={`px-3 py-1.5 rounded-lg font-semibold transition-all cursor-pointer border whitespace-nowrap ${focusRing} ${
                      isSelected
                        ? "bg-primary text-primary-foreground border-transparent shadow-xs font-bold"
                        : "border-border bg-card text-muted-foreground shadow-xs hover:text-foreground"
                    }`}
                  >
                    {shortLabel}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-3">
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
              Real-World Systems in Action
            </h2>
            <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
              Explore how world-class engineering teams apply these principles at planetary scale:
            </p>
          </div>

          {/* Production Systems Context note */}
          <div className="rounded-2xl border border-info-border bg-info-subtle p-4 flex items-start gap-3 shadow-2xs">
            <Lightbulb size={16} className="text-info-text shrink-0 mt-0.5" />
            <p className="text-xs sm:text-sm text-foreground leading-relaxed">
              <strong>Production Systems Context:</strong> These architectural patterns illustrate how the exact language concepts you are learning govern high-throughput services and data pipelines across modern distributed systems.
            </p>
          </div>

          {/* Filtered System Cards */}
          <div className="space-y-8">
            {realWorld
              .filter((_, idx) => systemFilter === "all" || systemFilter === idx)
              .map((rw, idx) => {
                const actualIdx = systemFilter === "all" ? idx : systemFilter;
                const parsed = parseTierHeading(rw.title);
                const cleanTitle = parsed.cleanTitle || rw.title;

                return (
                  <div
                    key={actualIdx}
                    className="rounded-3xl border border-border bg-card p-6 sm:p-8 space-y-6 shadow-xs"
                  >
                    {/* Header: Industry & Title */}
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
                      <div className="space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge tone="primary" className="text-3xs font-mono tracking-wider uppercase">
                            {rw.industry || "Production System"}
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
                        SYSTEM #{actualIdx + 1}
                      </Badge>
                    </div>

                    {/* Side-by-Side: Organization Context | Why Python Works Here */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="rounded-2xl border border-border bg-muted p-4 sm:p-5 space-y-2">
                        <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                          <Globe size={14} className="text-primary-text" /> Organization Context
                        </span>
                        <p className="text-xs sm:text-sm text-foreground leading-relaxed">
                          {rw.company_context || "Mission-critical enterprise infrastructure deployed in production environments."}
                        </p>
                      </div>

                      <div className="rounded-2xl border border-primary-border bg-primary-subtle p-4 sm:p-5 space-y-2">
                        <span className="text-xs font-bold uppercase tracking-wider text-primary-text flex items-center gap-1.5">
                          <Zap size={14} /> Why Python Works Here
                        </span>
                        <p className="text-xs sm:text-sm text-foreground leading-relaxed">
                          {rw.explanation || "Python provides expressive syntax, robust standard libraries, and battle-tested execution stability."}
                        </p>
                      </div>
                    </div>

                    {/* Production Code Wrapper */}
                    {rw.code ? (
                      <div className="space-y-2">
                        <div className="flex items-center justify-between text-xs text-muted-foreground">
                          <span className="font-bold uppercase tracking-wider flex items-center gap-1.5">
                            <Code2 size={14} className="text-success-text" /> Production Code Wrapper
                          </span>
                          <button
                            type="button"
                            aria-label="Copy code to clipboard"
                            onClick={() => handleCopy(rw.code || "", `rw-${actualIdx}`)}
                            className={`inline-flex items-center gap-1 rounded-md border border-border bg-card px-2 py-1 text-2xs font-medium hover:bg-muted transition-colors ${focusRing}`}
                          >
                            {copiedSnippet === `rw-${actualIdx}` ? (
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
                        <CodeCard
                          code={rw.code}
                          caption={cleanTitle}
                          runnable={true}
                          expectedOutput={rw.output}
                        />
                      </div>
                    ) : null}
                  </div>
                );
              })}
          </div>
        </section>
      ) : null}

      {/* -------------------------------------------------------------
          06 / INDUSTRY CASE STUDY (if present)
      ------------------------------------------------------------- */}
      {caseStudy ? (
        <section id="case-study" className="rounded-3xl border border-border bg-card p-6 sm:p-10 space-y-6 shadow-xs scroll-mt-28">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
            <div className="space-y-1">
              <span className="text-xs font-bold uppercase tracking-wider text-highlight-text">
                Industry Architecture Deep Dive
              </span>
              <h2 className="text-xl sm:text-2xl font-bold text-foreground">
                Case Study: {caseStudy.company || "Enterprise Scale"}
              </h2>
            </div>
            {caseStudy.scale ? (
              <Badge tone="primary" className="text-xs font-mono">{caseStudy.scale}</Badge>
            ) : null}
          </div>

          {caseStudy.architecture_overview || caseStudy.how_they_use_it ? (
            <p className="text-sm text-foreground leading-relaxed">
              {caseStudy.architecture_overview || caseStudy.how_they_use_it}
            </p>
          ) : null}

          {caseStudy.code_pattern ? (
            <CodeCard code={caseStudy.code_pattern} caption="Production Architecture Pattern" runnable={true} />
          ) : null}

          {caseStudy.key_takeaways?.length ? (
            <div className="space-y-2">
              <span className="text-xs font-bold uppercase tracking-wider text-primary-text">Architecture Takeaways:</span>
              <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs sm:text-sm">
                {caseStudy.key_takeaways.map((takeaway, tIdx) => (
                  <li key={tIdx} className="flex items-start gap-2 rounded-xl border border-border bg-muted p-3">
                    <CheckCircle2 size={14} className="text-primary-text shrink-0 mt-0.5" />
                    <span>{takeaway}</span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </section>
      ) : null}

      {/* -------------------------------------------------------------
          07 / GUIDED HANDS-ON LABS
      ------------------------------------------------------------- */}
      {guidedExercises.length > 0 ? (
        <section id="guided-exercises" className="space-y-6 scroll-mt-28">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-primary-text">
            <Sparkles size={14} />
            <span>Guided Hands-on Labs</span>
          </div>

          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
                Step-by-Step Guided Coding Labs
              </h2>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-success-border bg-success-subtle px-3 py-1 text-xs font-semibold text-success-text">
                <Sparkles size={12} />
                {guidedExercises.length} Structured Challenges
              </span>
            </div>
            <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
              Work through these guided challenges to reinforce your practical coding skills. Follow the instructions, explore hints if you need a clue, and test your solution with the interactive runner:
            </p>
          </div>

          <div className="space-y-8">
            {guidedExercises.map((ex, idx) => {
              const isSolutionRevealed = Boolean(revealedExerciseSolutions[idx]);
              const areHintsRevealed = Boolean(revealedHints[idx]);
              const parsed = parseTierHeading(ex.title);
              const tierBadge =
                idx === 0
                  ? { label: "Level 1 · Foundation", dot: "bg-success", text: "text-success-text", border: "border-success-border", bg: "bg-success-subtle" }
                  : idx === 1
                  ? { label: "Level 2 · Applied", dot: "bg-warning", text: "text-warning-text", border: "border-warning-border", bg: "bg-warning-subtle" }
                  : { label: "Level 3 · Architecture Lab", dot: "bg-highlight", text: "text-highlight-text", border: "border-highlight-border", bg: "bg-highlight-subtle" };

              return (
                <div
                  key={idx}
                  className="rounded-3xl border border-border bg-card p-6 sm:p-8 space-y-6 shadow-xs"
                >
                  {/* Lab Header */}
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold ${tierBadge.bg} ${tierBadge.text} border ${tierBadge.border}`}>
                          <span className={`h-2 w-2 rounded-full ${tierBadge.dot} shrink-0`} aria-hidden="true" />
                          <span>{tierBadge.label}</span>
                        </span>
                        {ex.type ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-muted text-muted-foreground border border-border">
                            {ex.type}
                          </span>
                        ) : null}
                      </div>
                      <h3 className="text-lg sm:text-xl font-bold text-foreground">
                        {parsed.cleanTitle || ex.title}
                      </h3>
                    </div>
                    {ex.xp_reward ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-warning-subtle text-warning-text border border-warning-border font-mono">
                        <Zap size={12} /> +{ex.xp_reward} XP
                      </span>
                    ) : null}
                  </div>

                  {/* Instructions */}
                  {ex.instructions ? (
                    <div className="rounded-2xl border border-border bg-muted p-4 sm:p-5 space-y-2">
                      <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                        <HelpCircle size={14} className="text-primary-text" /> Goal &amp; Specifications
                      </span>
                      <p className="text-sm text-foreground leading-relaxed font-medium">
                        {ex.instructions}
                      </p>
                    </div>
                  ) : null}

                  {/* Expandable Hints */}
                  {ex.hints?.length ? (
                    <div className="space-y-2">
                      <button
                        type="button"
                        aria-expanded={areHintsRevealed}
                        aria-controls={`lab-hints-${idx}`}
                        onClick={() => toggleHint(idx)}
                        className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border border-warning-border bg-warning-subtle text-xs font-semibold text-warning-text hover:bg-warning-subtle transition-all cursor-pointer ${focusRing}`}
                      >
                        <Lightbulb size={13} className="text-warning-text" />
                        <span>
                          {areHintsRevealed ? "Hide Hints" : `Need a hint? (${ex.hints.length} available)`}
                        </span>
                      </button>

                      {areHintsRevealed && (
                        <div
                          id={`lab-hints-${idx}`}
                          className="rounded-2xl border border-warning-border bg-warning-subtle p-4 space-y-2 text-xs sm:text-sm"
                        >
                          <span className="text-xs font-bold uppercase tracking-wider text-warning-text">
                            Helpful Clues:
                          </span>
                          <ul className="space-y-1.5 list-disc pl-5 text-foreground">
                            {ex.hints.map((hint, hIdx) => (
                              <li key={hIdx} className="leading-relaxed">
                                {renderCodePills(hint)}
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>
                  ) : null}

                  {/* Runnable Starter Code */}
                  {ex.starter_code ? (
                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-xs text-muted-foreground">
                        <span className="font-bold uppercase tracking-wider flex items-center gap-1.5">
                          <Terminal size={14} className="text-primary-text" /> Interactive Workspace
                        </span>
                        <span className="text-2xs text-muted-foreground">Edit &amp; click &ldquo;Run Code&rdquo; to test</span>
                      </div>
                      <CodeCard
                        code={ex.starter_code}
                        caption={`${(parsed.cleanTitle || ex.title).toLowerCase().replace(/[^a-z0-9]+/g, "_")}.py`}
                        runnable={true}
                        expectedOutput={ex.expected_output}
                      />
                    </div>
                  ) : null}

                  {/* Common Mistakes */}
                  {ex.common_mistakes?.length ? (
                    <div className="rounded-2xl border border-border bg-muted p-4 space-y-2">
                      <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                        <Bug size={13} className="text-danger-text" /> Watch Out For:
                      </span>
                      <ul className="space-y-1 list-disc pl-5 text-xs text-muted-foreground">
                        {ex.common_mistakes.map((mistake, mIdx) => (
                          <li key={mIdx}>{renderCodePills(mistake)}</li>
                        ))}
                      </ul>
                    </div>
                  ) : null}

                  {/* Model Solution Toggle */}
                  {ex.solution ? (
                    <div className="space-y-3 pt-1 border-t border-border-subtle">
                      <div className="flex items-center justify-between">
                        <button
                          type="button"
                          aria-expanded={isSolutionRevealed}
                          aria-controls={`lab-solution-${idx}`}
                          onClick={() => toggleExerciseSolution(idx)}
                          className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl border border-border bg-muted hover:bg-card text-xs font-semibold text-foreground transition-all cursor-pointer ${focusRing}`}
                        >
                          {isSolutionRevealed ? (
                            <>
                              <EyeOff size={13} className="text-muted-foreground" />
                              <span>Hide Reference Solution</span>
                            </>
                          ) : (
                            <>
                              <Eye size={13} className="text-primary-text" />
                              <span>Reveal Reference Solution</span>
                            </>
                          )}
                        </button>
                        {isSolutionRevealed && (
                          <span className="text-2xs text-muted-foreground">
                            Compare your approach with the verified solution
                          </span>
                        )}
                      </div>

                      {isSolutionRevealed && (
                        <div
                          id={`lab-solution-${idx}`}
                          className="rounded-2xl border border-success-border bg-success-subtle p-4 sm:p-5 space-y-3"
                        >
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-bold text-success-text flex items-center gap-1.5">
                              <CheckCircle2 size={14} /> Verified Solution
                            </span>
                            <button
                              type="button"
                              aria-label="Copy solution code"
                              onClick={() => handleCopy(ex.solution || "", `lab-sol-${idx}`)}
                              className={`inline-flex items-center gap-1 rounded-md border border-border bg-card px-2 py-1 text-2xs font-medium hover:bg-muted transition-colors ${focusRing}`}
                            >
                              {copiedSnippet === `lab-sol-${idx}` ? (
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
                          <CodeCard
                            code={ex.solution}
                            caption={`${(parsed.cleanTitle || ex.title).toLowerCase().replace(/[^a-z0-9]+/g, "_")}_solution.py`}
                            runnable={true}
                            expectedOutput={ex.expected_output}
                          />
                        </div>
                      )}
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
        </section>
      ) : null}

      {/* -------------------------------------------------------------
          08 / PRACTICE TASKS (Revealable Solutions)
      ------------------------------------------------------------- */}
      {practiceTasks.length > 0 ? (
        <section id="practice-tasks" className="space-y-6 scroll-mt-28">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-primary-text">
            <Terminal size={14} />
            <span>Practice Tasks</span>
          </div>

          <div className="space-y-3">
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
              Open-Ended Practice Tasks
            </h2>
            <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
              Apply what you&apos;ve learned with these hands-on challenges. Write your solution in the browser editor, meet the specifications, and verify your output:
            </p>
          </div>

          <div className="space-y-8">
            {practiceTasks.map((task, idx) => {
              const isSolutionRevealed = Boolean(revealedSolutions[idx]);

              return (
                <div
                  key={idx}
                  className="rounded-3xl border border-border bg-card p-6 sm:p-8 space-y-6 shadow-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-primary-subtle text-primary-text border border-primary-border">
                          Task 0{idx + 1} · Open-Ended Challenge
                        </span>
                        {task.time ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-muted text-muted-foreground border border-border">
                            <Clock size={12} /> ~{task.time} mins
                          </span>
                        ) : null}
                      </div>
                      <h3 className="text-lg sm:text-xl font-bold text-foreground">
                        {task.title}
                      </h3>
                    </div>
                    <Badge tone="primary" className="text-xs font-mono">
                      CHALLENGE #{idx + 1}
                    </Badge>
                  </div>

                  {task.description ? (
                    <div className="rounded-2xl border border-border bg-muted p-4 sm:p-5 space-y-2">
                      <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                        <HelpCircle size={14} className="text-primary-text" /> Challenge Scenario
                      </span>
                      <p className="text-sm text-foreground leading-relaxed">
                        {task.description}
                      </p>
                    </div>
                  ) : null}

                  {task.requirements?.length ? (
                    <div className="rounded-2xl border border-primary-border bg-primary-subtle p-4 sm:p-5 space-y-2.5">
                      <span className="text-xs font-bold uppercase tracking-wider text-primary-text flex items-center gap-1.5">
                        <CheckCircle2 size={14} /> Requirements
                      </span>
                      <ul className="space-y-2 text-xs sm:text-sm text-foreground">
                        {task.requirements.map((req, rIdx) => (
                          <li key={rIdx} className="flex items-start gap-2.5">
                            <CheckCircle2 size={15} className="text-primary-text shrink-0 mt-0.5" />
                            <span className="leading-relaxed">{renderCodePills(req)}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : null}

                  {task.starterCode ? (
                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-xs text-muted-foreground">
                        <span className="font-bold uppercase tracking-wider flex items-center gap-1.5">
                          <Code2 size={14} className="text-success-text" /> Starter Template
                        </span>
                        <span className="text-2xs text-muted-foreground">Edit &amp; click &ldquo;Run Code&rdquo;</span>
                      </div>
                      <CodeCard
                        code={task.starterCode}
                        caption={`${task.title.toLowerCase().replace(/[^a-z0-9]+/g, "_")}.py`}
                        runnable={true}
                      />
                    </div>
                  ) : null}

                  {task.modelCode ? (
                    <div className="space-y-3 pt-1 border-t border-border-subtle">
                      <div className="flex items-center justify-between">
                        <button
                          type="button"
                          aria-expanded={isSolutionRevealed}
                          aria-controls={`practice-solution-${idx}`}
                          onClick={() => toggleSolution(idx)}
                          className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl border border-border bg-muted hover:bg-card text-xs font-semibold text-foreground transition-all cursor-pointer ${focusRing}`}
                        >
                          {isSolutionRevealed ? (
                            <>
                              <EyeOff size={13} className="text-muted-foreground" />
                              <span>Hide Model Solution</span>
                            </>
                          ) : (
                            <>
                              <Eye size={13} className="text-primary-text" />
                              <span>Show Model Solution</span>
                            </>
                          )}
                        </button>
                        {isSolutionRevealed && (
                          <span className="text-2xs text-muted-foreground">
                            Compare your approach against the reference code
                          </span>
                        )}
                      </div>

                      {isSolutionRevealed && (
                        <div
                          id={`practice-solution-${idx}`}
                          className="rounded-2xl border border-success-border bg-success-subtle p-4 sm:p-5 space-y-3"
                        >
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-bold text-success-text flex items-center gap-1.5">
                              <CheckCircle2 size={14} /> Reference Model Solution
                            </span>
                            <button
                              type="button"
                              aria-label="Copy solution code"
                              onClick={() => handleCopy(task.modelCode || "", `task-sol-${idx}`)}
                              className={`inline-flex items-center gap-1 rounded-md border border-border bg-card px-2 py-1 text-2xs font-medium hover:bg-muted transition-colors ${focusRing}`}
                            >
                              {copiedSnippet === `task-sol-${idx}` ? (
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
                          <CodeCard
                            code={task.modelCode}
                            caption={`${task.title.toLowerCase().replace(/[^a-z0-9]+/g, "_")}_solution.py`}
                            runnable={true}
                          />
                        </div>
                      )}
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
        </section>
      ) : null}

      {/* -------------------------------------------------------------
          09 / SELF-CHECK CONCEPT BOOSTER
      ------------------------------------------------------------- */}
      {quizBooster.length > 0 ? (
        <section id="quiz-booster" className="space-y-6 scroll-mt-28">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-primary-text">
            <HelpCircle size={14} />
            <span>Interactive Knowledge Check</span>
          </div>

          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
                Self-Check Concept Booster
              </h2>
              <span className="text-xs font-mono px-3 py-1 rounded-full bg-primary-subtle border border-primary-border text-primary-text font-bold">
                {Object.keys(selectedQuizAnswers).length} / {quizBooster.length} Answered
              </span>
            </div>
            <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
              Test your understanding with these practice questions before moving to the scored exam. Select an answer to reveal instant feedback and detailed explanations:
            </p>
          </div>

          {/* Stepper Tabs Bar for Questions */}
          <div
            role="tablist"
            aria-label="Quiz booster questions"
            className="flex items-center gap-1.5 overflow-x-auto pb-1 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden"
          >
            {quizBooster.map((item, qIdx) => {
              const hasAnswered = selectedQuizAnswers[qIdx] !== undefined;
              const isCorrect = hasAnswered && selectedQuizAnswers[qIdx] === item.answer;
              const isActive = activeQuizIndex === qIdx;

              return (
                <button
                  key={qIdx}
                  type="button"
                  role="tab"
                  id={`quiz-tab-${qIdx}`}
                  aria-controls={`quiz-panel-${qIdx}`}
                  aria-selected={isActive}
                  aria-label={`Question ${qIdx + 1}${
                    hasAnswered
                      ? isCorrect
                        ? ", answered correctly"
                        : ", answered incorrectly"
                      : ", unanswered"
                  }`}
                  onClick={() => setActiveQuizIndex(qIdx)}
                  className={`shrink-0 inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl border text-xs font-bold transition-all cursor-pointer ${focusRing} ${
                    isActive
                      ? "border-primary bg-primary text-primary-foreground shadow-xs"
                      : hasAnswered
                      ? isCorrect
                        ? "border-success-border bg-success-subtle text-success-text"
                        : "border-danger-border bg-danger-subtle text-danger-text"
                      : "border-border bg-card text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <span>Q{qIdx + 1}</span>
                  {hasAnswered && (
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        isCorrect ? "bg-success" : "bg-danger"
                      }`}
                      aria-hidden="true"
                    />
                  )}
                </button>
              );
            })}
          </div>

          {/* Active Question Card */}
          {(() => {
            const currentQ = quizBooster[activeQuizIndex];
            if (!currentQ) return null;
            const selectedOpt = selectedQuizAnswers[activeQuizIndex];
            const hasAnswered = selectedOpt !== undefined;
            const isCorrect = hasAnswered && selectedOpt === currentQ.answer;

            // Split prompt by <pre> tag if present
            const preMatch = currentQ.q.match(/^(.*?)<pre>([\s\S]*?)<\/pre>$/);
            const promptText = preMatch ? preMatch[1] : currentQ.q;
            const promptCode = preMatch ? preMatch[2] : null;

            return (
              <div
                id={`quiz-panel-${activeQuizIndex}`}
                role="tabpanel"
                aria-labelledby={`quiz-tab-${activeQuizIndex}`}
                className="rounded-3xl border border-border bg-card p-6 sm:p-8 space-y-6 shadow-xs"
              >
                {/* Question Header */}
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
                  <div className="flex items-center gap-2">
                    <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-primary-subtle text-primary-text font-mono text-xs font-bold border border-primary-border">
                      {activeQuizIndex + 1}
                    </span>
                    <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                      Question {activeQuizIndex + 1} of {quizBooster.length}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    {currentQ.difficulty && (
                      <span className="text-3xs font-mono px-2 py-0.5 rounded-full bg-muted text-muted-foreground border border-border capitalize">
                        {currentQ.difficulty}
                      </span>
                    )}
                    {currentQ.kind && (
                      <span className="text-3xs font-mono px-2 py-0.5 rounded-full bg-primary-subtle text-primary-text border border-primary-border capitalize">
                        {currentQ.kind.replace(/-/g, " ")}
                      </span>
                    )}
                  </div>
                </div>

                {/* Prompt */}
                <div className="space-y-3">
                  <h3 className="text-base sm:text-lg font-bold text-foreground leading-snug">
                    {promptText}
                  </h3>
                  {promptCode ? (
                    <div className="rounded-xl border border-border bg-muted p-3.5 font-mono text-xs text-foreground overflow-x-auto leading-relaxed">
                      {promptCode}
                    </div>
                  ) : null}
                </div>

                {/* Options List */}
                <div
                  role="radiogroup"
                  aria-label="Answer options"
                  className="grid grid-cols-1 gap-2.5"
                >
                  {currentQ.options.map((opt, optIdx) => {
                    const isSelected = selectedOpt === optIdx;
                    const isTargetCorrect = optIdx === currentQ.answer;

                    let btnClass = "border-border bg-muted hover:bg-card hover:border-primary-border text-foreground";
                    let badgeClass = "border-border bg-card text-muted-foreground";

                    if (hasAnswered) {
                      if (isTargetCorrect) {
                        btnClass = "border-success-border bg-success-subtle text-success-text font-semibold";
                        badgeClass = "border-success-border bg-success text-success-foreground font-bold";
                      } else if (isSelected) {
                        btnClass = "border-danger-border bg-danger-subtle text-danger-text font-semibold";
                        badgeClass = "border-danger-border bg-danger text-danger-foreground font-bold";
                      } else {
                        btnClass = "border-border-subtle bg-muted opacity-60 text-muted-foreground";
                        badgeClass = "border-border-subtle bg-card text-muted-foreground";
                      }
                    }

                    return (
                      <button
                        key={optIdx}
                        type="button"
                        role="radio"
                        aria-checked={isSelected}
                        disabled={hasAnswered}
                        onClick={() => handleQuizAnswer(activeQuizIndex, optIdx)}
                        className={`p-3.5 sm:p-4 rounded-2xl border text-left transition-all cursor-pointer flex items-center gap-3.5 ${focusRing} ${btnClass}`}
                      >
                        <span
                          className={`h-7 w-7 rounded-xl border flex items-center justify-center text-xs font-mono shrink-0 transition-colors ${badgeClass}`}
                        >
                          {String.fromCharCode(65 + optIdx)}
                        </span>
                        <span className="text-xs sm:text-sm leading-relaxed flex-1">
                          {opt}
                        </span>
                        {hasAnswered && isTargetCorrect && (
                          <CheckCircle2 size={18} className="text-success-text shrink-0" />
                        )}
                        {hasAnswered && isSelected && !isTargetCorrect && (
                          <XCircle size={18} className="text-danger-text shrink-0" />
                        )}
                      </button>
                    );
                  })}
                </div>

                {/* Explanation Banner */}
                {hasAnswered && (
                  <div
                    className={`rounded-2xl border p-4 sm:p-5 space-y-2 animate-in fade-in duration-200 ${
                      isCorrect
                        ? "border-success-border bg-success-subtle text-success-text"
                        : "border-danger-border bg-danger-subtle text-danger-text"
                    }`}
                  >
                    <div className="flex items-center gap-2 font-bold text-xs sm:text-sm">
                      {isCorrect ? (
                        <>
                          <CheckCircle2 size={16} className="text-success-text shrink-0" />
                          <span>Spot on! Excellent deduction.</span>
                        </>
                      ) : (
                        <>
                          <XCircle size={16} className="text-danger-text shrink-0" />
                          <span>Not quite. Let&apos;s review the core principle:</span>
                        </>
                      )}
                    </div>
                    {currentQ.explain && (
                      <p className="text-xs sm:text-sm text-foreground leading-relaxed pl-6">
                        {renderCodePills(currentQ.explain)}
                      </p>
                    )}
                  </div>
                )}

                {/* Navigation Footer */}
                <div className="flex items-center justify-between pt-2 border-t border-border-subtle">
                  <button
                    type="button"
                    disabled={activeQuizIndex === 0}
                    onClick={() => setActiveQuizIndex((prev) => Math.max(0, prev - 1))}
                    className="px-3.5 py-1.5 rounded-xl border border-border bg-card text-xs font-semibold text-muted-foreground hover:text-foreground disabled:opacity-30 disabled:pointer-events-none transition-all cursor-pointer"
                  >
                    ◀ Previous
                  </button>

                  <div className="flex items-center gap-1.5 text-xs text-muted-foreground font-mono">
                    <span>{activeQuizIndex + 1}</span>
                    <span>/</span>
                    <span>{quizBooster.length}</span>
                  </div>

                  <button
                    type="button"
                    disabled={activeQuizIndex === quizBooster.length - 1}
                    onClick={() => setActiveQuizIndex((prev) => Math.min(quizBooster.length - 1, prev + 1))}
                    className="px-4 py-1.5 rounded-xl border border-primary bg-primary text-primary-foreground text-xs font-bold hover:opacity-90 disabled:opacity-30 disabled:pointer-events-none transition-all cursor-pointer flex items-center gap-1 shadow-xs"
                  >
                    <span>Next</span>
                    <ChevronRight size={14} />
                  </button>
                </div>
              </div>
            );
          })()}
        </section>
      ) : null}

      {/* -------------------------------------------------------------
          10 / KEY TAKEAWAYS
      ------------------------------------------------------------- */}
      {keyTakeaways.length > 0 ? (
        <section id="key-takeaways" className="space-y-6 scroll-mt-28">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-primary-text">
            <Sparkles size={14} />
            <span>Key Takeaways</span>
          </div>

          <div className="space-y-3">
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
              Key Points &amp; Concept Review
            </h2>
            <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
              Review these foundational architectural principles and takeaways before heading into the quiz:
            </p>
          </div>

          <div className="rounded-3xl border border-primary-border bg-primary-subtle p-6 sm:p-8 space-y-4 shadow-xs">
            <ul className="grid grid-cols-1 md:grid-cols-2 gap-3.5 text-sm">
              {keyTakeaways.map((point, pIdx) => (
                <li key={pIdx} className="flex items-start gap-2.5 rounded-xl border border-border bg-card p-3.5 shadow-2xs">
                  <CheckCircle2 size={16} className="text-primary-text shrink-0 mt-0.5" />
                  <span className="text-foreground leading-relaxed font-medium">{renderCodePills(point)}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>
      ) : null}

      {/* -------------------------------------------------------------
          09 / STUDY GUIDE & FAQ
      ------------------------------------------------------------- */}
      {faq.length > 0 ? (
        <section id="study-guide" className="space-y-6 pt-8 border-t border-border scroll-mt-28">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-primary-text">
                <HelpCircle size={14} />
                <span>Study Guide &amp; FAQ</span>
              </div>
              <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
                Frequently Asked Questions &amp; Pro Tips
              </h2>
            </div>
            <Badge tone="primary" className="text-xs font-mono">
              FAQ &amp; References
            </Badge>
          </div>

          {/* Growth mindset note */}
          <div className="rounded-3xl border border-info-border bg-gradient-to-r from-info-subtle via-card to-card p-6 sm:p-7 shadow-xs space-y-3">
            <div className="flex items-center gap-2.5 text-info-text font-bold text-sm sm:text-base">
              <Lightbulb size={20} className="text-info-text shrink-0" />
              <span>Growth Mindset: Intuition Solidifies with Hands-on Execution</span>
            </div>
            <p className="text-sm sm:text-base text-foreground leading-relaxed">
              Mastery develops through iterative experimentation. Every software engineer refines their mental models by testing code, observing outputs, and troubleshooting errors. <strong>Return to these references anytime as you build your own projects.</strong>
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {faq.map((item, fIdx) => (
              <div
                key={fIdx}
                className="rounded-2xl border border-border bg-card p-5 sm:p-6 space-y-3 shadow-xs hover:border-primary-border transition-all"
              >
                <div className="flex items-center gap-2 text-sm font-bold text-foreground">
                  <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-primary-subtle text-primary-text border border-primary-border">
                    <HelpCircle size={15} />
                  </div>
                  <span>{item.question}</span>
                </div>
                <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed pl-9">
                  {renderCodePills(item.answer)}
                </p>
              </div>
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}
