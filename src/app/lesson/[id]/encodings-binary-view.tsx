"use client";

/* eslint-disable @typescript-eslint/no-explicit-any */
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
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
  XCircle,
  Sparkles,
  Eye,
  EyeOff,
  ChevronLeft,
  ChevronRight,
  Binary,
  FileSearch,
} from "lucide-react";
import { Badge } from "@/components/ui";
import { CodeCard } from "@/components/code";
import type { LessonSummary } from "@/lib/assessment-contract";
import lessonData from "../../../../content/lessons/encodings-binary.json";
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

function utf8ByteLength(str: string): number {
  return new TextEncoder().encode(str).length;
}

function utf8Bytes(str: string): string[] {
  const bytes = new TextEncoder().encode(str);
  return Array.from(bytes).map((b) => "0x" + b.toString(16).padStart(2, "0").toUpperCase());
}

type MagicKey = "png" | "pdf" | "zip" | "jpeg" | "unknown";

const magicSignatures: Record<MagicKey, { label: string; bytes: string; hex: string; note: string }> = {
  png: { label: "PNG Image", bytes: "b'\\x89PNG\\r\\n\\x1a\\n'", hex: "89 50 4E 47 0D 0A 1A 0A", note: "8-byte fixed signature designed to detect line-ending corruption during FTP transfers." },
  pdf: { label: "PDF Document", bytes: "b'%PDF-'", hex: "25 50 44 46 2D", note: "ASCII text signature — the version number follows directly (e.g. %PDF-1.7)." },
  zip: { label: "ZIP / DOCX / JAR Archive", bytes: "b'PK\\x03\\x04'", hex: "50 4B 03 04", note: "Named after Phil Katz (PKWARE) — DOCX, XLSX, and JAR files are all ZIP containers underneath." },
  jpeg: { label: "JPEG Image", bytes: "b'\\xff\\xd8\\xff'", hex: "FF D8 FF", note: "Start Of Image (SOI) marker — always the first 2-3 bytes of any valid JPEG stream." },
  unknown: { label: "Unknown / Spoofed", bytes: "b'\\x00\\x00\\x00\\x00'", hex: "00 00 00 00", note: "No recognized signature — treat as untrusted; never trust the file extension alone." },
};

