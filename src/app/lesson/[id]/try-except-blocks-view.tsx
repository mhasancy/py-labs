"use client";

/* eslint-disable @typescript-eslint/no-explicit-any */
import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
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
  Workflow,
} from "lucide-react";
import { Badge } from "@/components/ui";
import { CodeCard } from "@/components/code";
import type { LessonSummary } from "@/lib/assessment-contract";
import lessonData from "../../../../content/lessons/try-except-blocks.json";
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

export function TryExceptBlocksView({ lesson }: { lesson: LessonSummary }) {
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
  const [pathMode, setPathMode] = useState<"success" | "failure">("success");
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
      "path-tracer",
      "ordering-matrix",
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
    { id: "path-tracer", label: "Path Tracer" },
    { id: "ordering-matrix", label: "Clause Order" },
    { id: "examples", label: "Walkthroughs" },
    { id: "pitfalls", label: "Pitfalls" },
    { id: "real-world", label: "Real-World" },
    ...(caseStudy ? [{ id: "case-study", label: "Case Study" }] : []),
    ...(practiceTasks.length ? [{ id: "practice-tasks", label: "Tasks" }] : []),
    { id: "key-takeaways", label: "Takeaways" },
    ...(quizBooster.length ? [{ id: "quiz-booster", label: "Self-Check" }] : []),
    { id: "study-guide", label: "Guide" },
  ];

  // Interactive four-clause execution path tracer
  const pathSteps: Record<"success" | "failure", { step: string; desc: string; cls: string }[]> = {
    success: [
      { step: "try", desc: "Runs first. No exception is raised in this path.", cls: "border-primary-border bg-primary-subtle text-primary-text" },
      { step: "else", desc: "Runs because try completed with no exception.", cls: "border-success-border bg-success-subtle text-success-text" },
      { step: "finally", desc: "Always runs last, success or failure.", cls: "border-warning-border bg-warning-subtle text-warning-text" },
    ],
    failure: [
      { step: "try", desc: "Runs first, then raises an exception partway through.", cls: "border-primary-border bg-primary-subtle text-primary-text" },
      { step: "except", desc: "Runs because a matching exception type was raised. else is skipped entirely.", cls: "border-danger-border bg-danger-subtle text-danger-text" },
      { step: "finally", desc: "Always runs last, success or failure.", cls: "border-warning-border bg-warning-subtle text-warning-text" },
    ],
  };

  const orderingGroups = {
    correct: {
      label: "Correct Ordering",
      icon: CheckCircle2,
      color: "text-success-text",
      items: [
        { sig: "except ValueError:", desc: "Most specific — a value that's the wrong content." },
        { sig: "except ArithmeticError:", desc: "More general — parent of ZeroDivisionError, OverflowError." },
        { sig: "except Exception:", desc: "Broad catch-all fallback, listed last." },
      ],
    },
    incorrect: {
      label: "Unreachable Ordering",
      icon: XCircle,
      color: "text-danger-text",
      items: [
        { sig: "except Exception:", desc: "Catches everything first — every clause below this is dead code." },
        { sig: "except ValueError:", desc: "Never reached; Exception above already matched." },
      ],
    },
    multi: {
      label: "Multi-Type Catch",
      icon: Code2,
      color: "text-primary-text",
      items: [
        { sig: "except (ValueError, TypeError) as err:", desc: "One handler for either of two unrelated exception types." },
        { sig: "except (KeyError, IndexError):", desc: "Both subclass LookupError but this form works even for unrelated types." },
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
              MODULE 08 · LESSON 02
            </div>
          </div>
        </div>

        <div className="space-y-2">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
            {lesson.title}
          </h1>
          <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
            {lesson.summary ||
              "Master the full try/except/else/finally clause set: narrow exception scoping, multi-type catches, correct handler ordering, and guaranteed cleanup that runs on every execution path."}
          </p>
        </div>

        <div className="pt-2 border-t border-border-subtle">
          <span className="text-2xs font-bold uppercase tracking-wider text-muted-foreground block mb-2">
            Core Learning Milestones:
          </span>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {[
              { label: "Four Clauses", sub: "try / except / else / finally" },
              { label: "Narrow Scoping", sub: "Only wrap what can fail" },
              { label: "Handler Ordering", sub: "Specific before general" },
              { label: "Guaranteed Cleanup", sub: "finally on every path" },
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
            <div className="text-xs text-muted-foreground mt-0.5">Builds on errors-exceptions</div>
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
            Four Clauses, One Predictable Contract
          </h2>
          <div className="text-sm sm:text-base text-foreground leading-relaxed space-y-3">
            <p>
              A full {renderCodePills("`try`")} statement has up to four clauses, each with a precise contract: {renderCodePills("`try`")} runs the risky code, {renderCodePills("`except`")} runs only if a matching exception was raised, {renderCodePills("`else`")} runs only if <strong>no</strong> exception was raised, and {renderCodePills("`finally`")} runs <strong>unconditionally</strong> — success, failure, or even a {renderCodePills("`return`")} inside the block.
            </p>
            <p>
              Keeping the {renderCodePills("`try`")} block narrow — wrapping only the one call that can actually fail — means an unrelated bug elsewhere in the function is never accidentally swallowed by a broad {renderCodePills("`except`")}.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-2">
              <div className="rounded-2xl border border-danger-border bg-danger-subtle p-4 sm:p-5 space-y-2">
                <span className="text-xs font-bold text-danger-text flex items-center gap-1.5">
                  <XCircle size={14} /> Too Broad: swallows unrelated bugs
                </span>
                <div className="rounded-lg border border-border bg-card p-3 font-mono text-xs text-foreground">
                  try:<br />
                  &nbsp;&nbsp;data = parse(raw)<br />
                  &nbsp;&nbsp;db.save(data)<br />
                  except Exception: ...
                </div>
              </div>
              <div className="rounded-2xl border border-success-border bg-success-subtle p-4 sm:p-5 space-y-2">
                <span className="text-xs font-bold text-success-text flex items-center gap-1.5">
                  <CheckCircle2 size={14} /> Narrow: only the risky call
                </span>
                <div className="rounded-lg border border-border bg-card p-3 font-mono text-xs text-foreground">
                  try:<br />
                  &nbsp;&nbsp;data = parse(raw)<br />
                  except ValueError: ...<br />
                  db.save(data)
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
            {renderCodePills("`try`/`except`/`else`/`finally`")} is like <strong>a restaurant kitchen order ticket</strong>: {renderCodePills("`try`")} cooks the dish, {renderCodePills("`except`")} handles a burnt dish by remaking it, {renderCodePills("`else`")} plates it only if it came out right, and {renderCodePills("`finally`")} always wipes down the station — whether the dish succeeded or had to be thrown out.
          </p>
        </div>

        <div className="rounded-3xl border border-border bg-card p-6 sm:p-8 space-y-6 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
            <div className="space-y-1">
              <span className="text-xs font-bold uppercase tracking-wider text-primary-text">
                Full Contract in Action
              </span>
              <h3 className="text-lg sm:text-xl font-bold text-foreground">
                Tracing Both Execution Paths
              </h3>
            </div>
          </div>
          <p className="text-sm text-muted-foreground leading-relaxed">
            Run the snippet below to see exactly which clauses fire on a success path versus a failure path:
          </p>
          <CodeCard
            code={workedExamples[0]?.solution ||
              `def process_payment(amount, balance):\n    try:\n        if amount <= 0:\n            raise ValueError("Non-positive amount")\n        new_balance = balance - amount\n    except ValueError as err:\n        print("Failure path:", err)\n        return balance\n    else:\n        print("Success path")\n        return new_balance\n    finally:\n        print("Cleanup always runs")`}
            caption="four_clause_paths.py — Press 'Run Code' to execute in your browser"
            runnable={true}
            expectedOutput={workedExamples[0]?.output}
          />
        </div>

        <div className="rounded-2xl border border-primary-border bg-gradient-to-b from-primary-subtle to-transparent p-5 sm:p-6 space-y-4 shadow-xs">
          <div className="flex items-center gap-2 text-primary-text font-bold text-sm tracking-wide uppercase">
            <Zap size={16} /> Clause Glossary: Core Concepts
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 pt-1">
            <div className="rounded-xl border border-border bg-card p-4 space-y-1.5 shadow-xs hover:border-primary-border transition-all">
              <div className="flex items-center justify-between">
                <span className="font-bold text-sm text-foreground font-mono text-primary-text">Narrow try Scope</span>
                <Badge tone="primary" className="text-3xs">Best Practice</Badge>
              </div>
              <p className="text-sm text-foreground leading-relaxed">
                Wrap only the statement that can actually raise, not the whole function body.
              </p>
            </div>
            <div className="rounded-xl border border-border bg-card p-4 space-y-1.5 shadow-xs hover:border-warning-border transition-all">
              <div className="flex items-center justify-between">
                <span className="font-bold text-sm text-foreground font-mono text-warning-text">Bare raise</span>
                <Badge tone="warn" className="text-3xs">Re-raise</Badge>
              </div>
              <p className="text-sm text-foreground leading-relaxed">
                {renderCodePills("`raise`")} with no argument inside an {renderCodePills("`except`")} block re-raises the current exception with its original traceback intact.
              </p>
            </div>
            <div className="rounded-xl border border-border bg-card p-4 space-y-1.5 shadow-xs hover:border-highlight-border transition-all">
              <div className="flex items-center justify-between">
                <span className="font-bold text-sm text-foreground font-mono text-highlight-text">Tuple Catch</span>
                <Badge tone="neutral" className="text-3xs">Multi-Type</Badge>
              </div>
              <p className="text-sm text-foreground leading-relaxed">
                {renderCodePills("`except (ValueError, TypeError) as err:`")} handles either type with one shared handler.
              </p>
            </div>
            <div className="rounded-xl border border-border bg-card p-4 space-y-1.5 shadow-xs hover:border-success-border transition-all">
              <div className="flex items-center justify-between">
                <span className="font-bold text-sm text-foreground font-mono text-success-text">finally Guarantee</span>
                <Badge tone="good" className="text-3xs">Cleanup</Badge>
              </div>
              <p className="text-sm text-foreground leading-relaxed">
                Runs even if {renderCodePills("`try`")} or {renderCodePills("`except`")} contains a {renderCodePills("`return`")} — never put a competing {renderCodePills("`return`")} inside {renderCodePills("`finally`")} itself.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 02 / INTERACTIVE EXECUTION PATH TRACER */}
      <section id="path-tracer" className="space-y-6 scroll-mt-28">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-primary-text">
          <Sliders size={14} />
          <span>02 / Path Tracer</span>
        </div>

        <div className="rounded-3xl border border-border bg-card p-6 sm:p-8 space-y-6 shadow-xs">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xl font-bold text-foreground">
                Interactive Tracer: Which Clauses Actually Run?
              </h3>
              <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-primary-subtle text-primary-text border border-primary-border">
                Toggle the outcome below!
              </span>
            </div>
            <p className="text-sm text-muted-foreground">
              Switch between a success path and a failure path to see exactly which clauses execute, in order:
            </p>
          </div>

          <div
            role="group"
            aria-label="Execution outcome: select one to trace"
            className="rounded-2xl border border-border bg-muted p-4 sm:p-6 flex flex-wrap items-center justify-center gap-2 sm:gap-3 text-sm sm:text-base font-mono"
          >
            <button
              type="button"
              aria-pressed={pathMode === "success"}
              onClick={() => setPathMode("success")}
              className={`px-3 py-1.5 rounded-xl transition-all cursor-pointer border ${focusRing} ${
                pathMode === "success"
                  ? "bg-primary text-primary-foreground ring-4 ring-primary-border scale-105 shadow-md font-bold border-primary"
                  : "bg-card text-primary-text hover:bg-card border-border"
              }`}
            >
              Success Path (no exception)
            </button>
            <button
              type="button"
              aria-pressed={pathMode === "failure"}
              onClick={() => setPathMode("failure")}
              className={`px-3 py-1.5 rounded-xl transition-all cursor-pointer border ${focusRing} ${
                pathMode === "failure"
                  ? "bg-primary text-primary-foreground ring-4 ring-primary-border scale-105 shadow-md font-bold border-primary"
                  : "bg-card text-primary-text hover:bg-card border-border"
              }`}
            >
              Failure Path (exception raised)
            </button>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch gap-3">
            {pathSteps[pathMode].map((s, idx) => (
              <React.Fragment key={s.step}>
                <div className={`flex-1 rounded-2xl border p-4 sm:p-5 space-y-2 ${s.cls}`}>
                  <div className="flex items-center gap-2">
                    <Workflow size={14} />
                    <span className="font-mono font-bold text-sm">{s.step}</span>
                  </div>
                  <p className="text-xs sm:text-sm leading-relaxed text-foreground">{s.desc}</p>
                </div>
                {idx < pathSteps[pathMode].length - 1 ? (
                  <div className="flex items-center justify-center text-muted-foreground sm:rotate-0 rotate-90">
                    <ArrowRight size={18} />
                  </div>
                ) : null}
              </React.Fragment>
            ))}
          </div>

          <p className="text-xs text-muted-foreground leading-relaxed pt-2 border-t border-border-subtle">
            Note: {renderCodePills("`else`")} and {renderCodePills("`except`")} are mutually exclusive for a given try — only one of them ever runs per execution. {renderCodePills("`finally`")} always runs regardless of which path was taken.
          </p>
        </div>
      </section>

      {/* 03 / HANDLER ORDERING MATRIX */}
      <section id="ordering-matrix" className="space-y-6 scroll-mt-28">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-primary-text">
            <GitBranch size={14} />
            <span>03 / Clause Order</span>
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
            Why except Handler Order Matters
          </h2>
          <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
            Python checks {renderCodePills("`except`")} clauses top to bottom and stops at the first match — order from most specific to most general, or later clauses become unreachable dead code.
          </p>
        </div>

        {matrixMode === "cards" ? (
          <div className="rounded-2xl border border-border bg-card p-6 sm:p-8 space-y-6 shadow-xs">
            {(Object.keys(orderingGroups) as Array<keyof typeof orderingGroups>).map((key) => {
              const group = orderingGroups[key];
              const Icon = group.icon;
              return (
                <div key={key} className="space-y-3">
                  <h4 className={`flex items-center gap-1.5 font-mono text-sm font-bold ${group.color}`}>
                    <Icon size={14} />
                    {group.label}
                  </h4>
                  {group.items.map((item, idx) => (
                    <div key={idx} className="rounded-2xl border border-border bg-muted p-4 sm:p-5 space-y-1.5">
                      <code className={`font-mono text-sm font-bold ${group.color}`}>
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
              <h3 className="font-bold text-foreground text-base">Complete Ordering Reference</h3>
              <p className="text-xs sm:text-sm text-muted-foreground">Every pattern across all three categories</p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead>
                  <tr className="border-b border-border bg-muted text-muted-foreground text-xs uppercase font-mono">
                    <th className="p-4">Category</th>
                    <th className="p-4">Pattern</th>
                    <th className="p-4">Notes</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {(Object.keys(orderingGroups) as Array<keyof typeof orderingGroups>).flatMap((key) =>
                    orderingGroups[key].items.map((item, idx) => (
                      <tr key={`${key}-${idx}`} className="hover:bg-muted">
                        <td className="p-4 text-muted-foreground">{idx === 0 ? orderingGroups[key].label : ""}</td>
                        <td className={`p-4 font-mono font-bold ${orderingGroups[key].color}`}>{item.sig}</td>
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
            Progress step-by-step from tracing execution paths through narrowing try scope to truth-testing exception instances:
          </p>
        </div>

        <div className="space-y-8">
          {workedExamples.map((ex: any, idx: number) => {
            const parsed = parseTierHeading(ex.title);
            const meta = [
              { label: "Walkthrough 01", sub: "Foundation", tag: "Path Tracing" },
              { label: "Walkthrough 02", sub: "Building Up", tag: "Narrow Scoping" },
              { label: "Walkthrough 03", sub: "Mastery", tag: "Truth Testing" },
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
            Study the mistakes and clean fixes below before writing production exception-handling code:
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
                        <span>Keep try blocks narrow and never let return statements hide inside finally.</span>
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
            See how scripts, microservices, and high-throughput pipelines rely on the full clause set for reliable cleanup:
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
            <span>Growth Mindset: Clause Order Clicks with Practice</span>
          </div>
          <p className="text-sm sm:text-base text-foreground leading-relaxed">
            Every seasoned engineer once forgot what {renderCodePills("`else`")} on a try statement even did. <strong>No worries if the four clauses feel like a lot right now;</strong> revisit this lesson anytime as you build real error-handling code.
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
              { query: "Python try except else finally clause order explained", desc: "See a clear breakdown of when each clause fires." },
              { query: "Python bare raise re-raise exception traceback preserved", desc: "Understand how re-raising keeps the original traceback intact." },
              { query: "Python except tuple multiple exception types", desc: "Learn the exact syntax for catching several unrelated types at once." },
              { query: "Python finally return statement suppress exception", desc: "See why a return inside finally silently swallows active exceptions." },
              { query: "Python context manager with statement vs try finally", desc: "Compare context managers to manual try/finally cleanup." },
              { query: "Python exception chaining raise from", desc: "Learn how raise ... from preserves the original cause." },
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
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {[
              { name: "bool()", href: "/reference/builtin/builtin-bool", badge: "Truth Test", desc: "Test an exception instance's truthiness based on its args tuple." },
            ].map((ref, idx) => (
              <Link
                key={idx}
                href={ref.href}
                className="group flex flex-col justify-between rounded-2xl border border-border bg-muted hover:border-primary-border hover:bg-card p-4 space-y-2 transition-all shadow-2xs"
              >
                <div className="space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-sm font-bold text-primary-text group-hover:underline">{ref.name}</span>
                    <Badge tone="neutral" className="text-3xs font-mono">{ref.badge}</Badge>
                  </div>
                  <p className="text-xs text-muted-foreground leading-relaxed">{ref.desc}</p>
                </div>
                <div className="flex items-center gap-1 text-2xs font-semibold text-primary-text group-hover:text-primary-text pt-1">
                  <span>View reference</span>
                  <ArrowRight size={12} className="transition-transform group-hover:translate-x-0.5" />
                </div>
              </Link>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Official External Guides:</span>
            <a
              href="https://docs.python.org/3/tutorial/errors.html#handling-exceptions"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-xs text-primary-text hover:underline font-medium"
            >
              <span>Python Tutorial — Handling Exceptions</span>
              <ExternalLink size={12} />
            </a>
            <span className="text-muted-foreground text-xs">·</span>
            <a
              href="https://docs.python.org/3/reference/compound_stmts.html#the-try-statement"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-xs text-primary-text hover:underline font-medium"
            >
              <span>Python Language Reference — The try statement</span>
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
              You&apos;ve Mastered Exception Handling Patterns!
            </h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              You understand the four-clause contract, narrow scoping, and correct handler ordering. Now lock in your knowledge with hands-on practice.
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
            <p className="text-xs text-muted-foreground">Write a try/except/else/finally block that always cleans up.</p>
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
