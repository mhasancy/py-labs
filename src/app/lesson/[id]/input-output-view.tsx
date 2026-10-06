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
} from "lucide-react";
import { CodeCard } from "@/components/code";
import type { LessonSummary } from "@/lib/assessment-contract";
import lessonData from "@/content/lessons-public/input-output.json";
import { parseTierHeading } from "@/lib/level-tiers";
import { useLessonSecrets } from "./use-lesson-secrets";
import { renderCodePills, focusRing, RevealNotice } from "./shared";

function stripCodeFences(code?: string): string {
  if (!code) return "";
  let c = code.trim();
  if (c.startsWith("```python")) c = c.slice(9);
  else if (c.startsWith("```py")) c = c.slice(5);
  else if (c.startsWith("```")) c = c.slice(3);
  if (c.endsWith("```")) c = c.slice(0, -3);
  return c.trim();
}

const NAV_ITEMS = [
  { id: "foundations", label: "01 / Foundations" },
  { id: "syntax-anatomy", label: "02 / Syntax Anatomy" },
  { id: "execution-architecture", label: "03 / I/O Pipeline" },
  { id: "comparison-matrix", label: "04 / Formatting Matrix" },
  { id: "syntax-reference", label: "05 / Syntax Sandbox" },
  { id: "walkthroughs", label: "06 / Walkthroughs" },
  { id: "anti-patterns", label: "07 / Anti-Patterns" },
  { id: "real-world", label: "08 / Real-World Systems" },
  { id: "case-study", label: "09 / Bloomberg Case Study" },
  { id: "guided-exercises", label: "10 / Guided Labs" },
  { id: "practice-tasks", label: "11 / Practice Tasks" },
  { id: "takeaways-glossary", label: "12 / Key Takeaways" },
  { id: "quiz-booster", label: "13 / Quiz Booster" },
  { id: "faq-reference", label: "14 / Study Guide" },
];

