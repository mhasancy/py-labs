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
  ListChecks,
  Eye,
  EyeOff,
  ChevronLeft,
  ChevronRight,
  Cpu,
  Code,
  FileText,
} from "lucide-react";
import { Badge } from "@/components/ui";
import { CodeCard } from "@/components/code";
import type { LessonSummary } from "@/lib/assessment-contract";
import lessonData from "../../../../content/lessons/file-handling.json";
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

export function FileHandlingView({ lesson }: { lesson: LessonSummary }) {
  const enriched = (lessonData as any).enriched_content || {};
  const workedExamples = enriched.worked_examples || [];
  const pitfalls = enriched.common_pitfalls || [];
  const realWorld = (lessonData as any).real_world_examples || enriched.real_world_examples || [];
  const practiceTasks = (lessonData as any).practice_tasks || enriched.practice_tasks || [];
  const caseStudy = enriched.industry_case_study;
  const guidedExercises = (lessonData as any).exercises || enriched.exercises || [];
  const quizBooster = (lessonData as any).additional_quiz_questions || enriched.additional_quiz_questions || [];
  const faqList = (lessonData as any).faq || enriched.faq || [];

  // --- Interactive UX State ---
  const [activeSection, setActiveSection] = useState<string>("foundations");
  const [activeToken, setActiveToken] = useState<"r" | "w" | "a" | "x" | "rplus" | "wplus">("r");
  const [activeStage, setActiveStage] = useState<number>(1);
  const [lifecycleMode, setLifecycleMode] = useState<"stepper" | "flow">("stepper");
  const [matrixMode, setMatrixMode] = useState<"cards" | "table">("cards");
  const [activeDimension, setActiveDimension] = useState<number>(0);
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

  const handleSelectQuizAnswer = (qIdx: number, optIdx: number) => {
    setSelectedQuizAnswers((prev) => ({ ...prev, [qIdx]: optIdx }));
  };

  const copyTimerRef = useRef<number | null>(null);
  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
    };
  }, []);

  // Active Section ScrollSpy & Site Navbar Hide Tracking
  useEffect(() => {
    const sections = [
      "foundations",
      "syntax-explorer",
      "architecture",
      "matrix",
      "syntax-reference",
      "examples",
      "pitfalls",
      "real-world",
      ...(caseStudy ? ["case-study"] : []),
      ...(guidedExercises.length ? ["guided-exercises"] : []),
      "practice-tasks",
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
  }, [caseStudy, guidedExercises.length, quizBooster.length]);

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
    { id: "syntax-explorer", label: "File Modes" },
    { id: "architecture", label: "Lifecycle" },
    { id: "matrix", label: "Reading" },
    { id: "syntax-reference", label: "Reference" },
    { id: "examples", label: "Walkthroughs" },
    { id: "pitfalls", label: "Pitfalls" },
    { id: "real-world", label: "Real-World" },
    ...(caseStudy ? [{ id: "case-study", label: "Case Study" }] : []),
    ...(guidedExercises.length ? [{ id: "guided-exercises", label: "Labs" }] : []),
    { id: "practice-tasks", label: "Tasks" },
    { id: "key-takeaways", label: "Takeaways" },
    ...(quizBooster.length ? [{ id: "quiz-booster", label: "Self-Check" }] : []),
    { id: "study-guide", label: "Guide" },
  ];

  // 4 Stages of the with-statement / file descriptor lifecycle
  const withStatementStages = [
    {
      step: 1,
      title: "open() Requests a File Descriptor",
      badge: "open()",
      whatHappens: 'You call open("demo.txt", "w", encoding="utf-8") to request access to a file.',
      internals: "The OS kernel allocates an integer file descriptor (FD), tracking the file's inode, access mode, and byte cursor. Python wraps it in a TextIOWrapper or BufferedReader/Writer stream object.",
      sampleInput: 'open("demo.txt", "w", encoding="utf-8")',
      sampleOutput: "FD #3 allocated by OS kernel",
      snippet: "open() -> FD",
      btnActive: "border-cyan-500/60 bg-cyan-500/15 ring-2 ring-cyan-500/25 shadow-xs text-cyan-600 dark:text-cyan-300",
      btnInactive: "border-cyan-500/25 bg-cyan-500/[0.03] hover:bg-cyan-500/10 hover:border-cyan-500/50 text-foreground",
      numActive: "bg-cyan-500 text-white dark:bg-cyan-400 dark:text-gray-950 font-bold",
      numInactive: "bg-cyan-500/15 text-cyan-600 dark:text-cyan-300 border border-cyan-500/25 font-bold",
      badgeClass: "bg-cyan-500/15 text-cyan-600 dark:text-cyan-300 border border-cyan-500/30",
      cardStyle: "border-cyan-500/30 border-l-4 border-l-cyan-400 bg-cyan-500/[0.04] dark:bg-cyan-500/[0.08]",
      pillStyle: "border-cyan-500/30 bg-card/90 text-cyan-600 dark:text-cyan-300",
      dotStyle: "bg-cyan-400",
      accentText: "text-cyan-600 dark:text-cyan-300",
      boxBg: "border-cyan-500/20 bg-cyan-500/5",
    },
    {
      step: 2,
      title: "__enter__() Returns the Stream",
      badge: "with ... as f:",
      whatHappens: "The with statement invokes the context manager protocol, calling f.__enter__() and binding the open stream to your as variable.",
      internals: "The context manager protocol guarantees deterministic setup: __enter__() runs before the block body, returning the live TextIOWrapper for you to read or write.",
      sampleInput: "with open(...) as f:",
      sampleOutput: "f.__enter__() -> live stream object",
      snippet: "__enter__()",
      btnActive: "border-violet-500/60 bg-violet-500/15 ring-2 ring-violet-500/25 shadow-xs text-violet-600 dark:text-violet-300",
      btnInactive: "border-violet-500/25 bg-violet-500/[0.03] hover:bg-violet-500/10 hover:border-violet-500/50 text-foreground",
      numActive: "bg-violet-600 text-white dark:bg-violet-500 dark:text-white font-bold",
      numInactive: "bg-violet-500/15 text-violet-600 dark:text-violet-300 border border-violet-500/25 font-bold",
      badgeClass: "bg-violet-500/15 text-violet-600 dark:text-violet-300 border border-violet-500/30",
      cardStyle: "border-violet-500/30 border-l-4 border-l-violet-500 bg-violet-500/[0.04] dark:bg-violet-500/[0.08]",
      pillStyle: "border-violet-500/30 bg-card/90 text-violet-600 dark:text-violet-300",
      dotStyle: "bg-violet-400",
      accentText: "text-violet-600 dark:text-violet-300",
      boxBg: "border-violet-500/20 bg-violet-500/5",
    },
    {
      step: 3,
      title: "Block Body Reads or Writes Bytes",
      badge: "f.write() / f.read()",
      whatHappens: "Your indented code calls f.write() or f.read(), pushing or pulling bytes through the OS buffer for this file descriptor.",
      internals: "TextIOWrapper encodes Python str objects into UTF-8 bytes on write, or decodes raw bytes into str on read, translating newlines along the way.",
      sampleInput: 'f.write("audit log\\n")',
      sampleOutput: "Bytes staged in OS write buffer",
      snippet: "write() / read()",
      btnActive: "border-amber-500/60 bg-amber-500/15 ring-2 ring-amber-500/25 shadow-xs text-amber-600 dark:text-amber-300",
      btnInactive: "border-amber-500/25 bg-amber-500/[0.03] hover:bg-amber-500/10 hover:border-amber-500/50 text-foreground",
      numActive: "bg-amber-500 text-white dark:bg-amber-400 dark:text-gray-950 font-bold",
      numInactive: "bg-amber-500/15 text-amber-600 dark:text-amber-300 border border-amber-500/25 font-bold",
      badgeClass: "bg-amber-500/15 text-amber-600 dark:text-amber-300 border border-amber-500/30",
      cardStyle: "border-amber-500/30 border-l-4 border-l-amber-500 bg-amber-500/[0.04] dark:bg-amber-500/[0.08]",
      pillStyle: "border-amber-500/30 bg-card/90 text-amber-600 dark:text-amber-300",
      dotStyle: "bg-amber-400",
      accentText: "text-amber-600 dark:text-amber-300",
      boxBg: "border-amber-500/20 bg-amber-500/5",
    },
    {
      step: 4,
      title: "__exit__() Guarantees Cleanup",
      badge: "close() & flush()",
      whatHappens: "When the block ends—normally, via return, or via an unhandled exception—Python automatically calls f.__exit__(), closing the descriptor.",
      internals: "__exit__() flushes buffered bytes to disk and releases the OS file descriptor, preventing descriptor exhaustion even if an exception was raised inside the block.",
      sampleInput: "Block exits (normal or exception)",
      sampleOutput: "f.closed == True, FD released",
      snippet: "__exit__() -> close()",
      btnActive: "border-emerald-500/60 bg-emerald-500/15 ring-2 ring-emerald-500/25 shadow-xs text-emerald-600 dark:text-emerald-300",
      btnInactive: "border-emerald-500/25 bg-emerald-500/[0.03] hover:bg-emerald-500/10 hover:border-emerald-500/50 text-foreground",
      numActive: "bg-emerald-600 text-white dark:bg-emerald-500 dark:text-white font-bold",
      numInactive: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 border border-emerald-500/25 font-bold",
      badgeClass: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 border border-emerald-500/30",
      cardStyle: "border-emerald-500/30 border-l-4 border-l-emerald-500 bg-emerald-500/[0.04] dark:bg-emerald-500/[0.08]",
      pillStyle: "border-emerald-500/30 bg-card/90 text-emerald-600 dark:text-emerald-300",
      dotStyle: "bg-emerald-400",
      accentText: "text-emerald-600 dark:text-emerald-300",
      boxBg: "border-emerald-500/20 bg-emerald-500/5",
    },
  ];

  // 5 Dimensions of reading strategies
  const readingDimensions = [
    {
      title: "file.read([size])",
      question: "How do you load the whole file into memory?",
      description: 'Reads the entire remaining file (or up to size characters) into a single string in RAM.',
      highlight: "Warning: calling read() on a 10 GB file consumes 10+ GB of RAM and can crash your process.",
      example: "content = f.read()",
      tag: "Full Buffer",
      dotClass: "bg-primary",
      activeTabClass: "border-primary bg-primary text-primary-fg shadow-xs font-bold",
      pillClass: "border-primary/20 bg-primary/5 text-primary",
      colorBorder: "border-primary/30",
      colorBg: "bg-primary/5",
    },
    {
      title: "file.readline()",
      question: "How do you read exactly one line at a time?",
      description: "Reads characters until a newline (\\n) or EOF, returning one line as a string per call.",
      highlight: "Useful for reading headers or a fixed number of lines without loading the rest of the file.",
      example: "first_line = f.readline()",
      tag: "One Line",
      dotClass: "bg-cyan-500",
      activeTabClass: "border-cyan-500 bg-cyan-600 text-white shadow-xs font-bold",
      pillClass: "border-cyan-500/20 bg-cyan-500/10 text-cyan-600 dark:text-cyan-300",
      colorBorder: "border-cyan-500/30",
      colorBg: "bg-cyan-500/5",
    },
    {
      title: "file.readlines()",
      question: "How do you get every line as a list?",
      description: "Reads all remaining lines into a Python list[str] held entirely in memory.",
      highlight: "Convenient for small files where you need list operations like slicing or indexing by line number.",
      example: "lines = f.readlines()",
      tag: "List of Lines",
      dotClass: "bg-violet-500",
      activeTabClass: "border-violet-500 bg-violet-600 text-white shadow-xs font-bold",
      pillClass: "border-violet-500/20 bg-violet-500/10 text-violet-600 dark:text-violet-300",
      colorBorder: "border-violet-500/30",
      colorBg: "bg-violet-500/5",
    },
    {
      title: "for line in file:",
      question: "What is the most memory-efficient way to stream?",
      description: "The file object acts as an iterator, buffering in 8 KB chunks and yielding one line per iteration.",
      highlight: "O(1) constant auxiliary memory. The most Pythonic strategy for multi-gigabyte log analysis.",
      example: "for line in f:\n    process(line)",
      tag: "Streaming",
      dotClass: "bg-amber-500",
      activeTabClass: "border-amber-500 bg-amber-500 text-white shadow-xs font-bold",
      pillClass: "border-amber-500/20 bg-amber-500/10 text-amber-600 dark:text-amber-300",
      colorBorder: "border-amber-500/30",
      colorBg: "bg-amber-500/5",
    },
    {
      title: "seek() & tell()",
      question: "How do you jump to or query a byte position?",
      description: "tell() returns the current cursor byte offset; seek(offset) repositions it, enabling multi-pass reads.",
      highlight: "seek(0) rewinds to the start without reopening the file — useful for re-reading headers after a scan.",
      example: "f.seek(0)\npos = f.tell()",
      tag: "Cursor Control",
      dotClass: "bg-emerald-500",
      activeTabClass: "border-emerald-500 bg-emerald-600 text-white shadow-xs font-bold",
      pillClass: "border-emerald-500/20 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
      colorBorder: "border-emerald-500/30",
      colorBg: "bg-emerald-500/5",
    },
  ];

  return (
    <div className="space-y-12 sm:space-y-14">
      {/* -------------------------------------------------------------
          HERO & OVERVIEW SECTION
      ------------------------------------------------------------- */}
      <header className="relative overflow-hidden rounded-3xl border border-primary/20 bg-gradient-to-b from-primary/10 via-card to-card p-6 sm:p-10 space-y-6 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="inline-flex items-center gap-2 rounded-full border border-primary/30 bg-primary/15 px-3.5 py-1 text-xs font-bold text-primary">
              <BookOpen size={13} />
              MODULE 07 · LESSON 01
            </div>
          </div>
        </div>

        <div className="space-y-2">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
            {lesson.title}
          </h1>
          <p className="text-sm sm:text-base text-muted-fg leading-relaxed">
            {lesson.summary ||
              "Master file input/output mechanics and resource lifecycle management: OS file descriptors, access modes, the with statement, memory-efficient line streaming, cursor positioning, and cross-platform encoding safety."}
          </p>
        </div>

        {/* Core Learning Milestones Bar */}
        <div className="pt-2 border-t border-border/50">
          <span className="text-2xs font-bold uppercase tracking-wider text-muted-fg/80 block mb-2">
            Core Learning Milestones:
          </span>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {[
              { label: "open() & File Modes", sub: "r, w, a, x, b, t" },
              { label: "with Statement", sub: "Guaranteed cleanup" },
              { label: "Line Streaming", sub: "O(1) memory reads" },
              { label: "seek() & tell()", sub: "Cursor positioning" },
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

        {/* 3-Stat Metric Cards */}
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
            <div className="mt-1.5 text-xl font-bold text-foreground">Intermediate</div>
            <div className="text-xs text-muted-fg mt-0.5">Builds on functions & I/O</div>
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

      {/* -------------------------------------------------------------
          STICKY SUB-NAV BAR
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

      {/* -------------------------------------------------------------
          01 / FOUNDATIONS: OS File Model & open()
      ------------------------------------------------------------- */}
      <section id="foundations" className="space-y-6 scroll-mt-28">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-primary">
          <Compass size={14} />
          <span>01 / Foundations</span>
        </div>

        <div className="space-y-3">
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
            The Operating System File Model &amp; open()
          </h2>
          <div className="text-sm sm:text-base text-foreground/85 leading-relaxed space-y-3">
            <p>
              Persistent storage is fundamentally managed by the <strong>operating system kernel</strong>. When a Python program requests access to a file via the built-in {renderCodePills("`open()`")} function, the OS allocates an integer <strong>file descriptor (FD)</strong> representing an open file table entry, tracking the file&apos;s inode, access permissions, and current byte position cursor.
            </p>
            <p>
              Think of {renderCodePills("`open()`")} like a <strong>coat-check ticket</strong>: you hand your request to the OS, and it returns a numbered claim ticket (the FD) that lets you read or write without re-identifying the file every time.
            </p>
            <p>
              Python&apos;s {renderCodePills("`open()`")} returns different stream objects depending on the requested mode:
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 pt-2">
              <div className="rounded-2xl border border-border bg-card p-4 sm:p-5 space-y-2.5 shadow-xs hover:border-primary/40 transition-all">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-primary flex items-center gap-1.5">
                    <FileText size={14} />
                    1. Text Mode (&apos;t&apos;)
                  </span>
                  <span className="text-3xs font-mono font-semibold px-2 py-0.5 rounded-full bg-primary/10 text-primary border border-primary/20">
                    TextIOWrapper
                  </span>
                </div>
                <p className="text-xs text-foreground/90 leading-relaxed font-medium">
                  Default mode. Automatically decodes raw bytes into Unicode {renderCodePills("`str`")} objects and translates newlines.
                </p>
              </div>

              <div className="rounded-2xl border border-border bg-card p-4 sm:p-5 space-y-2.5 shadow-xs hover:border-violet-500/40 transition-all">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-violet-600 dark:text-violet-400 flex items-center gap-1.5">
                    <Layers size={14} />
                    2. Binary Mode (&apos;b&apos;)
                  </span>
                  <span className="text-3xs font-mono font-semibold px-2 py-0.5 rounded-full bg-violet-500/10 text-violet-600 dark:text-violet-300 border border-violet-500/20">
                    BufferedReader
                  </span>
                </div>
                <p className="text-xs text-foreground/90 leading-relaxed font-medium">
                  Reads and writes raw {renderCodePills("`bytes`")} without decoding or modifying newline bytes.
                </p>
              </div>

              <div className="rounded-2xl border border-border bg-card p-4 sm:p-5 space-y-2.5 shadow-xs hover:border-emerald-500/40 transition-all">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5">
                    <Cpu size={14} />
                    3. File Descriptor
                  </span>
                  <span className="text-3xs font-mono font-semibold px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-300 border border-emerald-500/20">
                    OS Handle
                  </span>
                </div>
                <p className="text-xs text-foreground/90 leading-relaxed font-medium">
                  The kernel-assigned integer ({renderCodePills("`f.fileno()`")}) tracking the file&apos;s inode, mode, and cursor.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Analogy Callout Card */}
        <div className="rounded-2xl border border-primary/20 bg-primary/5 p-5 sm:p-6 space-y-2">
          <div className="flex items-center gap-2 text-primary font-bold text-sm">
            <Zap size={16} /> Think of it like this:
          </div>
          <p className="text-sm text-foreground/90 leading-relaxed">
            {renderCodePills("`open()`")} is like a <strong>revolving bank door with a security guard</strong>: it hands you a numbered ticket (the FD) on entry, and when wrapped in a {renderCodePills("`with`")} block, it guarantees the door locks behind you on exit, no matter what happens inside.
          </p>
        </div>

        {/* TextIOWrapper vs BufferedReader Inspection */}
        <div className="rounded-3xl border border-border/80 bg-card p-6 sm:p-8 space-y-6 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
            <div className="space-y-1">
              <span className="text-xs font-bold uppercase tracking-wider text-primary">
                Verifying Stream Types
              </span>
              <h3 className="text-lg sm:text-xl font-bold text-foreground">
                Inspecting File Stream Objects at Runtime
              </h3>
            </div>
          </div>

          <p className="text-sm text-muted-fg leading-relaxed">
            Run the snippet below to confirm exactly which stream class Python constructs for text vs. binary modes:
          </p>

          <CodeCard
            code={workedExamples[0]?.solution ||
              `with open('demo.txt', 'w', encoding='utf-8') as f:\n    f.write('Python Systems Programming\\n')\n\nwith open('demo.txt', 'r', encoding='utf-8') as text_f:\n    print("Text stream type:", type(text_f).__name__)\n    print("File descriptor number:", text_f.fileno())\n\nwith open('demo.txt', 'rb') as bin_f:\n    print("Binary stream type:", type(bin_f).__name__)`}
            caption="stream_inspection.py — Press 'Run Code' to execute in your browser"
            runnable={true}
            expectedOutput={workedExamples[0]?.output}
          />
        </div>

        {/* Glossary */}
        <div className="rounded-2xl border border-primary/20 bg-gradient-to-b from-primary/5 to-transparent p-5 sm:p-6 space-y-4 shadow-xs">
          <div className="flex items-center gap-2 text-primary font-bold text-sm tracking-wide uppercase">
            <Zap size={16} /> File I/O Glossary: Core Concepts
          </div>
          <p className="text-sm text-muted-fg leading-relaxed">
            Master the core vocabulary governing file streams, descriptors, and resource cleanup:
          </p>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 pt-1">
            <div className="rounded-xl border border-border bg-card p-4 space-y-1.5 shadow-xs hover:border-primary/40 transition-all">
              <div className="flex items-center justify-between">
                <span className="font-bold text-sm text-foreground font-mono text-cyan-500 dark:text-cyan-400">File Descriptor</span>
                <Badge tone="primary" className="text-3xs">OS Handle</Badge>
              </div>
              <p className="text-sm text-foreground/85 leading-relaxed">
                A kernel-assigned integer representing an open file table entry, tracking inode, permissions, and cursor position.
              </p>
            </div>

            <div className="rounded-xl border border-border bg-card p-4 space-y-1.5 shadow-xs hover:border-amber-500/40 transition-all">
              <div className="flex items-center justify-between">
                <span className="font-bold text-sm text-foreground font-mono text-amber-500 dark:text-amber-400">Context Manager</span>
                <Badge tone="warn" className="text-3xs">Protocol</Badge>
              </div>
              <p className="text-sm text-foreground/85 leading-relaxed">
                An object implementing {renderCodePills("`__enter__`")} / {renderCodePills("`__exit__`")}, used by {renderCodePills("`with`")} to guarantee cleanup.
              </p>
            </div>

            <div className="rounded-xl border border-border bg-card p-4 space-y-1.5 shadow-xs hover:border-violet-500/40 transition-all">
              <div className="flex items-center justify-between">
                <span className="font-bold text-sm text-foreground font-mono text-violet-500 dark:text-violet-400">Stream Cursor</span>
                <Badge tone="neutral" className="text-3xs">Byte Offset</Badge>
              </div>
              <p className="text-sm text-foreground/85 leading-relaxed">
                The internal byte position tracked per stream, queried with {renderCodePills("`tell()`")} and moved with {renderCodePills("`seek()`")}.
              </p>
            </div>

            <div className="rounded-xl border border-border bg-card p-4 space-y-1.5 shadow-xs hover:border-emerald-500/40 transition-all">
              <div className="flex items-center justify-between">
                <span className="font-bold text-sm text-foreground font-mono text-emerald-500 dark:text-emerald-400">Encoding</span>
                <Badge tone="good" className="text-3xs">UTF-8</Badge>
              </div>
              <p className="text-sm text-foreground/85 leading-relaxed">
                The character set mapping bytes to Unicode text; always pass {renderCodePills("`encoding='utf-8'`")} explicitly.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* -------------------------------------------------------------
          02 / INTERACTIVE FILE MODE EXPLORER
      ------------------------------------------------------------- */}
      <section id="syntax-explorer" className="space-y-6 scroll-mt-28">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-primary">
          <Sliders size={14} />
          <span>02 / File Access Modes</span>
        </div>

        <div className="rounded-3xl border border-border bg-card p-6 sm:p-8 space-y-6 shadow-xs">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xl font-bold text-foreground">
                Interactive Mode Inspector: open(path, mode)
              </h3>
              <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-primary/10 text-primary border border-primary/20">
                Click any mode below to inspect!
              </span>
            </div>
            <p className="text-sm text-muted-fg">
              Choosing the wrong mode can silently and irreversibly overwrite existing data. Click each mode to see its cursor behavior and what happens if the file exists or is missing:
            </p>
          </div>

          <div
            role="group"
            aria-label="File access modes: select one to inspect"
            className="rounded-2xl border border-border bg-bg-subtle/80 p-4 sm:p-6 flex flex-wrap items-center justify-center gap-2 sm:gap-3 text-sm sm:text-base font-mono"
          >
            {[
              { id: "r", label: "'r'", color: "primary" },
              { id: "w", label: "'w'", color: "amber" },
              { id: "a", label: "'a'", color: "emerald" },
              { id: "x", label: "'x'", color: "cyan" },
              { id: "rplus", label: "'r+'", color: "violet" },
              { id: "wplus", label: "'w+'", color: "rose" },
            ].map((tok) => (
              <button
                key={tok.id}
                type="button"
                aria-pressed={activeToken === tok.id}
                onClick={() => setActiveToken(tok.id as any)}
                className={`px-3 py-1.5 rounded-xl transition-all cursor-pointer ${focusRing} ${
                  activeToken === tok.id
                    ? "bg-primary text-primary-fg ring-4 ring-primary/20 scale-105 shadow-md font-bold"
                    : "bg-card text-primary hover:bg-card/80 border border-border"
                }`}
              >
                {tok.label}
              </button>
            ))}
          </div>

          {/* Active Mode Deep-Dive Card */}
          <div className="rounded-2xl border border-border bg-bg-subtle/40 p-5 sm:p-6 space-y-4">
            {(
              {
                r: {
                  label: "'r'",
                  name: "Read Only (default)",
                  cursor: "Start (byte 0)",
                  exists: "Reads existing content",
                  missing: "Raises FileNotFoundError",
                  pitfall: "Opening a file that doesn't exist yet — always create it first with 'w' or 'x', or catch FileNotFoundError.",
                },
                w: {
                  label: "'w'",
                  name: "Write Only",
                  cursor: "Start (byte 0)",
                  exists: "Truncates (erases) the file immediately",
                  missing: "Creates a new file",
                  pitfall: "Opening an existing file in 'w' mode immediately erases it to 0 bytes — even before you write anything.",
                },
                a: {
                  label: "'a'",
                  name: "Append Only",
                  cursor: "End of file",
                  exists: "Appends new data to the end",
                  missing: "Creates a new file",
                  pitfall: "Forgetting that seek() has no effect on writes in append mode — all writes always land at the end.",
                },
                x: {
                  label: "'x'",
                  name: "Exclusive Creation",
                  cursor: "Start (byte 0)",
                  exists: "Raises FileExistsError",
                  missing: "Creates a new file",
                  pitfall: "Assuming 'x' behaves like 'w' — it deliberately fails instead of overwriting, which is the whole point.",
                },
                rplus: {
                  label: "'r+'",
                  name: "Read & Write",
                  cursor: "Start (byte 0)",
                  exists: "Overwrites bytes from the start",
                  missing: "Raises FileNotFoundError",
                  pitfall: "Writing shorter content than the original doesn't truncate the leftover trailing bytes.",
                },
                wplus: {
                  label: "'w+'",
                  name: "Write & Read",
                  cursor: "Start (byte 0)",
                  exists: "Truncates (erases) the file immediately",
                  missing: "Creates a new file",
                  pitfall: "Reading right after writing returns an empty string unless you seek(0) first — the cursor is at the end.",
                },
              } as const
            )[activeToken] &&
              (() => {
                const cur = (
                  {
                    r: {
                      label: "'r'",
                      name: "Read Only (default)",
                      cursor: "Start (byte 0)",
                      exists: "Reads existing content",
                      missing: "Raises FileNotFoundError",
                      pitfall: "Opening a file that doesn't exist yet — always create it first with 'w' or 'x', or catch FileNotFoundError.",
                    },
                    w: {
                      label: "'w'",
                      name: "Write Only",
                      cursor: "Start (byte 0)",
                      exists: "Truncates (erases) the file immediately",
                      missing: "Creates a new file",
                      pitfall: "Opening an existing file in 'w' mode immediately erases it to 0 bytes — even before you write anything.",
                    },
                    a: {
                      label: "'a'",
                      name: "Append Only",
                      cursor: "End of file",
                      exists: "Appends new data to the end",
                      missing: "Creates a new file",
                      pitfall: "Forgetting that seek() has no effect on writes in append mode — all writes always land at the end.",
                    },
                    x: {
                      label: "'x'",
                      name: "Exclusive Creation",
                      cursor: "Start (byte 0)",
                      exists: "Raises FileExistsError",
                      missing: "Creates a new file",
                      pitfall: "Assuming 'x' behaves like 'w' — it deliberately fails instead of overwriting, which is the whole point.",
                    },
                    rplus: {
                      label: "'r+'",
                      name: "Read & Write",
                      cursor: "Start (byte 0)",
                      exists: "Overwrites bytes from the start",
                      missing: "Raises FileNotFoundError",
                      pitfall: "Writing shorter content than the original doesn't truncate the leftover trailing bytes.",
                    },
                    wplus: {
                      label: "'w+'",
                      name: "Write & Read",
                      cursor: "Start (byte 0)",
                      exists: "Truncates (erases) the file immediately",
                      missing: "Creates a new file",
                      pitfall: "Reading right after writing returns an empty string unless you seek(0) first — the cursor is at the end.",
                    },
                  } as const
                )[activeToken];
                return (
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/60 pb-3">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-sm font-bold text-primary bg-primary/10 px-2 py-0.5 rounded border border-primary/20">{cur.label}</span>
                        <span className="text-sm font-bold text-foreground">
                          is <strong className="text-primary font-bold">{cur.name}</strong>
                        </span>
                      </div>
                      <Badge tone="primary" className="text-xs font-mono">File Mode</Badge>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                      <div className="rounded-lg border border-border/80 bg-card p-3 space-y-1">
                        <span className="font-bold uppercase tracking-wider text-muted-fg text-2xs">Cursor Position</span>
                        <p className="text-foreground/90">{cur.cursor}</p>
                      </div>
                      <div className="rounded-lg border border-border/80 bg-card p-3 space-y-1">
                        <span className="font-bold uppercase tracking-wider text-muted-fg text-2xs">If File Exists</span>
                        <p className="text-foreground/90">{cur.exists}</p>
                      </div>
                      <div className="rounded-lg border border-border/80 bg-card p-3 space-y-1">
                        <span className="font-bold uppercase tracking-wider text-muted-fg text-2xs">If File Missing</span>
                        <p className="text-foreground/90">{cur.missing}</p>
                      </div>
                    </div>
                    <div className="rounded-xl border border-bad/20 bg-bad/5 p-3 text-xs text-foreground/80 flex items-start gap-2">
                      <AlertTriangle size={15} className="text-bad shrink-0 mt-0.5" />
                      <span>
                        <strong>Common Pitfall:</strong> {cur.pitfall}
                      </span>
                    </div>
                  </div>
                );
              })()}
          </div>

          {/* Summary Chips */}
          <div className="grid grid-cols-2 sm:grid-cols-6 gap-2 sm:gap-3">
            {[
              { id: "r", label: "'r'", desc: "Read only", color: "text-primary border-primary bg-primary/10" },
              { id: "w", label: "'w'", desc: "Write (truncates)", color: "text-amber-500 border-amber-500 bg-amber-500/10" },
              { id: "a", label: "'a'", desc: "Append", color: "text-emerald-600 dark:text-emerald-400 border-emerald-500 bg-emerald-500/10" },
              { id: "x", label: "'x'", desc: "Exclusive create", color: "text-cyan-600 dark:text-cyan-400 border-cyan-500 bg-cyan-500/10" },
              { id: "rplus", label: "'r+'", desc: "Read & write", color: "text-violet-600 dark:text-violet-400 border-violet-500 bg-violet-500/10" },
              { id: "wplus", label: "'w+'", desc: "Write & read", color: "text-rose-600 dark:text-rose-400 border-rose-500 bg-rose-500/10" },
            ].map((chip) => (
              <button
                key={chip.id}
                type="button"
                aria-pressed={activeToken === chip.id}
                onClick={() => setActiveToken(chip.id as any)}
                className={`text-left rounded-xl p-2.5 sm:p-3 border transition-all cursor-pointer ${focusRing} ${
                  activeToken === chip.id ? chip.color + " shadow-xs font-bold" : "border-border bg-card hover:bg-bg-subtle text-foreground"
                }`}
              >
                <div className="text-xs font-mono font-bold truncate">{chip.label}</div>
                <div className="text-2xs text-muted-fg mt-0.5 truncate">{chip.desc}</div>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* -------------------------------------------------------------
          03 / EXECUTION ARCHITECTURE: The with-statement Lifecycle
      ------------------------------------------------------------- */}
      <section id="architecture" className="space-y-6 scroll-mt-28">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-primary">
          <Server size={14} />
          <span>03 / Resource Lifecycle</span>
        </div>

        <div className="space-y-3">
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
            How the with Statement Guarantees Cleanup
          </h2>
          <p className="text-sm sm:text-base text-muted-fg leading-relaxed">
            Operating systems impose a strict limit on open file descriptors per process (typically 1024–4096). The {renderCodePills("`with`")} statement walks through a clean 4-stage lifecycle to prevent leaks:
          </p>
        </div>

        <div className="rounded-2xl border border-sky-500/25 bg-sky-500/5 p-4 sm:p-5 flex items-start gap-3.5 shadow-xs">
          <Lightbulb className="text-sky-500 shrink-0 mt-0.5" size={18} />
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-sky-600 dark:text-sky-400">
                Architecture Insight · Looking Ahead
              </span>
              <span className="text-3xs font-mono px-2 py-0.5 rounded-full bg-sky-500/10 text-sky-600 dark:text-sky-300 border border-sky-500/20">
                Under the Hood Mechanics
              </span>
            </div>
            <p className="text-xs sm:text-sm text-foreground/90 leading-relaxed">
              <strong>No worries if you don&apos;t memorize this right now;</strong> you rarely call {renderCodePills("`__enter__`")}/{renderCodePills("`__exit__`")} directly. This breakdown explains why {renderCodePills("`with open(...) as f:`")} is always the right default.
            </p>
          </div>
        </div>

        <div className="rounded-3xl border border-border bg-card p-6 sm:p-8 space-y-6 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
            <div className="flex items-center gap-2">
              <span className="inline-flex h-2 w-2 rounded-full bg-primary animate-pulse" />
              <span className="text-xs font-bold uppercase tracking-wider text-muted-fg font-mono">
                Context Manager Lifecycle
              </span>
            </div>

            <div className="flex items-center gap-1.5 text-xs font-mono bg-bg-subtle/80 px-3 py-1.5 rounded-xl border border-border overflow-x-auto">
              <span className="text-cyan-600 dark:text-cyan-300 font-bold flex items-center gap-1">
                <span className="h-1.5 w-1.5 rounded-full bg-cyan-400" /> open()
              </span>
              <span className="text-muted-fg font-bold">➔</span>
              <span className="text-violet-600 dark:text-violet-300 font-bold flex items-center gap-1">
                <span className="h-1.5 w-1.5 rounded-full bg-violet-400" /> __enter__
              </span>
              <span className="text-muted-fg font-bold">➔</span>
              <span className="text-amber-600 dark:text-amber-300 font-bold flex items-center gap-1">
                <span className="h-1.5 w-1.5 rounded-full bg-amber-400" /> read/write
              </span>
              <span className="text-muted-fg font-bold">➔</span>
              <span className="text-emerald-600 dark:text-emerald-400 font-bold flex items-center gap-1">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" /> __exit__
              </span>
            </div>

            <div className="flex items-center gap-1.5 bg-bg-subtle/80 p-1 rounded-xl border border-border text-xs">
              <button
                type="button"
                aria-pressed={lifecycleMode === "stepper"}
                onClick={() => setLifecycleMode("stepper")}
                className={`px-3 py-1.5 rounded-lg font-semibold transition-all cursor-pointer border ${focusRing} ${
                  lifecycleMode === "stepper"
                    ? "bg-primary text-primary-fg border-transparent shadow-xs font-bold"
                    : "border-border bg-card text-muted-fg shadow-xs hover:text-foreground"
                }`}
              >
                Interactive Stepper
              </button>
              <button
                type="button"
                aria-pressed={lifecycleMode === "flow"}
                onClick={() => setLifecycleMode("flow")}
                className={`px-3 py-1.5 rounded-lg font-semibold transition-all cursor-pointer border ${focusRing} ${
                  lifecycleMode === "flow"
                    ? "bg-primary text-primary-fg border-transparent shadow-xs font-bold"
                    : "border-border bg-card text-muted-fg shadow-xs hover:text-foreground"
                }`}
              >
                Complete 4-Stage Flow
              </button>
            </div>
          </div>

          {lifecycleMode === "stepper" ? (
            <div className="space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3">
                {withStatementStages.map((st) => {
                  const isActive = activeStage === st.step;
                  return (
                    <button
                      key={st.step}
                      type="button"
                      aria-pressed={isActive}
                      onClick={() => setActiveStage(st.step)}
                      className={`p-3 sm:p-3.5 rounded-2xl border text-left transition-all cursor-pointer flex flex-col justify-between gap-2.5 ${focusRing} ${
                        isActive ? st.btnActive : st.btnInactive
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1.5 w-full">
                        <span
                          className={`flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold font-mono shrink-0 ${
                            isActive ? st.numActive : st.numInactive
                          }`}
                        >
                          {st.step}
                        </span>
                        <span className={`text-3xs font-mono px-2 py-0.5 rounded-full truncate max-w-[130px] ${st.badgeClass}`}>
                          {st.badge}
                        </span>
                      </div>
                      <div>
                        <div className="text-2xs font-semibold uppercase tracking-wider text-muted-fg font-mono">
                          Stage {st.step}
                        </div>
                        <div className="mt-0.5 text-xs sm:text-sm font-bold text-foreground leading-snug line-clamp-2">
                          {st.title}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>

              {(() => {
                const cur = withStatementStages[activeStage - 1];
                return (
                  <div className={`rounded-2xl border ${cur.cardStyle} p-5 sm:p-6 space-y-4 shadow-xs`}>
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border/60 pb-3">
                      <div className="flex items-start sm:items-center gap-3.5">
                        <span
                          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl font-mono font-bold text-base shadow-xs ${cur.numActive}`}
                        >
                          {cur.step}
                        </span>
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <h4 className="text-base sm:text-lg font-bold text-foreground">
                              Stage {cur.step}: {cur.title}
                            </h4>
                            <span className={`text-3xs font-mono px-2 py-0.5 rounded-full ${cur.badgeClass}`}>
                              {cur.badge}
                            </span>
                          </div>
                          <p className="text-xs sm:text-sm text-muted-fg mt-0.5">{cur.whatHappens}</p>
                        </div>
                      </div>

                      <div className="shrink-0 self-start sm:self-center">
                        <div
                          className={`rounded-xl border ${cur.pillStyle} px-3.5 py-2 font-mono text-xs shadow-2xs flex items-center gap-2`}
                        >
                          <span className={`h-2 w-2 rounded-full ${cur.dotStyle}`} />
                          <span>{cur.snippet}</span>
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <span className="text-xs font-bold uppercase tracking-wider text-foreground/80 flex items-center gap-1.5">
                          <Cpu size={13} className="text-primary" />
                          Internal Mechanism:
                        </span>
                        <div className="rounded-xl border border-border/80 bg-card p-4 text-xs sm:text-sm text-foreground leading-relaxed font-medium shadow-2xs">
                          {cur.internals}
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <span className="text-xs font-bold uppercase tracking-wider text-foreground/80 flex items-center gap-1.5">
                          <Code size={13} className="text-primary" />
                          Data Transformation:
                        </span>
                        <div className="rounded-xl border border-border/80 bg-bg-subtle/80 dark:bg-card p-4 font-mono text-xs space-y-2 overflow-x-auto shadow-2xs">
                          <div className="flex items-center gap-2">
                            <span className="text-2xs font-bold uppercase tracking-wider text-muted-fg bg-border/60 px-1.5 py-0.5 rounded">Input</span>
                            <span className="text-foreground/90 font-medium">{cur.sampleInput}</span>
                          </div>
                          <div className="flex items-center gap-2 border-t border-border/40 pt-1.5">
                            <span className="text-2xs font-bold uppercase tracking-wider text-primary bg-primary/10 px-1.5 py-0.5 rounded">Output</span>
                            <span className="font-semibold text-foreground">{cur.sampleOutput}</span>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })()}
            </div>
          ) : (
            <div className="space-y-2">
              {withStatementStages.map((st) => (
                <React.Fragment key={st.step}>
                  <div className={`rounded-2xl border ${st.cardStyle} p-4 sm:p-5 shadow-xs`}>
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex items-start sm:items-center gap-3.5">
                        <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl font-mono font-bold text-sm shadow-xs ${st.numActive}`}>
                          {st.step}
                        </span>
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <h4 className="font-bold text-foreground text-sm sm:text-base">
                              Stage {st.step}: {st.title}
                            </h4>
                            <span className={`text-3xs font-mono px-2 py-0.5 rounded-full ${st.badgeClass}`}>
                              {st.badge}
                            </span>
                          </div>
                          <p className="text-sm font-medium text-foreground/90 mt-1">
                            {st.whatHappens}
                          </p>
                          <p className="text-xs sm:text-sm text-muted-fg mt-0.5">
                            {st.internals}
                          </p>
                        </div>
                      </div>
                      <div className="shrink-0 self-start sm:self-center">
                        <div className={`rounded-xl border ${st.pillStyle} px-3.5 py-2 font-mono text-xs shadow-2xs flex items-center gap-2`}>
                          <span className={`h-1.5 w-1.5 rounded-full ${st.dotStyle}`} />
                          <span>{st.snippet}</span>
                        </div>
                      </div>
                    </div>
                  </div>
                </React.Fragment>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* -------------------------------------------------------------
          04 / READING STRATEGIES MATRIX
      ------------------------------------------------------------- */}
      <section id="matrix" className="space-y-6 scroll-mt-28">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-primary">
            <Layers size={14} />
            <span>04 / Reading Strategies</span>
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
              Interactive Focus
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
              Full Comparison Table
            </button>
          </div>
        </div>

        <div className="space-y-3">
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
            Reading Strategies: 5 Key Approaches
          </h2>
          <p className="text-sm sm:text-base text-muted-fg leading-relaxed">
            Each read strategy has distinct memory and performance characteristics. Explore the 5 essential techniques:
          </p>
        </div>

        {matrixMode === "cards" ? (
          <div className="rounded-2xl border border-border bg-card p-6 sm:p-8 space-y-6 shadow-xs">
            <div className="flex items-center gap-2 overflow-x-auto [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden pb-1">
              {readingDimensions.map((dim, idx) => (
                <button
                  key={idx}
                  type="button"
                  aria-pressed={activeDimension === idx}
                  onClick={() => setActiveDimension(idx)}
                  className={`shrink-0 px-3.5 py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer border flex items-center gap-1.5 ${focusRing} ${
                    activeDimension === idx
                      ? dim.activeTabClass
                      : "bg-bg-subtle text-muted-fg hover:text-foreground hover:bg-accent border-border"
                  }`}
                >
                  <span className={`h-1.5 w-1.5 rounded-full ${dim.dotClass}`} />
                  <span>{dim.title}</span>
                </button>
              ))}
            </div>

            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
                <div>
                  <h3 className="text-lg sm:text-xl font-bold text-foreground flex items-center gap-2">
                    <span className={`h-2.5 w-2.5 rounded-full ${readingDimensions[activeDimension].dotClass}`} />
                    <span>{readingDimensions[activeDimension].title}</span>
                  </h3>
                  <p className="text-xs text-muted-fg mt-0.5">
                    {readingDimensions[activeDimension].question}
                  </p>
                </div>
                <span className={`text-xs font-mono px-2.5 py-1 rounded-full border ${readingDimensions[activeDimension].pillClass}`}>
                  {readingDimensions[activeDimension].tag}
                </span>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="rounded-2xl border border-border bg-bg-subtle/60 p-5 space-y-3 flex flex-col justify-between">
                  <div className="space-y-2">
                    <span className="text-xs font-bold uppercase tracking-wider text-muted-fg">Mechanism &amp; Behavior</span>
                    <p className="text-sm text-foreground/90 leading-relaxed font-medium">
                      {readingDimensions[activeDimension].description}
                    </p>
                  </div>
                  <div className="rounded-xl border border-border bg-card p-3 font-mono text-xs text-foreground/90 whitespace-pre-wrap">
                    <code className="text-primary font-bold">{readingDimensions[activeDimension].example}</code>
                  </div>
                </div>

                <div className={`rounded-2xl border ${readingDimensions[activeDimension].colorBorder} ${readingDimensions[activeDimension].colorBg} p-5 space-y-3 flex flex-col justify-between`}>
                  <div className="space-y-2">
                    <span className="text-xs font-bold uppercase tracking-wider text-foreground">Why It Matters &amp; Best Practice</span>
                    <p className="text-sm text-foreground/90 leading-relaxed font-medium">
                      {readingDimensions[activeDimension].highlight}
                    </p>
                  </div>
                  <div className="text-xs text-foreground/90 font-medium border-t border-border/60 pt-2.5 flex items-center gap-1.5">
                    <CheckCircle2 size={13} className="shrink-0 text-primary" />
                    <span>Standard practice for production-grade file processing</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="border-t border-border bg-bg-subtle/40 -mx-6 -mb-6 sm:-mx-8 sm:-mb-8 px-6 sm:px-8 py-3.5 text-xs sm:text-sm text-foreground/85 leading-relaxed rounded-b-3xl flex items-center gap-2">
              <Lightbulb className="text-sky-500 shrink-0" size={16} />
              <span>
                <strong>Key Takeaway:</strong> Default to {renderCodePills("`for line in file:`")} for large files; reach for {renderCodePills("`read()`")} only when you know the file is small.
              </span>
            </div>
          </div>
        ) : (
          <div className="relative rounded-2xl border border-border bg-card shadow-xs overflow-hidden">
            <div className="border-b border-border bg-bg-subtle/40 px-5 sm:px-6 py-4">
              <h3 className="font-bold text-foreground text-base">Comparison of File Reading Techniques</h3>
              <p className="text-xs sm:text-sm text-muted-fg">Direct side-by-side memory and use-case trade-offs</p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead>
                  <tr className="border-b border-border bg-bg-subtle/60 text-muted-fg text-xs uppercase font-mono">
                    <th className="p-4">Technique</th>
                    <th className="p-4">Memory Footprint</th>
                    <th className="p-4">Return Type</th>
                    <th className="p-4">Primary Use Case</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  <tr className="hover:bg-bg-subtle/30">
                    <td className="p-4 font-mono font-bold text-primary">f.read()</td>
                    <td className="p-4 text-bad font-medium">O(n) — entire file in RAM</td>
                    <td className="p-4 text-muted-fg">str</td>
                    <td className="p-4 text-muted-fg">Small config/text files</td>
                  </tr>
                  <tr className="hover:bg-bg-subtle/30">
                    <td className="p-4 font-mono font-bold text-cyan-600 dark:text-cyan-400">f.readline()</td>
                    <td className="p-4 text-emerald-600 dark:text-emerald-400 font-medium">O(1) per call</td>
                    <td className="p-4 text-muted-fg">str</td>
                    <td className="p-4 text-muted-fg">Reading a header or fixed lines</td>
                  </tr>
                  <tr className="hover:bg-bg-subtle/30">
                    <td className="p-4 font-mono font-bold text-violet-600 dark:text-violet-400">f.readlines()</td>
                    <td className="p-4 text-bad font-medium">O(n) — all lines in a list</td>
                    <td className="p-4 text-muted-fg">list[str]</td>
                    <td className="p-4 text-muted-fg">Small files needing indexing</td>
                  </tr>
                  <tr className="hover:bg-bg-subtle/30">
                    <td className="p-4 font-mono font-bold text-amber-600 dark:text-amber-400">for line in f:</td>
                    <td className="p-4 text-emerald-600 dark:text-emerald-400 font-medium">O(1) constant, streamed</td>
                    <td className="p-4 text-muted-fg">str (per iteration)</td>
                    <td className="p-4 text-muted-fg">Multi-gigabyte log analysis</td>
                  </tr>
                  <tr className="hover:bg-bg-subtle/30">
                    <td className="p-4 font-mono font-bold text-emerald-600 dark:text-emerald-400">seek() / tell()</td>
                    <td className="p-4 text-muted-fg">No extra allocation</td>
                    <td className="p-4 text-muted-fg">int</td>
                    <td className="p-4 text-muted-fg">Multi-pass or random access reads</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>

      {/* -------------------------------------------------------------
          05 / SYNTAX REFERENCE
      ------------------------------------------------------------- */}
      <section id="syntax-reference" className="space-y-6 scroll-mt-28">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-primary">
          <Terminal size={14} />
          <span>05 / Syntax Reference</span>
        </div>

        <div className="space-y-3">
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
            Essential File I/O Recipes
          </h2>
          <p className="text-sm sm:text-base text-muted-fg leading-relaxed">
            Production-ready recipes for exclusive creation, cursor control, and cross-platform encoding safety:
          </p>
        </div>

        <div className="space-y-6">
          <div className="rounded-3xl border border-primary/30 bg-card p-6 sm:p-7 space-y-4 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
              <div className="flex items-center gap-2 font-bold text-foreground text-sm sm:text-base">
                <span className="h-2 w-2 rounded-full bg-primary shrink-0" />
                <span>1. Exclusive Creation with &apos;x&apos; Mode</span>
              </div>
              <Badge tone="primary" className="text-3xs font-mono">x Mode</Badge>
            </div>
            <p className="text-xs sm:text-sm text-foreground/85 leading-relaxed">
              Guarantee atomic creation, raising {renderCodePills("`FileExistsError`")} instead of silently clobbering an existing lockfile or config:
            </p>
            <CodeCard
              code={`try:\n    with open('app_config.lock', 'x', encoding='utf-8') as f:\n        f.write('LOCKED: PID 4200\\n')\n    print("Lockfile created successfully.")\nexcept FileExistsError:\n    print("Safety triggered: Lockfile already exists!")`}
              caption="Race-condition-safe lockfile creation"
              runnable={true}
              expectedOutput={"Lockfile created successfully.\n"}
            />
          </div>

          <div className="rounded-3xl border border-cyan-500/30 bg-card p-6 sm:p-7 space-y-4 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
              <div className="flex items-center gap-2 font-bold text-foreground text-sm sm:text-base">
                <span className="h-2 w-2 rounded-full bg-cyan-400 shrink-0" />
                <span>2. Rewinding a Stream with seek(0)</span>
              </div>
              <Badge tone="primary" className="text-3xs font-mono">seek() / tell()</Badge>
            </div>
            <p className="text-xs sm:text-sm text-foreground/85 leading-relaxed">
              Navigate byte offsets to re-read from the start without reopening the file:
            </p>
            <CodeCard
              code={`with open('demo.txt', 'w', encoding='utf-8') as f:\n    f.write('ABCDEFGHIJKLMNOPQRSTUVWXYZ')\n\nwith open('demo.txt', 'r', encoding='utf-8') as f:\n    print("Initial cursor:", f.tell())\n    print("Read 5 chars:", f.read(5))\n    f.seek(0)\n    print("Rewound cursor:", f.tell())\n    print("Re-read first 3 chars:", f.read(3))`}
              caption="Navigating file offsets"
              runnable={true}
              expectedOutput={`Initial cursor: 0\nRead 5 chars: ABCDE\nRewound cursor: 0\nRe-read first 3 chars: ABC\n`}
            />
          </div>

          <div className="rounded-3xl border border-violet-500/30 bg-card p-6 sm:p-7 space-y-4 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
              <div className="flex items-center gap-2 font-bold text-foreground text-sm sm:text-base">
                <span className="h-2 w-2 rounded-full bg-violet-500 shrink-0" />
                <span>3. Memory-Safe Line Streaming</span>
              </div>
              <Badge tone="neutral" className="text-3xs font-mono">for line in f</Badge>
            </div>
            <p className="text-xs sm:text-sm text-foreground/85 leading-relaxed">
              Iterate directly over the file object to stream lines with zero RAM overhead:
            </p>
            <CodeCard
              code={`with open('servers.txt', 'w', encoding='utf-8') as f:\n    f.write('Server 1: UP\\nServer 2: DOWN\\nServer 3: UP\\n')\n\nwith open('servers.txt', 'r', encoding='utf-8') as f:\n    for line in f:\n        if 'UP' in line:\n            print(" ->", line.strip())`}
              caption="Streaming active servers with O(1) memory"
              runnable={true}
              expectedOutput={" -> Server 1: UP\n -> Server 3: UP\n"}
            />
          </div>

          <div className="rounded-3xl border border-amber-500/30 bg-card p-6 sm:p-7 space-y-4 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
              <div className="flex items-center gap-2 font-bold text-foreground text-sm sm:text-base">
                <span className="h-2 w-2 rounded-full bg-amber-400 shrink-0" />
                <span>4. Explicit UTF-8 Encoding</span>
              </div>
              <Badge tone="warn" className="text-3xs font-mono">encoding=&apos;utf-8&apos;</Badge>
            </div>
            <p className="text-xs sm:text-sm text-foreground/85 leading-relaxed">
              Always pass {renderCodePills("`encoding='utf-8'`")} to avoid platform-dependent default encodings (cp1252 on Windows vs. utf-8 on Linux/macOS):
            </p>
            <CodeCard
              code={`international_text = "Python 编程 🐍 España Österreich"\n\nwith open('intl.txt', 'w', encoding='utf-8') as f:\n    f.write(international_text)\n\nwith open('intl.txt', 'r', encoding='utf-8') as f:\n    content = f.read()\n\nprint("Exact match?", content == international_text)`}
              caption="Cross-platform Unicode safety"
              runnable={true}
              expectedOutput={"Exact match? True\n"}
            />
          </div>
        </div>
      </section>

      {/* -------------------------------------------------------------
          06 / WORKED EXAMPLES
      ------------------------------------------------------------- */}
      <section id="examples" className="space-y-6 scroll-mt-28">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-primary">
          <BookOpen size={14} />
          <span>06 / Hands-on Examples</span>
        </div>

        <div className="space-y-3">
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
            Worked Hands-on Walkthroughs
          </h2>
          <p className="text-sm sm:text-base text-muted-fg leading-relaxed">
            Progress step-by-step through real file I/O implementations, from stream inspection to exclusive locking and Unicode safety:
          </p>
        </div>

        <div className="space-y-8">
          {workedExamples.map((ex: any, idx: number) => {
            const parsed = parseTierHeading(ex.title);
            const meta = [
              { label: "Walkthrough 01", sub: "Foundation", tag: "Stream Inspection" },
              { label: "Walkthrough 02", sub: "Building Up", tag: "Exclusive Create" },
              { label: "Walkthrough 03", sub: "Mastery", tag: "Unicode Safety" },
            ][idx] || { label: `Walkthrough 0${idx + 1}`, sub: "Practice", tag: "Practice" };

            return (
              <div
                key={idx}
                className="rounded-3xl border border-border/80 bg-card p-6 sm:p-8 space-y-6 shadow-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-primary/10 text-primary border border-primary/25">
                        {meta.label} · {meta.sub}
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
                  <Badge tone="neutral" className="text-xs font-mono">{meta.tag}</Badge>
                </div>

                {ex.problem ? (
                  <div className="rounded-2xl border border-border bg-bg-subtle/50 p-4 sm:p-5 space-y-2">
                    <span className="text-xs font-bold uppercase tracking-wider text-muted-fg flex items-center gap-1.5">
                      <HelpCircle size={14} className="text-primary" /> Problem Scenario
                    </span>
                    <p className="text-sm text-foreground/90 leading-relaxed">
                      {ex.problem}
                    </p>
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
                  <CodeCard
                    code={ex.solution || ex.code}
                    caption={parsed.cleanTitle}
                    runnable={true}
                    expectedOutput={ex.output}
                  />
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

      {/* -------------------------------------------------------------
          07 / TRAPS TO AVOID
      ------------------------------------------------------------- */}
      <section id="pitfalls" className="space-y-6 scroll-mt-28">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-primary">
          <Bug size={14} />
          <span>07 / Traps to Avoid</span>
        </div>

        <div className="space-y-3">
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
            Common Traps &amp; How to Avoid Them
          </h2>
          <p className="text-sm sm:text-base text-muted-fg leading-relaxed">
            Every developer encounters these exact file-handling pitfalls. Study the mistakes and clean fixes below:
          </p>
        </div>

        <div className="space-y-6">
          {pitfalls.map((pit: any, idx: number) => {
            const parsed = parseTierHeading(pit.name);

            return (
              <div
                key={idx}
                className="rounded-3xl border border-border/80 bg-card p-6 sm:p-8 space-y-6 shadow-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
                  <div className="flex items-center gap-2">
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-bad/10 text-bad text-xs font-bold font-mono">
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
                        <span>Always wrap file I/O in a with block and specify encoding=&apos;utf-8&apos; explicitly.</span>
                      </div>
                    </div>
                  </div>
                </div>

                {pit.why_it_happens ? (
                  <div className="rounded-2xl border border-border bg-bg-subtle/40 p-4 sm:p-5 space-y-1.5">
                    <span className="text-xs font-bold uppercase tracking-wider text-primary flex items-center gap-1.5">
                      <Zap size={13} /> Why It Happens
                    </span>
                    <p className="text-xs sm:text-sm text-foreground/90 leading-relaxed">
                      {renderCodePills(pit.why_it_happens)}
                    </p>
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      </section>

      {/* -------------------------------------------------------------
          08 / REAL-WORLD SYSTEMS IN ACTION
      ------------------------------------------------------------- */}
      <section id="real-world" className="space-y-6 scroll-mt-28">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-primary">
            <Server size={14} />
            <span>08 / Real-World Systems</span>
          </div>

          <div className="flex items-center gap-1.5 bg-bg-subtle/80 p-1 rounded-xl border border-border text-xs overflow-x-auto">
            <button
              type="button"
              aria-pressed={systemFilter === "all"}
              onClick={() => setSystemFilter("all")}
              className={`px-3 py-1.5 rounded-lg font-semibold transition-all cursor-pointer border ${focusRing} ${
                systemFilter === "all"
                  ? "bg-primary text-primary-fg border-transparent shadow-xs font-bold"
                  : "border-border bg-card text-muted-fg shadow-xs hover:text-foreground"
              }`}
            >
              All Systems ({realWorld.length})
            </button>
            {realWorld.map((rw: any, idx: number) => {
              const shortLabels = ["Dev Automation", "Backend Service", "Cloud Architecture"];
              const isSelected = systemFilter === idx;
              return (
                <button
                  key={idx}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => setSystemFilter(idx)}
                  className={`px-3 py-1.5 rounded-lg font-semibold transition-all cursor-pointer border whitespace-nowrap ${focusRing} ${
                    isSelected
                      ? "bg-primary text-primary-fg border-transparent shadow-xs font-bold"
                      : "border-border bg-card text-muted-fg shadow-xs hover:text-foreground"
                  }`}
                >
                  {shortLabels[idx] || `System #${idx + 1}`}
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-3">
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
            Real-World Systems in Action
          </h2>
          <p className="text-sm sm:text-base text-muted-fg leading-relaxed">
            See how automation scripts, backend services, and distributed systems apply safe file-handling patterns in production:
          </p>
        </div>

        <div className="space-y-8">
          {realWorld
            .filter((_: any, idx: number) => systemFilter === "all" || systemFilter === idx)
            .map((rw: any, idx: number) => {
              const actualIdx = systemFilter === "all" ? idx : systemFilter;
              const parsed = parseTierHeading(rw.title);
              const cleanTitle = parsed.cleanTitle || rw.title;

              return (
                <div
                  key={actualIdx}
                  className="rounded-3xl border border-border/80 bg-card p-6 sm:p-8 space-y-6 shadow-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge tone="primary" className="text-3xs font-mono tracking-wider uppercase">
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
                      SYSTEM #{actualIdx + 1}
                    </Badge>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="rounded-2xl border border-border bg-bg-subtle/50 p-4 sm:p-5 space-y-2">
                      <span className="text-xs font-bold uppercase tracking-wider text-muted-fg flex items-center gap-1.5">
                        <Globe size={14} className="text-primary" /> Organization Context
                      </span>
                      <p className="text-xs sm:text-sm text-foreground/90 leading-relaxed">
                        {rw.company_context}
                      </p>
                    </div>

                    <div className="rounded-2xl border border-primary/25 bg-primary/5 p-4 sm:p-5 space-y-2">
                      <span className="text-xs font-bold uppercase tracking-wider text-primary flex items-center gap-1.5">
                        <Zap size={14} /> Why Python Works Here
                      </span>
                      <p className="text-xs sm:text-sm text-foreground/90 leading-relaxed">
                        {rw.explanation}
                      </p>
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
                        onClick={() => handleCopy(rw.code, `rw-${actualIdx}`)}
                        className={`inline-flex items-center gap-1 rounded-md border border-border bg-card px-2 py-1 text-2xs font-medium hover:bg-bg-subtle transition-colors ${focusRing}`}
                      >
                        {copiedSnippet === `rw-${actualIdx}` ? (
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
          09 / INDUSTRY CASE STUDY (optional)
      ------------------------------------------------------------- */}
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
              <span className="text-xs font-bold uppercase tracking-wider text-muted-fg">
                Operational Scale
              </span>
              <p className="text-xs sm:text-sm text-foreground/90 leading-relaxed font-medium">
                {caseStudy.scale}
              </p>
            </div>
            <div className="rounded-2xl border border-border bg-bg-subtle/50 p-5 space-y-2">
              <span className="text-xs font-bold uppercase tracking-wider text-muted-fg">
                How They Use It
              </span>
              <p className="text-xs sm:text-sm text-foreground/90 leading-relaxed">
                {caseStudy.how_they_use_it}
              </p>
            </div>
          </div>

          {caseStudy.code_pattern ? (
            <CodeCard code={caseStudy.code_pattern} caption="Production orchestration pattern" runnable={true} />
          ) : null}

          {caseStudy.key_takeaways?.length ? (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {caseStudy.key_takeaways.map((takeaway: string, idx: number) => (
                <div key={idx} className="rounded-xl border border-border bg-card p-4 space-y-2 shadow-xs">
                  <p className="text-xs sm:text-sm text-foreground/85 leading-relaxed">{takeaway}</p>
                </div>
              ))}
            </div>
          ) : null}
        </section>
      ) : null}

      {/* -------------------------------------------------------------
          10 / GUIDED HANDS-ON LABS (optional)
      ------------------------------------------------------------- */}
      {guidedExercises.length > 0 ? (
        <section id="guided-exercises" className="space-y-6 scroll-mt-28">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-primary">
            <Code2 size={14} />
            <span>Guided Hands-on Labs</span>
          </div>

          <div className="space-y-8">
            {guidedExercises.map((ex: any, idx: number) => {
              const isSolutionRevealed = Boolean(revealedExerciseSolutions[idx]);
              const areHintsRevealed = Boolean(revealedHints[idx]);

              return (
                <div key={idx} className="rounded-3xl border border-border/80 bg-card p-6 sm:p-8 space-y-6 shadow-xs">
                  <h3 className="text-lg sm:text-xl font-bold text-foreground">{ex.title}</h3>
                  <p className="text-sm text-foreground/90 leading-relaxed font-medium">{ex.instructions}</p>

                  {ex.hints?.length ? (
                    <div className="space-y-2">
                      <button
                        type="button"
                        aria-expanded={areHintsRevealed}
                        onClick={() => toggleHint(idx)}
                        className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border border-amber-500/30 bg-amber-500/10 text-xs font-semibold text-amber-700 dark:text-amber-300 hover:bg-amber-500/15 transition-all cursor-pointer ${focusRing}`}
                      >
                        <Lightbulb size={13} className="text-amber-500" />
                        <span>{areHintsRevealed ? "Hide Hints" : `Need a hint? (${ex.hints.length} available)`}</span>
                      </button>
                      {areHintsRevealed && (
                        <ul className="rounded-2xl border border-amber-500/25 bg-amber-500/5 p-4 space-y-1.5 list-disc pl-5 text-xs sm:text-sm text-foreground/85">
                          {ex.hints.map((hint: string, hIdx: number) => (
                            <li key={hIdx}>{renderCodePills(hint)}</li>
                          ))}
                        </ul>
                      )}
                    </div>
                  ) : null}

                  <CodeCard code={ex.starter_code} caption={`${ex.title.toLowerCase().replace(/[^a-z0-9]+/g, "_")}.py`} runnable={true} />

                  {ex.solution ? (
                    <div className="space-y-3 pt-1 border-t border-border/60">
                      <button
                        type="button"
                        aria-expanded={isSolutionRevealed}
                        onClick={() => toggleExerciseSolution(idx)}
                        className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl border border-border bg-bg-subtle/80 hover:bg-card text-xs font-semibold text-foreground transition-all cursor-pointer ${focusRing}`}
                      >
                        {isSolutionRevealed ? (
                          <>
                            <EyeOff size={13} className="text-muted-fg" />
                            <span>Hide Reference Solution</span>
                          </>
                        ) : (
                          <>
                            <Eye size={13} className="text-primary" />
                            <span>Reveal Reference Solution</span>
                          </>
                        )}
                      </button>
                      {isSolutionRevealed && (
                        <CodeCard code={ex.solution} caption={`${ex.title.toLowerCase().replace(/[^a-z0-9]+/g, "_")}_solution.py`} runnable={true} />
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
          11 / PRACTICE TASKS
      ------------------------------------------------------------- */}
      <section id="practice-tasks" className="space-y-6 scroll-mt-28">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-primary">
          <Terminal size={14} />
          <span>10 / Practice Tasks</span>
        </div>

        <div className="space-y-3">
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
            Open-Ended Practice Tasks
          </h2>
          <p className="text-sm sm:text-base text-muted-fg leading-relaxed">
            Apply what you&apos;ve learned with open-ended challenges. Write your solution in the browser editor, meet the specifications, and verify your output:
          </p>
        </div>

        <div className="space-y-8">
          {practiceTasks.map((task: any, idx: number) => {
            const isSolutionRevealed = Boolean(revealedSolutions[idx]);

            return (
              <div key={idx} className="rounded-3xl border border-border/80 bg-card p-6 sm:p-8 space-y-6 shadow-xs">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-primary/10 text-primary border border-primary/25">
                        Task 0{idx + 1} · Open-Ended Challenge
                      </span>
                      {task.time ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-bg-subtle text-muted-fg border border-border">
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

                <div className="rounded-2xl border border-border bg-bg-subtle/50 p-4 sm:p-5 space-y-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-muted-fg flex items-center gap-1.5">
                    <HelpCircle size={14} className="text-primary" /> Challenge Scenario
                  </span>
                  <p className="text-sm text-foreground/90 leading-relaxed">
                    {task.description}
                  </p>
                </div>

                {task.requirements?.length ? (
                  <div className="rounded-2xl border border-primary/20 bg-primary/5 p-4 sm:p-5 space-y-2.5">
                    <span className="text-xs font-bold uppercase tracking-wider text-primary flex items-center gap-1.5">
                      <ListChecks size={14} /> Requirements
                    </span>
                    <ul className="space-y-2 text-xs sm:text-sm text-foreground/90">
                      {task.requirements.map((req: string, rIdx: number) => (
                        <li key={rIdx} className="flex items-start gap-2.5">
                          <CheckCircle2 size={15} className="text-primary shrink-0 mt-0.5" />
                          <span className="leading-relaxed">{renderCodePills(req)}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}

                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs text-muted-fg">
                    <span className="font-bold uppercase tracking-wider flex items-center gap-1.5">
                      <Code2 size={14} className="text-good" /> Your Code Solution
                    </span>
                    <span className="text-2xs text-muted-fg">Edit &amp; click &ldquo;Run Code&rdquo;</span>
                  </div>
                  <CodeCard
                    code={task.starterCode}
                    caption={`${task.title.toLowerCase().replace(/[^a-z0-9]+/g, "_")}.py`}
                    runnable={true}
                  />
                </div>

                {task.modelCode ? (
                  <div className="space-y-3 pt-1 border-t border-border/60">
                    <div className="flex items-center justify-between">
                      <button
                        type="button"
                        aria-expanded={isSolutionRevealed}
                        onClick={() => toggleSolution(idx)}
                        className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl border border-border bg-bg-subtle/80 hover:bg-card text-xs font-semibold text-foreground transition-all cursor-pointer ${focusRing}`}
                      >
                        {isSolutionRevealed ? (
                          <>
                            <EyeOff size={13} className="text-muted-fg" />
                            <span>Hide Model Solution</span>
                          </>
                        ) : (
                          <>
                            <Eye size={13} className="text-primary" />
                            <span>Show Model Solution</span>
                          </>
                        )}
                      </button>
                    </div>

                    {isSolutionRevealed && (
                      <CodeCard
                        code={task.modelCode}
                        caption={`${task.title.toLowerCase().replace(/[^a-z0-9]+/g, "_")}_solution.py`}
                        runnable={true}
                      />
                    )}
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      </section>

      {/* -------------------------------------------------------------
          11 / KEY TAKEAWAYS
      ------------------------------------------------------------- */}
      <section id="key-takeaways" className="space-y-6 scroll-mt-28">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-primary">
          <CheckCircle2 size={14} />
          <span>11 / Key Takeaways</span>
        </div>

        <div className="space-y-3">
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
            Key Points &amp; Concept Review
          </h2>
          <p className="text-sm sm:text-base text-muted-fg leading-relaxed">
            Review these core principles before moving to the practice challenge:
          </p>
        </div>

        <div className="rounded-3xl border border-primary/20 bg-primary/5 p-6 sm:p-8 space-y-4 shadow-xs">
          <ul className="grid grid-cols-1 md:grid-cols-2 gap-3.5 text-sm">
            {((lessonData as any).key_takeaways || (lessonData as any).enriched_content?.key_takeaways || []).map((point: string, pIdx: number) => (
              <li key={pIdx} className="flex items-start gap-2.5 rounded-xl border border-border bg-card p-3.5 shadow-2xs">
                <CheckCircle2 size={16} className="text-primary shrink-0 mt-0.5" />
                <span className="text-foreground/90 leading-relaxed font-medium">{renderCodePills(point)}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* -------------------------------------------------------------
          13 / SELF-CHECK KNOWLEDGE QUIZ BOOSTER (optional)
      ------------------------------------------------------------- */}
      {quizBooster.length > 0 ? (
        <section id="quiz-booster" className="space-y-6 scroll-mt-28">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-primary">
            <HelpCircle size={14} />
            <span>Interactive Knowledge Check</span>
          </div>

          <div
            role="tablist"
            aria-label="Quiz booster questions"
            className="flex items-center gap-1.5 overflow-x-auto pb-1 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden"
          >
            {quizBooster.map((item: any, qIdx: number) => {
              const hasAnswered = selectedQuizAnswers[qIdx] !== undefined;
              const isCorrect = hasAnswered && selectedQuizAnswers[qIdx] === item.answer;
              const isActive = activeQuizIndex === qIdx;

              return (
                <button
                  key={qIdx}
                  type="button"
                  role="tab"
                  onClick={() => setActiveQuizIndex(qIdx)}
                  className={`shrink-0 inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl border text-xs font-bold transition-all cursor-pointer ${focusRing} ${
                    isActive
                      ? "border-primary bg-primary text-primary-fg shadow-xs"
                      : hasAnswered
                      ? isCorrect
                        ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                        : "border-rose-500/40 bg-rose-500/10 text-rose-600 dark:text-rose-400"
                      : "border-border bg-card text-muted-fg hover:text-foreground"
                  }`}
                >
                  <span>Q{qIdx + 1}</span>
                </button>
              );
            })}
          </div>

          {(() => {
            const currentQ = quizBooster[activeQuizIndex];
            if (!currentQ) return null;
            const selectedOpt = selectedQuizAnswers[activeQuizIndex];
            const hasAnswered = selectedOpt !== undefined;
            const isCorrect = hasAnswered && selectedOpt === currentQ.answer;

            return (
              <div className="rounded-3xl border border-border/80 bg-card p-6 sm:p-8 space-y-6 shadow-xs">
                <h3 className="text-base sm:text-lg font-bold text-foreground leading-snug">{currentQ.q}</h3>

                <div role="radiogroup" className="grid grid-cols-1 gap-2.5">
                  {currentQ.options.map((opt: string, optIdx: number) => {
                    const isSelected = selectedOpt === optIdx;
                    const isTargetCorrect = optIdx === currentQ.answer;
                    let btnClass = "border-border bg-bg-subtle/50 hover:bg-card hover:border-primary/40 text-foreground";
                    if (hasAnswered) {
                      if (isSelected) {
                        btnClass = isCorrect
                          ? "border-emerald-500 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 font-bold ring-2 ring-emerald-500/30"
                          : "border-rose-500 bg-rose-500/10 text-rose-700 dark:text-rose-300 font-bold ring-2 ring-rose-500/30";
                      } else if (isTargetCorrect) {
                        btnClass = "border-emerald-500/70 bg-emerald-500/5 text-emerald-700 dark:text-emerald-300 font-semibold";
                      } else {
                        btnClass = "border-border/50 bg-bg-subtle/20 text-muted-fg opacity-60";
                      }
                    }
                    return (
                      <button
                        key={optIdx}
                        type="button"
                        role="radio"
                        aria-checked={isSelected}
                        onClick={() => handleSelectQuizAnswer(activeQuizIndex, optIdx)}
                        className={`flex items-start gap-3 p-3.5 sm:p-4 rounded-2xl border text-left text-xs sm:text-sm transition-all cursor-pointer ${focusRing} ${btnClass}`}
                      >
                        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border border-border/80 bg-card font-mono text-xs font-bold">
                          {String.fromCharCode(65 + optIdx)}
                        </span>
                        <span className="pt-0.5 leading-relaxed flex-1">{renderCodePills(opt)}</span>
                      </button>
                    );
                  })}
                </div>

                {hasAnswered && (
                  <div
                    className={`rounded-2xl border p-4 sm:p-5 space-y-2 ${
                      isCorrect ? "border-emerald-500/30 bg-emerald-500/5" : "border-primary/25 bg-primary/5"
                    }`}
                  >
                    <p className="text-xs sm:text-sm leading-relaxed">{renderCodePills(currentQ.explain)}</p>
                  </div>
                )}

                <div className="flex items-center justify-between border-t border-border/70 pt-4">
                  <button
                    type="button"
                    disabled={activeQuizIndex === 0}
                    onClick={() => setActiveQuizIndex((prev) => Math.max(0, prev - 1))}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl border border-border bg-card text-xs font-semibold text-foreground transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${focusRing}`}
                  >
                    ← Previous
                  </button>
                  <button
                    type="button"
                    disabled={activeQuizIndex === quizBooster.length - 1}
                    onClick={() => setActiveQuizIndex((prev) => Math.min(quizBooster.length - 1, prev + 1))}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl border border-primary/30 bg-primary/10 text-xs font-bold text-primary hover:bg-primary/15 transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${focusRing}`}
                  >
                    Next Question →
                  </button>
                </div>
              </div>
            );
          })()}
        </section>
      ) : null}

      {/* -------------------------------------------------------------
          14 / STUDY GUIDE & REFERENCES HUB
      ------------------------------------------------------------- */}
      <section id="study-guide" className="space-y-6 pt-8 border-t border-border/80 scroll-mt-28">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-primary">
              <Compass size={14} />
              <span>14 / Study Guide &amp; References</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
              Frequently Asked Questions &amp; Reference Hub
            </h2>
          </div>
          <Badge tone="primary" className="text-xs font-mono">
            FAQ &amp; References
          </Badge>
        </div>

        <div className="rounded-3xl border border-sky-500/30 bg-gradient-to-r from-sky-500/10 via-card to-card p-6 sm:p-7 shadow-xs space-y-3">
          <div className="flex items-center gap-2.5 text-sky-600 dark:text-sky-400 font-bold text-sm sm:text-base">
            <Lightbulb size={20} className="text-sky-500 shrink-0" />
            <span>Growth Mindset: Resource Safety Builds in Layers</span>
          </div>
          <p className="text-sm sm:text-base text-foreground/90 leading-relaxed">
            Every seasoned engineer began by typing {renderCodePills("`with open(...) as f:`")}. <strong>No worries if seek/tell feel abstract right now;</strong> you can revisit this lesson anytime as you practice. With each exercise, resource lifecycle management will feel completely natural!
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
                <div
                  key={fIdx}
                  className="rounded-2xl border border-border/80 bg-card p-5 sm:p-6 space-y-3 shadow-xs hover:border-primary/40 transition-all flex flex-col justify-between"
                >
                  <div className="flex items-start gap-3">
                    <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary border border-primary/25 mt-0.5">
                      <HelpCircle size={15} />
                    </div>
                    <span className="text-xs sm:text-sm font-bold text-foreground leading-snug">
                      {item.question}
                    </span>
                  </div>
                  <p className="text-xs sm:text-sm text-muted-fg leading-relaxed pl-10">
                    {renderCodePills(item.answer)}
                  </p>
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
          <p className="text-xs sm:text-sm text-foreground/85 leading-relaxed">
            Curious to dive deeper into Python file I/O? Here are high-yield search terms with clear, practical explanations:
          </p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {[
              {
                query: "Python with statement context manager protocol explained",
                desc: "Understand __enter__ and __exit__ and how to write your own context managers.",
              },
              {
                query: "Python file descriptor limits ulimit -n",
                desc: "Learn how operating systems cap open file descriptors per process and how to avoid exhaustion.",
              },
              {
                query: "Python UTF-8 vs cp1252 encoding default locale.getpreferredencoding",
                desc: "See why omitting encoding= silently breaks cross-platform text files.",
              },
              {
                query: "Python seek whence SEEK_SET SEEK_CUR SEEK_END",
                desc: "Explore relative vs absolute stream positioning for binary file navigation.",
              },
              {
                query: "Python os.fsync durability flush disk write",
                desc: "Understand the difference between flush() and fsync() for guaranteed disk persistence.",
              },
              {
                query: "Python file mode x exclusive creation race condition",
                desc: "Learn why 'x' mode is the safe way to avoid clobbering files in concurrent scripts.",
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
          <p className="text-xs sm:text-sm text-foreground/85 leading-relaxed">
            Explore comprehensive syntax breakdowns, parameter tables, and runnable examples right inside this platform:
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {[
              {
                name: "open()",
                href: "/reference/builtin/builtin-open",
                badge: "File I/O",
                desc: "Open files in text or binary mode with explicit encoding and access mode control.",
              },
              {
                name: "file.read()",
                href: "/reference/builtin/file-read",
                badge: "Stream Method",
                desc: "Read remaining file contents into memory as a single string or bytes object.",
              },
              {
                name: "file.write()",
                href: "/reference/builtin/file-write",
                badge: "Stream Method",
                desc: "Write string or bytes data to an open file stream.",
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
                    <Badge tone="neutral" className="text-3xs font-mono">
                      {ref.badge}
                    </Badge>
                  </div>
                  <p className="text-xs text-muted-fg leading-relaxed">
                    {ref.desc}
                  </p>
                </div>
                <div className="flex items-center gap-1 text-2xs font-semibold text-primary/80 group-hover:text-primary pt-1">
                  <span>View reference</span>
                  <ArrowRight size={12} className="transition-transform group-hover:translate-x-0.5" />
                </div>
              </Link>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <span className="text-xs font-bold uppercase tracking-wider text-muted-fg">
              Official External Guides:
            </span>
            <a
              href="https://docs.python.org/3/tutorial/inputoutput.html#reading-and-writing-files"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-xs text-primary hover:underline font-medium"
            >
              <span>Python 3 Official Tutorial — Reading and Writing Files</span>
              <ExternalLink size={12} />
            </a>
            <span className="text-muted-fg/40 text-xs">·</span>
            <a
              href="https://docs.python.org/3/library/io.html"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-xs text-primary hover:underline font-medium"
            >
              <span>Python Documentation — io module</span>
              <ExternalLink size={12} />
            </a>
          </div>
        </div>
      </section>

      {/* -------------------------------------------------------------
          READY FOR ACTION: Bridge to Practice & Quiz
      ------------------------------------------------------------- */}
      <section className="rounded-3xl border border-primary/30 bg-gradient-to-b from-primary/10 via-card to-card p-6 sm:p-10 shadow-sm space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border/60 pb-6">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-primary">
              <Sparkles size={14} />
              <span>Ready for Action</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
              You&apos;ve Mastered File Handling!
            </h2>
            <p className="text-sm text-muted-fg leading-relaxed">
              You understand file descriptors, access modes, the with statement lifecycle, and safe cross-platform I/O. Now lock in your knowledge with hands-on practice.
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
            <p className="text-xs text-muted-fg">Write and read a file safely using the with statement.</p>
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
