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
  Hash,
} from "lucide-react";
import { Badge } from "@/components/ui";
import { CodeCard } from "@/components/code";
import type { LessonSummary } from "@/lib/assessment-contract";
import lessonData from "../../../../content/lessons/dunder-methods.json";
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

export function DunderMethodsView({ lesson }: { lesson: LessonSummary }) {
  const enriched = (lessonData as any).enriched_content || {};
  const workedExamples = (lessonData as any).worked_examples || enriched.worked_examples || [];
  const pitfalls = (lessonData as any).common_pitfalls || enriched.common_pitfalls || [];
  const realWorld = (lessonData as any).real_world_examples || enriched.real_world_examples || [];
  const practiceTasks = (lessonData as any).practice_tasks || enriched.practice_tasks || [];
  const caseStudy = enriched.industry_case_study;
  const faqList = (lessonData as any).faq || enriched.faq || [];
  const keyTakeaways = (lessonData as any).key_takeaways || enriched.key_takeaways || [];

  const [protocolStep, setProtocolStep] = useState<"repr" | "str" | "operators">("repr");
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
    { id: "protocol-selector", label: "repr vs str" },
    { id: "dunder-matrix", label: "Protocol Matrix" },
    { id: "examples", label: "Walkthroughs" },
    { id: "pitfalls", label: "Pitfalls" },
    { id: "real-world", label: "Real-World" },
    ...(caseStudy ? [{ id: "case-study", label: "Case Study" }] : []),
    ...(practiceTasks.length ? [{ id: "practice-tasks", label: "Tasks" }] : []),
    { id: "key-takeaways", label: "Takeaways" },

    { id: "faq", label: "Questions" },
  ];

  const protocolSteps: Record<"repr" | "str" | "operators", { label: string; code: string; desc: string; cls: string }> = {
    repr: {
      label: "repr(obj) -> __repr__",
      code: 'def __repr__(self):\n    return f"Money({self.amount}, {self.currency!r})"',
      desc: "Written for developers: unambiguous, and ideally valid Python that could recreate the object. Implement this one first — str() falls back to it.",
      cls: "border-primary-border bg-primary-subtle text-primary-text",
    },
    str: {
      label: "str(obj) -> __str__ (or fallback)",
      code: 'def __str__(self):\n    return f"${self.amount:.2f} {self.currency}"',
      desc: "Written for end users: clean, human-readable text. If missing, Python silently reuses __repr__ for str() too.",
      cls: "border-primary-border bg-primary-subtle text-primary-text",
    },
    operators: {
      label: "a + b -> __add__ / NotImplemented",
      code: "def __add__(self, other):\n    if not isinstance(other, Vector2D):\n        return NotImplemented\n    return Vector2D(self.x + other.x, self.y + other.y)",
      desc: "Never raise TypeError for a mismatched operand — return the NotImplemented singleton so Python can try the other side's reflected method.",
      cls: "border-highlight-border bg-highlight-subtle text-highlight-text",
    },
  };

  const dunderGroups = {
    representation: {
      label: "String representation",
      icon: Hash,
      color: "text-primary-text",
      items: [
        { sig: "__repr__(self)", desc: "Developer-facing, unambiguous. Used by REPL, debuggers, and containers displaying items (e.g. inside a list)." },
        { sig: "__str__(self)", desc: "User-facing, readable. Used by str() and print(); falls back to __repr__ if not defined." },
      ],
    },
    sizing: {
      label: "Sizing & truthiness",
      icon: GitBranch,
      color: "text-primary-text",
      items: [
        { sig: "__len__(self) -> int", desc: "Must return a non-negative integer. len() calls this directly; a negative value raises ValueError, a non-integer raises TypeError." },
        { sig: "__bool__(self) -> bool", desc: "Controls truthiness directly. If absent, Python falls back to __len__() == 0 meaning False." },
      ],
    },
    operators: {
      label: "Operator overloading",
      icon: Sliders,
      color: "text-highlight-text",
      items: [
        { sig: "__add__(self, other)", desc: "Handles a + b. Return NotImplemented for incompatible types, never raise TypeError directly." },
        { sig: "__eq__(self, other)", desc: "Handles a == b. Same NotImplemented rule applies so Python can try the other operand's __eq__." },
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
            Python&apos;s Data Model: A Secret Handshake With Built-ins
          </h2>
          <div className="text-sm sm:text-base text-foreground leading-relaxed space-y-3">
            <p>
              You never call {renderCodePills("`.size()`")} or {renderCodePills("`.toString()`")} on a Python object. Instead, {renderCodePills("`len(obj)`")}, {renderCodePills("`str(obj)`")} and {renderCodePills("`obj + other`")} all silently dispatch to double-underscore &quot;dunder&quot; methods defined on the class: {renderCodePills("`type(obj).__len__(obj)`")}, {renderCodePills("`type(obj).__str__(obj)`")}, {renderCodePills("`type(obj).__add__(obj, other)`")}.
            </p>
            <p>
              Implement these protocols correctly and your custom class behaves indistinguishably from a built-in {renderCodePills("`list`")}, {renderCodePills("`dict`")}, or {renderCodePills("`int`")}.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-2">
              <div className="rounded-2xl border border-danger-border bg-danger-subtle p-4 sm:p-5 space-y-2">
                <span className="text-xs font-bold text-danger-text flex items-center gap-1.5">
                  <XCircle size={14} /> Raising TypeError from __eq__
                </span>
                <div className="rounded-lg border border-border bg-card p-3 font-mono text-xs text-foreground">
                  {"def __eq__(self, other):"}
                  <br />
                  {"    raise TypeError(...)  # crashes on 'x == 5'"}
                </div>
              </div>
              <div className="rounded-2xl border border-success-border bg-success-subtle p-4 sm:p-5 space-y-2">
                <span className="text-xs font-bold text-success-text flex items-center gap-1.5">
                  <CheckCircle2 size={14} /> Returning NotImplemented
                </span>
                <div className="rounded-lg border border-border bg-card p-3 font-mono text-xs text-foreground">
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

        <div className="rounded-2xl border border-primary-border bg-primary-subtle p-5 sm:p-6 space-y-2">
          <div className="flex items-center gap-2 text-primary-text font-bold text-sm">
            <Zap size={16} /> Think of it like this:
          </div>
          <p className="text-sm text-foreground leading-relaxed">
            Dunder methods are like <strong>standardized electrical outlets</strong> — Python&apos;s built-in functions are the appliances, and every object that implements the right &quot;plug shape&quot; ({renderCodePills("`__len__`")}, {renderCodePills("`__add__`")}) just works, no matter who built it.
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
                  : "Hooking into Python Protocols"}
              </h3>
            </div>
          </div>
          <p className="text-sm text-muted-foreground leading-relaxed">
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

        <div className="rounded-2xl border border-primary-border bg-gradient-to-b from-primary-subtle to-transparent p-5 sm:p-6 space-y-4 shadow-xs">
          <div className="flex items-center gap-2 text-primary-text font-bold text-sm tracking-wide uppercase">
            <Zap size={16} /> Dunder Methods Glossary: Core Concepts
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 pt-1">
            <div className="rounded-xl border border-border bg-card p-4 space-y-1.5 shadow-xs hover:border-primary-border transition-all">
              <div className="flex items-center justify-between">
                <span className="font-bold text-sm text-foreground font-mono text-primary-text">__repr__</span>
                <Badge tone="primary" className="text-3xs">Developer</Badge>
              </div>
              <p className="text-sm text-foreground leading-relaxed">
                Unambiguous debug representation; always implement this first since str() falls back to it.
              </p>
            </div>
            <div className="rounded-xl border border-border bg-card p-4 space-y-1.5 shadow-xs hover:border-warning-border transition-all">
              <div className="flex items-center justify-between">
                <span className="font-bold text-sm text-foreground font-mono text-warning-text">__str__</span>
                <Badge tone="warn" className="text-3xs">End-user</Badge>
              </div>
              <p className="text-sm text-foreground leading-relaxed">
                Clean, readable text for print() and str() — the polished face of your object.
              </p>
            </div>
            <div className="rounded-xl border border-border bg-card p-4 space-y-1.5 shadow-xs hover:border-highlight-border transition-all">
              <div className="flex items-center justify-between">
                <span className="font-bold text-sm text-foreground font-mono text-highlight-text">__len__</span>
                <Badge tone="neutral" className="text-3xs">Sizing</Badge>
              </div>
              <p className="text-sm text-foreground leading-relaxed">
                Must return a non-negative int; also powers automatic truthiness via len(obj) == 0.
              </p>
            </div>
            <div className="rounded-xl border border-border bg-card p-4 space-y-1.5 shadow-xs hover:border-success-border transition-all">
              <div className="flex items-center justify-between">
                <span className="font-bold text-sm text-foreground font-mono text-success-text">NotImplemented</span>
                <Badge tone="good" className="text-3xs">Singleton</Badge>
              </div>
              <p className="text-sm text-foreground leading-relaxed">
                The safe return value from a binary operator method when the other operand&apos;s type is unsupported.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 02 / PROTOCOL SELECTOR */}
      <section id="protocol-selector" className="space-y-6 scroll-mt-28">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-primary-text">
          <Sliders size={14} />
          <span>02 / Protocol Dispatch Explorer</span>
        </div>

        <div className="rounded-3xl border border-border bg-card p-6 sm:p-8 space-y-6 shadow-xs">
          <div className="space-y-2">
            <h3 className="text-xl font-bold text-foreground">
              See What Each Built-in Actually Calls
            </h3>
            <p className="text-sm text-muted-foreground">
              Click through repr, str, and operator dispatch to see the exact method Python invokes:
            </p>
          </div>

          <div
            role="group"
            aria-label="Protocol: select one to inspect"
            className="rounded-2xl border border-border bg-muted p-4 sm:p-6 flex flex-wrap items-center justify-center gap-2 sm:gap-3 text-xs sm:text-sm font-mono"
          >
            {(["repr", "str", "operators"] as const).map((step) => (
              <button
                key={step}
                type="button"
                aria-pressed={protocolStep === step}
                onClick={() => setProtocolStep(step)}
                className={`px-3 py-1.5 rounded-xl transition-all cursor-pointer border ${focusRing} ${
                  protocolStep === step
                    ? "bg-primary text-primary-foreground ring-4 ring-primary-border scale-105 shadow-md font-bold border-primary"
                    : "bg-card text-primary-text hover:bg-card border-border"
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
            <div className="rounded-xl border border-border bg-card p-3 font-mono text-xs text-foreground whitespace-pre-wrap">
              {protocolSteps[protocolStep].code}
            </div>
            <p className="text-xs sm:text-sm leading-relaxed text-foreground">{protocolSteps[protocolStep].desc}</p>
          </div>
        </div>
      </section>

      {/* 03 / DUNDER PROTOCOL MATRIX */}
      <section id="dunder-matrix" className="space-y-6 scroll-mt-28">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-primary-text">
            <GitBranch size={14} />
            <span>03 / Dunder Protocol Reference</span>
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
            Representation, Sizing, and Operator Protocols
          </h2>
          <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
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
              <h3 className="font-bold text-foreground text-base">Complete Dunder Method Reference</h3>
              <p className="text-xs sm:text-sm text-muted-foreground">Every protocol across all three categories</p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead>
                  <tr className="border-b border-border bg-muted text-muted-foreground text-xs uppercase font-mono">
                    <th className="p-4">Category</th>
                    <th className="p-4">Method</th>
                    <th className="p-4">Notes</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {(Object.keys(dunderGroups) as Array<keyof typeof dunderGroups>).flatMap((key) =>
                    dunderGroups[key].items.map((item, idx) => (
                      <tr key={`${key}-${idx}`} className="hover:bg-muted">
                        <td className="p-4 text-muted-foreground">{idx === 0 ? dunderGroups[key].label : ""}</td>
                        <td className={`p-4 font-mono font-bold whitespace-pre-wrap ${dunderGroups[key].color}`}>{item.sig}</td>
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
            Study the mistakes and clean fixes below before writing your own dunder methods:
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
                        <span>Verify identifiers, avoid mutable defaults, and always bound loops that acquire resources.</span>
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
            See how scripts, cloud microservices, and tensor libraries all lean on Python&apos;s Data Model:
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
