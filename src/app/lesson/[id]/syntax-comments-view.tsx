"use client";

/* eslint-disable @typescript-eslint/no-explicit-any */
import React, { useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowDown,
  Check,
  CheckCircle2,
  Clock,
  Code,
  Code2,
  Copy,
  Cpu,
  Eye,
  EyeOff,
  Globe,
  HelpCircle,
  Layers,
  Lightbulb,
  ListChecks,
  Server,
  Sliders,
  Target,
  Terminal,
  XCircle,
  Zap,
} from "lucide-react";
import { Badge } from "@/components/ui";
import { CodeCard } from "@/components/code";
import type { LessonSummary } from "@/lib/assessment-contract";
import lessonData from "@/content/lessons-public/syntax-comments.json";
import { parseTierHeading } from "@/lib/level-tiers";
import { LessonHeader } from "@/components/lesson-frame";
import { useLessonSecrets } from "./use-lesson-secrets";
import { renderCodePills, focusRing, RevealNotice } from "./shared";

export function SyntaxCommentsView({ lesson, signedIn = false }: { lesson: LessonSummary; signedIn?: boolean }) {
  const secrets = useLessonSecrets(lesson.id, signedIn);
  const enriched = (lessonData as any).enriched_content || {};
  const workedExamples = enriched.worked_examples || [];
  const pitfalls = enriched.common_pitfalls || [];
  const realWorld = (lessonData as any).real_world_examples || enriched.real_world_examples || [];
  const practiceTasks = (lessonData as any).practice_tasks || enriched.practice_tasks || [];
  const caseStudy = enriched.industry_case_study;
  const guidedExercises = (lessonData as any).exercises || enriched.exercises || [];
  const quizBooster = (lessonData as any).additional_quiz_questions || enriched.additional_quiz_questions || [];
  const faqList = (lessonData as any).faq || enriched.faq || [];
  // Secret paths mirror the arrays rendered above.
  const labsPath = (lessonData as any).exercises ? "exercises" : "enriched_content.exercises";
  const tasksPath = (lessonData as any).practice_tasks ? "practice_tasks" : "enriched_content.practice_tasks";
  const boosterPath = (lessonData as any).additional_quiz_questions ? "additional_quiz_questions" : "enriched_content.additional_quiz_questions";

  const [activeToken, setActiveToken] = useState<"comment" | "header" | "indent" | "body" | "docstring">("comment");
  const [activeStage, setActiveStage] = useState<number>(1);
  const [cpythonMode, setCpythonMode] = useState<"stepper" | "flow">("stepper");
  const [matrixMode, setMatrixMode] = useState<"cards" | "table">("cards");
  const [activeDimension, setActiveDimension] = useState<number>(0);
  const [systemFilter, setSystemFilter] = useState<number | "all">("all");
  const [revealedSolutions, setRevealedSolutions] = useState<Record<number, boolean>>({});
  const [revealedExerciseSolutions, setRevealedExerciseSolutions] = useState<Record<number, boolean>>({});
  const [revealedHints, setRevealedHints] = useState<Record<number, boolean>>({});
  const [selectedQuizAnswers, setSelectedQuizAnswers] = useState<Record<number, number>>({});
  const [activeQuizIndex, setActiveQuizIndex] = useState<number>(0);
  const [copiedSnippet, setCopiedSnippet] = useState<string | null>(null);

  const toggleSolution = async (idx: number) => {
    if (!revealedSolutions[idx] && !(await secrets.reveal(`${tasksPath}.${idx}.solution`, `${tasksPath}.${idx}.test_cases`))) return;
    setRevealedSolutions((prev) => ({ ...prev, [idx]: !prev[idx] }));
  };

  const toggleExerciseSolution = async (idx: number) => {
    if (!revealedExerciseSolutions[idx] && !(await secrets.reveal(`${labsPath}.${idx}.solution`, `${labsPath}.${idx}.expected_output`, `${labsPath}.${idx}.test_cases`))) return;
    setRevealedExerciseSolutions((prev) => ({ ...prev, [idx]: !prev[idx] }));
  };

  const toggleHint = async (idx: number) => {
    if (!revealedHints[idx] && !(await secrets.reveal(`${labsPath}.${idx}.hints`))) return;
    setRevealedHints((prev) => ({ ...prev, [idx]: !prev[idx] }));
  };

  const handleSelectQuizAnswer = async (qIdx: number, optIdx: number) => {
    if (!(await secrets.reveal(`${boosterPath}.${qIdx}.answer`, `${boosterPath}.${qIdx}.explain`))) return;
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
    { id: "syntax-explorer", label: "Anatomy" },
    { id: "architecture", label: "Indentation" },
    { id: "matrix", label: "Layout" },
    { id: "syntax-reference", label: "Reference" },
    { id: "examples", label: "Walkthroughs" },
    { id: "pitfalls", label: "Pitfalls" },
    { id: "real-world", label: "Real-World" },
    { id: "case-study", label: "Case Study" },
    ...(guidedExercises.length ? [{ id: "guided-exercises", label: "Labs" }] : []),
    { id: "practice-tasks", label: "Tasks" },
    { id: "key-takeaways", label: "Takeaways" },
    ...(quizBooster.length ? [{ id: "quiz-booster", label: "Self-Check" }] : []),
    { id: "faq", label: "Questions" },
  ];

  // 4 Stages for CPython Indentation & Token Parsing Under the Hood
  const indentationStages = [
    {
      step: 1,
      title: "Source Input & Comment Stripping",
      badge: "Lexical Scan",
      whatHappens: "Python reads characters and strips out comments before tokenization.",
      internals: "Comment Scanner: When the tokenizer encounters '#' outside of string quotes, it discards all characters up to the newline. Comments produce zero tokens and occupy zero bytes in compiled bytecode.",
      sampleInput: '# Calculate discount\\nif is_member:',
      sampleOutput: 'Comment discarded ➔ Tokenizer receives "if is_member:"',
      snippet: '# Comment ➔ Discarded',
      btnActive: "border-primary-border bg-primary-subtle ring-2 ring-primary-border shadow-xs text-primary-text",
      btnInactive: "border-primary-border bg-primary-subtle hover:bg-primary-subtle hover:border-primary-border text-foreground",
      numActive: "bg-primary text-primary-foreground font-bold",
      numInactive: "bg-primary-subtle text-primary-text border border-primary-border font-bold",
      badgeClass: "bg-primary-subtle text-primary-text border border-primary-border",
      cardStyle: "border-primary-border border-l-4 border-l-primary bg-primary-subtle",
      pillStyle: "border-primary-border bg-card text-primary-text",
      dotStyle: "bg-primary",
      accentText: "text-primary-text",
      boxBg: "border-primary-border bg-primary-subtle",
    },
    {
      step: 2,
      title: "Column Counting & Indentation Stack",
      badge: "PyTokenizer",
      whatHappens: "Leading whitespace at line start is counted and matched against the stack.",
      internals: "Indentation Stack Array: PyTokenizer tracks column offsets initialized to [0]. When a line starts, it counts spaces (e.g. 4) and compares that number against the integer at the top of the stack.",
      sampleInput: 'Leading whitespace: "    " (4 spaces)',
      sampleOutput: 'Current Stack: [0] ➔ New Column: 4 (4 > 0: Push)',
      snippet: 'Stack: [0] ➔ Push(4)',
      btnActive: "border-highlight-border bg-highlight-subtle ring-2 ring-highlight-border shadow-xs text-highlight-text",
      btnInactive: "border-highlight-border bg-highlight-subtle hover:bg-highlight-subtle hover:border-highlight-border text-foreground",
      numActive: "bg-highlight text-highlight-foreground font-bold",
      numInactive: "bg-highlight-subtle text-highlight-text border border-highlight-border font-bold",
      badgeClass: "bg-highlight-subtle text-highlight-text border border-highlight-border",
      cardStyle: "border-highlight-border border-l-4 border-l-highlight bg-highlight-subtle",
      pillStyle: "border-highlight-border bg-card text-highlight-text",
      dotStyle: "bg-highlight",
      accentText: "text-highlight-text",
      boxBg: "border-highlight-border bg-highlight-subtle",
    },
    {
      step: 3,
      title: "Emitting INDENT & DEDENT Tokens",
      badge: "Parser Stream",
      whatHappens: "Python generates synthetic tokens that replace traditional curly braces.",
      internals: "Token Emission: If column count increases, an INDENT token is emitted. When an indented block finishes and indentation drops back to 0, Python pops the stack and emits DEDENT tokens.",
      sampleInput: 'Block opens and then block closes',
      sampleOutput: 'Parser Stream: >>> [INDENT] ... statements ... <<< [DEDENT]',
      snippet: 'INDENT ➔ DEDENT',
      btnActive: "border-warning-border bg-warning-subtle ring-2 ring-warning-border shadow-xs text-warning-text",
      btnInactive: "border-warning-border bg-warning-subtle hover:bg-warning-subtle hover:border-warning-border text-foreground",
      numActive: "bg-warning text-warning-foreground font-bold",
      numInactive: "bg-warning-subtle text-warning-text border border-warning-border font-bold",
      badgeClass: "bg-warning-subtle text-warning-text border border-warning-border",
      cardStyle: "border-warning-border border-l-4 border-l-warning bg-warning-subtle",
      pillStyle: "border-warning-border bg-card text-warning-text",
      dotStyle: "bg-warning",
      accentText: "text-warning-text",
      boxBg: "border-warning-border bg-warning-subtle",
    },
    {
      step: 4,
      title: "AST Hierarchy & Docstring Binding",
      badge: "AST & __doc__",
      whatHappens: "The parser structures subordinate blocks and binds docstrings to __doc__.",
      internals: "Tree Generation: INDENT/DEDENT boundaries group statements into AST Block suites. If a string literal is the first statement in a body, Python binds it to obj.__doc__ for runtime inspection.",
      sampleInput: 'def calc(): """Help text""" return 42',
      sampleOutput: 'AST FunctionDef(body=[Return(42)]) + calc.__doc__ = "Help text"',
      snippet: 'AST Suite + __doc__',
      btnActive: "border-success-border bg-success-subtle ring-2 ring-success-border shadow-xs text-success-text",
      btnInactive: "border-success-border bg-success-subtle hover:bg-success-subtle hover:border-success-border text-foreground",
      numActive: "bg-success text-success-foreground font-bold",
      numInactive: "bg-success-subtle text-success-text border border-success-border font-bold",
      badgeClass: "bg-success-subtle text-success-text border border-success-border",
      cardStyle: "border-success-border border-l-4 border-l-success bg-success-subtle",
      pillStyle: "border-success-border bg-card text-success-text",
      dotStyle: "bg-success",
      accentText: "text-success-text",
      boxBg: "border-success-border bg-success-subtle",
    },
  ];

  // 5 Dimensions of Code Formatting & Layout
  const layoutDimensions = [
    {
      title: "4-Space Block Indentation",
      question: "How does Python define subordinate code blocks?",
      description: "Python uses exactly 4 spaces of leading whitespace per level after a colon (:) statement. It replaces the curly braces { } used in C++ and JavaScript.",
      highlight: "PEP 8 Mandate: Eliminates the 'dangling else' ambiguity bug completely and guarantees universal visual consistency across global engineering teams.",
      example: "if status == 200:\n    print('Success')  # Exactly 4 spaces",
      tag: "Block Structure",
      dotClass: "bg-primary",
      activeTabClass: "border-primary bg-primary text-primary-foreground shadow-xs font-bold",
      pillClass: "border-primary-border bg-primary-subtle text-primary-text",
      colorBorder: "border-primary-border",
      colorBg: "bg-primary-subtle",
    },
    {
      title: "Single-Line Comments (#)",
      question: "When and why should you write comments?",
      description: "Prefixed with a hash symbol (#). Comments are completely stripped by the tokenizer at compile-time and never enter the compiled bytecode.",
      highlight: "Explain 'Why', Not 'What': Write comments to document non-obvious business rules, hardware quirks, and regex logic, never narrate obvious syntax.",
      example: "# Rate limit: max 5 requests/sec to prevent provider ban\nMAX_RPS = 5",
      tag: "Prose Notes",
      dotClass: "bg-primary",
      activeTabClass: "border-primary bg-primary text-primary-foreground shadow-xs font-bold",
      pillClass: "border-primary-border bg-primary-subtle text-primary-text",
      colorBorder: "border-primary-border",
      colorBg: "bg-primary-subtle",
    },
    {
      title: "Docstrings (\"\"\"...\"\"\")",
      question: "How do docstrings differ from comments?",
      description: "Triple-quoted strings placed as the very first statement inside a module, class, or function body. Unlike comments, docstrings are preserved at runtime.",
      highlight: "Runtime Introspection: Python assigns docstrings to obj.__doc__, powering help() and automated documentation generators like Sphinx.",
      example: 'def verify():\n    """Check signature."""\n    return True',
      tag: "Documentation",
      dotClass: "bg-highlight",
      activeTabClass: "border-highlight bg-highlight text-highlight-foreground shadow-xs font-bold",
      pillClass: "border-highlight-border bg-highlight-subtle text-highlight-text",
      colorBorder: "border-highlight-border",
      colorBg: "bg-highlight-subtle",
    },
    {
      title: "Parenthetical Continuation",
      question: "How to split long lines without backslashes?",
      description: "Wrapping long expressions in parentheses (...) activates implicit line continuation. Python lets you add newlines and inline comments between sub-expressions.",
      highlight: "Clean & Safe: PEP 8 strongly prefers parentheses over backslashes (\\) because accidental trailing spaces after a backslash trigger SyntaxError.",
      example: "total = (\n    price * 1.08 +  # With tax\n    shipping_fee    # Flat freight\n)",
      tag: "Line Splitting",
      dotClass: "bg-warning",
      activeTabClass: "border-warning bg-warning text-warning-foreground shadow-xs font-bold",
      pillClass: "border-warning-border bg-warning-subtle text-warning-text",
      colorBorder: "border-warning-border",
      colorBg: "bg-warning-subtle",
    },
    {
      title: "Case-Sensitive Identifiers",
      question: "How does Python handle identifier capitalization?",
      description: "Python variable names are strictly case-sensitive. 'token', 'Token', and 'TOKEN' represent three completely independent memory addresses.",
      highlight: "Naming Conventions: PEP 8 reserves snake_case for variables/functions, PascalCase for classes, and UPPER_SNAKE_CASE for constants.",
      example: "MAX_RETRIES = 3   # Constant\nretry_count = 0   # Variable",
      tag: "Naming Style",
      dotClass: "bg-success",
      activeTabClass: "border-success bg-success text-success-foreground shadow-xs font-bold",
      pillClass: "border-success-border bg-success-subtle text-success-text",
      colorBorder: "border-success-border",
      colorBg: "bg-success-subtle",
    },
  ];

  return (
    <div className="space-y-12 sm:space-y-14">
      <LessonHeader lesson={lesson} sections={quickNavItems} />

      {/* -------------------------------------------------------------
          01 / FOUNDATIONS: Philosophy & Origins of Indentation
      ------------------------------------------------------------- */}
      <section id="foundations" className="space-y-6 scroll-mt-28">

        <div className="space-y-3">
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
            The Philosophy of Python Syntax: Significant Whitespace &amp; Readability
          </h2>
          <div className="text-sm sm:text-base text-foreground leading-relaxed space-y-3">
            <p>
              In December 1989, when Dutch programmer <strong>Guido van Rossum</strong> conceived Python, he made a radical design decision: <strong>eliminate semicolons (;) and curly braces (&#123;&#125;) entirely</strong>, and instead use <strong>indentation</strong> (leading whitespace) to determine which statements belong inside a block.
            </p>
            <p>
              In traditional languages like C, Java, or JavaScript, developers must write curly braces to group code, but are free to indent inconsistently. This disconnect leads to notorious software bugs, such as the infamous <em>&ldquo;dangling else&rdquo;</em> vulnerability, where what the human reads looks completely different from what the machine executes. In Python, <strong>what you see is exactly what runs</strong>.
            </p>
            <p>
              Alongside executable code, Python provides two distinct forms of human documentation:
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 pt-2">
              <div className="rounded-2xl border border-border bg-card p-4 sm:p-5 space-y-2.5 shadow-xs hover:border-primary-border transition-all">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-primary-text flex items-center gap-1.5">
                    <Layers size={14} />
                    1. Significant Whitespace
                  </span>
                  <span className="text-3xs font-mono font-semibold px-2 py-0.5 rounded-full bg-primary-subtle text-primary-text border border-primary-border">
                    4 Spaces
                  </span>
                </div>
                <p className="text-xs text-foreground leading-relaxed font-medium">
                  Exactly 4 spaces of indentation subordinate a line of code to the header statement above it. No mismatched closing braces required!
                </p>
              </div>

              <div className="rounded-2xl border border-border bg-card p-4 sm:p-5 space-y-2.5 shadow-xs hover:border-highlight-border transition-all">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-highlight-text flex items-center gap-1.5">
                    <Terminal size={14} />
                    2. Comments (#)
                  </span>
                  <span className="text-3xs font-mono font-semibold px-2 py-0.5 rounded-full bg-highlight-subtle text-highlight-text border border-highlight-border">
                    Tokenizer Stripped
                  </span>
                </div>
                <p className="text-xs text-foreground leading-relaxed font-medium">
                  Prefixed by {renderCodePills("`#`")}. Stripped completely during tokenization; comments communicate <em>why</em> code was written rather than repeating what it does.
                </p>
              </div>

              <div className="rounded-2xl border border-border bg-card p-4 sm:p-5 space-y-2.5 shadow-xs hover:border-success-border transition-all">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-success-text flex items-center gap-1.5">
                    <Cpu size={14} />
                    3. Docstrings (&quot;&quot;&quot;...&quot;&quot;&quot;)
                  </span>
                  <span className="text-3xs font-mono font-semibold px-2 py-0.5 rounded-full bg-success-subtle text-success-text border border-success-border">
                    Runtime Metadata
                  </span>
                </div>
                <p className="text-xs text-foreground leading-relaxed font-medium">
                  Multi-line documentation strings that Python preserves at runtime and stores in the {renderCodePills("`__doc__`")} attribute for {renderCodePills("`help()`")}.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Analogy Callout Card */}
        <div className="rounded-2xl border border-primary-border bg-primary-subtle p-5 sm:p-6 space-y-2">
          <div className="flex items-center gap-2 text-primary-text font-bold text-sm">
            <Zap size={16} /> Think of it like this:
          </div>
          <p className="text-sm text-foreground leading-relaxed">
            Think of Python code like an <strong>outline in a word processor</strong>: every time you press Tab or add 4 spaces, you are creating a subordinate bullet point under the main heading. You don&apos;t need curly braces to see which ideas belong together!
          </p>
        </div>

        {/* Side-by-Side Language Contrast */}
        <div className="rounded-3xl border border-border bg-card p-6 sm:p-8 space-y-6 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
            <div className="space-y-1">
              <span className="text-xs font-bold uppercase tracking-wider text-primary-text">
                Why Clean Syntax Matters
              </span>
              <h3 className="text-lg sm:text-xl font-bold text-foreground">
                Block Structure: Curly Braces vs. Clean Indentation
              </h3>
            </div>
            <div className="inline-flex items-center gap-1.5 rounded-xl border border-success-border bg-success-subtle px-3 py-1.5 text-xs text-success-text font-semibold">
              <Zap size={13} />
              <span>Zero Braces Syntax</span>
            </div>
          </div>

          <p className="text-sm text-muted-foreground leading-relaxed">
            See how traditional languages demand punctuation clutter and closing braces, while Python expresses hierarchy naturally through clean visual indentation:
          </p>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-stretch">
            {/* Traditional Languages */}
            <div className="rounded-2xl border border-border bg-muted p-5 space-y-3 flex flex-col justify-between">
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs font-bold">
                  <span className="text-muted-foreground">Traditional Languages (C++ / Java / JS)</span>
                  <span className="text-3xs font-mono px-2.5 py-0.5 rounded-full bg-card border border-border text-muted-foreground">Braces &amp; Semicolons</span>
                </div>
                <div className="rounded-xl border border-border bg-card p-3.5 font-mono text-xs text-muted-foreground leading-relaxed overflow-x-auto">
                  <div>if (isAuthorized) &#123;</div>
                  <div className="pl-4 text-foreground font-semibold">grantAccess();</div>
                  <div className="pl-4 text-foreground font-semibold">logAccess();</div>
                  <div>&#125; <span className="text-muted-foreground">{"// Closing brace mandatory"}</span></div>
                </div>
              </div>
              <p className="text-xs text-muted-foreground">
                Braces can be misplaced, leading to subtle logic errors when visual indentation doesn&apos;t match brace placement.
              </p>
            </div>

            {/* The Python Way */}
            <div className="rounded-2xl border border-success-border bg-success-subtle p-5 space-y-3 flex flex-col justify-between">
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs font-bold">
                  <span className="text-success-text">The Python Way</span>
                  <span className="text-3xs font-mono px-2.5 py-0.5 rounded-full bg-success-subtle border border-success-border text-success-text">Pure 4-Space Indentation</span>
                </div>
                <div className="rounded-xl border border-success-border bg-card p-3.5 font-mono text-xs text-foreground leading-relaxed">
                  <div>if is_authorized:</div>
                  <div className="pl-4 text-primary-text font-bold">grant_access()</div>
                  <div className="pl-4 text-primary-text font-bold">log_access()</div>
                </div>
              </div>
              <p className="text-xs text-foreground font-medium">
                The visual structure IS the code structure. No closing braces, no trailing semicolons.
              </p>
            </div>
          </div>

          <CodeCard
            code={`is_member = True\n\n# 4 spaces of indentation define the subordinate block\nif is_member:\n    discount = 0.10\n    print("Member discount applied:", discount * 100, "%")\nprint("Transaction complete.")`}
            caption="clean_syntax.py, Run code to observe indented execution"
            runnable={true}
            expectedOutput={`Member discount applied: 10.0 %\nTransaction complete.\n`}
          />
        </div>

        {/* Code Structure Lexicon */}
        <div className="rounded-2xl border border-primary-border bg-gradient-to-b from-primary-subtle to-transparent p-5 sm:p-6 space-y-4 shadow-xs">
          <div className="flex items-center gap-2 text-primary-text font-bold text-sm tracking-wide uppercase">
            <Zap size={16} /> Code Structure Lexicon: PEP Standards &amp; Lexer Mechanics
          </div>
          <p className="text-sm text-muted-foreground leading-relaxed">
            Master the essential industry standards and tokenizer mechanics governing Python indentation and documentation:
          </p>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 pt-1">
            {/* PEP 8 */}
            <div className="rounded-xl border border-border bg-card p-4 space-y-1.5 shadow-xs hover:border-primary-border transition-all">
              <div className="flex items-center justify-between">
                <span className="font-bold text-sm text-foreground font-mono text-primary-text">PEP 8</span>
                <Badge tone="primary" className="text-3xs">Style Guide</Badge>
              </div>
              <p className="text-sm text-foreground leading-relaxed">
                Python Enhancement Proposal #8: The official style guide written by Guido van Rossum. It establishes industry standards like 4 spaces per indent and snake_case variable names.
              </p>
            </div>

            {/* PEP 257 */}
            <div className="rounded-xl border border-border bg-card p-4 space-y-1.5 shadow-xs hover:border-warning-border transition-all">
              <div className="flex items-center justify-between">
                <span className="font-bold text-sm text-foreground font-mono text-warning-text">PEP 257</span>
                <Badge tone="warn" className="text-3xs">Docstrings</Badge>
              </div>
              <p className="text-sm text-foreground leading-relaxed">
                The official standard for documentation strings. It explains how to structure multi-line docstrings with descriptions, arguments, and return types for tools like Sphinx.
              </p>
            </div>

            {/* Indentation Stack */}
            <div className="rounded-xl border border-border bg-card p-4 space-y-1.5 shadow-xs hover:border-highlight-border transition-all">
              <div className="flex items-center justify-between">
                <span className="font-bold text-sm text-foreground font-mono text-highlight-text">Indentation Stack</span>
                <Badge tone="neutral" className="text-3xs">Internal Memory</Badge>
              </div>
              <p className="text-sm text-foreground leading-relaxed">
                CPython&apos;s internal list of column numbers. It starts at [0]. When you indent, it pushes the new number (4). When you unindent, it pops back to match the parent level.
              </p>
            </div>

            {/* INDENT & DEDENT */}
            <div className="rounded-xl border border-border bg-card p-4 space-y-1.5 shadow-xs hover:border-success-border transition-all">
              <div className="flex items-center justify-between">
                <span className="font-bold text-sm text-foreground font-mono text-success-text">INDENT / DEDENT</span>
                <Badge tone="good" className="text-3xs">Virtual Tokens</Badge>
              </div>
              <p className="text-sm text-foreground leading-relaxed">
                Synthetic tokens emitted by Python&apos;s tokenizer. When you add 4 spaces, Python emits an INDENT token; when you return to column 0, it emits a DEDENT token.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* -------------------------------------------------------------
          02 / INTERACTIVE SYNTAX ANATOMY EXPLORER
      ------------------------------------------------------------- */}
      <section id="syntax-explorer" className="space-y-6 scroll-mt-28">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-primary-text">
          <Sliders size={14} />
          <span>02 / Syntax Anatomy</span>
        </div>

        <div className="rounded-3xl border border-border bg-card p-6 sm:p-8 space-y-6 shadow-xs">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xl font-bold text-foreground">
                Interactive Syntax Inspector: Anatomy of a Python Block
              </h3>
              <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-primary-subtle text-primary-text border border-primary-border">
                Click any part below to inspect!
              </span>
            </div>
            <p className="text-sm text-muted-foreground">
              A clean Python script combines comments, header statements, indentation, and docstrings. Click each token below to inspect its role:
            </p>
          </div>

          {/* Interactive Code Banner */}
          <div
            role="group"
            aria-label="Code components: select one to inspect"
            className="rounded-2xl border border-border bg-muted p-4 sm:p-6 space-y-2 font-mono text-sm sm:text-base"
          >
            {/* Line 1: Comment */}
            <div>
              <button
                type="button"
                aria-pressed={activeToken === "comment"}
                onClick={() => setActiveToken("comment")}
                className={`px-3 py-1 rounded-xl transition-all cursor-pointer ${focusRing} ${
                  activeToken === "comment"
                    ? "bg-primary text-primary-foreground ring-4 ring-primary-border shadow-md font-bold"
                    : "bg-card text-muted-foreground hover:text-foreground border border-border"
                }`}
              >
                # Check user authorization status
              </button>
            </div>

            {/* Line 2: Header with Colon */}
            <div>
              <button
                type="button"
                aria-pressed={activeToken === "header"}
                onClick={() => setActiveToken("header")}
                className={`px-3 py-1 rounded-xl transition-all cursor-pointer ${focusRing} ${
                  activeToken === "header"
                    ? "bg-primary text-primary-foreground ring-4 ring-primary-border shadow-md font-bold"
                    : "bg-card text-primary-text hover:bg-card border border-border"
                }`}
              >
                if is_authorized:
              </button>
            </div>

            {/* Line 3: Indented Body */}
            <div className="flex items-center gap-2 pl-6 sm:pl-8">
              <button
                type="button"
                aria-pressed={activeToken === "indent"}
                onClick={() => setActiveToken("indent")}
                className={`px-2.5 py-1 rounded-xl transition-all cursor-pointer ${focusRing} ${
                  activeToken === "indent"
                    ? "bg-warning text-warning-foreground ring-4 ring-warning-border shadow-md font-bold"
                    : "bg-warning-subtle text-warning-text border border-warning-border"
                }`}
              >
                · · · · (4 spaces)
              </button>
              <button
                type="button"
                aria-pressed={activeToken === "body"}
                onClick={() => setActiveToken("body")}
                className={`px-3 py-1 rounded-xl transition-all cursor-pointer ${focusRing} ${
                  activeToken === "body"
                    ? "bg-success text-success-foreground ring-4 ring-success-border shadow-md font-bold"
                    : "bg-card text-success-text hover:bg-card border border-border"
                }`}
              >
                grant_access()
              </button>
            </div>

            {/* Line 4: Docstring */}
            <div className="pl-6 sm:pl-8">
              <button
                type="button"
                aria-pressed={activeToken === "docstring"}
                onClick={() => setActiveToken("docstring")}
                className={`px-3 py-1 rounded-xl transition-all cursor-pointer ${focusRing} ${
                  activeToken === "docstring"
                    ? "bg-highlight text-highlight-foreground ring-4 ring-highlight-border shadow-md font-bold"
                    : "bg-card text-highlight-text hover:bg-card border border-border"
                }`}
              >
                &quot;&quot;&quot;Audit log record generated.&quot;&quot;&quot;
              </button>
            </div>
          </div>

          {/* Active Token Deep-Dive Card */}
          <div className="rounded-2xl border border-border bg-muted p-5 sm:p-6 space-y-4">
            {activeToken === "comment" && (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border-subtle pb-3">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-sm font-bold text-primary-text bg-primary-subtle px-2 py-0.5 rounded border border-primary-border"># Comment</span>
                    <span className="text-sm font-bold text-foreground">
                      is a <strong className="text-primary-text font-bold">prose explanation</strong> (Stripped at Tokenization)
                    </span>
                  </div>
                  <Badge tone="primary" className="text-xs font-mono">Documentation</Badge>
                </div>
                <p className="text-sm text-foreground leading-relaxed">
                  Comments prefixed with {renderCodePills("`#`")} are completely ignored by the Python runtime. They exist for human colleagues and your future self to explain <em>why</em> a decision was made.
                </p>
                <div className="rounded-xl border border-danger-border bg-danger-subtle p-3 text-xs text-foreground flex items-start gap-2">
                  <AlertTriangle size={15} className="text-danger-text shrink-0 mt-0.5" />
                  <span>
                    <strong>Common Pitfall:</strong> Over-commenting obvious code like {renderCodePills("`x = x + 1  # add 1 to x`")}. Only write comments that add business context or explain tricky logic.
                  </span>
                </div>
              </div>
            )}

            {activeToken === "header" && (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border-subtle pb-3">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-sm font-bold text-primary-text bg-primary-subtle px-2 py-0.5 rounded border border-primary-border">if is_authorized:</span>
                    <span className="text-sm font-bold text-foreground">
                      is the <strong className="text-primary-text font-bold">header statement</strong> (Requires Colon &apos;:&apos;)
                    </span>
                  </div>
                  <Badge tone="primary" className="text-xs font-mono">Control Flow</Badge>
                </div>
                <p className="text-sm text-foreground leading-relaxed">
                  Header statements like {renderCodePills("`if`")}, {renderCodePills("`for`")}, {renderCodePills("`while`")}, and {renderCodePills("`def`")} always terminate with a colon ({renderCodePills("`:`")}). The colon signals to Python that an indented block suite will follow immediately on the next line.
                </p>
                <div className="rounded-xl border border-danger-border bg-danger-subtle p-3 text-xs text-foreground flex items-start gap-2">
                  <AlertTriangle size={15} className="text-danger-text shrink-0 mt-0.5" />
                  <span>
                    <strong>Common Pitfall:</strong> Forgetting the colon like {renderCodePills("`if is_authorized`")}. Python halts with {renderCodePills("`SyntaxError: expected ':'`")}.
                  </span>
                </div>
              </div>
            )}

            {activeToken === "indent" && (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border-subtle pb-3">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-sm font-bold text-warning-text bg-warning-subtle px-2 py-0.5 rounded border border-warning-border">4 Spaces</span>
                    <span className="text-sm font-bold text-foreground">
                      is the <strong className="text-warning-text font-bold">block indentation</strong> (PEP 8 Standard)
                    </span>
                  </div>
                  <Badge tone="warn" className="text-xs font-mono">Whitespace Rule</Badge>
                </div>
                <p className="text-sm text-foreground leading-relaxed">
                  Four consecutive spaces indent the subordinate statements under a header. In Python, all statements inside the same block must have the exact same indentation column.
                </p>
                <div className="rounded-xl border border-danger-border bg-danger-subtle p-3 text-xs text-foreground flex items-start gap-2">
                  <AlertTriangle size={15} className="text-danger-text shrink-0 mt-0.5" />
                  <span>
                    <strong>Common Pitfall:</strong> Mixing tabs and spaces in the same block. Python 3 forbids this and halts with a fatal {renderCodePills("`TabError: inconsistent use of tabs and spaces`")}.
                  </span>
                </div>
              </div>
            )}

            {activeToken === "body" && (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border-subtle pb-3">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-sm font-bold text-success-text bg-success-subtle px-2 py-0.5 rounded border border-success-border">grant_access()</span>
                    <span className="text-sm font-bold text-foreground">
                      is the <strong className="text-success-text font-bold">subordinate block statement</strong>
                    </span>
                  </div>
                  <Badge tone="good" className="text-xs font-mono">Executable</Badge>
                </div>
                <p className="text-sm text-foreground leading-relaxed">
                  Because this line is indented 4 spaces, Python only executes it when the {renderCodePills("`if is_authorized:`")} condition evaluates to {renderCodePills("`True`")}.
                </p>
                <div className="rounded-xl border border-danger-border bg-danger-subtle p-3 text-xs text-foreground flex items-start gap-2">
                  <AlertTriangle size={15} className="text-danger-text shrink-0 mt-0.5" />
                  <span>
                    <strong>Common Pitfall:</strong> Forgetting to indent subordinate statements, causing Python to throw {renderCodePills("`IndentationError: expected an indented block after 'if' statement`")}.
                  </span>
                </div>
              </div>
            )}

            {activeToken === "docstring" && (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border-subtle pb-3">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-sm font-bold text-highlight-text bg-highlight-subtle px-2 py-0.5 rounded border border-highlight-border">&quot;&quot;&quot;Docstring&quot;&quot;&quot;</span>
                    <span className="text-sm font-bold text-foreground">
                      is a <strong className="text-highlight-text font-bold">runtime docstring</strong> (Bound to __doc__)
                    </span>
                  </div>
                  <Badge tone="neutral" className="text-xs font-mono">Metadata</Badge>
                </div>
                <p className="text-sm text-foreground leading-relaxed">
                  When a triple-quoted string appears as the first statement in a function, class, or module, Python preserves it at runtime and assigns it to {renderCodePills("`obj.__doc__`")}.
                </p>
                <div className="rounded-xl border border-danger-border bg-danger-subtle p-3 text-xs text-foreground flex items-start gap-2">
                  <AlertTriangle size={15} className="text-danger-text shrink-0 mt-0.5" />
                  <span>
                    <strong>Common Pitfall:</strong> Placing executable code before the docstring. If any code runs first, Python discards the string and {renderCodePills("`__doc__`")} returns {renderCodePills("`None`")}!
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* 5 Summary Action Chips */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 sm:gap-3">
            {[
              { id: "comment", label: "# comment", desc: "Prose note", color: "text-primary-text border-primary bg-primary-subtle" },
              { id: "header", label: "if cond:", desc: "Header statement", color: "text-primary-text border-primary bg-primary-subtle" },
              { id: "indent", label: "4 spaces", desc: "Block indent", color: "text-warning-text border-warning bg-warning-subtle" },
              { id: "body", label: "action()", desc: "Block body", color: "text-success-text border-success bg-success-subtle" },
              { id: "docstring", label: '"""doc"""', desc: "Runtime __doc__", color: "text-highlight-text border-highlight bg-highlight-subtle" },
            ].map((chip) => (
              <button
                key={chip.id}
                type="button"
                aria-pressed={activeToken === chip.id}
                onClick={() => setActiveToken(chip.id as any)}
                className={`text-left rounded-xl p-2.5 sm:p-3 border transition-all cursor-pointer ${focusRing} ${
                  activeToken === chip.id ? chip.color + " shadow-xs font-bold" : "border-border bg-card hover:bg-muted text-foreground"
                }`}
              >
                <div className="text-xs font-mono font-bold truncate">{chip.label}</div>
                <div className="text-2xs text-muted-foreground mt-0.5 truncate">{chip.desc}</div>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* -------------------------------------------------------------
          03 / EXECUTION ARCHITECTURE: The Indentation Stack
      ------------------------------------------------------------- */}
      <section id="architecture" className="space-y-6 scroll-mt-28">

        <div className="space-y-3">
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
            How CPython Parses Indentation &amp; Comments Under the Hood
          </h2>
          <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
            CPython does not require curly braces because its lexical analyzer maintains an internal <strong>Indentation Stack</strong> that tracks column numbers:
          </p>
        </div>

        {/* Architecture Insight Note */}
        <div className="rounded-2xl border border-info-border bg-info-subtle p-4 sm:p-5 flex items-start gap-3.5 shadow-xs">
          <Lightbulb className="text-info-text shrink-0 mt-0.5" size={18} />
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-info-text">
                Architecture Insight · Looking Ahead
              </span>
              <span className="text-3xs font-mono px-2 py-0.5 rounded-full bg-info-subtle text-info-text border border-info-border">
                Lexer Stack Mechanics
              </span>
            </div>
            <p className="text-xs sm:text-sm text-foreground leading-relaxed">
              <strong>No worries if compiler tokens feel abstract right now;</strong> your code editor automatically inserts 4 spaces whenever you press Enter after a colon. This section is here so you know exactly why Python never gets confused by nested blocks!
            </p>
          </div>
        </div>

        {/* Interactive 4-Stage Stepper Pipeline Card */}
        <div className="rounded-3xl border border-border bg-card p-6 sm:p-8 space-y-6 shadow-xs">
          {/* Header & Mode Switcher */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
            <div className="flex items-center gap-2">
              <span className="inline-flex h-2 w-2 rounded-full bg-primary animate-pulse" />
              <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground font-mono">
                Lexical Indentation Pipeline
              </span>
            </div>

            {/* Color-Coded 4-Stage Mini Flow in Header */}
            <div className="flex items-center gap-1.5 text-xs font-mono bg-muted px-3 py-1.5 rounded-xl border border-border overflow-x-auto">
              <span className="text-primary-text font-bold flex items-center gap-1">
                <span className="h-1.5 w-1.5 rounded-full bg-primary" /> Strip Comments
              </span>
              <span className="text-muted-foreground font-bold">➔</span>
              <span className="text-highlight-text font-bold flex items-center gap-1">
                <span className="h-1.5 w-1.5 rounded-full bg-highlight" /> Count Columns
              </span>
              <span className="text-muted-foreground font-bold">➔</span>
              <span className="text-warning-text font-bold flex items-center gap-1">
                <span className="h-1.5 w-1.5 rounded-full bg-warning" /> INDENT/DEDENT
              </span>
              <span className="text-muted-foreground font-bold">➔</span>
              <span className="text-success-text font-bold flex items-center gap-1">
                <span className="h-1.5 w-1.5 rounded-full bg-success" /> AST &amp; __doc__
              </span>
            </div>

            <div className="flex items-center gap-1.5 bg-muted p-1 rounded-xl border border-border text-xs">
              <button
                type="button"
                aria-pressed={cpythonMode === "stepper"}
                onClick={() => setCpythonMode("stepper")}
                className={`px-3 py-1.5 rounded-lg font-semibold transition-all cursor-pointer border ${focusRing} ${
                  cpythonMode === "stepper"
                    ? "bg-primary text-primary-foreground border-transparent shadow-xs font-bold"
                    : "border-border bg-card text-muted-foreground shadow-xs hover:text-foreground"
                }`}
              >
                Interactive Stepper
              </button>
              <button
                type="button"
                aria-pressed={cpythonMode === "flow"}
                onClick={() => setCpythonMode("flow")}
                className={`px-3 py-1.5 rounded-lg font-semibold transition-all cursor-pointer border ${focusRing} ${
                  cpythonMode === "flow"
                    ? "bg-primary text-primary-foreground border-transparent shadow-xs font-bold"
                    : "border-border bg-card text-muted-foreground shadow-xs hover:text-foreground"
                }`}
              >
                Complete 4-Stage Flow
              </button>
            </div>
          </div>

          {cpythonMode === "stepper" ? (
            <div className="space-y-6">
              {/* Stepper Buttons with Responsive Grid Layout */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3">
                {indentationStages.map((st) => {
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
                        <div className="text-2xs font-semibold uppercase tracking-wider text-muted-foreground font-mono">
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

              {/* Active Stage Detailed Breakdown */}
              {(() => {
                const cur = indentationStages[activeStage - 1];
                return (
                  <div className={`rounded-2xl border ${cur.cardStyle} p-5 sm:p-6 space-y-4 shadow-xs`}>
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border-subtle pb-3">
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
                          <p className="text-xs sm:text-sm text-muted-foreground mt-0.5">{cur.whatHappens}</p>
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
                        <span className="text-xs font-bold uppercase tracking-wider text-foreground flex items-center gap-1.5">
                          <Cpu size={13} className="text-primary-text" />
                          Internal CPython Mechanism:
                        </span>
                        <div className="rounded-xl border border-border bg-card p-4 text-xs sm:text-sm text-foreground leading-relaxed font-medium shadow-2xs">
                          {cur.internals}
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <span className="text-xs font-bold uppercase tracking-wider text-foreground flex items-center gap-1.5">
                          <Code size={13} className="text-primary-text" />
                          Lexer Stream Transformation:
                        </span>
                        <div className="rounded-xl border border-border bg-muted p-4 font-mono text-xs space-y-2 overflow-x-auto shadow-2xs">
                          <div className="flex items-center gap-2">
                            <span className="text-2xs font-bold uppercase tracking-wider text-muted-foreground bg-border px-1.5 py-0.5 rounded">Input</span>
                            <span className="text-foreground font-medium">{cur.sampleInput}</span>
                          </div>
                          <div className="flex items-center gap-2 border-t border-border-subtle pt-1.5">
                            <span className="text-2xs font-bold uppercase tracking-wider text-primary-text bg-primary-subtle px-1.5 py-0.5 rounded">Output</span>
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
            /* Full Connected 4-Stage Pipeline */
            <div className="space-y-2">
              {indentationStages.map((st, sIdx) => (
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
                          <p className="text-sm font-medium text-foreground mt-1">
                            {st.whatHappens}
                          </p>
                          <p className="text-xs sm:text-sm text-muted-foreground mt-0.5">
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

                  {sIdx < indentationStages.length - 1 && (
                    <div className="flex flex-col items-center py-1">
                      <div className="h-3 w-0.5 bg-border" />
                      <div className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-3 py-0.5 text-xs text-muted-foreground font-medium shadow-2xs">
                        <ArrowDown size={12} className={st.accentText} />
                        <span>
                          {sIdx === 0 && "Comments discarded; leading line indentation measured in spaces"}
                          {sIdx === 1 && "Column compared against Indentation Stack; INDENT emitted on increase"}
                          {sIdx === 2 && "Block terminates; stack pops back to parent level and emits DEDENT"}
                        </span>
                      </div>
                      <div className="h-3 w-0.5 bg-border" />
                    </div>
                  )}
                </React.Fragment>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* -------------------------------------------------------------
          04 / LAYOUT MATRIX: 5 Core Formatting Dimensions
      ------------------------------------------------------------- */}
      <section id="matrix" className="space-y-6 scroll-mt-28">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-primary-text">
            <Layers size={14} />
            <span>04 / Layout Matrix</span>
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
              Interactive Focus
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
              Full Comparison Table
            </button>
          </div>
        </div>

        <div className="space-y-3">
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
            Python Code Structure: 5 Key Layout Conventions
          </h2>
          <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
            Explore the 5 core dimensions of clean Python code structure, from 4-space blocks to docstring metadata:
          </p>
        </div>

        {matrixMode === "cards" ? (
          <div className="rounded-2xl border border-border bg-card p-6 sm:p-8 space-y-6 shadow-xs">
            <div className="flex items-center gap-2 overflow-x-auto [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden pb-1">
              {layoutDimensions.map((dim, idx) => (
                <button
                  key={idx}
                  type="button"
                  aria-pressed={activeDimension === idx}
                  onClick={() => setActiveDimension(idx)}
                  className={`shrink-0 px-3.5 py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer border flex items-center gap-1.5 ${focusRing} ${
                    activeDimension === idx
                      ? dim.activeTabClass
                      : "bg-muted text-muted-foreground hover:text-foreground hover:bg-accent border-border"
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
                    <span className={`h-2.5 w-2.5 rounded-full ${layoutDimensions[activeDimension].dotClass}`} />
                    <span>{layoutDimensions[activeDimension].title}</span>
                  </h3>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    {layoutDimensions[activeDimension].question}
                  </p>
                </div>
                <span className={`text-xs font-mono px-2.5 py-1 rounded-full border ${layoutDimensions[activeDimension].pillClass}`}>
                  {layoutDimensions[activeDimension].tag}
                </span>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="rounded-2xl border border-border bg-muted p-5 space-y-3 flex flex-col justify-between">
                  <div className="space-y-2">
                    <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Convention &amp; Purpose</span>
                    <p className="text-sm text-foreground leading-relaxed font-medium">
                      {layoutDimensions[activeDimension].description}
                    </p>
                  </div>
                  <div className="rounded-xl border border-border bg-card p-3 font-mono text-xs text-foreground overflow-x-auto whitespace-pre">
                    <code className="text-primary-text font-bold">{layoutDimensions[activeDimension].example}</code>
                  </div>
                </div>

                <div className={`rounded-2xl border ${layoutDimensions[activeDimension].colorBorder} ${layoutDimensions[activeDimension].colorBg} p-5 space-y-3 flex flex-col justify-between`}>
                  <div className="space-y-2">
                    <span className="text-xs font-bold uppercase tracking-wider text-foreground">Standard &amp; Best Practice</span>
                    <p className="text-sm text-foreground leading-relaxed font-medium">
                      {layoutDimensions[activeDimension].highlight}
                    </p>
                  </div>
                  <div className="text-xs text-foreground font-medium border-t border-border-subtle pt-2.5 flex items-center gap-1.5">
                    <CheckCircle2 size={13} className="shrink-0 text-primary-text" />
                    <span>Required standard across Dropbox, Google, Meta, and Netflix</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="border-t border-border bg-muted -mx-6 -mb-6 sm:-mx-8 sm:-mb-8 px-6 sm:px-8 py-3.5 text-xs sm:text-sm text-foreground leading-relaxed rounded-b-3xl flex items-center gap-2">
              <Lightbulb className="text-info-text shrink-0" size={16} />
              <span>
                <strong>Key Takeaway:</strong> Configure your code editor to insert 4 spaces automatically when you hit Tab. Consistent 4-space indentation is the #1 mark of professional Python code!
              </span>
            </div>
          </div>
        ) : (
          <div className="relative rounded-2xl border border-border bg-card shadow-xs overflow-hidden">
            <div className="border-b border-border bg-muted px-5 sm:px-6 py-4">
              <h3 className="font-bold text-foreground text-base">Comparison of Python Formatting Elements</h3>
              <p className="text-xs sm:text-sm text-muted-foreground">Direct side-by-side syntactic conventions</p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead>
                  <tr className="border-b border-border bg-muted text-muted-foreground text-xs uppercase font-mono">
                    <th className="p-4">Element</th>
                    <th className="p-4">Syntax Pattern</th>
                    <th className="p-4">Runtime Footprint</th>
                    <th className="p-4">Industry Best Practice</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  <tr className="hover:bg-muted">
                    <td className="p-4 font-mono font-bold text-primary-text">Indentation</td>
                    <td className="p-4">4 spaces per level</td>
                    <td className="p-4 text-success-text font-medium">INDENT / DEDENT tokens</td>
                    <td className="p-4 text-muted-foreground">Mandatory for all blocks; never mix tabs</td>
                  </tr>
                  <tr className="hover:bg-muted">
                    <td className="p-4 font-mono font-bold text-primary-text">Comments</td>
                    <td className="p-4"># ...</td>
                    <td className="p-4 text-muted-foreground">Stripped at tokenization (0 bytes)</td>
                    <td className="p-4 text-muted-foreground">Explain business rationale and constraints</td>
                  </tr>
                  <tr className="hover:bg-muted">
                    <td className="p-4 font-mono font-bold text-highlight-text">Docstrings</td>
                    <td className="p-4">&quot;&quot;&quot;...&quot;&quot;&quot; as first statement</td>
                    <td className="p-4 text-success-text font-medium">Assigned to obj.__doc__</td>
                    <td className="p-4 text-muted-foreground">Required on all public modules and functions</td>
                  </tr>
                  <tr className="hover:bg-muted">
                    <td className="p-4 font-mono font-bold text-warning-text">Parentheses</td>
                    <td className="p-4">(expr1 + expr2)</td>
                    <td className="p-4 text-muted-foreground">Implicit continuation</td>
                    <td className="p-4 text-muted-foreground">Preferred way to split long lines over \</td>
                  </tr>
                  <tr className="hover:bg-muted">
                    <td className="p-4 font-mono font-bold text-success-text">Constants</td>
                    <td className="p-4">UPPER_SNAKE_CASE</td>
                    <td className="p-4 text-muted-foreground">Standard variable binding</td>
                    <td className="p-4 text-muted-foreground">Placed at top of module for easy config</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>

      {/* -------------------------------------------------------------
          05 / SYNTAX REFERENCE: Essential Formatting Recipes
      ------------------------------------------------------------- */}
      <section id="syntax-reference" className="space-y-6 scroll-mt-28">

        <div className="space-y-3">
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
            Essential Syntax &amp; Clean Code Recipes
          </h2>
          <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
            Six runnable reference patterns demonstrating proper comment spacing, nested indentation, runtime docstring access, and line continuation:
          </p>
        </div>

        <div className="space-y-6">
          {/* Recipe 1: Comments */}
          <div className="rounded-3xl border border-primary-border bg-card p-6 sm:p-7 space-y-4 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
              <div className="flex items-center gap-2 font-bold text-foreground text-sm sm:text-base">
                <span className="h-2 w-2 rounded-full bg-primary shrink-0" />
                <span>1. Single-Line &amp; Inline Comments (PEP 8 Two-Space Rule)</span>
              </div>
              <Badge tone="primary" className="text-3xs font-mono"># Comments</Badge>
            </div>
            <p className="text-xs sm:text-sm text-foreground leading-relaxed">
              Block comments sit on their own line with a space after `#`. Inline comments must be separated from code by at least two spaces:
            </p>
            <CodeCard
              code={`# Block comment explaining rate limit strategy\nMAX_REQUESTS_PER_MINUTE = 60\n\nport = 5432  # PostgreSQL default port (separated by 2 spaces)`}
              caption="PEP 8 comment placement rules"
              runnable={true}
              expectedOutput={``}
            />
          </div>

          {/* Recipe 2: 4-Space Indentation */}
          <div className="rounded-3xl border border-primary-border bg-card p-6 sm:p-7 space-y-4 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
              <div className="flex items-center gap-2 font-bold text-foreground text-sm sm:text-base">
                <span className="h-2 w-2 rounded-full bg-primary shrink-0" />
                <span>2. Multi-Tier Nested Indentation</span>
              </div>
              <Badge tone="primary" className="text-3xs font-mono">4-Space Hierarchy</Badge>
            </div>
            <p className="text-xs sm:text-sm text-foreground leading-relaxed">
              Every nested block increases indentation by exactly 4 spaces. When the block ends, return to the outer indentation column:
            </p>
            <CodeCard
              code={`is_admin = True\nhas_2fa = True\n\nif is_admin:\n    print("Level 1: Admin verified (4 spaces)")\n    if has_2fa:\n        print("Level 2: 2FA verified (8 spaces)")\nprint("Level 0: Outer scope (0 spaces)")`}
              caption="Nested indentation levels tracking control flow"
              runnable={true}
              expectedOutput={`Level 1: Admin verified (4 spaces)\nLevel 2: 2FA verified (8 spaces)\nLevel 0: Outer scope (0 spaces)\n`}
            />
          </div>

          {/* Recipe 3: Function Docstrings */}
          <div className="rounded-3xl border border-highlight-border bg-card p-6 sm:p-7 space-y-4 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
              <div className="flex items-center gap-2 font-bold text-foreground text-sm sm:text-base">
                <span className="h-2 w-2 rounded-full bg-highlight shrink-0" />
                <span>3. PEP 257 Docstrings &amp; Runtime Metadata Inspection</span>
              </div>
              <Badge tone="neutral" className="text-3xs font-mono">__doc__ Attribute</Badge>
            </div>
            <p className="text-xs sm:text-sm text-foreground leading-relaxed">
              Place triple quotes immediately inside functions. Access the metadata using the built-in {renderCodePills("`.__doc__`")} property:
            </p>
            <CodeCard
              code={`def calculate_tax(subtotal: float, tax_rate: float = 0.08) -> float:\n    """\n    Compute sales tax for an order subtotal.\n    \n    Args:\n        subtotal: Order dollar amount.\n        tax_rate: Tax percentage (default 8%).\n    """\n    return subtotal * tax_rate\n\n# Accessing the docstring programmatically at runtime\nprint("Docstring Metadata:\\n", calculate_tax.__doc__.strip())`}
              caption="Inspecting runtime function docstring metadata"
              runnable={true}
              expectedOutput={`Docstring Metadata:\n Compute sales tax for an order subtotal.\n    \n    Args:\n        subtotal: Order dollar amount.\n        tax_rate: Tax percentage (default 8%).\n`}
            />
          </div>

          {/* Recipe 4: Parenthetical Continuation */}
          <div className="rounded-3xl border border-warning-border bg-card p-6 sm:p-7 space-y-4 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
              <div className="flex items-center gap-2 font-bold text-foreground text-sm sm:text-base">
                <span className="h-2 w-2 rounded-full bg-warning shrink-0" />
                <span>4. Parenthetical Implicit Line Continuation</span>
              </div>
              <Badge tone="warn" className="text-3xs font-mono">Parentheses (...) </Badge>
            </div>
            <p className="text-xs sm:text-sm text-foreground leading-relaxed">
              Wrap long calculations in parentheses to split lines cleanly and include inline comments beside each component:
            </p>
            <CodeCard
              code={`total_cloud_cost = (\n    1200.00 +  # Virtual machine compute\n    450.50 +   # Managed database storage\n    125.25     # Network egress bandwidth\n)\n\nprint("Monthly Infrastructure Cost: $", total_cloud_cost, sep="")`}
              caption="Clean multi-line parenthetical math with inline notes"
              runnable={true}
              expectedOutput={`Monthly Infrastructure Cost: $1775.75\n`}
            />
          </div>

          {/* Recipe 5: Multi-line Booleans */}
          <div className="rounded-3xl border border-success-border bg-card p-6 sm:p-7 space-y-4 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
              <div className="flex items-center gap-2 font-bold text-foreground text-sm sm:text-base">
                <span className="h-2 w-2 rounded-full bg-success shrink-0" />
                <span>5. Multi-Line Boolean Conditions in if Statements</span>
              </div>
              <Badge tone="good" className="text-3xs font-mono">Compound Logic</Badge>
            </div>
            <p className="text-xs sm:text-sm text-foreground leading-relaxed">
              Wrap compound conditions in parentheses so long checks fit comfortably within the 88-character line limit:
            </p>
            <CodeCard
              code={`user_age = 25\nhas_license = True\ninsurance_active = True\n\nis_eligible = (\n    user_age >= 21 and\n    has_license is True and\n    insurance_active is True\n)\n\nif is_eligible:\n    print("Rental approval granted.")`}
              caption="Multi-line boolean condition inside parentheses"
              runnable={true}
              expectedOutput={`Rental approval granted.\n`}
            />
          </div>

          {/* Recipe 6: Case Sensitivity */}
          <div className="rounded-3xl border border-border bg-card p-6 sm:p-7 space-y-4 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
              <div className="flex items-center gap-2 font-bold text-foreground text-sm sm:text-base">
                <span className="h-2 w-2 rounded-full bg-danger shrink-0" />
                <span>6. Strict Case-Sensitivity in Symbol Tables</span>
              </div>
              <Badge tone="neutral" className="text-3xs font-mono">Case Sensitivity</Badge>
            </div>
            <p className="text-xs sm:text-sm text-foreground leading-relaxed">
              Python treats uppercase and lowercase variables as distinct symbols. Notice how each variable retains its own value:
            </p>
            <CodeCard
              code={`counter = 10\nCounter = 20\nCOUNTER = 30\n\nprint("counter:", counter, "| Counter:", Counter, "| COUNTER:", COUNTER)`}
              caption="Verifying independent symbol table bindings"
              runnable={true}
              expectedOutput={`counter: 10 | Counter: 20 | COUNTER: 30\n`}
            />
          </div>
        </div>
      </section>

      {/* -------------------------------------------------------------
          06 / WORKED EXAMPLES: 3 Sequential Walkthroughs
      ------------------------------------------------------------- */}
      <section id="examples" className="space-y-6 scroll-mt-28">

        <div className="space-y-3">
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
            Worked Hands-on Walkthroughs
          </h2>
          <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
            Progress step-by-step through three practical implementations, from sensor calibration to financial risk engines and infrastructure latency monitors:
          </p>
        </div>

        <div className="space-y-8">
          {workedExamples.map((ex: any, idx: number) => {
            const parsed = parseTierHeading(ex.title);
            const meta = [
              { label: "Walkthrough 01", sub: "Foundation", tag: "Sensor Calibration" },
              { label: "Walkthrough 02", sub: "Building Up", tag: "Risk Engine & Docstrings" },
              { label: "Walkthrough 03", sub: "Mastery", tag: "Latency Monitor" },
            ][idx] || { label: `Walkthrough 0${idx + 1}`, sub: "Practice", tag: "Practice" };

            return (
              <div
                key={idx}
                className="rounded-3xl border border-border bg-card p-6 sm:p-8 space-y-6 shadow-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-primary-subtle text-primary-text border border-primary-border">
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
                  <div className="rounded-2xl border border-border bg-muted p-4 sm:p-5 space-y-2">
                    <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                      <HelpCircle size={14} className="text-primary-text" /> Problem Scenario
                    </span>
                    <p className="text-sm text-foreground leading-relaxed">
                      {ex.problem}
                    </p>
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
                  <CodeCard
                    code={ex.solution || ex.code}
                    caption={parsed.cleanTitle}
                    runnable={true}
                    expectedOutput={ex.output}
                  />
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

      {/* -------------------------------------------------------------
          07 / TRAPS TO AVOID: 6 Common Pitfalls
      ------------------------------------------------------------- */}
      <section id="pitfalls" className="space-y-6 scroll-mt-28">

        <div className="space-y-3">
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
            Common Traps &amp; How to Avoid Them
          </h2>
          <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
            Avoid the 6 most common syntax and indentation mistakes developers make when writing Python:
          </p>
        </div>

        <div className="space-y-6">
          {pitfalls.map((pit: any, idx: number) => {
            const parsed = parseTierHeading(pit.name);

            return (
              <div
                key={idx}
                className="rounded-3xl border border-border bg-card p-6 sm:p-8 space-y-6 shadow-xs"
              >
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

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  {/* Left: Buggy Code */}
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
                        <span>Strictly adhere to PEP 8 standards and use automated formatters like Black or Ruff.</span>
                      </div>
                    </div>
                  </div>
                </div>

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

      {/* -------------------------------------------------------------
          08 / REAL-WORLD SYSTEMS IN ACTION
      ------------------------------------------------------------- */}
      <section id="real-world" className="space-y-6 scroll-mt-28">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-primary-text">
            <Server size={14} />
            <span>08 / Real-World Systems</span>
          </div>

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
            {realWorld.map((rw: any, idx: number) => {
              const shortLabels = ["Stripe API", "NASA DSN", "Spotify Recs", "Healthcare EHR"];
              const isSelected = systemFilter === idx;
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
          <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
            See how Stripe, NASA, Spotify, and Healthcare systems enforce syntax discipline and documentation in production:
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
                  className="rounded-3xl border border-border bg-card p-6 sm:p-8 space-y-6 shadow-xs"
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
                    <div className="rounded-2xl border border-border bg-muted p-4 sm:p-5 space-y-2">
                      <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                        <Globe size={14} className="text-primary-text" /> Organization Context
                      </span>
                      <p className="text-xs sm:text-sm text-foreground leading-relaxed">
                        {rw.company_context}
                      </p>
                    </div>

                    <div className="rounded-2xl border border-primary-border bg-primary-subtle p-4 sm:p-5 space-y-2">
                      <span className="text-xs font-bold uppercase tracking-wider text-primary-text flex items-center gap-1.5">
                        <Zap size={14} /> Why Python Works Here
                      </span>
                      <p className="text-xs sm:text-sm text-foreground leading-relaxed">
                        {rw.explanation}
                      </p>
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
                        onClick={() => handleCopy(rw.code, `rw-${actualIdx}`)}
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
                </div>
              );
            })}
        </div>
      </section>

      {/* -------------------------------------------------------------
          09 / INDUSTRY CASE STUDY: Dropbox
      ------------------------------------------------------------- */}
      {caseStudy ? (
        <section id="case-study" className="rounded-3xl border border-border bg-card p-6 sm:p-10 space-y-6 shadow-xs scroll-mt-28">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-2xl bg-primary-subtle flex items-center justify-center text-primary-text font-bold text-lg">
                D
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
                    Industry Case Study: How Dropbox Manages 4 Million Lines of Python
                  </h2>
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-info-subtle text-info-text border border-info-border">
                    <Lightbulb size={12} className="text-info-text shrink-0" /> Good to Know · Scale Architecture
                  </span>
                </div>
                <p className="text-xs sm:text-muted-foreground mt-0.5">
                  Automated formatting pipelines (Flake8 and Black) across 700+ million active accounts
                </p>
              </div>
            </div>
            <Badge tone="neutral" className="text-xs font-mono">
              Dropbox Architecture
            </Badge>
          </div>

          <div className="rounded-2xl border border-primary-border bg-gradient-to-r from-primary-subtle via-card to-card p-5 sm:p-6 shadow-xs">
            <span className="text-xs font-bold uppercase tracking-widest text-primary-text">
              The Guiding Engineering Rule
            </span>
            <p className="mt-1 text-lg sm:text-xl font-bold text-foreground italic">
              &ldquo;Automated formatting tools eliminate code review arguments so teams focus purely on business logic.&rdquo;
            </p>
            <p className="mt-2 text-xs sm:text-sm text-muted-foreground">
              Dropbox employed Python creator Guido van Rossum for over six years to lead their desktop client and cloud architecture, enforcing strict PEP 8 compliance across all repositories.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="rounded-2xl border border-border bg-muted p-5 space-y-2">
              <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                Operational Scale
              </span>
              <p className="text-xs sm:text-sm text-foreground leading-relaxed font-medium">
                {caseStudy.scale}
              </p>
            </div>

            <div className="rounded-2xl border border-border bg-muted p-5 space-y-2">
              <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                Formatting Pipeline Pattern
              </span>
              <p className="text-xs sm:text-sm text-foreground leading-relaxed">
                Pre-commit hooks reject pull requests with mixed tabs, missing docstrings, or lines exceeding the agreed limit.
              </p>
            </div>
          </div>

          {caseStudy.code_pattern ? (
            <div className="space-y-2">
              <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                <Code2 size={14} className="text-success-text" /> High-Level Production Pattern
              </span>
              <CodeCard
                code={caseStudy.code_pattern}
                caption="Dropbox cloud chunk sync validation pattern"
                runnable={true}
                expectedOutput="Sync Status: CHUNK_ACCEPTED\n"
              />
            </div>
          ) : null}

          {caseStudy.key_takeaways?.length ? (
            <div className="space-y-3 pt-2">
              <span className="text-xs font-bold uppercase tracking-wider text-primary-text">
                Core Architectural Lessons from Dropbox
              </span>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {caseStudy.key_takeaways.map((takeaway: string, idx: number) => (
                  <div
                    key={idx}
                    className="rounded-xl border border-border bg-card p-4 space-y-2 shadow-xs flex flex-col justify-between"
                  >
                    <div className="flex items-center gap-2">
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary-subtle text-primary-text text-xs font-bold">
                        {idx + 1}
                      </span>
                      <span className="text-xs sm:text-sm font-bold text-foreground">
                        {idx === 0 ? "Automated Linting" : idx === 1 ? "Mandatory Docstrings" : "Meaningful Comments"}
                      </span>
                    </div>
                    <p className="text-xs sm:text-sm text-foreground leading-relaxed">
                      {takeaway}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          ) : null}
        </section>
      ) : null}

      {/* -------------------------------------------------------------
          10 / GUIDED HANDS-ON LABS (3 Mini-Exercises from JSON)
      ------------------------------------------------------------- */}
      {guidedExercises.length > 0 ? (
        <section id="guided-exercises" className="space-y-6 scroll-mt-28">

          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
                Step-by-Step Guided Coding Labs
              </h2>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-success-border bg-success-subtle px-3 py-1 text-xs font-semibold text-success-text">
                <Target size={12} />
                3 Structured Challenges
              </span>
            </div>
            <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
              Work through these guided challenges to reinforce your indentation and comment discipline. Follow the instructions, use hints if you get stuck, and compare your solution with the reference code:
            </p>
          </div>

          <RevealNotice message={secrets.noticeFor(labsPath)} />
          <div className="space-y-8">
            {guidedExercises.map((ex: any, idx: number) => {
              const isSolutionRevealed = Boolean(revealedExerciseSolutions[idx]);
              const areHintsRevealed = Boolean(revealedHints[idx]);
              const labSolution = secrets.get<string>(`${labsPath}.${idx}.solution`);
                const labHints = secrets.get<string[]>(`${labsPath}.${idx}.hints`) ?? [];
              const tierBadge =
                idx === 0
                  ? { label: "Level 1 (Foundation)", dot: "bg-success", text: "text-success-text", border: "border-success-border", bg: "bg-success-subtle" }
                  : idx === 1
                  ? { label: "Level 2 (Building Up)", dot: "bg-warning", text: "text-warning-text", border: "border-warning-border", bg: "bg-warning-subtle" }
                  : { label: "Level 3 (Mastery Lab)", dot: "bg-danger", text: "text-danger-text", border: "border-danger-border", bg: "bg-danger-subtle" };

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
                        {ex.title}
                      </h3>
                    </div>
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-primary-subtle text-primary-text border border-primary-border">
                      <Clock size={12} /> ~{ex.estimated_time_minutes || 10} min practice
                    </span>
                  </div>

                  {/* Instructions */}
                  <div className="rounded-2xl border border-border bg-muted p-4 sm:p-5 space-y-2">
                    <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                      <HelpCircle size={14} className="text-primary-text" /> Instructions &amp; Goal
                    </span>
                    <p className="text-sm text-foreground leading-relaxed font-medium">
                      {ex.instructions}
                    </p>
                  </div>

                  {/* Expandable Hints */}
                  {ex.hintCount ? (
                    <div className="space-y-2">
                      <button
                        type="button"
                        aria-expanded={areHintsRevealed}
                        aria-controls={`sc-hints-${idx}`}
                        onClick={() => toggleHint(idx)}
                        className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border border-warning-border bg-warning-subtle text-xs font-semibold text-warning-text hover:bg-warning-subtle transition-all cursor-pointer ${focusRing}`}
                      >
                        <Lightbulb size={13} className="text-warning-text" />
                        <span>
                          {areHintsRevealed ? "Hide Hints" : `Need a hint? (${ex.hintCount} available)`}
                        </span>
                      </button>

                      {areHintsRevealed && (
                        <div
                          id={`sc-hints-${idx}`}
                          className="rounded-2xl border border-warning-border bg-warning-subtle p-4 space-y-2 text-xs sm:text-sm"
                        >
                          <span className="text-xs font-bold uppercase tracking-wider text-warning-text">
                            Helpful Clues:
                          </span>
                          <ul className="space-y-1.5 list-disc pl-5 text-foreground">
                            {labHints.map((hint: string, hIdx: number) => (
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
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs text-muted-foreground">
                      <span className="font-bold uppercase tracking-wider flex items-center gap-1.5">
                        <Terminal size={14} className="text-primary-text" /> Interactive Workspace
                      </span>
                      <span className="text-2xs text-muted-foreground">Edit &amp; click &ldquo;Run Code&rdquo; to test</span>
                    </div>
                    <CodeCard
                      code={ex.starter_code}
                      caption={`${ex.title.toLowerCase().replace(/[^a-z0-9]+/g, "_")}.py`}
                      runnable={true}
                    />
                  </div>

                  {/* Model Solution Toggle */}
                  {(
                    <div className="space-y-3 pt-1 border-t border-border-subtle">
                      <div className="flex items-center justify-between">
                        <button
                          type="button"
                          aria-expanded={isSolutionRevealed}
                          aria-controls={`sc-sol-${idx}`}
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
                        <div className="rounded-2xl border border-success-border bg-success-subtle p-4 sm:p-5 space-y-3">
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-bold text-success-text flex items-center gap-1.5">
                              <CheckCircle2 size={14} /> Verified Reference Solution
                            </span>
                            <button
                              type="button"
                              aria-label="Copy solution code"
                              onClick={() => handleCopy(labSolution ?? "", `ex-sol-${idx}`)}
                              className={`inline-flex items-center gap-1 rounded-md border border-border bg-card px-2 py-1 text-2xs font-medium hover:bg-muted transition-colors ${focusRing}`}
                            >
                              {copiedSnippet === `ex-sol-${idx}` ? (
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
                            code={(labSolution ?? "")}
                            caption={`${ex.title.toLowerCase().replace(/[^a-z0-9]+/g, "_")}_solution.py`}
                            runnable={true}
                          />
                        </div>
                      )}
                    </div>
                  )}

                  {/* Common Mistakes */}
                  {ex.common_mistakes?.length ? (
                    <div className="rounded-2xl border border-danger-border bg-danger-subtle p-4 space-y-2">
                      <span className="text-xs font-bold uppercase tracking-wider text-danger-text flex items-center gap-1.5">
                        <AlertTriangle size={14} /> Common Pitfalls for This Lab:
                      </span>
                      <ul className="space-y-1 list-disc pl-5 text-xs text-foreground">
                        {ex.common_mistakes.map((mistake: string, mIdx: number) => (
                          <li key={mIdx} className="leading-relaxed">
                            {renderCodePills(mistake)}
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
        </section>
      ) : null}

      {/* -------------------------------------------------------------
          11 / PRACTICE TASKS: 2 Open-Ended Challenges
      ------------------------------------------------------------- */}
      <section id="practice-tasks" className="space-y-6 scroll-mt-28">

        <div className="space-y-3">
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
            Open-Ended Practice Tasks
          </h2>
          <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
            Apply what you&apos;ve learned with these two open-ended challenges. Write your solution in the browser editor, meet the specifications, and verify your output:
          </p>
        </div>

        <RevealNotice message={secrets.noticeFor(tasksPath)} />
        <div className="space-y-8">
          {practiceTasks.map((task: any, idx: number) => {
            const isSolutionRevealed = Boolean(revealedSolutions[idx]);
            const taskSolution = secrets.get<string>(`${tasksPath}.${idx}.solution`);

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
                      {task.estimated_time_minutes ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-muted text-muted-foreground border border-border">
                          <Clock size={12} /> ~{task.estimated_time_minutes} mins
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

                <div className="rounded-2xl border border-border bg-muted p-4 sm:p-5 space-y-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                    <HelpCircle size={14} className="text-primary-text" /> Challenge Scenario
                  </span>
                  <p className="text-sm text-foreground leading-relaxed">
                    {task.description}
                  </p>
                </div>

                {task.requirements?.length ? (
                  <div className="rounded-2xl border border-primary-border bg-primary-subtle p-4 sm:p-5 space-y-2.5">
                    <span className="text-xs font-bold uppercase tracking-wider text-primary-text flex items-center gap-1.5">
                      <ListChecks size={14} /> Requirements
                    </span>
                    <ul className="space-y-2 text-xs sm:text-sm text-foreground">
                      {task.requirements.map((req: string, rIdx: number) => (
                        <li key={rIdx} className="flex items-start gap-2.5">
                          <CheckCircle2 size={15} className="text-primary-text shrink-0 mt-0.5" />
                          <span className="leading-relaxed">{renderCodePills(req)}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}

                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs text-muted-foreground">
                    <span className="font-bold uppercase tracking-wider flex items-center gap-1.5">
                      <Code2 size={14} className="text-success-text" /> Your Code Solution
                    </span>
                    <span className="text-2xs text-muted-foreground">Edit &amp; click &ldquo;Run Code&rdquo;</span>
                  </div>
                  <CodeCard
                    code={task.starter_code}
                    caption={`${task.title.toLowerCase().replace(/[^a-z0-9]+/g, "_")}.py`}
                    runnable={true}
                  />
                </div>

                {(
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
                      <div className="rounded-2xl border border-success-border bg-success-subtle p-4 sm:p-5 space-y-3">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-bold text-success-text flex items-center gap-1.5">
                            <CheckCircle2 size={14} /> Reference Model Solution
                          </span>
                          <button
                            type="button"
                            aria-label="Copy solution code"
                            aria-live="polite"
                            onClick={() => handleCopy((taskSolution ?? ""), `sol-${idx}`)}
                            className={`inline-flex items-center gap-1 rounded-md border border-border bg-card px-2 py-1 text-2xs font-medium hover:bg-muted transition-colors ${focusRing}`}
                          >
                            {copiedSnippet === `sol-${idx}` ? (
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
                          code={(taskSolution ?? "")}
                          caption={`${task.title.toLowerCase().replace(/[^a-z0-9]+/g, "_")}_solution.py`}
                          runnable={true}
                        />
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* -------------------------------------------------------------
          11 / KEY TAKEAWAYS: Concept Review Checklist
      ------------------------------------------------------------- */}
      <section id="key-takeaways" className="space-y-6 scroll-mt-28">

        <div className="space-y-3">
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
            Key Points &amp; Concept Review
          </h2>
          <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
            Review these core architectural rules and standards before advancing to the practice exercises:
          </p>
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

      {/* -------------------------------------------------------------
          13 / SELF-CHECK KNOWLEDGE QUIZ BOOSTER (7 Questions from JSON)
      ------------------------------------------------------------- */}
      {quizBooster.length > 0 ? (
        <section id="quiz-booster" className="space-y-6 scroll-mt-28">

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
          <RevealNotice message={secrets.noticeFor(boosterPath)} />
          <div
            role="tablist"
            aria-label="Quiz booster questions"
            className="flex items-center gap-1.5 overflow-x-auto pb-1 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden"
          >
            {quizBooster.map((item: any, qIdx: number) => {
              const hasAnswered = selectedQuizAnswers[qIdx] !== undefined;
              const isCorrect = hasAnswered && selectedQuizAnswers[qIdx] === secrets.get<number>(`${boosterPath}.${qIdx}.answer`);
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
            const quizAnswer = secrets.get<number>(`${boosterPath}.${activeQuizIndex}.answer`);
            const quizExplain = secrets.get<string>(`${boosterPath}.${activeQuizIndex}.explain`);
            const isCorrect = hasAnswered && selectedOpt === quizAnswer;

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
                  {currentQ.options.map((opt: string, optIdx: number) => {
                    const isSelected = selectedOpt === optIdx;
                    const isTargetCorrect = optIdx === quizAnswer;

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
                        <span className="pt-0.5 leading-relaxed flex-1">
                          {renderCodePills(opt)}
                        </span>
                        {hasAnswered && isSelected && (
                          <span className="shrink-0 mt-0.5">
                            {isCorrect ? (
                              <CheckCircle2 size={16} className="text-success-text" />
                            ) : (
                              <XCircle size={16} className="text-danger-text" />
                            )}
                          </span>
                        )}
                        {hasAnswered && !isSelected && isTargetCorrect && (
                          <span className="shrink-0 mt-0.5 text-2xs font-bold text-success-text">
                            (Correct Answer)
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>

                {/* Explanation Callout */}
                {hasAnswered && (
                  <div
                    aria-live="polite"
                    className={`rounded-2xl border p-4 sm:p-5 space-y-2 transition-all ${
                      isCorrect
                        ? "border-success-border bg-success-subtle text-success-text"
                        : "border-primary-border bg-primary-subtle text-foreground"
                    }`}
                  >
                    <div className="flex items-center gap-2 font-bold text-xs uppercase tracking-wider">
                      <Lightbulb size={14} className="text-primary-text" />
                      <span>{isCorrect ? "Correct! Explanation:" : "Concept Explanation:"}</span>
                    </div>
                    <p className="text-xs sm:text-sm leading-relaxed">
                      {renderCodePills(quizExplain ?? "")}
                    </p>
                  </div>
                )}

                {/* Navigation Footer */}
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

      {/* -------------------------------------------------------------
          14 / STUDY GUIDE & REFERENCES HUB
      ------------------------------------------------------------- */}
      <section id="faq" className="space-y-6 pt-8 border-t border-border scroll-mt-28">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1">
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
              Common questions
            </h2>
          </div>
        </div>

        {/* Topic-Specific Frequently Asked Questions (FAQ) */}
        {faqList.length > 0 ? (
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {faqList.map((item: any, fIdx: number) => (
                <div
                  key={fIdx}
                  className="rounded-2xl border border-border bg-card p-5 sm:p-6 space-y-3 shadow-xs hover:border-primary-border transition-all flex flex-col justify-between"
                >
                  <div className="flex items-start gap-3">
                    <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-primary-subtle text-primary-text border border-primary-border mt-0.5">
                      <HelpCircle size={15} />
                    </div>
                    <span className="text-xs sm:text-sm font-bold text-foreground leading-snug">
                      {item.question}
                    </span>
                  </div>
                  <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed pl-10">
                    {renderCodePills(item.answer)}
                  </p>
                </div>
              ))}
            </div>
          </div>
        ) : null}

      </section>

    </div>
  );
}
