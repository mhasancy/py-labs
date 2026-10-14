"use client";

/* eslint-disable @typescript-eslint/no-explicit-any */
import React, { useEffect, useRef, useState } from "react";
import {
  Terminal,
  CheckCircle2,
  Zap,
  Globe,
  Code2,
  HelpCircle,
  Copy,
  Check,
  Sliders,
  XCircle,
  GitBranch,
  Lock,
} from "lucide-react";
import { Badge } from "@/components/ui";
import { CodeCard } from "@/components/code";
import type { LessonSummary } from "@/lib/assessment-contract";
import lessonData from "../../../../content/lessons/encapsulation-property.json";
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

export function EncapsulationPropertyView({ lesson }: { lesson: LessonSummary }) {
  const enriched = (lessonData as any).enriched_content || {};
  const workedExamples = (lessonData as any).worked_examples || enriched.worked_examples || [];
  const pitfalls = (lessonData as any).common_pitfalls || enriched.common_pitfalls || [];
  const realWorld = (lessonData as any).real_world_examples || enriched.real_world_examples || [];
  const practiceTasks = (lessonData as any).practice_tasks || enriched.practice_tasks || [];
  const caseStudy = enriched.industry_case_study;
  const faqList = (lessonData as any).faq || enriched.faq || [];
  const keyTakeaways = (lessonData as any).key_takeaways || enriched.key_takeaways || [];

  const [visibilityMode, setVisibilityMode] = useState<"public" | "protected" | "private" | "property">("public");
  const [matrixMode, setMatrixMode] = useState<"cards" | "table">("cards");
  const [copiedSnippet, setCopiedSnippet] = useState<string | null>(null);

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
    { id: "visibility-toggle", label: "Visibility Levels" },
    { id: "property-matrix", label: "@property Patterns" },
    { id: "examples", label: "Walkthroughs" },
    { id: "pitfalls", label: "Pitfalls" },
    { id: "real-world", label: "Real-World" },
    ...(caseStudy ? [{ id: "case-study", label: "Case Study" }] : []),
    ...(practiceTasks.length ? [{ id: "practice-tasks", label: "Tasks" }] : []),
    { id: "key-takeaways", label: "Takeaways" },

    { id: "faq", label: "Questions" },
  ];

  const visibilityStates: Record<"public" | "protected" | "private" | "property", { label: string; code: string; desc: string; cls: string }> = {
    public: {
      label: "Public: self.value",
      code: "self.value = 10\nvault.value  # freely accessible",
      desc: "No leading underscore means 'use this freely' — the default for anything meant to be part of the public interface.",
      cls: "border-primary-border bg-primary-subtle text-primary-text",
    },
    protected: {
      label: "Protected: self._value",
      code: "self._value = 10\nvault._value  # convention only, still works",
      desc: "A single leading underscore is a community convention meaning 'internal, please don't touch' — Python does not enforce it at all.",
      cls: "border-warning-border bg-warning-subtle text-warning-text",
    },
    private: {
      label: "Mangled: self.__value",
      code: "self.__secret = 10\nvault._SecureVault__secret  # actual name",
      desc: "A double leading underscore triggers name mangling to _ClassName__attr, preventing accidental collisions in subclasses — not real security.",
      cls: "border-danger-border bg-danger-subtle text-danger-text",
    },
    property: {
      label: "@property: computed access",
      code: "@property\ndef celsius(self):\n  return self._celsius",
      desc: "Exposes attribute-style syntax (obj.celsius) while actually running a method underneath — perfect for validation or derived values.",
      cls: "border-highlight-border bg-highlight-subtle text-highlight-text",
    },
  };

  const propertyGroups = {
    backing: {
      label: "Backing variable pattern",
      icon: Lock,
      color: "text-primary-text",
      items: [
        { sig: "self._val = val  # inside setter", desc: "Always store property state in a differently-named backing attribute to avoid infinite recursion." },
        { sig: "self.val = val  # inside __init__", desc: "Assigning through the property in __init__ ensures constructor inputs get the same validation as later writes." },
      ],
    },
    validation: {
      label: "Getter / setter validation",
      icon: GitBranch,
      color: "text-primary-text",
      items: [
        { sig: "@celsius.setter\ndef celsius(self, value): ...", desc: "The setter runs on every assignment, letting you reject invalid values before they're stored." },
      ],
    },
    caching: {
      label: "Cached computation",
      icon: Sliders,
      color: "text-highlight-text",
      items: [
        { sig: "@functools.cached_property", desc: "Memoizes an expensive read-only computed property on immutable objects, computing it only once." },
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
            Python Trusts You — With Conventions, Not Locks
          </h2>
          <div className="text-sm sm:text-base text-foreground leading-relaxed space-y-3">
            <p>
              Unlike languages with compiler-enforced {renderCodePills("`private`")} keywords, Python relies on naming conventions: a single leading underscore ({renderCodePills("`_attr`")}) signals &quot;internal, please don&apos;t touch,&quot; but nothing stops external code from touching it anyway.
            </p>
            <p>
              A double leading underscore ({renderCodePills("`__attr`")}) is different — it triggers real <strong>name mangling</strong>, rewriting the name to {renderCodePills("`_ClassName__attr`")} internally. This exists to prevent accidental collisions in subclasses, not to provide security.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-2">
              <div className="rounded-2xl border border-danger-border bg-danger-subtle p-4 sm:p-5 space-y-2">
                <span className="text-xs font-bold text-danger-text flex items-center gap-1.5">
                  <XCircle size={14} /> Treating __attr as real security
                </span>
                <div className="rounded-lg border border-border bg-card p-3 font-mono text-xs text-foreground">
                  {"self.__password = pw"}
                  <br />
                  {"# still reachable via _Class__password"}
                </div>
              </div>
              <div className="rounded-2xl border border-success-border bg-success-subtle p-4 sm:p-5 space-y-2">
                <span className="text-xs font-bold text-success-text flex items-center gap-1.5">
                  <CheckCircle2 size={14} /> Using @property for real validation
                </span>
                <div className="rounded-lg border border-border bg-card p-3 font-mono text-xs text-foreground">
                  {"@celsius.setter"}
                  <br />
                  {"def celsius(self, v):"}
                  <br />
                  {"  if v < -273.15: raise ValueError(...)"}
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
            An underscore prefix is like <strong>a &quot;staff only&quot; sign on an office door</strong> — it&apos;s a polite request, not a locked door. {"@property"} is like <strong>a reception desk</strong>: visitors interact with it using simple, friendly syntax, while the actual validation and computation happen behind the counter.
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
                  : "Single vs Double Underscore and Name Mangling"}
              </h3>
            </div>
          </div>
          <p className="text-sm text-muted-foreground leading-relaxed">
            Run the snippet below to see exactly how double-underscore mangling changes an attribute&apos;s real name:
          </p>
          <CodeCard
            code={workedExamples[0]?.solution ||
              `class SecureVault:\n    def __init__(self, secret):\n        self._label = "vault"       # protected, convention only\n        self.__secret = secret       # mangled to _SecureVault__secret\n\nv = SecureVault("swordfish")\nprint(v._label)\nprint(v._SecureVault__secret)  # mangled name still reachable\nprint(sorted(vars(v)))`}
            caption="visibility.py — Press 'Run Code' to execute in your browser"
            runnable={true}
            expectedOutput={workedExamples[0]?.output}
          />
        </div>

        <div className="rounded-2xl border border-primary-border bg-gradient-to-b from-primary-subtle to-transparent p-5 sm:p-6 space-y-4 shadow-xs">
          <div className="flex items-center gap-2 text-primary-text font-bold text-sm tracking-wide uppercase">
            <Zap size={16} /> Encapsulation Glossary: Core Concepts
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 pt-1">
            <div className="rounded-xl border border-border bg-card p-4 space-y-1.5 shadow-xs hover:border-primary-border transition-all">
              <div className="flex items-center justify-between">
                <span className="font-bold text-sm text-foreground font-mono text-primary-text">_attr</span>
                <Badge tone="primary" className="text-3xs">Convention</Badge>
              </div>
              <p className="text-sm text-foreground leading-relaxed">
                A community signal meaning &quot;internal implementation detail&quot; — Python does not enforce it.
              </p>
            </div>
            <div className="rounded-xl border border-border bg-card p-4 space-y-1.5 shadow-xs hover:border-warning-border transition-all">
              <div className="flex items-center justify-between">
                <span className="font-bold text-sm text-foreground font-mono text-warning-text">__attr</span>
                <Badge tone="warn" className="text-3xs">Mangled</Badge>
              </div>
              <p className="text-sm text-foreground leading-relaxed">
                Rewritten to _ClassName__attr to avoid accidental subclass attribute collisions.
              </p>
            </div>
            <div className="rounded-xl border border-border bg-card p-4 space-y-1.5 shadow-xs hover:border-highlight-border transition-all">
              <div className="flex items-center justify-between">
                <span className="font-bold text-sm text-foreground font-mono text-highlight-text">@property</span>
                <Badge tone="neutral" className="text-3xs">Descriptor</Badge>
              </div>
              <p className="text-sm text-foreground leading-relaxed">
                Lets attribute-style reads/writes actually run getter/setter methods underneath.
              </p>
            </div>
            <div className="rounded-xl border border-border bg-card p-4 space-y-1.5 shadow-xs hover:border-success-border transition-all">
              <div className="flex items-center justify-between">
                <span className="font-bold text-sm text-foreground font-mono text-success-text">cached_property</span>
                <Badge tone="good" className="text-3xs">Memoize</Badge>
              </div>
              <p className="text-sm text-foreground leading-relaxed">
                Computes an expensive read-only property once, then reuses the cached result.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 02 / VISIBILITY TOGGLE */}
      <section id="visibility-toggle" className="space-y-6 scroll-mt-28">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-primary-text">
          <Sliders size={14} />
          <span>02 / Visibility Level Explorer</span>
        </div>

        <div className="rounded-3xl border border-border bg-card p-6 sm:p-8 space-y-6 shadow-xs">
          <div className="space-y-2">
            <h3 className="text-xl font-bold text-foreground">
              Compare Every Visibility Level
            </h3>
            <p className="text-sm text-muted-foreground">
              Click through public, protected, mangled, and property-based attribute access:
            </p>
          </div>

          <div
            role="group"
            aria-label="Visibility level: select one to inspect"
            className="rounded-2xl border border-border bg-muted p-4 sm:p-6 flex flex-wrap items-center justify-center gap-2 sm:gap-3 text-xs sm:text-sm font-mono"
          >
            {(["public", "protected", "private", "property"] as const).map((level) => (
              <button
                key={level}
                type="button"
                aria-pressed={visibilityMode === level}
                onClick={() => setVisibilityMode(level)}
                className={`px-3 py-1.5 rounded-xl transition-all cursor-pointer border ${focusRing} ${
                  visibilityMode === level
                    ? "bg-primary text-primary-foreground ring-4 ring-primary-border scale-105 shadow-md font-bold border-primary"
                    : "bg-card text-primary-text hover:bg-card border-border"
                }`}
              >
                {visibilityStates[level].label}
              </button>
            ))}
          </div>

          <div className={`rounded-2xl border p-4 sm:p-5 space-y-3 ${visibilityStates[visibilityMode].cls}`}>
            <div className="flex items-center gap-2 font-mono text-sm font-bold">
              <Terminal size={14} />
              <span>{visibilityStates[visibilityMode].label}</span>
            </div>
            <div className="rounded-xl border border-border bg-card p-3 font-mono text-xs text-foreground whitespace-pre-wrap">
              {visibilityStates[visibilityMode].code}
            </div>
            <p className="text-xs sm:text-sm leading-relaxed text-foreground">{visibilityStates[visibilityMode].desc}</p>
          </div>
        </div>
      </section>

      {/* 03 / PROPERTY PATTERN MATRIX */}
      <section id="property-matrix" className="space-y-6 scroll-mt-28">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-primary-text">
            <GitBranch size={14} />
            <span>03 / @property Pattern Reference</span>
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
            Backing Variables, Validation, and Caching
          </h2>
          <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
            These three patterns cover nearly every real-world use of @property.
          </p>
        </div>

        {matrixMode === "cards" ? (
          <div className="rounded-2xl border border-border bg-card p-6 sm:p-8 space-y-6 shadow-xs">
            {(Object.keys(propertyGroups) as Array<keyof typeof propertyGroups>).map((key) => {
              const group = propertyGroups[key];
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
              <h3 className="font-bold text-foreground text-base">Complete @property Reference</h3>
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
                  {(Object.keys(propertyGroups) as Array<keyof typeof propertyGroups>).flatMap((key) =>
                    propertyGroups[key].items.map((item, idx) => (
                      <tr key={`${key}-${idx}`} className="hover:bg-muted">
                        <td className="p-4 text-muted-foreground">{idx === 0 ? propertyGroups[key].label : ""}</td>
                        <td className={`p-4 font-mono font-bold whitespace-pre-wrap ${propertyGroups[key].color}`}>{item.sig}</td>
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
            Progress step-by-step from underscore conventions through validated properties to read-only computed access:
          </p>
        </div>

        <div className="space-y-8">
          {workedExamples.map((ex: any, idx: number) => {
            const parsed = parseTierHeading(ex.title);
            const meta = [
              { label: "Walkthrough 01", sub: "Foundation", tag: "Visibility" },
              { label: "Walkthrough 02", sub: "Building Up", tag: "Validation" },
              { label: "Walkthrough 03", sub: "Mastery", tag: "Read-Only" },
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
            Study the mistakes and clean fixes below before writing your own properties:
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
                        <span>Always store property state in a differently-named backing attribute to avoid infinite recursion.</span>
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
            See how scripts, cloud microservices, and distributed systems rely on encapsulated, validated state:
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