export function EncodingsBinaryView({ lesson }: { lesson: LessonSummary }) {
  const enriched = (lessonData as any).enriched_content || {};
  const workedExamples = enriched.worked_examples || [];
  const pitfalls = enriched.common_pitfalls || [];
  const realWorld = (lessonData as any).real_world_examples || enriched.real_world_examples || [];
  const practiceTasks = (lessonData as any).practice_tasks || enriched.practice_tasks || [];
  const caseStudy = enriched.industry_case_study;
  const guidedExercises = (lessonData as any).exercises || enriched.exercises || [];
  const quizBooster = (lessonData as any).additional_quiz_questions || enriched.additional_quiz_questions || [];
  const faqList = (lessonData as any).faq || enriched.faq || [];

  const [activeSection, setActiveSection] = useState<string>("foundations");
  const [sampleText, setSampleText] = useState<string>("PyLabs 🚀");
  const [activeMagic, setActiveMagic] = useState<MagicKey>("png");
  const [revealedSolutions, setRevealedSolutions] = useState<Record<number, boolean>>({});
  const [selectedQuizAnswers, setSelectedQuizAnswers] = useState<Record<number, number>>({});
  const [activeQuizIndex, setActiveQuizIndex] = useState<number>(0);
  const [copiedSnippet, setCopiedSnippet] = useState<string | null>(null);
  const [isNavHidden, setIsNavHidden] = useState<boolean>(false);

  const toggleSolution = (idx: number) => {
    setRevealedSolutions((prev) => ({ ...prev, [idx]: !prev[idx] }));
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

  useEffect(() => {
    const sections = [
      "foundations",
      "syntax-explorer",
      "architecture",
      "examples",
      "pitfalls",
      "real-world",
      ...(caseStudy ? ["case-study"] : []),
      ...(guidedExercises.length ? ["guided-exercises"] : []),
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
  }, [caseStudy, guidedExercises.length, quizBooster.length, practiceTasks.length]);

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
    { id: "syntax-explorer", label: "Byte Inspector" },
    { id: "architecture", label: "Magic Bytes" },
    { id: "examples", label: "Walkthroughs" },
    { id: "pitfalls", label: "Pitfalls" },
    { id: "real-world", label: "Real-World" },
    ...(caseStudy ? [{ id: "case-study", label: "Case Study" }] : []),
    ...(guidedExercises.length ? [{ id: "guided-exercises", label: "Labs" }] : []),
    ...(practiceTasks.length ? [{ id: "practice-tasks", label: "Tasks" }] : []),
    { id: "key-takeaways", label: "Takeaways" },
    ...(quizBooster.length ? [{ id: "quiz-booster", label: "Self-Check" }] : []),
    { id: "study-guide", label: "Guide" },
  ];

  const byteCount = useMemo(() => utf8ByteLength(sampleText), [sampleText]);
  const byteList = useMemo(() => utf8Bytes(sampleText), [sampleText]);
  const charCount = useMemo(() => Array.from(sampleText).length, [sampleText]);

  return (
    <div className="space-y-12 sm:space-y-14">
      {/* HERO */}
      <header className="relative overflow-hidden rounded-3xl border border-primary-border bg-gradient-to-b from-primary-subtle via-card to-card p-6 sm:p-10 space-y-6 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="inline-flex items-center gap-2 rounded-full border border-primary-border bg-primary-subtle px-3.5 py-1 text-xs font-bold text-primary-text">
              <BookOpen size={13} />
              MODULE 07 · LESSON 05
            </div>
          </div>
        </div>

        <div className="space-y-2">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
            {lesson.title}
          </h1>
          <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
            {lesson.summary ||
              "Master the strict boundary between text (str) and binary (bytes), UTF-8 encoding mechanics, error-handling policies, mutable buffers, and magic byte file signatures."}
          </p>
        </div>

        <div className="pt-2 border-t border-border-subtle">
          <span className="text-2xs font-bold uppercase tracking-wider text-muted-foreground block mb-2">
            Core Learning Milestones:
          </span>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {[
              { label: "str vs bytes", sub: "Code points vs octets" },
              { label: "encode() / decode()", sub: "strict, replace, ignore" },
              { label: "bytes vs bytearray", sub: "Immutable vs mutable" },
              { label: "Magic Bytes", sub: "PNG, PDF, ZIP, JPEG" },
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
            <div className="text-xs text-muted-foreground mt-0.5">Builds on file-handling, strings</div>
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
            Text (str) vs Binary Data (bytes) in Python 3
          </h2>
          <div className="text-sm sm:text-base text-foreground leading-relaxed space-y-3">
            <p>
              In Python 2, strings and byte sequences were conflated, causing notorious encoding bugs. Python 3 draws a strict, unyielding line: {renderCodePills("`str`")} is an immutable sequence of abstract Unicode <strong>code points</strong>; {renderCodePills("`bytes`")} is an immutable sequence of raw 8-bit octets (0–255).
            </p>
            <p>
              The bridge between the two is an <strong>encoding</strong> — an algorithm translating code points into byte sequences. {renderCodePills("`UTF-8`")} is the universal standard used by the Internet, operating systems, and web protocols.
            </p>
          </div>
        </div>

        <div className="rounded-2xl border border-primary-border bg-primary-subtle p-5 sm:p-6 space-y-2">
          <div className="flex items-center gap-2 text-primary-text font-bold text-sm">
            <Zap size={16} /> Think of it like this:
          </div>
          <p className="text-sm text-foreground leading-relaxed">
            {renderCodePills("`str`")} is <strong>the sentence you say out loud</strong>; {renderCodePills("`bytes`")} is <strong>the Morse code dots-and-dashes</strong> sent down the wire. {renderCodePills("`.encode()`")} turns speech into Morse; {renderCodePills("`.decode()`")} turns Morse back into speech.
          </p>
        </div>

        <div className="rounded-3xl border border-border bg-card p-6 sm:p-8 space-y-6 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
            <div className="space-y-1">
              <span className="text-xs font-bold uppercase tracking-wider text-primary-text">
                Run It
              </span>
              <h3 className="text-lg sm:text-xl font-bold text-foreground">
                Bridging Text and Bytes with UTF-8
              </h3>
            </div>
          </div>
          <CodeCard
            code={workedExamples[0]?.solution ||
              `text_sample = "PyLabs 🚀"\nbyte_stream = text_sample.encode('utf-8')\nprint(byte_stream)`}
            caption="text_vs_bytes.py — Press 'Run Code' to execute in your browser"
            runnable={true}
            expectedOutput={workedExamples[0]?.output}
          />
        </div>

        <div className="rounded-2xl border border-primary-border bg-gradient-to-b from-primary-subtle to-transparent p-5 sm:p-6 space-y-4 shadow-xs">
          <div className="flex items-center gap-2 text-primary-text font-bold text-sm tracking-wide uppercase">
            <Zap size={16} /> Encoding Glossary: Core Concepts
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 pt-1">
            <div className="rounded-xl border border-border bg-card p-4 space-y-1.5 shadow-xs hover:border-primary-border transition-all">
              <div className="flex items-center justify-between">
                <span className="font-bold text-sm text-foreground font-mono text-primary-text">errors=&apos;strict&apos;</span>
                <Badge tone="primary" className="text-3xs">Default</Badge>
              </div>
              <p className="text-sm text-foreground leading-relaxed">
                Raises {renderCodePills("`UnicodeDecodeError`")} immediately on invalid bytes — required when partial reads cannot be tolerated.
              </p>
            </div>
            <div className="rounded-xl border border-border bg-card p-4 space-y-1.5 shadow-xs hover:border-warning-border transition-all">
              <div className="flex items-center justify-between">
                <span className="font-bold text-sm text-foreground font-mono text-warning-text">errors=&apos;replace&apos;</span>
                <Badge tone="warn" className="text-3xs">Safe fallback</Badge>
              </div>
              <p className="text-sm text-foreground leading-relaxed">
                Substitutes unmappable bytes with the Unicode Replacement Character — ideal for logging and web scrapers.
              </p>
            </div>
            <div className="rounded-xl border border-border bg-card p-4 space-y-1.5 shadow-xs hover:border-highlight-border transition-all">
              <div className="flex items-center justify-between">
                <span className="font-bold text-sm text-foreground font-mono text-highlight-text">bytearray</span>
                <Badge tone="neutral" className="text-3xs">Mutable buffer</Badge>
              </div>
              <p className="text-sm text-foreground leading-relaxed">
                Supports in-place assignment ({renderCodePills("`b[0] = 0xAA`")}) — essential for assembling network protocols efficiently.
              </p>
            </div>
            <div className="rounded-xl border border-border bg-card p-4 space-y-1.5 shadow-xs hover:border-success-border transition-all">
              <div className="flex items-center justify-between">
                <span className="font-bold text-sm text-foreground font-mono text-success-text">memoryview</span>
                <Badge tone="good" className="text-3xs">Zero-copy</Badge>
              </div>
              <p className="text-sm text-foreground leading-relaxed">
                Slices large buffers without duplicating memory — prevents expensive multi-megabyte copies during network packet handling.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 02 / BYTE INSPECTOR WIDGET */}
      <section id="syntax-explorer" className="space-y-6 scroll-mt-28">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-primary-text">
          <Binary size={14} />
          <span>02 / Byte Inspector</span>
        </div>

        <div className="rounded-3xl border border-border bg-card p-6 sm:p-8 space-y-6 shadow-xs">
          <div className="space-y-2">
            <h3 className="text-xl font-bold text-foreground">
              Interactive Explorer: UTF-8 Byte Inspector
            </h3>
            <p className="text-sm text-muted-foreground">
              Type any text — including emoji — and see exactly how many bytes it takes in UTF-8:
            </p>
          </div>

          <div className="space-y-2">
            <label htmlFor="byte-inspector-input" className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
              Sample text
            </label>
            <input
              id="byte-inspector-input"
              type="text"
              value={sampleText}
              maxLength={40}
              onChange={(e) => setSampleText(e.target.value)}
              className={`w-full rounded-xl border border-border bg-muted px-4 py-2.5 text-sm font-mono text-foreground placeholder:text-muted-foreground ${focusRing}`}
              placeholder="Type text to inspect..."
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="rounded-xl border border-border bg-card p-4 space-y-1">
              <span className="text-2xs font-bold uppercase tracking-wider text-muted-foreground">Character Count</span>
              <div className="text-2xl font-bold text-foreground tabular-nums">{charCount}</div>
            </div>
            <div className="rounded-xl border border-primary-border bg-primary-subtle p-4 space-y-1">
              <span className="text-2xs font-bold uppercase tracking-wider text-primary-text">UTF-8 Byte Count</span>
              <div className="text-2xl font-bold text-primary-text tabular-nums">{byteCount}</div>
            </div>
          </div>

          <div className="rounded-2xl border border-border bg-muted p-4 sm:p-5 space-y-2">
            <span className="text-2xs font-bold uppercase tracking-wider text-muted-foreground">Byte-by-Byte Hex Breakdown</span>
            <div className="flex flex-wrap gap-1.5">
              {byteList.length ? (
                byteList.map((hex, idx) => (
                  <span
                    key={idx}
                    className="rounded-md border border-border bg-card px-2 py-1 font-mono text-xs font-semibold text-primary-text"
                  >
                    {hex}
                  </span>
                ))
              ) : (
                <span className="text-xs text-muted-foreground">Type something above to see its bytes.</span>
              )}
            </div>
            {charCount > 0 && byteCount > charCount ? (
              <p className="text-xs text-foreground leading-relaxed pt-1">
                This text needs more bytes than characters because at least one character (like an emoji or accented letter) requires a multi-byte UTF-8 sequence.
              </p>
            ) : null}
          </div>
        </div>
      </section>

      {/* 03 / MAGIC BYTES WIDGET */}
      <section id="architecture" className="space-y-6 scroll-mt-28">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-primary-text">
          <FileSearch size={14} />
          <span>03 / Magic Bytes</span>
        </div>

        <div className="space-y-3">
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
            File Signature Detector
          </h2>
          <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
            Never trust a file extension — production systems verify the first few bytes instead. Select a format to see its signature:
          </p>
        </div>

        <div className="rounded-3xl border border-border bg-card p-6 sm:p-8 space-y-6 shadow-xs">
          <div role="group" aria-label="File format: select one to inspect its magic bytes" className="grid grid-cols-2 sm:grid-cols-5 gap-2">
            {(Object.keys(magicSignatures) as MagicKey[]).map((key) => {
              const isActive = activeMagic === key;
              return (
                <button
                  key={key}
                  type="button"
                  aria-pressed={isActive}
                  onClick={() => setActiveMagic(key)}
                  className={`px-3 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer border ${focusRing} ${
                    isActive
                      ? "bg-primary text-primary-foreground ring-4 ring-primary-border scale-105 shadow-md border-primary"
                      : "bg-muted hover:bg-card border-border text-foreground"
                  }`}
                >
                  {key.toUpperCase()}
                </button>
              );
            })}
          </div>

          <div className="rounded-2xl border border-border bg-muted p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-sm font-bold text-foreground">{magicSignatures[activeMagic].label}</span>
              <Badge tone={activeMagic === "unknown" ? "bad" : "good"} className="text-2xs">
                {activeMagic === "unknown" ? "Untrusted" : "Recognized"}
              </Badge>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="rounded-xl border border-border bg-card p-4 space-y-1.5">
                <span className="text-2xs font-bold uppercase tracking-wider text-muted-foreground">Python bytes literal</span>
                <div className="font-mono text-sm font-bold text-primary-text break-words">{magicSignatures[activeMagic].bytes}</div>
              </div>
              <div className="rounded-xl border border-border bg-card p-4 space-y-1.5">
                <span className="text-2xs font-bold uppercase tracking-wider text-muted-foreground">Hex representation</span>
                <div className="font-mono text-sm font-bold text-foreground">{magicSignatures[activeMagic].hex}</div>
              </div>
            </div>
            <p className="text-sm text-foreground leading-relaxed">{magicSignatures[activeMagic].note}</p>
          </div>
        </div>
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
            Progress from encoding round-trips through error handling to zero-copy buffer slicing:
          </p>
        </div>

        <div className="space-y-8">
          {workedExamples.map((ex: any, idx: number) => {
            const parsed = parseTierHeading(ex.title);
            const meta = [
              { label: "Walkthrough 01", sub: "Foundation", tag: "encode/decode" },
              { label: "Walkthrough 02", sub: "Building Up", tag: "Error Handling" },
              { label: "Walkthrough 03", sub: "Mastery", tag: "Hex & memoryview" },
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
            Study the mistakes and clean fixes below before writing production encoding/binary code:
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
                        <span>Always default to errors=&apos;strict&apos; unless you have a deliberate reason to swallow or replace invalid bytes.</span>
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
            See how local tooling, service integrations, and distributed systems apply encoding and binary handling in production:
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
                      <Zap size={14} /> Why This Matters Here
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
            {practiceTasks.map((task: any, idx: number) => {
              const isSolutionRevealed = Boolean(revealedSolutions[idx]);
              return (
                <div key={idx} className="rounded-3xl border border-border bg-card p-6 sm:p-8 space-y-6 shadow-xs">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
                    <h3 className="text-lg sm:text-xl font-bold text-foreground">{task.title}</h3>
                    <Badge tone="primary" className="text-xs font-mono">CHALLENGE #{idx + 1}</Badge>
                  </div>
                  <p className="text-sm text-foreground leading-relaxed">{task.description}</p>
                  {task.requirements?.length ? (
                    <ul className="space-y-2 text-xs sm:text-sm text-foreground">
                      {task.requirements.map((req: string, rIdx: number) => (
                        <li key={rIdx} className="flex items-start gap-2.5">
                          <CheckCircle2 size={15} className="text-primary-text shrink-0 mt-0.5" />
                          <span className="leading-relaxed">{renderCodePills(req)}</span>
                        </li>
                      ))}
                    </ul>
                  ) : null}
                  <CodeCard code={task.starterCode} caption={`${(task.title || "task").toLowerCase().replace(/[^a-z0-9]+/g, "_")}.py`} runnable={true} />
                  {task.modelCode ? (
                    <div className="space-y-3 pt-1 border-t border-border-subtle">
                      <button
                        type="button"
                        aria-expanded={isSolutionRevealed}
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
                        <CodeCard code={task.modelCode} caption={`${(task.title || "task").toLowerCase().replace(/[^a-z0-9]+/g, "_")}_solution.py`} runnable={true} />
                      )}
                    </div>
                  ) : null}
                </div>
              );
            })}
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
            {((lessonData as any).key_takeaways || (lessonData as any).enriched_content?.key_takeaways || []).map((point: string, pIdx: number) => (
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
                      ? "border-primary bg-primary text-primary-foreground shadow-xs"
                      : hasAnswered
                      ? isCorrect
                        ? "border-success-border bg-success-subtle text-success-text"
                        : "border-danger-border bg-danger-subtle text-danger-text"
                      : "border-border bg-card text-muted-foreground hover:text-foreground"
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
              <div className="rounded-3xl border border-border bg-card p-6 sm:p-8 space-y-6 shadow-xs">
                <h3 className="text-base sm:text-lg font-bold text-foreground leading-snug">{currentQ.q}</h3>
                <div role="radiogroup" className="grid grid-cols-1 gap-2.5">
                  {currentQ.options.map((opt: string, optIdx: number) => {
                    const isSelected = selectedOpt === optIdx;
                    const isTargetCorrect = optIdx === currentQ.answer;
                    let btnClass = "border-border bg-muted hover:bg-card hover:border-primary-border text-foreground";
                    if (hasAnswered) {
                      if (isSelected) {
                        btnClass = isCorrect
                          ? "border-success bg-success-subtle text-success-text font-bold ring-2 ring-success-border"
                          : "border-danger bg-danger-subtle text-danger-text font-bold ring-2 ring-danger-border";
                      } else if (isTargetCorrect) {
                        btnClass = "border-success-border bg-success-subtle text-success-text font-semibold";
                      } else {
                        btnClass = "border-border-subtle bg-muted text-muted-foreground opacity-60";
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
                        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border border-border bg-card font-mono text-xs font-bold">
                          {String.fromCharCode(65 + optIdx)}
                        </span>
                        <span className="pt-0.5 leading-relaxed flex-1">{renderCodePills(opt)}</span>
                      </button>
                    );
                  })}
                </div>
                {hasAnswered && (
                  <div className={`rounded-2xl border p-4 sm:p-5 space-y-2 ${isCorrect ? "border-success-border bg-success-subtle" : "border-primary-border bg-primary-subtle"}`}>
                    <p className="text-xs sm:text-sm leading-relaxed">{renderCodePills(currentQ.explain)}</p>
                  </div>
                )}
                <div className="flex items-center justify-between border-t border-border pt-4">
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
                    className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl border border-primary-border bg-primary-subtle text-xs font-bold text-primary-text hover:bg-primary-subtle transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${focusRing}`}
                  >
                    Next Question →
                  </button>
                </div>
              </div>
            );
          })()}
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
            <span>Growth Mindset: Encoding Bugs Happen to Everyone</span>
          </div>
          <p className="text-sm sm:text-base text-foreground leading-relaxed">
            Every developer has hit a {renderCodePills("`UnicodeDecodeError: invalid start byte`")} on a file from a client&apos;s legacy system. <strong>No worries if str vs bytes feels abstract right now;</strong> it clicks the first time you debug a real mojibake file.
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
              { query: "Python UnicodeDecodeError invalid start byte fix", desc: "See the most common real-world cause of this error and how to diagnose the source encoding." },
              { query: "Python bytes vs bytearray vs memoryview performance", desc: "Compare the three binary container types and when zero-copy slicing actually matters." },
              { query: "Python surrogateescape error handler file paths", desc: "Understand how Python losslessly round-trips OS file paths containing invalid UTF-8." },
              { query: "file magic bytes signatures list python-magic library", desc: "Explore a broader signature database and the python-magic library for format detection." },
              { query: "UTF-8 vs UTF-16 vs Latin-1 encoding differences", desc: "Learn why UTF-8 became the universal web/OS standard over older fixed-width encodings." },
              { query: "Python struct module pack unpack binary protocols", desc: "See how the struct module complements bytes/bytearray for binary protocol parsing." },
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
              { name: "bytes()", href: "/reference/builtin/builtin-bytes", badge: "Built-in Type", desc: "The immutable binary sequence type at the core of this lesson — hash digests, packets, and file signatures all use it." },
              { name: "bytearray()", href: "/reference/builtin/builtin-bytearray", badge: "Built-in Type", desc: "The mutable counterpart to bytes — supports in-place assignment and buffer-building methods." },
              { name: "str.encode()", href: "/reference/string/string-encode", badge: "String Method", desc: "The method that converts Unicode text into a raw byte sequence using a chosen encoding and error policy." },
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
              href="https://docs.python.org/3/library/stdtypes.html#binary-sequence-types-bytes-bytearray-memoryview"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-xs text-primary-text hover:underline font-medium"
            >
              <span>Python Documentation — Binary Sequence Types</span>
              <ExternalLink size={12} />
            </a>
            <span className="text-muted-foreground text-xs">·</span>
            <a
              href="https://docs.python.org/3/howto/unicode.html"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-xs text-primary-text hover:underline font-medium"
            >
              <span>Python HOWTO — Unicode</span>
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
              You&apos;ve Mastered Encodings &amp; Binary Data!
            </h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              You understand str vs bytes, UTF-8 mechanics, error-handling policies, mutable buffers, and magic byte signatures. Now lock in your knowledge with hands-on practice.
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
            <p className="text-xs text-muted-foreground">Encode a string to UTF-8, measure byte length, and decode it back.</p>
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