export function InputOutputView({ lesson, signedIn = false }: { lesson: LessonSummary; signedIn?: boolean }) {
  const secrets = useLessonSecrets(lesson.id, signedIn);
  const enriched = (lessonData as any).enriched_content || {};
  const workedExamples = enriched.worked_examples || [];
  const pitfalls = enriched.common_pitfalls || [];
  const realWorld = (lessonData as any).real_world_examples || enriched.real_world_examples || [];
  const practiceTasks = (lessonData as any).practice_tasks || enriched.practice_tasks || [];
  const caseStudy = enriched.industry_case_study;
  const guidedExercises = enriched.exercises || (lessonData as any).exercises || [];
  const additionalQuizzes = enriched.additional_quiz_questions || [];
  // Secret paths mirror the arrays rendered above.
  const labsPath = enriched.exercises ? "enriched_content.exercises" : "exercises";
  const tasksPath = (lessonData as any).practice_tasks ? "practice_tasks" : "enriched_content.practice_tasks";
  const boosterPath = "enriched_content.additional_quiz_questions";

  // SubNav Active Spy
  const [activeSection, setActiveSection] = useState("foundations");
  const navContainerRef = useRef<HTMLDivElement>(null);

  const scrollToSection = useCallback((id: string) => {
    const el = document.getElementById(id);
    if (el) {
      const top = el.getBoundingClientRect().top + window.scrollY - 110;
      window.scrollTo({ top, behavior: "smooth" });
    }
  }, []);

  const handleNavScroll = (direction: "left" | "right") => {
    if (navContainerRef.current) {
      const scrollAmount = 260;
      navContainerRef.current.scrollBy({
        left: direction === "left" ? -scrollAmount : scrollAmount,
        behavior: "smooth",
      });
    }
  };

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            setActiveSection(entry.target.id);
          }
        });
      },
      { rootMargin: "-120px 0px -60% 0px", threshold: 0.1 }
    );

    NAV_ITEMS.forEach((item) => {
      const el = document.getElementById(item.id);
      if (el) observer.observe(el);
    });

    return () => observer.disconnect();
  }, []);

  // Section 02 - Syntax Anatomy State
  const [selectedTokenIdx, setSelectedTokenIdx] = useState(0);

  const anatomyTokens = [
    {
      token: "print(",
      name: "Standard Output Dispatcher",
      role: "CPython built-in function that formats, marshals, and streams objects to sys.stdout.",
      syntax: "print(*objects, sep=' ', end='\\n', file=sys.stdout, flush=False)",
      rules: "Converts every positional argument using PyObject_Str() before writing to the designated file stream. By default, inserts a single space ' ' between objects and appends a newline '\\n'.",
      underTheHood: "Calls PyFile_WriteObject() on the target stream. The C runtime buffers output by line in interactive terminals and by block (typically 4096 or 8192 bytes) when redirected to a pipe or file.",
      pitfall: "Using print() statements in production microservices instead of Python's structured logging module. print() cannot easily inject correlation IDs, severity levels, or UTC timestamps.",
    },
    {
      token: "f\"| ",
      name: "Formatted String Literal Header",
      role: "PEP 498 formatted string literal prefix instructing the compiler to evaluate expressions inline.",
      syntax: "f\"...\" or F\"...\"",
      rules: "Evaluates embedded expressions inside curly braces at runtime. The compiler transforms the literal into JoinedStr and FormattedValue AST nodes rather than parsing format strings at execution time.",
      underTheHood: "Emits FORMAT_VALUE and BUILD_STRING opcodes. The C evaluation loop executes string interpolation 2x to 3x faster than str.format() or % formatting.",
      pitfall: "Forgetting the leading 'f' prefix! Writing '\"Total: {price:.2f}\"' outputs literal text '{price:.2f}' without performing any variable substitution.",
    },
    {
      token: "{ticker:<6}",
      name: "Left-Aligned Monospace Column Specifier",
      role: "Format specification mini-language controlling string width and text alignment.",
      syntax: "{<expression>:<align><width>}",
      rules: "The '<' operator forces left-alignment across a minimum field width of 6 characters. If the string is shorter than 6 chars, trailing spaces are automatically inserted.",
      underTheHood: "Calls the string's internal formatting slot (string_format in CPython unicodeobject.c). Calculates byte length and allocates a single contiguous buffer with right-padded ASCII spaces.",
      pitfall: "If the value's length exceeds the specified width (e.g. ticker = 'GOOGLE_HOLDINGS' with :<6), Python will NOT truncate the string—it expands the column, potentially disrupting terminal layouts.",
    },
    {
      token: "${price:>9.2f}",
      name: "Currency Right-Alignment & Fixed Precision",
      role: "Composite format specifier combining right-alignment, width, and fixed decimal precision.",
      syntax: "{<expression>:<align><width>.<precision>f}",
      rules: "'>' forces right-alignment across a 9-character column. '.2f' formats the float to exactly two decimal places using banker's rounding (round-half-to-even).",
      underTheHood: "Invokes PyOS_double_to_string() in Python's C core, ensuring exact mathematical string conversion without IEEE 754 binary floating-point representation drift.",
      pitfall: "Omitting the '.2f' specifier on financial floats displays raw floating-point numbers like '$19.990000000000002', looking unprofessional and confusing end-users.",
    },
    {
      token: "{volume:>12,d}",
      name: "Thousands Grouping Separator",
      role: "Integer decimal formatting with standard thousands comma delimiters.",
      syntax: "{<expression>:<align><width>,d}",
      rules: "The ',' specifier automatically inserts commas every 3 digits (e.g. 102,450,800). The 'd' specifier asserts that the operand is a decimal integer.",
      underTheHood: "Processes the integer digit string backwards from the least significant digit, inserting ASCII comma characters into the output buffer.",
      pitfall: "Placing the comma after the precision (such as :.2,f instead of :,.2f) triggers a ValueError: Cannot specify ',' with '.2,f' format specifier.",
    },
  ];

  // Section 03 - Execution Architecture State
  const [activeStage, setActiveStage] = useState(0);
  const [pipelineMode, setPipelineMode] = useState<"stepper" | "flow">("stepper");

  const architectureStages = [
    {
      number: "01",
      title: "POSIX Stream Reading & Input Thread Halt",
      actor: "Operating System Kernel & sys.stdin",
      mechanism: "When input(prompt) is called, Python flushes stdout, halts the current thread, and invokes read() syscall on file descriptor 0 (STDIN_FILENO).",
      byteops: ["write(1, prompt, len)", "read(0, buffer, MAX_BUF)", "blocking wait until '\\n'", "strip trailing '\\r\\n'"],
      details: "The returned value is ALWAYS a pure Python str object. The OS passes raw bytes from the TTY driver, and CPython decodes them using sys.stdin.encoding (typically UTF-8).",
    },
    {
      number: "02",
      title: "f-String Tokenization & AST Node Formation",
      actor: "CPython Compiler (Parser/pegen.c)",
      mechanism: "During compile time, the PEG parser scans f-string literals, isolating string constants and embedded expressions into specialized AST nodes.",
      byteops: ["JoinedStr([", "  Constant('| '),", "  FormattedValue(value=Name('ticker'), conversion=-1, format_spec='<6')", "])"],
      details: "Unlike str.format() which parses formatting strings dynamically at runtime on every iteration, f-strings compile directly into bytecode instructions ahead of execution.",
    },
    {
      number: "03",
      title: "Bytecode Generation (FORMAT_VALUE & BUILD_STRING)",
      actor: "CPython Code Generator (Python/compile.c)",
      mechanism: "Translates AST FormattedValue nodes into dedicated virtual machine opcodes: FORMAT_VALUE with format flags, followed by BUILD_STRING to join fragments.",
      byteops: ["LOAD_FAST ticker", "LOAD_CONST '<6'", "FORMAT_VALUE (FVS_HAVE_SPEC)", "BUILD_STRING (count=5)"],
      details: "FORMAT_VALUE executes directly in C within Python/ceval.c, bypassing high-level Python method lookups and dictionary dispatch overhead.",
    },
    {
      number: "04",
      title: "Terminal Output & Stream Buffer Flushing",
      actor: "CPython C Runtime & sys.stdout",
      mechanism: "print() writes the concatenated string to file descriptor 1 (STDOUT_FILENO). Line buffers are flushed on newline, or immediately if flush=True.",
      byteops: ["PyFile_WriteString(str, stdout)", "if (flush || has_newline) { fflush(stdout); }", "write(1, bytes, count)"],
      details: "When outputting to interactive terminals, stdout is line-buffered. When redirected to a file or piped into another process (e.g. grep), CPython switches to block buffering (4KB-8KB).",
    },
  ];

  // Section 04 - Formatting Comparison Matrix State
  const [matrixView, setMatrixView] = useState<"tabs" | "table">("tabs");
  const [activeMatrixTab, setActiveMatrixTab] = useState(0);

  const matrixComparisons = [
    {
      category: "Formatting Generations: f-strings vs % vs str.format()",
      pythonWay: "f'{user} has ${balance:,.2f}' (Modern, Fast, Readable)",
      otherWay: "'%s has $%.2f' % (user, balance) or '{0} has ${1:,.2f}'.format(user, balance)",
      pitfall: "Using legacy % formatting with single-element tuples or dicts frequently causes TypeError: not enough arguments for format string.",
      verdict: "Use f-strings exclusively for all modern Python 3.6+ code. They evaluate 2x-3x faster and provide immediate readability.",
      cpythonDetail: "f-strings compile directly to FORMAT_VALUE and BUILD_STRING bytecode; str.format() requires runtime parsing and dict lookups.",
    },
    {
      category: "Interactive input() vs High-Throughput sys.stdin",
      pythonWay: "for line in sys.stdin: process(line) (Stream Processing)",
      otherWay: "while True: line = input() (Interactive CLI Prompts)",
      pitfall: "Calling input() in a loop to process gigabyte-sized piped log files adds substantial function call and prompt checking overhead.",
      verdict: "Use input() for interactive user dialogs; iterate directly over sys.stdin for high-volume piped stream processing.",
      cpythonDetail: "sys.stdin uses CPython's io.TextIOWrapper with read-ahead buffer caching, minimizing OS context switches.",
    },
    {
      category: "Line-Buffered stdout vs Real-Time flush=True",
      pythonWay: "print(progress_bar, end='', flush=True)",
      otherWay: "print(progress_bar, end='') (Silently buffered in memory!)",
      pitfall: "Without flush=True, terminal progress bars and countdown spinners freeze and only appear once the long task completes.",
      verdict: "Always pass flush=True when omitting trailing newlines (end='') in real-time CLI status indicators.",
      cpythonDetail: "flush=True calls the C runtime library fflush(stdout), forcing immediate write() syscall to the terminal device.",
    },
    {
      category: "Raw String Input vs Safe Type Casting",
      pythonWay: "val = int(raw.strip()) if raw.strip().isdigit() else 0",
      otherWay: "val = int(input()) (Crashes immediately if user enters empty or non-numeric text)",
      pitfall: "Assuming input() returns numbers. '10' + '20' evaluates to '1020' (string concatenation) instead of 30.",
      verdict: "Always sanitize input with .strip() and validate numeric strings with .isdigit() before casting to int().",
      cpythonDetail: "int() expects ASCII digit characters or an optional leading +/- sign; non-conforming characters immediately raise a ValueError.",
    },
  ];

  // Section 06 - Hands-on Walkthroughs State
  const [expandedTier, setExpandedTier] = useState<number | null>(0);
  const [tierSolutionsVisible, setTierSolutionsVisible] = useState<Record<number, boolean>>({});

  const toggleTierSolution = (idx: number) => {
    setTierSolutionsVisible((prev) => ({ ...prev, [idx]: !prev[idx] }));
  };

  // Section 07 - Anti-Patterns State
  const [activeTrap, setActiveTrap] = useState(0);

  // Section 08 - Real World Filter State
  const [realWorldFilter, setRealWorldFilter] = useState("all");
  const filteredRealWorld =
    realWorldFilter === "all"
      ? realWorld
      : realWorld.filter((rw: any) =>
          (rw.industry || "").toLowerCase().includes(realWorldFilter.toLowerCase())
        );

  // Section 10 - Guided Exercises State
  const [activeExerciseIdx, setActiveExerciseIdx] = useState(0);
  const [showSolutionForExercise, setShowSolutionForExercise] = useState<Record<number, boolean>>({});
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  const handleCopyCode = (text: string, key: string) => {
    void navigator.clipboard.writeText(text);
    setCopiedCode(key);
    setTimeout(() => setCopiedCode(null), 2000);
  };

  // Section 11 - Practice Tasks State
  const [expandedTaskIdx, setExpandedTaskIdx] = useState<number | null>(0);
  const [showTaskSolution, setShowTaskSolution] = useState<Record<number, boolean>>({});

  // Section 13 - Quiz Booster State
  const [activeQuizQuestion, setActiveQuizQuestion] = useState(0);
  const [userQuizAnswers, setUserQuizAnswers] = useState<Record<number, number>>({});
  const [revealedQuizAnswers, setRevealedQuizAnswers] = useState<Record<number, boolean>>({});

  const handleSelectQuizOption = async (qIdx: number, optionIdx: number) => {
    if (revealedQuizAnswers[qIdx]) return;
    if (!(await secrets.reveal(`${boosterPath}.${qIdx}.answer`, `${boosterPath}.${qIdx}.explain`))) return;
    setUserQuizAnswers((prev) => ({ ...prev, [qIdx]: optionIdx }));
    setRevealedQuizAnswers((prev) => ({ ...prev, [qIdx]: true }));
  };

  const activeQuizAnswer = secrets.get<number>(`${boosterPath}.${activeQuizQuestion}.answer`);

  const calculateQuizScore = () => {
    let score = 0;
    additionalQuizzes.forEach((q: any, i: number) => {
      if (userQuizAnswers[i] === secrets.get<number>(`${boosterPath}.${i}.answer`)) score++;
    });
    return score;
  };

  return (
    <div className="space-y-12">
      {/* =========================================================================
          PAGE HEADER: Title, Badges, 3-Stat Metric Cards, & Quick Action Buttons
      ========================================================================= */}
      <header className="space-y-6">
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full border border-primary/30 bg-primary/5 text-primary font-mono text-2xs font-semibold uppercase tracking-wider">
              Module 02 &bull; Lesson 03
            </span>
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full border border-border bg-bg-subtle text-foreground font-mono text-2xs">
              Standard I/O &amp; f-strings
            </span>
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full border border-emerald-500/30 bg-emerald-500/5 text-emerald-600 dark:text-emerald-400 font-mono text-2xs">
              Format Mini-Language
            </span>
          </div>

          <h1 className="text-2xl sm:text-3xl md:text-4xl font-black tracking-tight text-foreground">
            {lesson.title}
          </h1>

          <p className="text-sm sm:text-base text-muted-fg leading-relaxed max-w-3xl">
            {enriched.why_this_matters ||
              "Master Python's standard I/O streams, print buffering controls, input casting guards, and modern f-string format specifiers for high-performance CLI dashboards and financial reports."}
          </p>
        </div>

        {/* 3-Stat Metric Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
          <div className="rounded-2xl border border-border bg-card p-4 flex items-center gap-3.5 shadow-2xs hover:border-border/80 transition-colors">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <Clock size={18} />
            </div>
            <div>
              <div className="text-2xs font-semibold uppercase tracking-wider text-muted-fg">Estimated Time</div>
              <div className="text-sm font-bold text-foreground">
                {enriched.time_estimate_minutes || lesson.minutes || 15} min read
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-border bg-card p-4 flex items-center gap-3.5 shadow-2xs hover:border-border/80 transition-colors">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-500/10 text-amber-500">
              <Layers size={18} />
            </div>
            <div>
              <div className="text-2xs font-semibold uppercase tracking-wider text-muted-fg">Difficulty Level</div>
              <div className="text-sm font-bold text-foreground">Beginner Friendly</div>
            </div>
          </div>

          <div className="rounded-2xl border border-border bg-card p-4 flex items-center gap-3.5 shadow-2xs hover:border-border/80 transition-colors">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-500">
              <ListChecks size={18} />
            </div>
            <div>
              <div className="text-2xs font-semibold uppercase tracking-wider text-muted-fg">Knowledge Check</div>
              <div className="text-sm font-bold text-foreground">{lesson.quizCount} Questions</div>
            </div>
          </div>
        </div>

        {/* Quick Action Navigation Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1 border-b border-border pb-4">
          <div className="flex items-center gap-2">
            <button
              onClick={() => scrollToSection("guided-exercises")}
              className={`inline-flex items-center gap-2 rounded-xl bg-primary px-3.5 py-1.5 text-xs font-semibold text-primary-fg shadow-xs hover:bg-primary/90 transition-all ${focusRing}`}
            >
              <Code size={14} />
              <span>Jump to Practice</span>
            </button>
            <button
              onClick={() => scrollToSection("quiz-booster")}
              className={`inline-flex items-center gap-2 rounded-xl border border-border bg-card px-3.5 py-1.5 text-xs font-semibold text-foreground hover:bg-bg-subtle transition-all ${focusRing}`}
            >
              <HelpCircle size={14} />
              <span>Test Knowledge</span>
            </button>
          </div>
          <div className="flex items-center gap-2 text-2xs text-muted-fg font-mono">
            <span className="inline-block h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
            <span>Interactive Code Runner Active</span>
          </div>
        </div>
      </header>

      {/* =========================================================================
          STICKY SUB-NAV COMPONENT (Standalone outside <header>)
      ========================================================================= */}
      <div className="sticky top-16 z-30 -mx-4 px-4 py-2.5 bg-bg/95 backdrop-blur-md border-y border-border/80 shadow-2xs">
        <div className="relative flex items-center max-w-[960px] mx-auto">
          <button
            onClick={() => handleNavScroll("left")}
            aria-label="Scroll navigation left"
            className="absolute left-0 z-10 hidden sm:flex h-7 w-7 items-center justify-center rounded-lg bg-card/90 border border-border text-foreground shadow-xs hover:bg-bg-subtle transition-colors"
          >
            <ChevronLeft size={14} />
          </button>

          <div
            ref={navContainerRef}
            className="flex items-center gap-1.5 overflow-x-auto scroll-smooth px-1 sm:px-8 py-0.5 text-xs [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden"
          >
            {NAV_ITEMS.map((item) => {
              const isActive = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => scrollToSection(item.id)}
                  className={`shrink-0 px-3 py-1 rounded-lg font-mono text-2xs transition-all ${
                    isActive
                      ? "bg-primary text-primary-fg font-semibold shadow-xs"
                      : "text-muted-fg hover:text-foreground hover:bg-bg-subtle/80"
                  } ${focusRing}`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>

          <button
            onClick={() => handleNavScroll("right")}
            aria-label="Scroll navigation right"
            className="absolute right-0 z-10 hidden sm:flex h-7 w-7 items-center justify-center rounded-lg bg-card/90 border border-border text-foreground shadow-xs hover:bg-bg-subtle transition-colors"
          >
            <ChevronRight size={14} />
          </button>
        </div>
      </div>

      {/* =========================================================================
          SECTION 01: FOUNDATIONS (Narrative Origins, Analogy, Language Contrast, Glossary)
      ========================================================================= */}
      <section id="foundations" className="space-y-6 pt-4">
        <div className="flex items-center gap-2 text-xs font-mono font-semibold text-primary uppercase tracking-wider">
          <Compass size={14} />
          <span>01 / Foundations</span>
        </div>

        <div className="space-y-4">
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
            Standard POSIX I/O Streams &amp; The Evolution of Python Formatting
          </h2>
          <div className="text-sm text-foreground/90 leading-relaxed space-y-3 font-normal">
            <p>
              In Unix and POSIX operating systems, every running process is born with three standard file descriptor streams: <strong>standard input (0 / sys.stdin)</strong>, <strong>standard output (1 / sys.stdout)</strong>, and <strong>standard error (2 / sys.stderr)</strong>. Whether executing a local CLI utility or running a container in Kubernetes, programs communicate across these unified byte conduits.
            </p>
            <p>
              Over its evolution, Python revolutionized string formatting across three distinct eras: legacy C-style <code>%</code> printf formatting, Python 2.6+ <code>str.format()</code>, and finally modern <strong>f-strings (Formatted String Literals, PEP 498)</strong> introduced in Python 3.6. Evaluated at runtime via dedicated C bytecode instructions, f-strings combine extraordinary parsing velocity with an expressive formatting mini-language.
            </p>
          </div>
        </div>

        {/* 3 Architectural Pillars */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5 pt-2">
          <div className="rounded-2xl border border-border bg-card p-4 sm:p-5 space-y-2.5 shadow-xs hover:border-primary/40 transition-all">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-primary flex items-center gap-1.5">
                <Cpu size={14} />
                1. POSIX Stream Buffering
              </span>
              <span className="text-3xs font-mono font-semibold px-2 py-0.5 rounded-full bg-primary/10 text-primary border border-primary/20">
                Operating System
              </span>
            </div>
            <p className="text-xs text-foreground/90 leading-relaxed font-medium">
              Standard output is line-buffered on interactive terminals and block-buffered when redirected to pipes. Passing <code>flush=True</code> forces immediate C <code>fflush()</code>, guaranteeing real-time progress display.
            </p>
          </div>

          <div className="rounded-2xl border border-border bg-card p-4 sm:p-5 space-y-2.5 shadow-xs hover:border-amber-500/40 transition-all">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-amber-600 dark:text-amber-400 flex items-center gap-1.5">
                <Zap size={14} />
                2. PEP 498 Compiler Opcodes
              </span>
              <span className="text-3xs font-mono font-semibold px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-300 border border-amber-500/20">
                Performance
              </span>
            </div>
            <p className="text-xs text-foreground/90 leading-relaxed font-medium">
              f-strings compile into <code>JoinedStr</code> AST nodes and execute via <code>FORMAT_VALUE</code> and <code>BUILD_STRING</code> bytecode instructions in C, eliminating runtime string template parsing overhead.
            </p>
          </div>

          <div className="rounded-2xl border border-border bg-card p-4 sm:p-5 space-y-2.5 shadow-xs hover:border-emerald-500/40 transition-all">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5">
                <CheckCircle2 size={14} />
                3. Input String Invariant
              </span>
              <span className="text-3xs font-mono font-semibold px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-300 border border-emerald-500/20">
                Type Safety
              </span>
            </div>
            <p className="text-xs text-foreground/90 leading-relaxed font-medium">
              <code>input()</code> unconditionally returns a <code>str</code> object. Raw inputs must be stripped and validated before numerical casting to prevent runtime <code>ValueError</code> exceptions or unintended concatenation.
            </p>
          </div>
        </div>

        {/* Real-World Analogy Callout Card */}
        <div className="rounded-2xl border border-amber-500/30 bg-amber-500/5 p-4 sm:p-5 space-y-2">
          <div className="flex items-center gap-2 text-xs font-bold text-amber-600 dark:text-amber-400">
            <Lightbulb size={15} />
            <span>Think of it like this: The Pneumatic Mail Tube System</span>
          </div>
          <p className="text-xs sm:text-sm text-foreground/90 leading-relaxed">
            Think of operating system standard I/O like pneumatic mail tubes in an office tower. <strong>sys.stdin</strong> is the intake tube delivering raw capsules from outside into your office desk. <strong>sys.stdout</strong> is the outbound dispatch tube where outgoing correspondence is gathered in a mail cart; it waits until the cart is full or someone presses the bell (<code>flush=True</code> or a newline <code>\n</code>). Finally, <strong>sys.stderr</strong> is the flashing red fire alarm chute that drops urgent incident warnings straight to the building superintendent with zero buffering delay!
          </p>
        </div>

        {/* Side-by-Side Language Contrast Card */}
        <div className="rounded-2xl border border-border bg-card p-4 sm:p-5 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-bold text-foreground">
              <Globe size={15} className="text-primary" />
              <span>Side-by-Side Contrast: C / Java Scanner vs Python f-Strings &amp; Input</span>
            </div>
            <span className="text-3xs font-mono text-muted-fg uppercase">I/O Safety Architecture</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            <div className="rounded-xl border border-border/70 bg-bg-subtle/50 p-3.5 space-y-2">
              <div className="font-bold text-foreground flex items-center gap-1.5">
                <span className="h-1.5 w-1.5 rounded-full bg-rose-500" />
                <span>C / Java Buffer Management</span>
              </div>
              <p className="text-muted-fg leading-relaxed text-2xs">
                In C, <code>scanf(&quot;%s&quot;, buf)</code> is notoriously vulnerable to stack buffer overflows unless explicit width limits are supplied. In Java, mixing <code>scanner.nextInt()</code> with <code>scanner.nextLine()</code> frequently swallows dangling newline characters, corrupting subsequent input reads.
              </p>
              <div className="rounded-lg bg-card p-2 font-mono text-3xs text-foreground/90 border border-border">
                {`// Java: Dangling newline trap\nint id = scanner.nextInt();\nString name = scanner.nextLine(); // Swallowed empty newline!`}
              </div>
            </div>

            <div className="rounded-xl border border-border/70 bg-bg-subtle/50 p-3.5 space-y-2">
              <div className="font-bold text-foreground flex items-center gap-1.5">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                <span>Python Dynamic Memory &amp; f-Strings</span>
              </div>
              <p className="text-muted-fg leading-relaxed text-2xs">
                Python&apos;s <code>input()</code> dynamically grows heap memory to accommodate any arbitrary line length safely without buffer overflows. Combined with compile-time optimized f-strings, variable interpolation requires zero type-matching format specifiers or pointer allocations.
              </p>
              <pre className="rounded-lg bg-card p-2 font-mono text-3xs text-foreground/90 border border-border overflow-x-auto">
{`# Python: Safe dynamic input and formatting\nraw_id = input("ID: ").strip()\nprint(f"User {user_name:<15} | Balance: " + "$" + f"{balance:,.2f}")`}
              </pre>
            </div>
          </div>

          <div className="pt-2">
            <CodeCard
              code={`# Try modern f-string alignment and formatting\nitem = "Mechanical Keyboard"\nqty = 2\nprice = 149.995\n\n# Alignment, thousands grouping, and fixed precision\nprint(f"{'ITEM':<22}{'QTY':>4} {'PRICE':>10}")\nprint("-" * 38)\nprint(f"{item:<22}{qty:>4} " + "$" + f"{price:>9.2f}")\n\n# Self-documenting debugging specifier\nx, y = 42, 100\nprint(f"{x=}, {y=}, {x*y=:_}")`}
              runnable={true}
            />
          </div>
        </div>

        {/* 4-Card Domain Architecture Glossary Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-1">
          <div className="rounded-xl border border-border/70 bg-card p-3.5 space-y-1.5 shadow-2xs">
            <div className="text-xs font-bold text-foreground">Standard Streams</div>
            <p className="text-2xs text-muted-fg leading-relaxed">
              <code>sys.stdin</code>, <code>sys.stdout</code>, and <code>sys.stderr</code>: POSIX file descriptor pipes connecting processes to terminals and data queues.
            </p>
          </div>
          <div className="rounded-xl border border-border/70 bg-card p-3.5 space-y-1.5 shadow-2xs">
            <div className="text-xs font-bold text-foreground">Format Mini-Language</div>
            <p className="text-2xs text-muted-fg leading-relaxed">
              Specification syntax <code>[[fill]align][sign][#][0][width][grouping][.precision][type]</code> governing text layout in f-strings.
            </p>
          </div>
          <div className="rounded-xl border border-border/70 bg-card p-3.5 space-y-1.5 shadow-2xs">
            <div className="text-xs font-bold text-foreground">FORMAT_VALUE Opcode</div>
            <p className="text-2xs text-muted-fg leading-relaxed">
              CPython bytecode instruction that converts stack objects into formatted strings directly in C, maximizing runtime throughput.
            </p>
          </div>
          <div className="rounded-xl border border-border/70 bg-card p-3.5 space-y-1.5 shadow-2xs">
            <div className="text-xs font-bold text-foreground">Stream Buffer Flush</div>
            <p className="text-2xs text-muted-fg leading-relaxed">
              <code>flush=True</code> forces the C runtime to execute <code>fflush(stdout)</code>, clearing operating system stream buffers immediately.
            </p>
          </div>
        </div>
      </section>

      {/* =========================================================================
          SECTION 02: SYNTAX ANATOMY (Interactive Token Ribbon, Pitfall, Action Chips)
      ========================================================================= */}
      <section id="syntax-anatomy" className="space-y-6 pt-6 border-t border-border">
        <div className="flex items-center gap-2 text-xs font-mono font-semibold text-primary uppercase tracking-wider">
          <Terminal size={14} />
          <span>02 / Syntax Anatomy</span>
        </div>

        <div className="space-y-2">
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
            Dissecting a Production Financial Terminal Table Formatter
          </h2>
          <p className="text-xs sm:text-sm text-muted-fg leading-relaxed">
            Click each constituent token of this high-frequency market streaming print statement to inspect alignment mechanics, formatting opcodes, and terminal buffering.
          </p>
        </div>

        {/* Interactive Expression Ribbon */}
        <div className="rounded-2xl border border-border bg-card p-4 sm:p-6 space-y-5 shadow-xs">
          <div className="flex flex-wrap items-center gap-1.5 p-3 rounded-xl bg-bg-subtle/80 border border-border/80 font-mono text-xs sm:text-sm overflow-x-auto">
            {anatomyTokens.map((token, idx) => {
              const isSelected = selectedTokenIdx === idx;
              return (
                <button
                  key={idx}
                  onClick={() => setSelectedTokenIdx(idx)}
                  className={`px-2.5 py-1.5 rounded-lg transition-all font-mono ${
                    isSelected
                      ? "bg-primary text-primary-fg font-bold shadow-xs scale-105"
                      : "text-foreground hover:bg-card border border-transparent hover:border-border/60"
                  } ${focusRing}`}
                >
                  {token.token}
                </button>
              );
            })}
          </div>

          {/* Selected Token Detail Card */}
          <div className="rounded-xl border border-border/80 bg-card p-4 sm:p-5 space-y-4 shadow-2xs">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/60 pb-3">
              <div>
                <span className="text-2xs font-mono uppercase tracking-wider text-muted-fg">Token {selectedTokenIdx + 1} of 5</span>
                <h3 className="text-base font-bold text-foreground flex items-center gap-2">
                  <span className="font-mono text-primary">{anatomyTokens[selectedTokenIdx].token}</span>
                  <span className="text-xs font-normal text-muted-fg">&bull; {anatomyTokens[selectedTokenIdx].name}</span>
                </h3>
              </div>
              <span className="inline-flex items-center px-2 py-0.5 rounded-full border border-primary/30 bg-primary/5 text-primary font-mono text-3xs font-semibold">
                I/O Specification
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 text-xs">
              <div className="space-y-1.5">
                <span className="text-2xs font-semibold uppercase tracking-wider text-muted-fg">Syntactic Role</span>
                <p className="text-foreground/90 leading-relaxed font-medium">
                  {anatomyTokens[selectedTokenIdx].role}
                </p>
              </div>
              <div className="space-y-1.5">
                <span className="text-2xs font-semibold uppercase tracking-wider text-muted-fg">CPython Under the Hood</span>
                <p className="text-foreground/90 leading-relaxed font-medium">
                  {anatomyTokens[selectedTokenIdx].underTheHood}
                </p>
              </div>
            </div>

            <div className="space-y-1.5 pt-1">
              <span className="text-2xs font-semibold uppercase tracking-wider text-muted-fg">Evaluation Invariant</span>
              <div className="rounded-lg bg-bg-subtle/70 p-2.5 font-mono text-2xs text-foreground/90 border border-border/60">
                {anatomyTokens[selectedTokenIdx].rules}
              </div>
            </div>

            {/* MANDATORY AlertTriangle Common Pitfall Callout Box on Every Token */}
            <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3.5 flex items-start gap-3">
              <AlertTriangle size={16} className="text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
              <div className="space-y-1 text-xs">
                <span className="font-bold text-amber-700 dark:text-amber-300">Common Production Trap</span>
                <p className="text-foreground/90 leading-relaxed">
                  {anatomyTokens[selectedTokenIdx].pitfall}
                </p>
              </div>
            </div>
          </div>

          {/* 5 Summary Action Chips */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 pt-1">
            <div className="rounded-xl border border-border/70 bg-bg-subtle/40 p-2.5 space-y-0.5">
              <div className="text-xs font-bold text-foreground flex items-center gap-1.5">
                <Check size={13} className="text-primary shrink-0" />
                <span>print() Sep &amp; End</span>
              </div>
              <div className="text-2xs text-muted-fg pl-4">Custom delimiters</div>
            </div>
            <div className="rounded-xl border border-border/70 bg-bg-subtle/40 p-2.5 space-y-0.5">
              <div className="text-xs font-bold text-foreground flex items-center gap-1.5">
                <Check size={13} className="text-primary shrink-0" />
                <span>Buffer Flushing</span>
              </div>
              <div className="text-2xs text-muted-fg pl-4">flush=True realtime</div>
            </div>
            <div className="rounded-xl border border-border/70 bg-bg-subtle/40 p-2.5 space-y-0.5">
              <div className="text-xs font-bold text-foreground flex items-center gap-1.5">
                <Check size={13} className="text-primary shrink-0" />
                <span>Alignment &lt; &gt; ^</span>
              </div>
              <div className="text-2xs text-muted-fg pl-4">Monospace columns</div>
            </div>
            <div className="rounded-xl border border-border/70 bg-bg-subtle/40 p-2.5 space-y-0.5">
              <div className="text-xs font-bold text-foreground flex items-center gap-1.5">
                <Check size={13} className="text-primary shrink-0" />
                <span>Precision :.2f</span>
              </div>
              <div className="text-2xs text-muted-fg pl-4">Financial rounding</div>
            </div>
            <div className="rounded-xl border border-border/70 bg-bg-subtle/40 p-2.5 space-y-0.5">
              <div className="text-xs font-bold text-foreground flex items-center gap-1.5">
                <Check size={13} className="text-primary shrink-0" />
                <span>Debug {`{var=}`}</span>
              </div>
              <div className="text-2xs text-muted-fg pl-4">Self-documenting logs</div>
            </div>
          </div>
        </div>
      </section>

      {/* =========================================================================
          SECTION 03: EXECUTION ARCHITECTURE (CPython I/O Pipeline Stepper vs Flow)
      ========================================================================= */}
      <section id="execution-architecture" className="space-y-6 pt-6 border-t border-border">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-mono font-semibold text-primary uppercase tracking-wider">
            <Cpu size={14} />
            <span>03 / I/O Pipeline</span>
          </div>

          <div className="flex items-center gap-1 rounded-xl border border-border bg-card p-1">
            <button
              onClick={() => setPipelineMode("stepper")}
              className={`px-2.5 py-1 rounded-lg text-2xs font-mono transition-all ${
                pipelineMode === "stepper"
                  ? "bg-primary text-primary-fg font-semibold"
                  : "text-muted-fg hover:text-foreground"
              }`}
            >
              Interactive Stepper
            </button>
            <button
              onClick={() => setPipelineMode("flow")}
              className={`px-2.5 py-1 rounded-lg text-2xs font-mono transition-all ${
                pipelineMode === "flow"
                  ? "bg-primary text-primary-fg font-semibold"
                  : "text-muted-fg hover:text-foreground"
              }`}
            >
              Unified Architecture Flow
            </button>
          </div>
        </div>

        <div className="space-y-2">
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
            The CPython Standard Stream &amp; f-String Compilation Lifecycle
          </h2>
          <p className="text-xs sm:text-sm text-muted-fg leading-relaxed">
            Follow an I/O interaction from keyboard keystrokes in sys.stdin through AST node generation to C-level write() syscall dispatch.
          </p>
        </div>

        {pipelineMode === "stepper" ? (
          <div className="rounded-2xl border border-border bg-card p-4 sm:p-6 space-y-6 shadow-xs">
            {/* Step Selector Buttons */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {architectureStages.map((stg, idx) => {
                const isActive = activeStage === idx;
                return (
                  <button
                    key={idx}
                    onClick={() => setActiveStage(idx)}
                    className={`p-3 rounded-xl border text-left transition-all ${
                      isActive
                        ? "border-primary bg-primary/5 text-primary shadow-xs ring-1 ring-primary/30"
                        : "border-border/80 bg-bg-subtle/50 text-foreground hover:bg-card hover:border-border"
                    } ${focusRing}`}
                  >
                    <div className="text-3xs font-mono font-bold uppercase tracking-wider text-muted-fg">
                      Stage {stg.number}
                    </div>
                    <div className="text-xs font-bold truncate mt-0.5">{stg.title.split("&")[0]}</div>
                  </button>
                );
              })}
            </div>

            {/* Active Stage Details */}
            <div className="rounded-xl border border-border/80 bg-bg-subtle/40 p-4 sm:p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/60 pb-3">
                <div className="flex items-center gap-2">
                  <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-primary text-primary-fg font-mono text-xs font-bold">
                    {architectureStages[activeStage].number}
                  </span>
                  <h3 className="text-sm font-bold text-foreground">
                    {architectureStages[activeStage].title}
                  </h3>
                </div>
                <span className="text-2xs font-mono text-muted-fg bg-card px-2.5 py-1 rounded-md border border-border">
                  {architectureStages[activeStage].actor}
                </span>
              </div>

              <div className="space-y-2 text-xs">
                <p className="text-foreground/90 leading-relaxed font-medium">
                  {architectureStages[activeStage].mechanism}
                </p>
                <p className="text-muted-fg leading-relaxed">
                  {architectureStages[activeStage].details}
                </p>
              </div>

              <div className="space-y-1.5 pt-1">
                <div className="text-2xs font-mono uppercase tracking-wider text-muted-fg">Internal Representation / Bytecode Emitted</div>
                <div className="rounded-lg bg-card p-3 font-mono text-2xs space-y-1 border border-border">
                  {architectureStages[activeStage].byteops.map((op, i) => (
                    <div key={i} className="flex items-center gap-2 text-foreground/90">
                      <ArrowRight size={11} className="text-primary shrink-0" />
                      <span>{op}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            {architectureStages.map((stg, idx) => (
              <div key={idx} className="rounded-2xl border border-border bg-card p-4 sm:p-5 space-y-3 shadow-xs">
                <div className="flex items-center justify-between border-b border-border/60 pb-2.5">
                  <div className="flex items-center gap-2">
                    <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-primary/10 text-primary font-mono text-xs font-bold">
                      {stg.number}
                    </span>
                    <h3 className="text-sm font-bold text-foreground">{stg.title}</h3>
                  </div>
                  <span className="text-2xs font-mono text-muted-fg">{stg.actor}</span>
                </div>
                <p className="text-xs text-foreground/90 leading-relaxed">{stg.mechanism}</p>
                <div className="rounded-lg bg-bg-subtle p-2.5 font-mono text-2xs text-muted-fg border border-border">
                  {stg.details}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* =========================================================================
          SECTION 04: ARCHITECTURAL COMPARISON MATRIX (Tabs vs Full Table)
      ========================================================================= */}
      <section id="comparison-matrix" className="space-y-6 pt-6 border-t border-border">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-mono font-semibold text-primary uppercase tracking-wider">
            <Sliders size={14} />
            <span>04 / Formatting Matrix</span>
          </div>

          <div className="flex items-center gap-1 rounded-xl border border-border bg-card p-1">
            <button
              onClick={() => setMatrixView("tabs")}
              className={`px-2.5 py-1 rounded-lg text-2xs font-mono transition-all ${
                matrixView === "tabs"
                  ? "bg-primary text-primary-fg font-semibold"
                  : "text-muted-fg hover:text-foreground"
              }`}
            >
              Interactive Tabs
            </button>
            <button
              onClick={() => setMatrixView("table")}
              className={`px-2.5 py-1 rounded-lg text-2xs font-mono transition-all ${
                matrixView === "table"
                  ? "bg-primary text-primary-fg font-semibold"
                  : "text-muted-fg hover:text-foreground"
              }`}
            >
              Full Reference Table
            </button>
          </div>
        </div>

        <div className="space-y-2">
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
            Formatting Generations &amp; Stream Architecture Trade-offs
          </h2>
          <p className="text-xs sm:text-sm text-muted-fg leading-relaxed">
            Compare performance benchmarks, error liabilities, and stream buffering dynamics across formatting techniques and stream ingestion patterns.
          </p>
        </div>

        {matrixView === "tabs" ? (
          <div className="rounded-2xl border border-border bg-card p-4 sm:p-6 space-y-5 shadow-xs">
            <div className="flex flex-wrap items-center gap-2 border-b border-border/80 pb-3">
              {matrixComparisons.map((item, idx) => (
                <button
                  key={idx}
                  onClick={() => setActiveMatrixTab(idx)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                    activeMatrixTab === idx
                      ? "bg-primary text-primary-fg shadow-xs"
                      : "text-muted-fg hover:text-foreground hover:bg-bg-subtle"
                  } ${focusRing}`}
                >
                  {item.category.split(":")[0]}
                </button>
              ))}
            </div>

            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 text-xs">
                <div className="rounded-xl border border-border/80 bg-bg-subtle/50 p-4 space-y-2">
                  <div className="font-bold text-foreground flex items-center gap-1.5">
                    <CheckCircle2 size={14} className="text-primary" />
                    <span>Modern Recommended Approach</span>
                  </div>
                  <div className="font-mono text-2xs text-primary bg-card p-2 rounded-lg border border-border">
                    {matrixComparisons[activeMatrixTab].pythonWay}
                  </div>
                </div>

                <div className="rounded-xl border border-border/80 bg-bg-subtle/50 p-4 space-y-2">
                  <div className="font-bold text-foreground flex items-center gap-1.5">
                    <Globe size={14} className="text-muted-fg" />
                    <span>Legacy or Alternative Pattern</span>
                  </div>
                  <div className="font-mono text-2xs text-muted-fg bg-card p-2 rounded-lg border border-border">
                    {matrixComparisons[activeMatrixTab].otherWay}
                  </div>
                </div>
              </div>

              <div className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-4 space-y-1.5 text-xs">
                <div className="font-bold text-amber-700 dark:text-amber-300 flex items-center gap-1.5">
                  <AlertTriangle size={14} />
                  <span>Subtle Production Hazard</span>
                </div>
                <p className="text-foreground/90 leading-relaxed">
                  {matrixComparisons[activeMatrixTab].pitfall}
                </p>
              </div>

              <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-4 space-y-1.5 text-xs">
                <div className="font-bold text-emerald-700 dark:text-emerald-300 flex items-center gap-1.5">
                  <Check size={14} />
                  <span>Engineering Best Practice</span>
                </div>
                <p className="text-foreground/90 leading-relaxed">
                  {matrixComparisons[activeMatrixTab].verdict}
                </p>
                <div className="text-2xs font-mono text-muted-fg pt-1">
                  CPython: {matrixComparisons[activeMatrixTab].cpythonDetail}
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="rounded-2xl border border-border bg-card overflow-hidden shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-border bg-bg-subtle font-mono text-2xs text-muted-fg uppercase tracking-wider">
                    <th className="p-3.5">Category</th>
                    <th className="p-3.5">Python Rule</th>
                    <th className="p-3.5">Alternative</th>
                    <th className="p-3.5">Production Trap</th>
                    <th className="p-3.5">Recommended Practice</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60">
                  {matrixComparisons.map((row, idx) => (
                    <tr key={idx} className="hover:bg-bg-subtle/40 transition-colors">
                      <td className="p-3.5 font-bold text-foreground">{row.category}</td>
                      <td className="p-3.5 font-mono text-2xs text-primary">{row.pythonWay}</td>
                      <td className="p-3.5 font-mono text-2xs text-muted-fg">{row.otherWay}</td>
                      <td className="p-3.5 text-amber-600 dark:text-amber-400">{row.pitfall}</td>
                      <td className="p-3.5 text-foreground/90">{row.verdict}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>

      {/* =========================================================================
          SECTION 05: SYNTAX REFERENCE & EXECUTABLE SANDBOX
      ========================================================================= */}
      <section id="syntax-reference" className="space-y-6 pt-6 border-t border-border">
        <div className="flex items-center gap-2 text-xs font-mono font-semibold text-primary uppercase tracking-wider">
          <Code size={14} />
          <span>05 / Syntax Sandbox</span>
        </div>

        <div className="space-y-2">
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
            Complete I/O &amp; Format Specification Sandbox
          </h2>
          <p className="text-xs sm:text-sm text-muted-fg leading-relaxed">
            Run these 14 interactive formatting and print buffer examples in your browser with real-time output.
          </p>
        </div>

        <div className="rounded-2xl border border-border bg-card p-4 sm:p-5 space-y-4 shadow-xs">
          <CodeCard
            code={stripCodeFences(enriched.syntax_reference)}
            runnable={true}
          />
        </div>
      </section>

      {/* =========================================================================
          SECTION 06: HANDS-ON WALKTHROUGHS (3 Progressive Engineering Tiers)
      ========================================================================= */}
      <section id="walkthroughs" className="space-y-6 pt-6 border-t border-border">
        <div className="flex items-center gap-2 text-xs font-mono font-semibold text-primary uppercase tracking-wider">
          <Layers size={14} />
          <span>06 / Hands-on Walkthroughs</span>
        </div>

        <div className="space-y-2">
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
            Progressive Code Walkthroughs: Retail Invoices to Live Telemetry
          </h2>
          <p className="text-xs sm:text-sm text-muted-fg leading-relaxed">
            Follow 3 industry code walkthroughs demonstrating retail invoice table alignment, FX currency clearing ledgers, and live DevOps node monitoring dashboards.
          </p>
        </div>

        <div className="space-y-4">
          {workedExamples.map((ex: any, idx: number) => {
            const isExpanded = expandedTier === idx;
            const isSolutionOpen = tierSolutionsVisible[idx] ?? false;
            const parsed = parseTierHeading(ex.title);

            return (
              <div
                key={idx}
                className="rounded-2xl border border-border bg-card overflow-hidden shadow-xs transition-all hover:border-border/80"
              >
                <button
                  onClick={() => setExpandedTier(isExpanded ? null : idx)}
                  className={`w-full p-4 sm:p-5 flex items-center justify-between gap-4 text-left transition-colors ${
                    isExpanded ? "bg-bg-subtle/60 border-b border-border/80" : "hover:bg-bg-subtle/30"
                  } ${focusRing}`}
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-2xs font-bold uppercase tracking-wider text-primary">
                        Tier 0{idx + 1}
                      </span>
                      <span className="text-3xs font-mono px-2 py-0.5 rounded-full bg-primary/10 text-primary border border-primary/20">
                        {parsed.tier?.label || "Foundation"}
                      </span>
                      <span className="text-3xs font-mono px-2 py-0.5 rounded-full border border-border bg-bg-subtle text-muted-fg">
                        {ex.difficulty || "Engineering"}
                      </span>
                    </div>
                    <h3 className="text-base font-bold text-foreground">
                      {parsed.cleanTitle || ex.title}
                    </h3>
                  </div>
                  <div className="flex items-center gap-2 text-muted-fg">
                    <span className="text-xs font-mono hidden sm:inline">
                      {isExpanded ? "Hide Details" : "View Architecture"}
                    </span>
                    <ChevronRight
                      size={16}
                      className={`transition-transform duration-200 ${isExpanded ? "rotate-90" : ""}`}
                    />
                  </div>
                </button>

                {isExpanded && (
                  <div className="p-4 sm:p-6 space-y-5 bg-card">
                    <div className="space-y-2">
                      <h4 className="text-xs font-mono uppercase tracking-wider text-muted-fg">
                        Problem Scenario &amp; Constraints
                      </h4>
                      <p className="text-xs sm:text-sm text-foreground/90 leading-relaxed font-medium">
                        {ex.problem}
                      </p>
                    </div>

                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-mono uppercase tracking-wider text-muted-fg">
                          Production Implementation
                        </span>
                        <button
                          onClick={() => toggleTierSolution(idx)}
                          className={`inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline ${focusRing}`}
                        >
                          {isSolutionOpen ? <EyeOff size={13} /> : <Eye size={13} />}
                          <span>{isSolutionOpen ? "Hide Solution Walkthrough" : "Reveal Solution Walkthrough"}</span>
                        </button>
                      </div>

                      {isSolutionOpen && (
                        <div className="space-y-4 pt-1">
                          <CodeCard code={stripCodeFences(ex.solution)} runnable={true} />

                          {ex.explanation && (
                            <div className="rounded-xl border border-primary/20 bg-primary/5 p-4 space-y-2">
                              <div className="text-xs font-bold text-primary flex items-center gap-1.5">
                                <Sparkles size={14} />
                                <span>Architectural Analysis</span>
                              </div>
                              <div className="text-xs text-foreground/90 leading-relaxed space-y-2">
                                {renderCodePills(ex.explanation)}
                              </div>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* =========================================================================
          SECTION 07: COMMON ANTI-PATTERNS & PITFALLS (6 Traps)
      ========================================================================= */}
      <section id="anti-patterns" className="space-y-6 pt-6 border-t border-border">
        <div className="flex items-center gap-2 text-xs font-mono font-semibold text-amber-600 dark:text-amber-400 uppercase tracking-wider">
          <Bug size={14} />
          <span>07 / Common Anti-Patterns</span>
        </div>

        <div className="space-y-2">
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
            Six Critical I/O &amp; Formatting Anti-Patterns
          </h2>
          <p className="text-xs sm:text-sm text-muted-fg leading-relaxed">
            Avoid string concatenation bugs, unhandled ValueError crashes, quote collisions in f-strings, and silent terminal buffering delays.
          </p>
        </div>

        <div className="rounded-2xl border border-border bg-card p-4 sm:p-6 space-y-5 shadow-xs">
          {/* Trap Selector Buttons */}
          <div className="flex flex-wrap items-center gap-2 border-b border-border/80 pb-3">
            {pitfalls.map((pit: any, idx: number) => (
              <button
                key={idx}
                onClick={() => setActiveTrap(idx)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                  activeTrap === idx
                    ? "bg-amber-500 text-white font-bold shadow-xs"
                    : "text-muted-fg hover:text-foreground hover:bg-bg-subtle"
                } ${focusRing}`}
              >
                Trap 0{idx + 1}: {pit.name.split(":")[1]?.trim() || pit.name}
              </button>
            ))}
          </div>

          {pitfalls[activeTrap] && (
            <div className="space-y-4">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-amber-600 dark:text-amber-400">
                  {pitfalls[activeTrap].name}
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                <div className="rounded-xl border border-rose-500/30 bg-rose-500/5 p-4 space-y-2">
                  <div className="flex items-center gap-2 text-xs font-bold text-rose-600 dark:text-rose-400">
                    <XCircle size={14} />
                    <span>Buggy Code (What Fails)</span>
                  </div>
                  <pre className="p-3 rounded-lg bg-card font-mono text-2xs text-rose-700 dark:text-rose-300 border border-rose-500/20 overflow-x-auto whitespace-pre-wrap">
                    {pitfalls[activeTrap].buggy_code}
                  </pre>
                  <p className="text-2xs text-muted-fg">
                    <strong>Error Behavior:</strong> {pitfalls[activeTrap].error_behavior}
                  </p>
                </div>

                <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-4 space-y-2">
                  <div className="flex items-center gap-2 text-xs font-bold text-emerald-600 dark:text-emerald-400">
                    <CheckCircle2 size={14} />
                    <span>Clean Fix (Production Standard)</span>
                  </div>
                  <pre className="p-3 rounded-lg bg-card font-mono text-2xs text-emerald-700 dark:text-emerald-300 border border-emerald-500/20 overflow-x-auto whitespace-pre-wrap">
                    {pitfalls[activeTrap].how_to_fix}
                  </pre>
                  <p className="text-2xs text-muted-fg">
                    <strong>Architectural Invariant:</strong> {pitfalls[activeTrap].why_it_happens}
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* =========================================================================
          SECTION 08: REAL-WORLD SYSTEMS (4 Industry Implementations)
      ========================================================================= */}
      <section id="real-world" className="space-y-6 pt-6 border-t border-border">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-mono font-semibold text-primary uppercase tracking-wider">
            <Globe size={14} />
            <span>08 / Real-World Systems</span>
          </div>

          <div className="flex items-center gap-1.5">
            {["all", "fintech", "devops", "machine learning", "healthcare"].map((tab) => (
              <button
                key={tab}
                onClick={() => setRealWorldFilter(tab)}
                className={`px-2.5 py-1 rounded-lg text-2xs font-mono uppercase transition-all ${
                  realWorldFilter === tab
                    ? "bg-primary text-primary-fg font-semibold"
                    : "text-muted-fg hover:text-foreground hover:bg-bg-subtle"
                }`}
              >
                {tab.split(" ")[0]}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
            How Industry Leaders Format High-Volume Telemetry
          </h2>
          <p className="text-xs sm:text-sm text-muted-fg leading-relaxed">
            From automated mobile money transaction receipts to Kubernetes deployment CLI spinners, PyTorch neural network progress monitors, and ICU patient telemetry.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredRealWorld.map((rw: any, idx: number) => (
            <div
              key={idx}
              className="rounded-2xl border border-border bg-card p-4 sm:p-5 space-y-3.5 shadow-xs hover:border-primary/40 transition-all flex flex-col justify-between"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center px-2 py-0.5 rounded-full border border-primary/30 bg-primary/5 text-primary font-mono text-3xs font-semibold">
                    {rw.industry}
                  </span>
                  <span className="text-3xs text-muted-fg font-mono">Production Tested</span>
                </div>
                <h3 className="text-sm font-bold text-foreground">{rw.title}</h3>
                <p className="text-2xs text-muted-fg leading-relaxed">{rw.company_context}</p>
                <div className="pt-1">
                  <CodeCard code={stripCodeFences(rw.code)} runnable={true} />
                </div>
              </div>
              <div className="rounded-lg bg-bg-subtle/80 p-2.5 text-2xs text-foreground/80 border border-border/60">
                <strong>Why it matters:</strong> {rw.explanation}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* =========================================================================
          SECTION 09: INDUSTRY ARCHITECTURE CASE STUDY (Bloomberg L.P.)
      ========================================================================= */}
      {caseStudy && (
        <section id="case-study" className="space-y-6 pt-6 border-t border-border">
          <div className="flex items-center gap-2 text-xs font-mono font-semibold text-primary uppercase tracking-wider">
            <Server size={14} />
            <span>09 / Bloomberg Case Study</span>
          </div>

          <div className="rounded-2xl border border-border bg-card p-5 sm:p-7 space-y-6 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/80 pb-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-mono font-bold text-primary uppercase tracking-wider">
                    Financial Analytics Architecture
                  </span>
                  <span className="inline-flex items-center px-2 py-0.5 rounded-full border border-emerald-500/30 bg-emerald-500/5 text-emerald-600 dark:text-emerald-400 font-mono text-3xs font-semibold">
                    Production Architecture
                  </span>
                </div>
                <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
                  {caseStudy.company}: High-Density Market Terminal Table Formatting
                </h2>
              </div>
              <div className="rounded-xl border border-primary/20 bg-primary/5 px-3 py-1.5 text-right">
                <div className="text-2xs font-mono text-muted-fg uppercase">Scale</div>
                <div className="text-xs font-bold text-primary">{caseStudy.scale}</div>
              </div>
            </div>

            <div className="text-xs sm:text-sm text-foreground/90 leading-relaxed space-y-3 font-normal">
              {caseStudy.how_they_use_it.split("\n\n").map((para: string, i: number) => (
                <p key={i}>{para}</p>
              ))}
            </div>

            {caseStudy.code_pattern && (
              <div className="space-y-2 pt-2">
                <div className="text-xs font-mono uppercase tracking-wider text-muted-fg">
                  Terminal Table Row Formatter Pattern
                </div>
                <CodeCard code={stripCodeFences(caseStudy.code_pattern)} runnable={true} />
              </div>
            )}

            {caseStudy.key_takeaways && (
              <div className="space-y-2 pt-2">
                <div className="text-xs font-mono uppercase tracking-wider text-muted-fg">
                  Key Engineering Principles
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {caseStudy.key_takeaways.map((takeaway: string, i: number) => (
                    <div key={i} className="rounded-xl border border-border/80 bg-bg-subtle/50 p-3 text-xs space-y-1">
                      <div className="flex items-center gap-1.5 font-bold text-foreground">
                        <Check size={13} className="text-primary" />
                        <span>Rule 0{i + 1}</span>
                      </div>
                      <p className="text-2xs text-muted-fg leading-relaxed">{takeaway}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </section>
      )}

      {/* =========================================================================
          SECTION 10: GUIDED CODING LABS (3 Guided Exercises)
      ========================================================================= */}
      <section id="guided-exercises" className="space-y-6 pt-6 border-t border-border">
        <div className="flex items-center gap-2 text-xs font-mono font-semibold text-primary uppercase tracking-wider">
          <Terminal size={14} />
          <span>10 / Guided Labs</span>
        </div>

        <div className="space-y-2">
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
            Guided Formatting Labs &amp; Interactive Debugging
          </h2>
          <p className="text-xs sm:text-sm text-muted-fg leading-relaxed">
            Format itemized restaurant bills, pad bank account numbers with leading zeroes, and construct monospace terminal telemetry lines.
          </p>
        </div>

        <div className="rounded-2xl border border-border bg-card p-4 sm:p-6 space-y-5 shadow-xs">
          <div className="flex flex-wrap items-center gap-2 border-b border-border/80 pb-3">
            {guidedExercises.map((ex: any, idx: number) => (
              <button
                key={idx}
                onClick={() => setActiveExerciseIdx(idx)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                  activeExerciseIdx === idx
                    ? "bg-primary text-primary-fg shadow-xs"
                    : "text-muted-fg hover:text-foreground hover:bg-bg-subtle"
                  } ${focusRing}`}
              >
                Lab 0{idx + 1}: {ex.title}
              </button>
            ))}
          </div>

          {guidedExercises[activeExerciseIdx] && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="inline-flex items-center px-2 py-0.5 rounded-full border border-primary/30 bg-primary/5 text-primary font-mono text-3xs font-semibold">
                      {guidedExercises[activeExerciseIdx].type || "Code Completion"}
                    </span>
                    <span className="text-2xs text-amber-500 font-mono font-semibold">
                      +{guidedExercises[activeExerciseIdx].xp_reward || 5} XP
                    </span>
                  </div>
                  <h3 className="text-base font-bold text-foreground">
                    {guidedExercises[activeExerciseIdx].title}
                  </h3>
                </div>
                <button
                  onClick={() =>
                    handleCopyCode(
                      guidedExercises[activeExerciseIdx].starter_code,
                      `lab-${activeExerciseIdx}`
                    )
                  }
                  className={`inline-flex items-center gap-1.5 rounded-lg border border-border bg-bg-subtle px-3 py-1 text-2xs font-semibold text-foreground hover:bg-card ${focusRing}`}
                >
                  {copiedCode === `lab-${activeExerciseIdx}` ? (
                    <>
                      <Check size={12} className="text-emerald-500" />
                      <span>Copied Starter!</span>
                    </>
                  ) : (
                    <>
                      <Copy size={12} />
                      <span>Copy Starter Code</span>
                    </>
                  )}
                </button>
              </div>

              <div className="rounded-xl border border-border/80 bg-bg-subtle/50 p-4 space-y-2 text-xs">
                <span className="font-bold text-foreground">Instructions:</span>
                <p className="text-foreground/90 leading-relaxed">
                  {guidedExercises[activeExerciseIdx].instructions}
                </p>
              </div>

              <div className="space-y-2">
                <span className="text-xs font-mono uppercase tracking-wider text-muted-fg">
                  Interactive Workspace
                </span>
                <CodeCard
                  code={stripCodeFences(guidedExercises[activeExerciseIdx].starter_code)}
                  runnable={true}
                />
              </div>

              {guidedExercises[activeExerciseIdx].hintCount > 0 && (
                <div className="rounded-xl border border-border/70 bg-card p-4 space-y-2 text-xs">
                  <div className="flex items-center gap-1.5 font-bold text-primary">
                    <Lightbulb size={14} />
                    <span>Hints &amp; Clues</span>
                  </div>
                  <ul className="list-disc list-inside space-y-1 text-2xs text-muted-fg">
                    {(secrets.get<string[]>(`${labsPath}.${activeExerciseIdx}.hints`) ?? []).map((hint: string, hIdx: number) => (
                      <li key={hIdx}>{renderCodePills(hint)}</li>
                    ))}
                  </ul>
                  {!secrets.get<string[]>(`${labsPath}.${activeExerciseIdx}.hints`) && (
                    <button
                      onClick={() => secrets.reveal(`${labsPath}.${activeExerciseIdx}.hints`)}
                      className={`inline-flex items-center gap-1.5 text-xs font-bold text-primary hover:underline ${focusRing}`}
                    >
                      Show {guidedExercises[activeExerciseIdx].hintCount} hints
                    </button>
                  )}
                </div>
              )}

              <RevealNotice message={secrets.noticeFor(labsPath)} />
              {/* Solution Drawer */}
              <div className="space-y-3 pt-2">
                <button
                  onClick={async () => {
                    if (!showSolutionForExercise[activeExerciseIdx] && !(await secrets.reveal(`${labsPath}.${activeExerciseIdx}.solution`))) return;
                    setShowSolutionForExercise((prev) => ({
                      ...prev,
                      [activeExerciseIdx]: !prev[activeExerciseIdx],
                    }));
                  }}
                  className={`inline-flex items-center gap-2 text-xs font-bold text-primary hover:underline ${focusRing}`}
                >
                  {showSolutionForExercise[activeExerciseIdx] ? <EyeOff size={14} /> : <Eye size={14} />}
                  <span>
                    {showSolutionForExercise[activeExerciseIdx]
                      ? "Hide Verified Solution"
                      : "Reveal Verified Solution"}
                  </span>
                </button>

                {showSolutionForExercise[activeExerciseIdx] && (
                  <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-4 space-y-3">
                    <div className="flex items-center gap-2 text-xs font-bold text-emerald-700 dark:text-emerald-300">
                      <CheckCircle2 size={15} />
                      <span>Verified Reference Solution</span>
                    </div>
                    <CodeCard
                      code={stripCodeFences(secrets.get<string>(`${labsPath}.${activeExerciseIdx}.solution`) ?? "")}
                      runnable={true}
                    />
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* =========================================================================
          SECTION 11: OPEN-ENDED PRACTICE TASKS (2 Engineering Challenges)
      ========================================================================= */}
      <section id="practice-tasks" className="space-y-6 pt-6 border-t border-border">
        <div className="flex items-center gap-2 text-xs font-mono font-semibold text-primary uppercase tracking-wider">
          <Sparkles size={14} />
          <span>11 / Open-Ended Practice Tasks</span>
        </div>

        <div className="space-y-2">
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
            Independent Engineering Challenges
          </h2>
          <p className="text-xs sm:text-sm text-muted-fg leading-relaxed">
            Solve warehouse shipping label formatting challenges and environmental climate summary reports without pre-written scaffolding.
          </p>
        </div>

        <RevealNotice message={secrets.noticeFor(tasksPath)} />
        <div className="space-y-4">
          {practiceTasks.map((task: any, idx: number) => {
            const isExpanded = expandedTaskIdx === idx;
            const isSolRevealed = showTaskSolution[idx] ?? false;

            return (
              <div
                key={idx}
                className="rounded-2xl border border-border bg-card overflow-hidden shadow-xs hover:border-border/80 transition-all"
              >
                <button
                  onClick={() => setExpandedTaskIdx(isExpanded ? null : idx)}
                  className={`w-full p-4 sm:p-5 flex items-center justify-between gap-4 text-left transition-colors ${
                    isExpanded ? "bg-bg-subtle/60 border-b border-border/80" : "hover:bg-bg-subtle/30"
                  } ${focusRing}`}
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="inline-flex items-center px-2 py-0.5 rounded-full border border-primary/30 bg-primary/5 text-primary font-mono text-3xs font-semibold">
                        Challenge 0{idx + 1}
                      </span>
                      <span className="text-2xs text-muted-fg font-mono">
                        ~{task.estimated_time_minutes || 15} mins
                      </span>
                    </div>
                    <h3 className="text-sm sm:text-base font-bold text-foreground">
                      {task.title}
                    </h3>
                  </div>
                  <ChevronRight
                    size={16}
                    className={`text-muted-fg transition-transform duration-200 ${isExpanded ? "rotate-90" : ""}`}
                  />
                </button>

                {isExpanded && (
                  <div className="p-4 sm:p-6 space-y-5 bg-card">
                    <p className="text-xs sm:text-sm text-foreground/90 leading-relaxed font-medium">
                      {task.description}
                    </p>

                    <div className="rounded-xl border border-border/70 bg-bg-subtle/50 p-4 space-y-2 text-xs">
                      <span className="font-bold text-foreground">Requirements Checklist:</span>
                      <ul className="space-y-1.5 text-2xs text-muted-fg">
                        {task.requirements.map((req: string, rIdx: number) => (
                          <li key={rIdx} className="flex items-start gap-2">
                            <Check size={12} className="text-primary shrink-0 mt-0.5" />
                            <span>{renderCodePills(req)}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-mono uppercase tracking-wider text-muted-fg">
                          Starter Scaffolding
                        </span>
                        <button
                          onClick={() => handleCopyCode(task.starter_code, `task-${idx}`)}
                          className={`inline-flex items-center gap-1.5 text-2xs font-semibold text-primary hover:underline ${focusRing}`}
                        >
                          {copiedCode === `task-${idx}` ? (
                            <>
                              <Check size={12} className="text-emerald-500" />
                              <span>Copied!</span>
                            </>
                          ) : (
                            <>
                              <Copy size={12} />
                              <span>Copy Starter</span>
                            </>
                          )}
                        </button>
                      </div>
                      <CodeCard code={stripCodeFences(task.starter_code)} runnable={true} />
                    </div>

                    <div className="space-y-3 pt-2">
                      <button
                        onClick={async () => {
                          if (!isSolRevealed && !(await secrets.reveal(`${tasksPath}.${idx}.solution`))) return;
                          setShowTaskSolution((prev) => ({
                            ...prev,
                            [idx]: !prev[idx],
                          }));
                        }}
                        className={`inline-flex items-center gap-2 text-xs font-bold text-primary hover:underline ${focusRing}`}
                      >
                        {isSolRevealed ? <EyeOff size={14} /> : <Eye size={14} />}
                        <span>{isSolRevealed ? "Hide Model Solution" : "Reveal Model Solution"}</span>
                      </button>

                      {isSolRevealed && (
                        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-4 space-y-3">
                          <div className="text-xs font-bold text-emerald-700 dark:text-emerald-300 flex items-center gap-1.5">
                            <CheckCircle2 size={14} />
                            <span>Engineered Model Solution</span>
                          </div>
                          <CodeCard code={stripCodeFences(secrets.get<string>(`${tasksPath}.${idx}.solution`) ?? "")} runnable={true} />
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* =========================================================================
          SECTION 12: KEY TAKEAWAYS & GLOSSARY (Glossary Grid + Format Spec Table)
      ========================================================================= */}
      <section id="takeaways-glossary" className="space-y-6 pt-6 border-t border-border">
        <div className="flex items-center gap-2 text-xs font-mono font-semibold text-primary uppercase tracking-wider">
          <BookOpen size={14} />
          <span>12 / Key Takeaways &amp; Glossary</span>
        </div>

        <div className="space-y-2">
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
            I/O &amp; Format Specification Reference Summary
          </h2>
          <p className="text-xs sm:text-sm text-muted-fg leading-relaxed">
            Consolidate your mastery of input stream casting, f-string width and precision specifiers, and stream buffer flushing invariants.
          </p>
        </div>

        {/* 4-Card Glossary Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          <div className="rounded-2xl border border-border bg-card p-4 space-y-2 shadow-2xs hover:border-primary/40 transition-colors">
            <div className="text-xs font-bold text-primary flex items-center gap-1.5">
              <Cpu size={14} />
              <span>Input Casting</span>
            </div>
            <p className="text-2xs text-muted-fg leading-relaxed">
              <code>input()</code> always returns <code>str</code>. Wrap numeric conversions in <code>int()</code> or <code>float()</code> after sanitizing with <code>.strip()</code>.
            </p>
          </div>

          <div className="rounded-2xl border border-border bg-card p-4 space-y-2 shadow-2xs hover:border-amber-500/40 transition-colors">
            <div className="text-xs font-bold text-amber-600 dark:text-amber-400 flex items-center gap-1.5">
              <Sliders size={14} />
              <span>Fixed Precision</span>
            </div>
            <p className="text-2xs text-muted-fg leading-relaxed">
              <code>:.2f</code> formats floats to 2 decimal places with banker&apos;s rounding; <code>:.1%</code> multiplies ratios by 100 and appends a <code>%</code> sign.
            </p>
          </div>

          <div className="rounded-2xl border border-border bg-card p-4 space-y-2 shadow-2xs hover:border-emerald-500/40 transition-colors">
            <div className="text-xs font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5">
              <Zap size={14} />
              <span>Stream Flush</span>
            </div>
            <p className="text-2xs text-muted-fg leading-relaxed">
              <code>flush=True</code> forces the C runtime to execute <code>fflush(stdout)</code>, clearing operating system stream buffers immediately.
            </p>
          </div>

          <div className="rounded-2xl border border-border bg-card p-4 space-y-2 shadow-2xs hover:border-violet-500/40 transition-colors">
            <div className="text-xs font-bold text-violet-600 dark:text-violet-400 flex items-center gap-1.5">
              <Sparkles size={14} />
              <span>Self-Documenting</span>
            </div>
            <p className="text-2xs text-muted-fg leading-relaxed">
              <code>f&quot;&#123;var=&#125;&quot;</code> expands to <code>var=&lt;value&gt;</code>, streamlining debugging and structured logging without manual label duplication.
            </p>
          </div>
        </div>

        {/* Key Takeaways List */}
        <div className="rounded-2xl border border-border bg-card p-4 sm:p-5 space-y-3 shadow-xs">
          <div className="text-xs font-bold text-foreground">Core Engineering Invariants</div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            {((lessonData as any).key_takeaways || enriched.key_takeaways || []).map(
              (item: string, i: number) => (
                <div key={i} className="flex items-start gap-2.5 text-foreground/90">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary font-mono text-3xs font-bold mt-0.5">
                    {i + 1}
                  </span>
                  <span className="leading-relaxed">{renderCodePills(item)}</span>
                </div>
              )
            )}
          </div>
        </div>

        {/* Quick Format Specification Mini-Language Reference Table */}
        <div className="rounded-2xl border border-border bg-card overflow-hidden shadow-xs">
          <div className="p-3.5 bg-bg-subtle border-b border-border flex items-center justify-between">
            <span className="text-xs font-bold text-foreground">Format Specification Mini-Language Cheat Sheet</span>
            <span className="text-3xs font-mono text-muted-fg">PEP 498 Standard</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-border/80 font-mono text-2xs text-muted-fg bg-bg-subtle/40 uppercase">
                  <th className="p-2.5 sm:p-3">Specifier</th>
                  <th className="p-2.5 sm:p-3">Description</th>
                  <th className="p-2.5 sm:p-3">Example Syntax</th>
                  <th className="p-2.5 sm:p-3">Rendered Output</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60 font-mono text-2xs">
                <tr>
                  <td className="p-2.5 sm:p-3 font-bold text-primary">:&lt;N</td>
                  <td className="p-2.5 sm:p-3 font-sans">Left-align text in field of width N</td>
                  <td className="p-2.5 sm:p-3 text-primary">{`f"{'Python':<10}"`}</td>
                  <td className="p-2.5 sm:p-3 font-sans">&apos;Python    &apos;</td>
                </tr>
                <tr>
                  <td className="p-2.5 sm:p-3 font-bold text-primary">:&gt;N</td>
                  <td className="p-2.5 sm:p-3 font-sans">Right-align text in field of width N</td>
                  <td className="p-2.5 sm:p-3 text-primary">{`f"{'Python':>10}"`}</td>
                  <td className="p-2.5 sm:p-3 font-sans">&apos;    Python&apos;</td>
                </tr>
                <tr>
                  <td className="p-2.5 sm:p-3 font-bold text-primary">:^N</td>
                  <td className="p-2.5 sm:p-3 font-sans">Center text in field of width N</td>
                  <td className="p-2.5 sm:p-3 text-primary">{`f"{'Py':^8}"`}</td>
                  <td className="p-2.5 sm:p-3 font-sans">&apos;   Py   &apos;</td>
                </tr>
                <tr>
                  <td className="p-2.5 sm:p-3 font-bold text-amber-500">:.Nf</td>
                  <td className="p-2.5 sm:p-3 font-sans">Fixed float precision to N decimal places</td>
                  <td className="p-2.5 sm:p-3 text-amber-600 dark:text-amber-400">{`f"{3.14159:.2f}"`}</td>
                  <td className="p-2.5 sm:p-3 font-sans">&apos;3.14&apos;</td>
                </tr>
                <tr>
                  <td className="p-2.5 sm:p-3 font-bold text-emerald-500">:, or :_</td>
                  <td className="p-2.5 sm:p-3 font-sans">Thousands comma or underscore grouping</td>
                  <td className="p-2.5 sm:p-3 text-emerald-600 dark:text-emerald-400">{`f"{1000000:,}"`}</td>
                  <td className="p-2.5 sm:p-3 font-sans">&apos;1,000,000&apos;</td>
                </tr>
                <tr>
                  <td className="p-2.5 sm:p-3 font-bold text-emerald-500">:.N%</td>
                  <td className="p-2.5 sm:p-3 font-sans">Multiply by 100 and display percentage</td>
                  <td className="p-2.5 sm:p-3 text-emerald-600 dark:text-emerald-400">{`f"{0.954:.1%}"`}</td>
                  <td className="p-2.5 sm:p-3 font-sans">&apos;95.4%&apos;</td>
                </tr>
                <tr>
                  <td className="p-2.5 sm:p-3 font-bold">:0Nd</td>
                  <td className="p-2.5 sm:p-3 font-sans">Zero-pad decimal integer to width N</td>
                  <td className="p-2.5 sm:p-3">{`f"{42:05d}"`}</td>
                  <td className="p-2.5 sm:p-3 font-sans">&apos;00042&apos;</td>
                </tr>
                <tr>
                  <td className="p-2.5 sm:p-3 font-bold">{`{var=}`}</td>
                  <td className="p-2.5 sm:p-3 font-sans">Self-documenting debug identifier</td>
                  <td className="p-2.5 sm:p-3">{`f"{x=}"`}</td>
                  <td className="p-2.5 sm:p-3 font-sans">&apos;x=15&apos;</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* =========================================================================
          SECTION 13: KNOWLEDGE ASSESSMENT QUIZ BOOSTER (Stepper Tabs Q1..Q7)
      ========================================================================= */}
      <section id="quiz-booster" className="space-y-6 pt-6 border-t border-border">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-mono font-semibold text-primary uppercase tracking-wider">
            <HelpCircle size={14} />
            <span>13 / Knowledge Assessment Quiz Booster</span>
          </div>

          <div className="flex items-center gap-2">
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full border border-primary/30 bg-primary/5 text-primary font-mono text-3xs font-semibold">
              Score: {calculateQuizScore()} / {additionalQuizzes.length || 7}
            </span>
          </div>
        </div>

        <div className="space-y-2">
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
            Test Your Mastery: Standard Streams &amp; f-String Formatting
          </h2>
          <p className="text-xs sm:text-sm text-muted-fg leading-relaxed">
            Answer these 7 concept questions. Immediate feedback and architectural explanations are provided on selection.
          </p>
        </div>

        <RevealNotice message={secrets.noticeFor(boosterPath)} />
        <div className="rounded-2xl border border-border bg-card p-4 sm:p-6 space-y-6 shadow-xs">
          {/* Question Selector Tabs */}
          <div className="flex flex-wrap items-center gap-1.5 border-b border-border/80 pb-3">
            {additionalQuizzes.map((_: any, qIdx: number) => {
              const isAnswered = revealedQuizAnswers[qIdx];
              const isCorrect = userQuizAnswers[qIdx] === secrets.get<number>(`${boosterPath}.${qIdx}.answer`);
              const isActive = activeQuizQuestion === qIdx;

              return (
                <button
                  key={qIdx}
                  onClick={() => setActiveQuizQuestion(qIdx)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-mono font-bold transition-all ${
                    isActive
                      ? "bg-primary text-primary-fg shadow-xs scale-105"
                      : "text-muted-fg hover:text-foreground hover:bg-bg-subtle"
                  } ${focusRing}`}
                >
                  <span>Q{qIdx + 1}</span>
                  {isAnswered && (
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        isCorrect ? "bg-emerald-400" : "bg-rose-400"
                      }`}
                    />
                  )}
                </button>
              );
            })}
          </div>

          {/* Active Question Content */}
          {additionalQuizzes[activeQuizQuestion] && (
            <div className="space-y-5">
              <div className="space-y-2">
                <div className="flex items-center justify-between text-2xs font-mono text-muted-fg">
                  <span>Question {activeQuizQuestion + 1} of {additionalQuizzes.length}</span>
                  <span className="text-3xs uppercase font-mono px-2 py-0.5 rounded-full border border-border bg-bg-subtle text-muted-fg">
                    {additionalQuizzes[activeQuizQuestion].difficulty || "Concept"}
                  </span>
                </div>
                <h3 className="text-sm sm:text-base font-bold text-foreground leading-snug">
                  {additionalQuizzes[activeQuizQuestion].q}
                </h3>
              </div>

              {/* Options */}
              <div className="space-y-2.5">
                {additionalQuizzes[activeQuizQuestion].options.map((opt: string, optIdx: number) => {
                  const isSelected = userQuizAnswers[activeQuizQuestion] === optIdx;
                  const isRevealed = revealedQuizAnswers[activeQuizQuestion];
                  const isCorrect = activeQuizAnswer === optIdx;

                  let optionStyle =
                    "border-border/80 bg-bg-subtle/50 text-foreground hover:bg-card hover:border-border";
                  if (isRevealed) {
                    if (isCorrect) {
                      optionStyle = "border-emerald-500 bg-emerald-500/10 text-emerald-900 dark:text-emerald-200 font-medium";
                    } else if (isSelected && !isCorrect) {
                      optionStyle = "border-rose-500 bg-rose-500/10 text-rose-900 dark:text-rose-200";
                    }
                  } else if (isSelected) {
                    optionStyle = "border-primary bg-primary/10 text-primary font-semibold";
                  }

                  return (
                    <button
                      key={optIdx}
                      disabled={isRevealed}
                      onClick={() => handleSelectQuizOption(activeQuizQuestion, optIdx)}
                      className={`w-full p-3.5 rounded-xl border text-left text-xs sm:text-sm flex items-start gap-3 transition-all ${optionStyle} ${focusRing}`}
                    >
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md border border-border/80 font-mono text-2xs font-bold mt-0.5">
                        {String.fromCharCode(65 + optIdx)}
                      </span>
                      <span className="leading-relaxed">{renderCodePills(opt)}</span>
                    </button>
                  );
                })}
              </div>

              {/* Explanation Card */}
              {revealedQuizAnswers[activeQuizQuestion] && (
                <div
                  className={`rounded-xl border p-4 space-y-2 text-xs transition-all ${
                    userQuizAnswers[activeQuizQuestion] === activeQuizAnswer
                      ? "border-emerald-500/30 bg-emerald-500/5 text-emerald-950 dark:text-emerald-200"
                      : "border-rose-500/30 bg-rose-500/5 text-rose-950 dark:text-rose-200"
                  }`}
                >
                  <div className="font-bold flex items-center gap-1.5">
                    {userQuizAnswers[activeQuizQuestion] === activeQuizAnswer ? (
                      <>
                        <CheckCircle2 size={15} className="text-emerald-500" />
                        <span>Correct! Well reasoned.</span>
                      </>
                    ) : (
                      <>
                        <XCircle size={15} className="text-rose-500" />
                        <span>Incorrect. Notice the stream mechanism below:</span>
                      </>
                    )}
                  </div>
                  <p className="text-foreground/90 leading-relaxed">
                    {renderCodePills(secrets.get<string>(`${boosterPath}.${activeQuizQuestion}.explain`) ?? "")}
                  </p>
                </div>
              )}
            </div>
          )}
        </div>
      </section>

      {/* =========================================================================
          SECTION 14: STUDY GUIDE & FAQ (Growth Mindset, FAQ, 6 Google Searches, 3 Cards)
      ========================================================================= */}
      <section id="faq-reference" className="space-y-6 pt-6 border-t border-border">
        <div className="flex items-center gap-2 text-xs font-mono font-semibold text-primary uppercase tracking-wider">
          <BookOpen size={14} />
          <span>14 / Study Guide &amp; FAQ</span>
        </div>

        {/* Growth Mindset Callout Banner */}
        <div className="rounded-2xl border border-primary/20 bg-primary/5 p-4 sm:p-5 space-y-2">
          <div className="flex items-center gap-2 text-xs font-bold text-primary">
            <Sparkles size={15} />
            <span>Growth Mindset: Clear Interfaces Start at the Command Line</span>
          </div>
          <p className="text-xs sm:text-sm text-foreground/90 leading-relaxed">
            Every great software engineering system—from git and docker to cloud orchestration CLIs—delivers an impeccable command-line experience. Mastering standard input/output formatting, clean tabular alignment, and robust type casting is the foundational craft of professional backend engineers.
          </p>
        </div>

        <div className="space-y-2">
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
            Frequently Asked Questions
          </h2>
          <p className="text-xs sm:text-sm text-muted-fg leading-relaxed">
            Architectural insights into input type safety, f-string compiler optimization, stream flushing, and curly brace escaping.
          </p>
        </div>

        {/* FAQ 2-Column Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {((lessonData as any).faq || enriched.faq || []).map((item: any, idx: number) => (
            <div
              key={idx}
              className="rounded-2xl border border-border bg-card p-4 sm:p-5 space-y-2.5 shadow-xs"
            >
              <h3 className="text-sm font-bold text-foreground flex items-start gap-2">
                <span className="text-primary font-mono text-xs">Q{idx + 1}.</span>
                <span>{item.question}</span>
              </h3>
              <p className="text-xs text-muted-fg leading-relaxed">
                {renderCodePills(item.answer)}
              </p>
            </div>
          ))}
        </div>

        {/* 6 Curated Google Searches */}
        <div className="rounded-2xl border border-border bg-card p-4 sm:p-5 space-y-3 shadow-xs">
          <div className="flex items-center gap-2 text-xs font-bold text-foreground">
            <Search size={14} className="text-primary" />
            <span>Curated Deep-Dive Queries for Software Engineers</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 text-xs">
            {[
              "Python format specification mini language official documentation",
              "PEP 498 Formatted String Literals f strings internals",
              "CPython sys stdin sys stdout stream buffer flushing",
              "Python f string performance comparison str format printf",
              "Python terminal ANSI alignment monospace fixed width",
              "Python input type casting ValueError exception handling",
            ].map((query, i) => (
              <a
                key={i}
                href={`https://www.google.com/search?q=${encodeURIComponent(query)}`}
                target="_blank"
                rel="noreferrer"
                className="flex items-center justify-between p-2.5 rounded-xl border border-border/70 bg-bg-subtle/50 text-foreground hover:bg-card hover:border-primary/40 transition-colors group"
              >
                <span className="truncate pr-2 text-2xs font-mono">{query}</span>
                <ExternalLink size={12} className="text-muted-fg group-hover:text-primary shrink-0" />
              </a>
            ))}
          </div>
        </div>

        {/* 3 Built-in Reference Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <Link
            href="/reference/builtins/print"
            className="rounded-2xl border border-border bg-card p-4 space-y-1.5 shadow-2xs hover:border-primary/40 transition-colors group"
          >
            <div className="text-xs font-bold text-foreground group-hover:text-primary flex items-center justify-between">
              <span>print()</span>
              <ArrowRight size={13} className="text-muted-fg group-hover:text-primary transition-transform group-hover:translate-x-0.5" />
            </div>
            <p className="text-2xs text-muted-fg leading-relaxed">
              Standard output function with configurable separator, line ending, and stream flush controls.
            </p>
          </Link>

          <Link
            href="/reference/builtins/input"
            className="rounded-2xl border border-border bg-card p-4 space-y-1.5 shadow-2xs hover:border-primary/40 transition-colors group"
          >
            <div className="text-xs font-bold text-foreground group-hover:text-primary flex items-center justify-between">
              <span>input()</span>
              <ArrowRight size={13} className="text-muted-fg group-hover:text-primary transition-transform group-hover:translate-x-0.5" />
            </div>
            <p className="text-2xs text-muted-fg leading-relaxed">
              Captures interactive text lines from standard input with prompt display and newline stripping.
            </p>
          </Link>

          <Link
            href="/reference/builtins/format"
            className="rounded-2xl border border-border bg-card p-4 space-y-1.5 shadow-2xs hover:border-primary/40 transition-colors group"
          >
            <div className="text-xs font-bold text-foreground group-hover:text-primary flex items-center justify-between">
              <span>format()</span>
              <ArrowRight size={13} className="text-muted-fg group-hover:text-primary transition-transform group-hover:translate-x-0.5" />
            </div>
            <p className="text-2xs text-muted-fg leading-relaxed">
              Evaluates arbitrary Python values against the format specification mini-language.
            </p>
          </Link>
        </div>

        {/* Authoritative Documentation Links */}
        <div className="flex flex-wrap items-center gap-3 pt-2 text-xs font-mono">
          <a
            href="https://docs.python.org/3/library/string.html#format-specification-mini-language"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 text-primary hover:underline"
          >
            <span>Python 3 Format Specification Mini-Language Spec</span>
            <ExternalLink size={12} />
          </a>
          <span className="text-muted-fg">&bull;</span>
          <a
            href="https://peps.python.org/pep-0498/"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 text-primary hover:underline"
          >
            <span>PEP 498: Literal String Interpolation (f-strings)</span>
            <ExternalLink size={12} />
          </a>
        </div>
      </section>

      {/* =========================================================================
          READY FOR ACTION CONVERSION BANNER (Bottom conversion cards)
      ========================================================================= */}
      <section className="rounded-3xl border border-primary/20 bg-linear-to-b from-primary/5 via-card to-card p-6 sm:p-8 space-y-6 text-center shadow-xs">
        <div className="max-w-xl mx-auto space-y-2">
          <span className="inline-block p-2 rounded-2xl bg-primary/10 text-primary mb-1">
            <Zap size={22} />
          </span>
          <h2 className="text-xl sm:text-2xl font-black tracking-tight text-foreground">
            Ready to Build Production I/O Dashboards?
          </h2>
          <p className="text-xs sm:text-sm text-muted-fg leading-relaxed">
            Format dining receipts, build zero-padded bank account reporters, and take the lesson quiz to verify your standard I/O mastery.
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-3">
          <button
            onClick={() => scrollToSection("guided-exercises")}
            className={`inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-xs sm:text-sm font-bold text-primary-fg shadow-sm hover:bg-primary/90 transition-all ${focusRing}`}
          >
            <Code size={16} />
            <span>Launch Practice Labs</span>
          </button>
          <button
            onClick={() => scrollToSection("quiz-booster")}
            className={`inline-flex items-center gap-2 rounded-xl border border-border bg-card px-5 py-2.5 text-xs sm:text-sm font-bold text-foreground hover:bg-bg-subtle transition-all ${focusRing}`}
          >
            <HelpCircle size={16} />
            <span>Attempt Quiz Booster</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 text-left max-w-2xl mx-auto">
          <div className="rounded-xl border border-border/70 bg-bg-subtle/40 p-3.5 space-y-1">
            <div className="flex items-center gap-1.5 text-xs font-bold text-foreground">
              <CheckCircle2 size={13} className="text-primary" />
              <span>Pixel-Perfect Tables</span>
            </div>
            <p className="text-xs text-muted-fg">Monospace width and precision alignment ensure clean monospace columns.</p>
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
