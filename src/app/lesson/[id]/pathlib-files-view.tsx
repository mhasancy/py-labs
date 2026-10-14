"use client";

/* eslint-disable @typescript-eslint/no-explicit-any */
import React, { useEffect, useRef, useState } from "react";
import {
  Terminal,
  CheckCircle2,
  Zap,
  Globe,
  Server,
  Code2,
  HelpCircle,
  Copy,
  Check,
  Sliders,
  XCircle,
  Eye,
  EyeOff,
  FolderTree,
  MapPin,
} from "lucide-react";
import { Badge } from "@/components/ui";
import { CodeCard } from "@/components/code";
import type { LessonSummary } from "@/lib/assessment-contract";
import lessonData from "../../../../content/lessons/pathlib-files.json";
import { parseTierHeading } from "@/lib/level-tiers";
import { LessonHeader } from "@/components/lesson-frame";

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

export function PathlibFilesView({ lesson }: { lesson: LessonSummary }) {
  const enriched = (lessonData as any).enriched_content || {};
  const workedExamples = enriched.worked_examples || [];
  const pitfalls = enriched.common_pitfalls || [];
  const realWorld = (lessonData as any).real_world_examples || enriched.real_world_examples || [];
  const practiceTasks = (lessonData as any).practice_tasks || enriched.practice_tasks || [];
  const caseStudy = enriched.industry_case_study;
  const quizBooster = (lessonData as any).additional_quiz_questions || enriched.additional_quiz_questions || [];
  const faqList = (lessonData as any).faq || enriched.faq || [];

  const [activeAttr, setActiveAttr] = useState<string>("name");
  const [methodCategory, setMethodCategory] = useState<"io" | "dir" | "search">("io");
  const [matrixMode, setMatrixMode] = useState<"cards" | "table">("cards");
  const [revealedSolutions, setRevealedSolutions] = useState<Record<number, boolean>>({});
  const [selectedQuizAnswers, setSelectedQuizAnswers] = useState<Record<number, number>>({});
  const [activeQuizIndex, setActiveQuizIndex] = useState<number>(0);
  const [copiedSnippet, setCopiedSnippet] = useState<string | null>(null);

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

  const quickNavItems = [
    { id: "foundations", label: "Foundations" },
    { id: "syntax-explorer", label: "Path Anatomy" },
    { id: "architecture", label: "Method Matrix" },
    { id: "examples", label: "Walkthroughs" },
    { id: "pitfalls", label: "Pitfalls" },
    { id: "real-world", label: "Real-World" },
    ...(caseStudy ? [{ id: "case-study", label: "Case Study" }] : []),

    ...(practiceTasks.length ? [{ id: "practice-tasks", label: "Tasks" }] : []),
    { id: "key-takeaways", label: "Takeaways" },
    ...(quizBooster.length ? [{ id: "quiz-booster", label: "Self-Check" }] : []),
    { id: "faq", label: "Questions" },
  ];

  // Interactive Path attribute decomposer for Path('var') / 'backups' / 'database_2026.tar.gz'
  const pathAttrs: Record<
    string,
    { label: string; value: string; desc: string; color: string; activeCls: string; pillCls: string }
  > = {
    name: {
      label: ".name",
      value: "database_2026.tar.gz",
      desc: "The final path component, including every suffix.",
      color: "primary",
      activeCls: "border-primary-border bg-primary-subtle ring-2 ring-primary-border text-primary-text",
      pillCls: "border-primary-border bg-primary-subtle text-primary-text",
    },
    stem: {
      label: ".stem",
      value: "database_2026.tar",
      desc: "The final component minus only the last suffix — compound extensions like .tar.gz keep .tar in the stem.",
      color: "cyan",
      activeCls: "border-primary-border bg-primary-subtle ring-2 ring-primary-border text-primary-text",
      pillCls: "border-primary-border bg-primary-subtle text-primary-text",
    },
    suffix: {
      label: ".suffix",
      value: ".gz",
      desc: "Only the last extension with its leading period. Use .suffixes for the full chain.",
      color: "amber",
      activeCls: "border-warning-border bg-warning-subtle ring-2 ring-warning-border text-warning-text",
      pillCls: "border-warning-border bg-warning-subtle text-warning-text",
    },
    suffixes: {
      label: ".suffixes",
      value: "['.tar', '.gz']",
      desc: "A list of every extension for multi-stage archive names.",
      color: "violet",
      activeCls: "border-highlight-border bg-highlight-subtle ring-2 ring-highlight-border text-highlight-text",
      pillCls: "border-highlight-border bg-highlight-subtle text-highlight-text",
    },
    parent: {
      label: ".parent",
      value: "var/backups",
      desc: "A new Path object representing the immediate containing directory.",
      color: "emerald",
      activeCls: "border-success-border bg-success-subtle ring-2 ring-success-border text-success-text",
      pillCls: "border-success-border bg-success-subtle text-success-text",
    },
    parts: {
      label: ".parts",
      value: "('var', 'backups', 'database_2026.tar.gz')",
      desc: "A tuple of every individual path segment, safe across Windows and POSIX separators.",
      color: "rose",
      activeCls: "border-danger-border bg-danger-subtle ring-2 ring-danger-border text-danger-text",
      pillCls: "border-danger-border bg-danger-subtle text-danger-text",
    },
  };

  const methodGroups = {
    io: {
      label: "Direct File I/O",
      icon: Code2,
      color: "text-primary-text",
      items: [
        { sig: "path.write_text(data, encoding='utf-8')", desc: "Writes a Unicode string, creating or overwriting the file." },
        { sig: "path.read_text(encoding='utf-8')", desc: "Reads the complete file into a Unicode string." },
        { sig: "path.write_bytes(data)", desc: "Writes raw bytes to disk in binary mode." },
        { sig: "path.read_bytes()", desc: "Reads the entire file as a raw bytes object." },
        { sig: "path.open(mode='r', encoding='utf-8')", desc: "Returns a stream context manager identical to open(path, ...)." },
      ],
    },
    dir: {
      label: "Directory Management",
      icon: FolderTree,
      color: "text-primary-text",
      items: [
        { sig: "path.exists()", desc: "True if the path points to an existing file, directory, or symlink." },
        { sig: "path.is_file() / path.is_dir()", desc: "Distinguish between files and folders." },
        { sig: "path.mkdir(parents=True, exist_ok=True)", desc: "Creates missing parent folders; no error if it already exists." },
        { sig: "path.unlink(missing_ok=True)", desc: "Deletes a file without raising if it's already absent." },
        { sig: "path.rmdir()", desc: "Removes an empty directory." },
      ],
    },
    search: {
      label: "Traversal & Search",
      icon: MapPin,
      color: "text-highlight-text",
      items: [
        { sig: "path.iterdir()", desc: "Yields Path objects for every entry in the directory (non-recursive)." },
        { sig: "path.glob(pattern)", desc: "Matches files/directories against a wildcard pattern like '*.py'." },
        { sig: "path.rglob(pattern)", desc: "Recursive glob: walks every subdirectory, equivalent to glob('**/' + pattern)." },
        { sig: "path.resolve()", desc: "Computes the absolute, canonical path, eliminating '..' and '.' segments." },
      ],
    },
  } as const;

  return (
    <div className="space-y-12 sm:space-y-14">
      <LessonHeader lesson={lesson} sections={quickNavItems} />

      {/* 01 / FOUNDATIONS */}
      <section id="foundations" className="space-y-6 scroll-mt-28">

        <div className="space-y-3">
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
            Why pathlib Replaces os.path
          </h2>
          <div className="text-sm sm:text-base text-foreground leading-relaxed space-y-3">
            <p>
              Historically, Python paths were treated as ordinary strings, manipulated through scattered functions in the {renderCodePills("`os.path`")} module — {renderCodePills("`os.path.join()`")}, {renderCodePills("`os.path.split()`")}, {renderCodePills("`os.path.basename()`")}. This was clunky and prone to cross-platform bugs: Windows uses backslashes ({renderCodePills("`\\`")}) while POSIX systems use forward slashes ({renderCodePills("`/`")}).
            </p>
            <p>
              Introduced in Python 3.4 (PEP 428), {renderCodePills("`pathlib`")} elevates paths into first-class, object-oriented entities. A single {renderCodePills("`Path`")} object encapsulates path construction, filesystem queries, and direct I/O methods in one unified API.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-2">
              <div className="rounded-2xl border border-danger-border bg-danger-subtle p-4 sm:p-5 space-y-2">
                <span className="text-xs font-bold text-danger-text flex items-center gap-1.5">
                  <XCircle size={14} /> Legacy: os.path (strings)
                </span>
                <div className="rounded-lg border border-border bg-card p-3 font-mono text-xs text-foreground">
                  os.path.join(&apos;data&apos;, &apos;sales.csv&apos;)
                </div>
              </div>
              <div className="rounded-2xl border border-success-border bg-success-subtle p-4 sm:p-5 space-y-2">
                <span className="text-xs font-bold text-success-text flex items-center gap-1.5">
                  <CheckCircle2 size={14} /> Modern: pathlib (objects)
                </span>
                <div className="rounded-lg border border-border bg-card p-3 font-mono text-xs text-foreground">
                  Path(&apos;data&apos;) / &apos;sales.csv&apos;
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
            {renderCodePills("`pathlib.Path`")} is like a <strong>GPS unit for your filesystem</strong>: instead of manually splicing address strings together, you hand it landmarks (directory names) and it handles the routing, no matter which operating system&apos;s roads you&apos;re driving on.
          </p>
        </div>

        <div className="rounded-3xl border border-border bg-card p-6 sm:p-8 space-y-6 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
            <div className="space-y-1">
              <span className="text-xs font-bold uppercase tracking-wider text-primary-text">
                Legacy vs Modern
              </span>
              <h3 className="text-lg sm:text-xl font-bold text-foreground">
                The / Operator Replaces String Concatenation
              </h3>
            </div>
          </div>
          <p className="text-sm text-muted-foreground leading-relaxed">
            Run the snippet below to compare {renderCodePills("`os.path.join()`")} against the overloaded {renderCodePills("`/`")} division operator:
          </p>
          <CodeCard
            code={workedExamples[0]?.solution ||
              `import os\nfrom pathlib import Path\n\nold_path = os.path.join('data', 'reports', '2026', 'sales.csv')\nnew_path = Path('data') / 'reports' / '2026' / 'sales.csv'\n\nprint("Modern path:", new_path.as_posix())`}
            caption="path_construction.py — Press 'Run Code' to execute in your browser"
            runnable={true}
            expectedOutput={workedExamples[0]?.output}
          />
        </div>

        <div className="rounded-2xl border border-primary-border bg-gradient-to-b from-primary-subtle to-transparent p-5 sm:p-6 space-y-4 shadow-xs">
          <div className="flex items-center gap-2 text-primary-text font-bold text-sm tracking-wide uppercase">
            <Zap size={16} /> Path Glossary: Core Concepts
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 pt-1">
            <div className="rounded-xl border border-border bg-card p-4 space-y-1.5 shadow-xs hover:border-primary-border transition-all">
              <div className="flex items-center justify-between">
                <span className="font-bold text-sm text-foreground font-mono text-primary-text">Path Object</span>
                <Badge tone="primary" className="text-3xs">pathlib.Path</Badge>
              </div>
              <p className="text-sm text-foreground leading-relaxed">
                An object-oriented, cross-platform representation of a filesystem route.
              </p>
            </div>
            <div className="rounded-xl border border-border bg-card p-4 space-y-1.5 shadow-xs hover:border-warning-border transition-all">
              <div className="flex items-center justify-between">
                <span className="font-bold text-sm text-foreground font-mono text-warning-text">Canonical Path</span>
                <Badge tone="warn" className="text-3xs">resolve()</Badge>
              </div>
              <p className="text-sm text-foreground leading-relaxed">
                The absolute path with all symlinks resolved and {renderCodePills("`..`")}/{renderCodePills("`.`")} segments eliminated.
              </p>
            </div>
            <div className="rounded-xl border border-border bg-card p-4 space-y-1.5 shadow-xs hover:border-highlight-border transition-all">
              <div className="flex items-center justify-between">
                <span className="font-bold text-sm text-foreground font-mono text-highlight-text">Glob Pattern</span>
                <Badge tone="neutral" className="text-3xs">Wildcard</Badge>
              </div>
              <p className="text-sm text-foreground leading-relaxed">
                A wildcard expression like {renderCodePills("`*.py`")} used to filter matching files.
              </p>
            </div>
            <div className="rounded-xl border border-border bg-card p-4 space-y-1.5 shadow-xs hover:border-success-border transition-all">
              <div className="flex items-center justify-between">
                <span className="font-bold text-sm text-foreground font-mono text-success-text">Idempotent Create</span>
                <Badge tone="good" className="text-3xs">mkdir</Badge>
              </div>
              <p className="text-sm text-foreground leading-relaxed">
                {renderCodePills("`mkdir(parents=True, exist_ok=True)`")} — safe to call repeatedly without error.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 02 / INTERACTIVE PATH ANATOMY EXPLORER */}
      <section id="syntax-explorer" className="space-y-6 scroll-mt-28">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-primary-text">
          <Sliders size={14} />
          <span>02 / Path Anatomy</span>
        </div>

        <div className="rounded-3xl border border-border bg-card p-6 sm:p-8 space-y-6 shadow-xs">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xl font-bold text-foreground">
                Interactive Decomposer: Path(&apos;var&apos;) / &apos;backups&apos; / &apos;database_2026.tar.gz&apos;
              </h3>
              <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-primary-subtle text-primary-text border border-primary-border">
                Click any attribute below!
              </span>
            </div>
            <p className="text-sm text-muted-foreground">
              Every {renderCodePills("`Path`")} object exposes the same route through several dedicated attributes. Click each one to see exactly what it returns for this path:
            </p>
          </div>

          <div
            role="group"
            aria-label="Path attributes: select one to inspect"
            className="rounded-2xl border border-border bg-muted p-4 sm:p-6 flex flex-wrap items-center justify-center gap-2 sm:gap-3 text-sm sm:text-base font-mono"
          >
            {Object.entries(pathAttrs).map(([key, attr]) => (
              <button
                key={key}
                type="button"
                aria-pressed={activeAttr === key}
                onClick={() => setActiveAttr(key)}
                className={`px-3 py-1.5 rounded-xl transition-all cursor-pointer border ${focusRing} ${
                  activeAttr === key
                    ? "bg-primary text-primary-foreground ring-4 ring-primary-border scale-105 shadow-md font-bold border-primary"
                    : "bg-card text-primary-text hover:bg-card border-border"
                }`}
              >
                {attr.label}
              </button>
            ))}
          </div>

          <div className="rounded-2xl border border-border bg-muted p-5 sm:p-6 space-y-4">
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border-subtle pb-3">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-sm font-bold text-primary-text bg-primary-subtle px-2 py-0.5 rounded border border-primary-border">
                    {pathAttrs[activeAttr].label}
                  </span>
                  <span className="text-sm font-bold text-foreground">returns</span>
                </div>
                <Badge tone="primary" className="text-xs font-mono">Path Attribute</Badge>
              </div>
              <div className="rounded-xl border border-border bg-card p-4 font-mono text-sm text-foreground shadow-2xs overflow-x-auto">
                {pathAttrs[activeAttr].value}
              </div>
              <p className="text-sm text-foreground leading-relaxed">
                {pathAttrs[activeAttr].desc}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-6 gap-2 sm:gap-3">
            {Object.entries(pathAttrs).map(([key, attr]) => (
              <button
                key={key}
                type="button"
                aria-pressed={activeAttr === key}
                onClick={() => setActiveAttr(key)}
                className={`text-left rounded-xl p-2.5 sm:p-3 border transition-all cursor-pointer ${focusRing} ${
                  activeAttr === key ? attr.activeCls + " shadow-xs font-bold" : "border-border bg-card hover:bg-muted text-foreground"
                }`}
              >
                <div className="text-xs font-mono font-bold truncate">{attr.label}</div>
                <div className="text-2xs text-muted-foreground mt-0.5 truncate">{attr.value}</div>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* 03 / METHOD CATEGORY MATRIX */}
      <section id="architecture" className="space-y-6 scroll-mt-28">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-primary-text">
            <Server size={14} />
            <span>03 / Method Matrix</span>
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
            Every Path Method, Grouped by Purpose
          </h2>
          <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
            pathlib methods fall into three clear buckets: reading/writing bytes, managing the directory tree, and searching it.
          </p>
        </div>

        {matrixMode === "cards" ? (
          <div className="rounded-2xl border border-border bg-card p-6 sm:p-8 space-y-6 shadow-xs">
            <div className="flex items-center gap-2 overflow-x-auto [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden pb-1">
              {(Object.keys(methodGroups) as Array<keyof typeof methodGroups>).map((key) => {
                const group = methodGroups[key];
                const Icon = group.icon;
                return (
                  <button
                    key={key}
                    type="button"
                    aria-pressed={methodCategory === key}
                    onClick={() => setMethodCategory(key)}
                    className={`shrink-0 px-3.5 py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer border flex items-center gap-1.5 ${focusRing} ${
                      methodCategory === key
                        ? "border-primary bg-primary text-primary-foreground shadow-xs font-bold"
                        : "bg-muted text-muted-foreground hover:text-foreground hover:bg-accent border-border"
                    }`}
                  >
                    <Icon size={13} />
                    <span>{group.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="space-y-3">
              {methodGroups[methodCategory].items.map((item, idx) => (
                <div key={idx} className="rounded-2xl border border-border bg-muted p-4 sm:p-5 space-y-1.5">
                  <code className={`font-mono text-sm font-bold ${methodGroups[methodCategory].color}`}>
                    {item.sig}
                  </code>
                  <p className="text-sm text-foreground leading-relaxed">{item.desc}</p>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="relative rounded-2xl border border-border bg-card shadow-xs overflow-hidden">
            <div className="border-b border-border bg-muted px-5 sm:px-6 py-4">
              <h3 className="font-bold text-foreground text-base">Complete Method Reference</h3>
              <p className="text-xs sm:text-sm text-muted-foreground">Every method across all three categories</p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead>
                  <tr className="border-b border-border bg-muted text-muted-foreground text-xs uppercase font-mono">
                    <th className="p-4">Category</th>
                    <th className="p-4">Method</th>
                    <th className="p-4">Purpose</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {(Object.keys(methodGroups) as Array<keyof typeof methodGroups>).flatMap((key) =>
                    methodGroups[key].items.map((item, idx) => (
                      <tr key={`${key}-${idx}`} className="hover:bg-muted">
                        <td className="p-4 text-muted-foreground">{idx === 0 ? methodGroups[key].label : ""}</td>
                        <td className={`p-4 font-mono font-bold ${methodGroups[key].color}`}>{item.sig}</td>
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

        <div className="space-y-3">
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
            Worked Hands-on Walkthroughs
          </h2>
          <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
            Progress step-by-step from legacy os.path through path decomposition to canonical resolution:
          </p>
        </div>

        <div className="space-y-8">
          {workedExamples.map((ex: any, idx: number) => {
            const parsed = parseTierHeading(ex.title);
            const meta = [
              { label: "Walkthrough 01", sub: "Foundation", tag: "Path Construction" },
              { label: "Walkthrough 02", sub: "Building Up", tag: "Path Decomposition" },
              { label: "Walkthrough 03", sub: "Mastery", tag: "Canonical Resolve" },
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

        <div className="space-y-3">
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
            Common Traps &amp; How to Avoid Them
          </h2>
          <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
            Study the mistakes and clean fixes below before writing production path-handling code:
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
                        <span>Always use Path attributes like .parts instead of string-splitting a path manually.</span>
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

        <div className="space-y-3">
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
            Real-World Systems in Action
          </h2>
          <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
            See how local tooling, build pipelines, and cross-platform services apply pathlib in production:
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
                      <Zap size={14} /> Why pathlib Works Here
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
      <section id="faq" className="space-y-6 pt-8 border-t border-border scroll-mt-28">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1">
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
              Common questions
            </h2>
          </div>
        </div>

        {faqList.length > 0 ? (
          <div className="space-y-4">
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

      </section>

    </div>
  );
}
