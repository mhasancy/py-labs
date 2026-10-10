"use client";

/* eslint-disable @typescript-eslint/no-explicit-any */
import React, { useCallback, useEffect, useRef, useState } from "react";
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
  Lightbulb,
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
  Repeat,
} from "lucide-react";
import { CodeCard } from "@/components/code";
import type { LessonSummary } from "@/lib/assessment-contract";
import lessonData from "../../../../content/lessons/for-loop.json";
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

const NAV_ITEMS = [
  { id: "foundations", label: "01 / Foundations" },
  { id: "syntax-anatomy", label: "02 / Syntax Anatomy" },
  { id: "execution-architecture", label: "03 / Iteration Engine" },
  { id: "comparison-matrix", label: "04 / Looping Matrix" },
  { id: "syntax-reference", label: "05 / Syntax Sandbox" },
  { id: "walkthroughs", label: "06 / Walkthroughs" },
  { id: "anti-patterns", label: "07 / Anti-Patterns" },
  { id: "real-world", label: "08 / Real-World Systems" },
  { id: "case-study", label: "09 / NASA JPL Case Study" },
  { id: "guided-exercises", label: "10 / Guided Labs" },
  { id: "practice-tasks", label: "11 / Practice Tasks" },
  { id: "takeaways-glossary", label: "12 / Key Takeaways" },
  { id: "quiz-booster", label: "13 / Quiz Booster" },
  { id: "faq-reference", label: "14 / Study Guide" },
];

export function ForLoopView({ lesson }: { lesson: LessonSummary }) {
  const enriched = (lessonData as any).enriched_content || {};
  const workedExamples = enriched.worked_examples || [];
  const pitfalls = enriched.common_pitfalls || [];
  const realWorld = (lessonData as any).real_world_examples || enriched.real_world_examples || [];
  const practiceTasks = (lessonData as any).practice_tasks || enriched.practice_tasks || [];
  const caseStudy = enriched.industry_case_study;
  const guidedExercises = enriched.exercises || (lessonData as any).exercises || [];
  const additionalQuizzes = enriched.additional_quiz_questions || [];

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
      token: "for index,",
      name: "Loop Keyword & Primary Index Unpack",
      role: "Keyword initiating definite iteration and binding the outer index variable from enumerate().",
      syntax: "for <variable_or_pattern> in <iterable>:",
      rules: "Binds the target variable in the current local frame namespace. Python for loops do not introduce isolated block scope; loop variables remain accessible after loop exit.",
      underTheHood: "Emits FOR_ITER instruction which pops the next yielded element from the iterator and stores it in fastlocals via STORE_FAST.",
      pitfall: "Accidentally reusing an existing variable name (like 'list' or an active function parameter), silently overwriting it in local scope.",
    },
    {
      token: "(sku, qty)",
      name: "Nested Tuple Destructuring Target",
      role: "Deep unpacking of the nested 2-element tuple yielded by inventory.items().",
      syntax: "(<target_a>, <target_b>)",
      rules: "Parentheses enforce exact arity matching. If the right-hand element does not contain exactly two items, Python raises a ValueError ('not enough values to unpack').",
      underTheHood: "CPython uses UNPACK_SEQUENCE 2 bytecode, pushing inner tuple references onto the evaluation stack and executing two consecutive STORE_FAST ops.",
      pitfall: "Mismatched tuple shape or forgetting parentheses when unpacking composite items like enumerate(dict.items()).",
    },
    {
      token: "in",
      name: "Protocol Membership & Dispatch Gate",
      role: "Syntactic link binding target variables to the source iterable object.",
      syntax: "... in <iterable>:",
      rules: "Evaluates the right-hand expression once at loop initialization. Dispatches to CPython's iter() protocol, invoking the object's tp_iter slot or __iter__() method.",
      underTheHood: "Emits GET_ITER opcode. Replaces the iterable on the stack with a dedicated iterator object that implements __next__().",
      pitfall: "Passing a non-iterable object (such as an integer: 'for x in 100:'), which immediately raises TypeError: 'int' object is not iterable.",
    },
    {
      token: "enumerate(..., start=1)",
      name: "Indexed Sequence Wrapper Generator",
      role: "Built-in generator yielding 2-tuples of (count, element) with 1-based indexing.",
      syntax: "enumerate(iterable, start=0)",
      rules: "Wraps any iterable without reading it all into memory. Computes running counter on-demand in O(1) space. Setting start=1 aligns with human-readable rankings.",
      underTheHood: "Implemented in C (Objects/enumobject.c). Holds an internal C-level Py_ssize_t integer counter and increments it upon each tp_iternext invocation.",
      pitfall: "Using clumsy range(len(items)) anti-pattern or maintaining a manual counter variable (i += 1) that risks off-by-one errors.",
    },
    {
      token: ": (Suite Colon)",
      name: "Lexical Suite Boundary Marker",
      role: "Syntactic colon terminating the loop header and introducing the indented execution block.",
      syntax: ":",
      rules: "Mandatory punctuation. The indented block following it must be consistently indented with 4 spaces. An empty suite must contain 'pass' or '...'.",
      underTheHood: "The Python compiler (compile.c) records the bytecode offset at this colon as the loop test checkpoint for backward jump branches (JUMP_BACKWARD).",
      pitfall: "Omitting the colon (SyntaxError) or mixing tabs and spaces in the loop body (IndentationError).",
    },
  ];

  // Section 03 - Execution Architecture State
  const [activeStage, setActiveStage] = useState(0);
  const [pipelineMode, setPipelineMode] = useState<"stepper" | "flow">("stepper");

  const architectureStages = [
    {
      number: "01",
      title: "Iterable Protocol Probe & GET_ITER Dispatch",
      actor: "CPython Virtual Machine (Python/ceval.c)",
      mechanism: "The loop header evaluates the collection expression once and invokes PyObject_GetIter(iterable), which executes __iter__() or falls back to __getitem__().",
      byteops: ["LOAD_NAME items", "GET_ITER (emits dedicated iterator)", "Pushes iterator pointer to TOS"],
      details: "For lists, CPython creates a specialized listiterobject containing a pointer to the list and an internal C integer index pointer initialized to 0.",
    },
    {
      number: "02",
      title: "FOR_ITER Bytecode & tp_iternext Loop Cycle",
      actor: "CPython Evaluation Loop",
      mechanism: "FOR_ITER inspects the iterator at the top of the stack and dispatches to its C-level tp_iternext function to retrieve the next value without allocating intermediate tuples.",
      byteops: ["FOR_ITER target_offset", "Invokes it->tp_iternext(it)", "Yields next PyObject* reference"],
      details: "In Python 3.11+, specialized FOR_ITER instructions leverage inline caching to bypass redundant C virtual method lookup overhead.",
    },
    {
      number: "03",
      title: "Stack Unpacking & Frame Variable Binding",
      actor: "CPython Frame Evaluator",
      mechanism: "The yielded object is pushed onto the stack. If tuple destructuring is requested, UNPACK_SEQUENCE splits elements and binds them directly into fastlocals array.",
      byteops: ["UNPACK_SEQUENCE 2", "STORE_FAST var_a", "STORE_FAST var_b", "Execute indented loop body"],
      details: "Variable storage uses STORE_FAST, which performs O(1) direct array indexing in the CPython stack frame rather than slow dictionary lookups.",
    },
    {
      number: "04",
      title: "StopIteration Trapping & Frame Resumption",
      actor: "CPython Compiler & PVM",
      mechanism: "When the collection is exhausted, tp_iternext returns NULL with StopIteration. FOR_ITER intercepts this internally, pops the iterator, and jumps forward.",
      byteops: ["StopIteration detected in C", "Stack cleared cleanly", "JUMP_BACKWARD suppressed", "Resume linear execution"],
      details: "No exception overhead bubbles up to user code. If a loop 'else' clause exists and no 'break' was hit, execution jumps directly into the else suite.",
    },
  ];

  // Section 04 - Comparison Matrix State
  const [matrixView, setMatrixView] = useState<"tabs" | "table">("tabs");
  const [activeMatrixTab, setActiveMatrixTab] = useState(0);

  const matrixComparisons = [
    {
      category: "for Loop vs while Loop",
      pythonWay: "for item in collection: (Definite, finite, iterator-driven)",
      otherWay: "while i < len(collection): (Indefinite, condition-driven, manual increment)",
      pitfall: "Forgetting 'i += 1' inside a while loop creates an infinite CPU-pegging loop; for loops terminate deterministically when the collection exhausts.",
      verdict: "Use 'for' loops for traversing known sequences and fixed counts; use 'while' loops only when waiting for dynamic events or polling conditions.",
      cpythonDetail: "for loops emit FOR_ITER bytecode with C-level speed; while loops repeatedly execute comparison opcodes and conditional jumps in Python bytecode.",
    },
    {
      category: "range() Object vs Materialized list(range())",
      pythonWay: "for i in range(1_000_000_000): (48 bytes memory, lazy O(1) arithmetic)",
      otherWay: "for i in list(range(1_000_000_000)): (Allocates ~8 Gigabytes of RAM in heap!)",
      pitfall: "Calling list() on a huge range forces physical allocation of millions of PyObject pointers, triggering OutOfMemory errors and swapping.",
      verdict: "Never wrap range() in list() unless you explicitly require random mutations or in-memory list operations.",
      cpythonDetail: "range is an immutable sequence struct in C holding start, stop, step. Numbers are computed on-demand as (start + step * i).",
    },
    {
      category: "enumerate() vs range(len(items))",
      pythonWay: "for idx, item in enumerate(items, start=1): (Clean, idiomatic direct tuple pairing)",
      otherWay: "for i in range(len(items)):\n    item = items[i] (Clumsy C-style index traversal)",
      pitfall: "range(len(items)) is verbose, prone to typo IndexErrors, and requires redundant list lookup operations on each pass.",
      verdict: "Always use enumerate() whenever you need both the index and the item. Use start=1 for human-facing numbered lists.",
      cpythonDetail: "enumerate wraps an iterator in C (Objects/enumobject.c), incrementing a native Py_ssize_t integer counter alongside each item.",
    },
    {
      category: "zip() vs Parallel Indexing",
      pythonWay: "for name, score in zip(names, scores, strict=True): (Lockstep parallel iterator)",
      otherWay: "for i in range(len(names)):\n    name = names[i]\n    score = scores[i]",
      pitfall: "If parallel lists have mismatched lengths, manual indexing crashes with IndexError; default zip() silently truncates the longer list!",
      verdict: "Use zip(*iterables) for parallel iteration. In Python 3.10+, pass strict=True to prevent silent data loss from asymmetric lengths.",
      cpythonDetail: "zip terminates as soon as any constituent iterator raises StopIteration, unless strict=True triggers length validation.",
    },
  ];

  // Section 05 - Syntax Sandbox State
  const [activeSyntaxTab, setActiveSyntaxTab] = useState("all");
  const [copiedSnippetIdx, setCopiedSnippetIdx] = useState<number | null>(null);

  const syntaxSnippets = [
    {
      category: "Basic Iteration",
      title: "List & Sequence Traversal",
      code: `# 1. Basic list iteration\nframeworks = ["FastAPI", "Django", "Flask"]\nfor framework in frameworks:\n    print(f"Backend: {framework}")`,
      output: "Backend: FastAPI\nBackend: Django\nBackend: Flask",
      notes: "Iterates directly through sequence elements without an integer index pointer.",
    },
    {
      category: "Basic Iteration",
      title: "String Character-by-Character Iteration",
      code: `# 2. String iteration\nfor char in "Python":\n    print(char, end="-")\nprint()`,
      output: "P-y-t-h-o-n-",
      notes: "Strings are iterable sequences of 1-character substring objects.",
    },
    {
      category: "range() Signatures",
      title: "1-Argument range(stop): [0, stop)",
      code: `# 3. 1-arg range(stop): 0 up to stop-1\nfor i in range(4):\n    print(i, end=" ")\nprint()`,
      output: "0 1 2 3 ",
      notes: "Default start is 0, default step is 1. The stop value is strictly exclusive.",
    },
    {
      category: "range() Signatures",
      title: "2-Argument range(start, stop): [start, stop)",
      code: `# 4. 2-arg range(start, stop)\nfor i in range(10, 14):\n    print(i, end=" ")\nprint()`,
      output: "10 11 12 13 ",
      notes: "Begins at start and increments by 1 until stop - 1.",
    },
    {
      category: "range() Signatures",
      title: "3-Argument range(start, stop, step): Custom Stride",
      code: `# 5. 3-arg range with step=5\nfor i in range(0, 15, 5):\n    print(i, end=" ")\nprint()`,
      output: "0 5 10 ",
      notes: "Advances by step (stride). Perfect for chunking and multi-element sampling.",
    },
    {
      category: "range() Signatures",
      title: "Negative Step Countdown",
      code: `# 6. Reverse countdown\nfor i in range(3, 0, -1):\n    print(i, end="...")\nprint("Blastoff!")`,
      output: "3...2...1...Blastoff!",
      notes: "Negative step requires start > stop. Decrements down to stop + 1.",
    },
    {
      category: "Patterns",
      title: "Accumulator Pattern (Sum & Aggregation)",
      code: `# 7. Accumulator pattern\nnumbers = [10, 25, 30, 45]\ntotal = 0\nfor num in numbers:\n    total += num\nprint(f"Sum: {total}")`,
      output: "Sum: 110",
      notes: "Initialize baseline before the loop; accumulate values on each pass.",
    },
    {
      category: "Coordinate Helpers",
      title: "enumerate() with Default 0-Based Index",
      code: `# 8. enumerate 0-based index\nservers = ["web-01", "web-02", "db-01"]\nfor idx, server in enumerate(servers):\n    print(f"[{idx}] {server}")`,
      output: "[0] web-01\n[1] web-02\n[2] db-01",
      notes: "Yields (index, item) 2-tuples without manual counter variables.",
    },
    {
      category: "Coordinate Helpers",
      title: "enumerate() with 1-Based Custom Start",
      code: `# 9. enumerate start=1 offset\nservers = ["web-01", "web-02", "db-01"]\nfor rank, server in enumerate(servers, start=1):\n    print(f"Server #{rank}: {server}")`,
      output: "Server #1: web-01\nServer #2: web-02\nServer #3: db-01",
      notes: "Configures initial index offset to match human-readable rankings.",
    },
    {
      category: "Coordinate Helpers",
      title: "zip() Pairing Parallel Sequences",
      code: `# 10. zip() pairing parallel sequences\nusers = ["Alice", "Bob", "Charlie"]\nroles = ["Admin", "Editor", "Viewer"]\nfor user, role in zip(users, roles):\n    print(f"{user} -> {role}")`,
      output: "Alice -> Admin\nBob -> Editor\nCharlie -> Viewer",
      notes: "Steps through multiple iterables simultaneously, yielding parallel tuples.",
    },
    {
      category: "Coordinate Helpers",
      title: "zip(strict=True) Python 3.10+ Defensive Validation",
      code: `# 11. zip(strict=True)\nids = [101, 102]\nnames = ["Dev", "Ops"]\nfor uid, name in zip(ids, names, strict=True):\n    print(f"ID {uid}: {name}")`,
      output: "ID 101: Dev\nID 102: Ops",
      notes: "Raises ValueError if iterables have unequal lengths, preventing silent truncation.",
    },
    {
      category: "Patterns",
      title: "Dictionary .items() Key-Value Traversal",
      code: `# 12. Dictionary traversal\nconfig = {"host": "localhost", "port": 8080}\nfor key, value in config.items():\n    print(f"{key} = {value}")`,
      output: "host = localhost\nport = 8080",
      notes: "Unpacks key-value pairs directly from dict_items view.",
    },
    {
      category: "Patterns",
      title: "2D Cartesian Coordinate Grid (Nested Loops)",
      code: `# 13. Nested loops (2D grid)\nfor row in range(2):\n    for col in range(2):\n        print(f"({row},{col})", end=" ")\nprint()`,
      output: "(0,0) (0,1) (1,0) (1,1) ",
      notes: "Inner loop runs to completion for every single pass of the outer loop.",
    },
    {
      category: "Patterns",
      title: "Loop else Clause (Normal Completion Branch)",
      code: `# 14. Loop else clause\nfor n in range(3):\n    pass\nelse:\n    print("Loop completed normally without break")`,
      output: "Loop completed normally without break",
      notes: "Executes if the loop terminates naturally without hitting a break statement.",
    },
    {
      category: "Patterns",
      title: "Throwaway Variable (_) for Repetition",
      code: `# 15. Throwaway variable (_)\nfor _ in range(3):\n    print("Ping!", end=" ")\nprint()`,
      output: "Ping! Ping! Ping! ",
      notes: "Standard convention when loop elements themselves are not needed.",
    },
  ];

  const filteredSyntaxSnippets =
    activeSyntaxTab === "all"
      ? syntaxSnippets
      : syntaxSnippets.filter((s) => s.category.toLowerCase().includes(activeSyntaxTab.toLowerCase()));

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

  const handleSelectQuizOption = (qIdx: number, optionIdx: number) => {
    if (revealedQuizAnswers[qIdx]) return;
    setUserQuizAnswers((prev) => ({ ...prev, [qIdx]: optionIdx }));
    setRevealedQuizAnswers((prev) => ({ ...prev, [qIdx]: true }));
  };

  const calculateQuizScore = () => {
    let score = 0;
    additionalQuizzes.forEach((q: any, i: number) => {
      if (userQuizAnswers[i] === q.answer) score++;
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
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full border border-primary-border bg-primary-subtle text-primary-text font-mono text-2xs font-semibold uppercase tracking-wider">
              Module 02 &bull; Lesson 05
            </span>
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full border border-border bg-muted text-foreground font-mono text-2xs">
              Definite Iteration &amp; Loops
            </span>
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full border border-success-border bg-success-subtle text-success-text font-mono text-2xs">
              Iterator Protocol &amp; Sequences
            </span>
          </div>

          <h1 className="text-2xl sm:text-3xl md:text-4xl font-black tracking-tight text-foreground">
            {lesson.title}
          </h1>

          <p className="text-sm sm:text-base text-muted-foreground leading-relaxed max-w-3xl">
            {enriched.why_this_matters ||
              "Master definite iteration using Python's for...in syntax across sequences, understand CPython's Iterator Protocol (GET_ITER and FOR_ITER), leverage 48-byte range() objects, coordinate parallel iteration with zip() and enumerate(), and eliminate off-by-one errors."}
          </p>
        </div>

        {/* 3-Stat Metric Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
          <div className="rounded-2xl border border-border bg-card p-4 flex items-center gap-3.5 shadow-2xs hover:border-border transition-colors">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary-subtle text-primary-text">
              <Clock size={18} />
            </div>
            <div>
              <div className="text-2xs font-semibold uppercase tracking-wider text-muted-foreground">Estimated Time</div>
              <div className="text-sm font-bold text-foreground">
                {enriched.time_estimate_minutes || lesson.minutes || 15} min read
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-border bg-card p-4 flex items-center gap-3.5 shadow-2xs hover:border-border transition-colors">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-warning-subtle text-warning-text">
              <Layers size={18} />
            </div>
            <div>
              <div className="text-2xs font-semibold uppercase tracking-wider text-muted-foreground">Difficulty Level</div>
              <div className="text-sm font-bold text-foreground">Beginner to Intermediate</div>
            </div>
          </div>

          <div className="rounded-2xl border border-border bg-card p-4 flex items-center gap-3.5 shadow-2xs hover:border-border transition-colors">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-success-subtle text-success-text">
              <ListChecks size={18} />
            </div>
            <div>
              <div className="text-2xs font-semibold uppercase tracking-wider text-muted-foreground">Knowledge Check</div>
              <div className="text-sm font-bold text-foreground">{lesson.quizCount} Questions</div>
            </div>
          </div>
        </div>

        {/* Quick Action Navigation Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1 border-b border-border pb-4">
          <div className="flex items-center gap-2">
            <button
              onClick={() => scrollToSection("guided-exercises")}
              className={`inline-flex items-center gap-2 rounded-xl bg-primary px-3.5 py-1.5 text-xs font-semibold text-primary-foreground shadow-xs hover:bg-primary transition-all ${focusRing}`}
            >
              <Code size={14} />
              <span>Jump to Practice</span>
            </button>
            <button
              onClick={() => scrollToSection("quiz-booster")}
              className={`inline-flex items-center gap-2 rounded-xl border border-border bg-card px-3.5 py-1.5 text-xs font-semibold text-foreground hover:bg-muted transition-all ${focusRing}`}
            >
              <HelpCircle size={14} />
              <span>Test Knowledge</span>
            </button>
          </div>
          <div className="flex items-center gap-2 text-2xs text-muted-foreground font-mono">
            <span className="inline-block h-2 w-2 rounded-full bg-success animate-pulse" />
            <span>Interactive Code Runner Active</span>
          </div>
        </div>
      </header>

      {/* =========================================================================
          STICKY SUB-NAV COMPONENT (Standalone outside <header>)
      ========================================================================= */}
      <div className="sticky top-16 z-30 -mx-4 px-4 py-2.5 bg-background backdrop-blur-md border-y border-border shadow-2xs">
        <div className="relative flex items-center max-w-[960px] mx-auto">
          <button
            onClick={() => handleNavScroll("left")}
            aria-label="Scroll navigation left"
            className="absolute left-0 z-10 hidden sm:flex h-7 w-7 items-center justify-center rounded-lg bg-card border border-border text-foreground shadow-xs hover:bg-muted transition-colors"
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
                      ? "bg-primary text-primary-foreground font-semibold shadow-xs"
                      : "text-muted-foreground hover:text-foreground hover:bg-muted"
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
            className="absolute right-0 z-10 hidden sm:flex h-7 w-7 items-center justify-center rounded-lg bg-card border border-border text-foreground shadow-xs hover:bg-muted transition-colors"
          >
            <ChevronRight size={14} />
          </button>
        </div>
      </div>

      {/* =========================================================================
          SECTION 01: FOUNDATIONS & MENTAL MODELS
      ========================================================================= */}
      <section id="foundations" className="scroll-mt-32 space-y-6">
        <div className="flex items-center gap-2 border-b border-border pb-2.5">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary-subtle text-primary-text">
            <BookOpen size={16} />
          </div>
          <div>
            <h2 className="text-lg font-bold tracking-tight text-foreground">01 / Foundations of Definite Iteration</h2>
            <p className="text-xs text-muted-foreground">The Iterator Protocol, 48-byte range() structs, and sequence traversal mechanics.</p>
          </div>
        </div>

        {/* Real-World Mental Model / Analogy */}
        <div className="rounded-2xl border border-primary-border bg-primary-subtle p-5 space-y-3">
          <div className="flex items-center gap-2 text-primary-text font-bold text-sm">
            <Repeat size={16} />
            <span>Mental Model: The Automated Postal Sorting Conveyor Belt</span>
          </div>
          <p className="text-xs sm:text-sm text-foreground leading-relaxed">
            In languages like C or Java, iterating over an array requires acting like an archivist with a clipboard: you manually initialize an index integer counter (`int i = 0`), check the boundary (`i &lt; N`), retrieve the item (`items[i]`), and increment (`i++`). If you make a mistake, you crash off the end with an `IndexError`.
          </p>
          <p className="text-xs sm:text-sm text-foreground leading-relaxed">
            In Python, a <code className="font-mono text-primary-text font-semibold">for</code> loop operates like an automated postal sorting conveyor belt: you don&apos;t count package slots. The belt delivers each parcel directly to your workstation one by one (`for parcel in parcels:`). When the belt is empty, the machinery smoothly powers down without incident.
          </p>
        </div>

        {/* Deep Dive Breakdown Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="rounded-2xl border border-border bg-card p-4 space-y-2">
            <div className="flex items-center gap-2 text-xs font-bold text-foreground">
              <Cpu size={14} className="text-primary-text" />
              <span>1. The Iterator Protocol</span>
            </div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              When Python encounters <code className="font-mono text-foreground font-semibold">for x in seq:</code>, it calls <code className="font-mono text-foreground font-semibold">iter(seq)</code> (<code className="font-mono text-foreground font-semibold">GET_ITER</code>), creating an iterator. It then repeatedly invokes <code className="font-mono text-foreground font-semibold">next()</code> (<code className="font-mono text-foreground font-semibold">FOR_ITER</code>) until the iterator signals completion by raising <code className="font-mono text-foreground font-semibold">StopIteration</code>, which Python catches seamlessly.
            </p>
          </div>

          <div className="rounded-2xl border border-border bg-card p-4 space-y-2">
            <div className="flex items-center gap-2 text-xs font-bold text-foreground">
              <Zap size={14} className="text-warning-text" />
              <span>2. 48-Byte range() Memory</span>
            </div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Unlike Python 2 which allocated entire lists in RAM, Python 3&apos;s <code className="font-mono text-foreground font-semibold">range(1_000_000_000)</code> occupies only <strong>48 bytes</strong> regardless of size! It is an immutable arithmetic sequence type storing only <code className="font-mono text-foreground font-semibold">start</code>, <code className="font-mono text-foreground font-semibold">stop</code>, and <code className="font-mono text-foreground font-semibold">step</code>, computing numbers on-the-fly in $O(1)$ time.
            </p>
          </div>

          <div className="rounded-2xl border border-border bg-card p-4 space-y-2">
            <div className="flex items-center gap-2 text-xs font-bold text-foreground">
              <Layers size={14} className="text-success-text" />
              <span>3. Sequence Coordination</span>
            </div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Use <code className="font-mono text-foreground font-semibold">enumerate(seq, start=1)</code> to track running row positions without manual counters, and <code className="font-mono text-foreground font-semibold">zip(a, b, strict=True)</code> to step through parallel sequences in lockstep with defensive length verification.
            </p>
          </div>
        </div>

        {/* C vs Python Comparative CodeBlock */}
        <div className="space-y-2 pt-2">
          <div className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Comparative Paradigms: C-Style vs Pythonic Iteration</div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="rounded-2xl border border-border bg-card p-4 space-y-3">
              <div className="flex items-center justify-between text-xs font-bold text-danger-text border-b border-border-subtle pb-2">
                <span>Traditional C-Style Index Loop (Unidiomatic)</span>
                <span className="font-mono text-2xs bg-danger-subtle px-2 py-0.5 rounded text-danger-text">Prone to IndexErrors</span>
              </div>
              <CodeCard
                code={`# Clumsy C-style manual indexing in Python\nfruits = ["apple", "banana", "cherry"]\nfor i in range(len(fruits)):\n    fruit = fruits[i]\n    print(f"Item #{i + 1}: {fruit}")`}
               
              />
              <p className="text-xs text-muted-foreground">Requires manual index bounds checking and multiple redundant dictionary/list lookup operations.</p>
            </div>

            <div className="rounded-2xl border border-border bg-card p-4 space-y-3">
              <div className="flex items-center justify-between text-xs font-bold text-success-text border-b border-border-subtle pb-2">
                <span>Idiomatic Pythonic for-in with enumerate()</span>
                <span className="font-mono text-2xs bg-success-subtle px-2 py-0.5 rounded text-success-text">Zero Bounds Bugs</span>
              </div>
              <CodeCard
                code={`# Clean, idiomatic Pythonic iteration\nfruits = ["apple", "banana", "cherry"]\nfor rank, fruit in enumerate(fruits, start=1):\n    print(f"Item #{rank}: {fruit}")`}
               
              />
              <p className="text-xs text-muted-foreground">Directly consumes the iterator protocol in C speed. Impossible to produce an off-by-one boundary fault.</p>
            </div>
          </div>
        </div>
      </section>

      {/* =========================================================================
          SECTION 02: SYNTAX ANATOMY
      ========================================================================= */}
      <section id="syntax-anatomy" className="scroll-mt-32 space-y-6">
        <div className="flex items-center gap-2 border-b border-border pb-2.5">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary-subtle text-primary-text">
            <Sliders size={16} />
          </div>
          <div>
            <h2 className="text-lg font-bold tracking-tight text-foreground">02 / Interactive Syntax Anatomy</h2>
            <p className="text-xs text-muted-foreground">Click each syntactic token to inspect its role, grammar, bytecode, and error pitfalls.</p>
          </div>
        </div>

        {/* Archetype Code Banner */}
        <div className="rounded-2xl border border-border bg-card p-4 sm:p-5 shadow-2xs space-y-4">
          <div className="text-xs font-mono text-muted-foreground uppercase tracking-wider">Target Archetype: Advanced Loop with Nested Tuple Destructuring</div>
          
          <div className="flex flex-wrap items-center gap-2 p-3 bg-muted rounded-xl font-mono text-sm sm:text-base border border-border overflow-x-auto">
            {anatomyTokens.map((t, idx) => {
              const isSelected = selectedTokenIdx === idx;
              return (
                <button
                  key={idx}
                  onClick={() => setSelectedTokenIdx(idx)}
                  className={`px-2.5 py-1 rounded-lg transition-all font-semibold ${
                    isSelected
                      ? "bg-primary text-primary-foreground shadow-xs scale-105"
                      : "text-foreground hover:bg-muted hover:text-primary-text"
                  } ${focusRing}`}
                >
                  {t.token}
                </button>
              );
            })}
          </div>

          {/* Token Details Panel */}
          <div className="rounded-xl border border-primary-border bg-primary-subtle p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-primary-border pb-2">
              <span className="font-mono text-xs font-bold text-primary-text">
                Token: {anatomyTokens[selectedTokenIdx].token}
              </span>
              <span className="text-xs font-bold text-foreground">
                {anatomyTokens[selectedTokenIdx].name}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="space-y-1">
                <span className="font-semibold text-muted-foreground uppercase tracking-wider text-2xs">Semantic Role</span>
                <p className="text-foreground leading-relaxed">{anatomyTokens[selectedTokenIdx].role}</p>
              </div>
              <div className="space-y-1">
                <span className="font-semibold text-muted-foreground uppercase tracking-wider text-2xs">Grammar Syntax</span>
                <p className="font-mono text-primary-text font-semibold">{anatomyTokens[selectedTokenIdx].syntax}</p>
              </div>
              <div className="space-y-1">
                <span className="font-semibold text-muted-foreground uppercase tracking-wider text-2xs">Language Rules</span>
                <p className="text-foreground leading-relaxed">{anatomyTokens[selectedTokenIdx].rules}</p>
              </div>
              <div className="space-y-1">
                <span className="font-semibold text-muted-foreground uppercase tracking-wider text-2xs">Under the Hood (CPython Bytecode)</span>
                <p className="text-foreground leading-relaxed font-mono text-2xs">{anatomyTokens[selectedTokenIdx].underTheHood}</p>
              </div>
            </div>

            <div className="rounded-lg border border-warning-border bg-warning-subtle p-2.5 flex items-start gap-2 text-xs">
              <AlertTriangle size={14} className="text-warning-text shrink-0 mt-0.5" />
              <div>
                <span className="font-bold text-warning-text">Common Pitfall: </span>
                <span className="text-foreground">{anatomyTokens[selectedTokenIdx].pitfall}</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* =========================================================================
          SECTION 03: EXECUTION ARCHITECTURE & PIPELINE
      ========================================================================= */}
      <section id="execution-architecture" className="scroll-mt-32 space-y-6">
        <div className="flex items-center justify-between border-b border-border pb-2.5">
          <div className="flex items-center gap-2">
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary-subtle text-primary-text">
              <Cpu size={16} />
            </div>
            <div>
              <h2 className="text-lg font-bold tracking-tight text-foreground">03 / CPython Iteration Engine &amp; Lifecycle</h2>
              <p className="text-xs text-muted-foreground">The 4-stage internal execution pipeline of Python definite loops.</p>
            </div>
          </div>
          <div className="flex items-center rounded-xl border border-border bg-card p-1 text-2xs font-mono">
            <button
              onClick={() => setPipelineMode("stepper")}
              className={`px-2.5 py-1 rounded-lg transition-colors ${
                pipelineMode === "stepper" ? "bg-primary text-primary-foreground font-semibold" : "text-muted-foreground hover:text-foreground"
              }`}
            >
              Interactive Stepper
            </button>
            <button
              onClick={() => setPipelineMode("flow")}
              className={`px-2.5 py-1 rounded-lg transition-colors ${
                pipelineMode === "flow" ? "bg-primary text-primary-foreground font-semibold" : "text-muted-foreground hover:text-foreground"
              }`}
            >
              Linear Flow
            </button>
          </div>
        </div>

        {pipelineMode === "stepper" ? (
          <div className="space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {architectureStages.map((stage, idx) => {
                const isActive = activeStage === idx;
                return (
                  <button
                    key={idx}
                    onClick={() => setActiveStage(idx)}
                    className={`rounded-xl border p-3 text-left transition-all ${
                      isActive
                        ? "border-primary bg-primary-subtle shadow-xs"
                        : "border-border bg-card hover:bg-muted text-muted-foreground"
                    } ${focusRing}`}
                  >
                    <div className="text-2xs font-mono font-bold text-primary-text">STAGE {stage.number}</div>
                    <div className="text-xs font-bold text-foreground truncate mt-1">{stage.title}</div>
                  </button>
                );
              })}
            </div>

            <div className="rounded-2xl border border-border bg-card p-5 space-y-4 shadow-2xs">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs font-bold text-primary-text">Stage {architectureStages[activeStage].number}:</span>
                  <span className="text-sm font-bold text-foreground">{architectureStages[activeStage].title}</span>
                </div>
                <span className="font-mono text-2xs text-muted-foreground bg-muted px-2 py-0.5 rounded-full border border-border">
                  Actor: {architectureStages[activeStage].actor}
                </span>
              </div>

              <p className="text-xs sm:text-sm text-foreground leading-relaxed">
                {architectureStages[activeStage].mechanism}
              </p>

              <div className="space-y-1.5">
                <div className="text-2xs font-mono uppercase tracking-wider text-muted-foreground">Internal Bytecode Instructions</div>
                <div className="flex flex-wrap gap-2">
                  {architectureStages[activeStage].byteops.map((b, bIdx) => (
                    <span
                      key={bIdx}
                      className="font-mono text-xs px-2.5 py-1 rounded-md bg-muted border border-border text-foreground font-semibold shadow-2xs"
                    >
                      {b}
                    </span>
                  ))}
                </div>
              </div>

              <div className="rounded-xl border border-primary-border bg-primary-subtle p-3 text-xs text-foreground leading-relaxed">
                <span className="font-bold text-primary-text">CPython Optimization: </span>
                {architectureStages[activeStage].details}
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            {architectureStages.map((stage, idx) => (
              <div key={idx} className="rounded-2xl border border-border bg-card p-4 space-y-2">
                <div className="flex items-center justify-between text-xs border-b border-border-subtle pb-1.5">
                  <span className="font-mono font-bold text-primary-text">Stage {stage.number}: {stage.title}</span>
                  <span className="font-mono text-2xs text-muted-foreground">{stage.actor}</span>
                </div>
                <p className="text-xs text-muted-foreground leading-relaxed">{stage.mechanism}</p>
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {stage.byteops.map((b, bIdx) => (
                    <span key={bIdx} className="font-mono text-2xs px-2 py-0.5 rounded bg-muted border border-border text-foreground">
                      {b}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* =========================================================================
          SECTION 04: COMPARISON MATRIX
      ========================================================================= */}
      <section id="comparison-matrix" className="scroll-mt-32 space-y-6">
        <div className="flex items-center justify-between border-b border-border pb-2.5">
          <div className="flex items-center gap-2">
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary-subtle text-primary-text">
              <Layers size={16} />
            </div>
            <div>
              <h2 className="text-lg font-bold tracking-tight text-foreground">04 / Looping Comparison Matrix</h2>
              <p className="text-xs text-muted-foreground">4 crucial architectural decisions when engineering Python loops.</p>
            </div>
          </div>
          <div className="flex items-center rounded-xl border border-border bg-card p-1 text-2xs font-mono">
            <button
              onClick={() => setMatrixView("tabs")}
              className={`px-2.5 py-1 rounded-lg transition-colors ${
                matrixView === "tabs" ? "bg-primary text-primary-foreground font-semibold" : "text-muted-foreground hover:text-foreground"
              }`}
            >
              Card View
            </button>
            <button
              onClick={() => setMatrixView("table")}
              className={`px-2.5 py-1 rounded-lg transition-colors ${
                matrixView === "table" ? "bg-primary text-primary-foreground font-semibold" : "text-muted-foreground hover:text-foreground"
              }`}
            >
              Full Table
            </button>
          </div>
        </div>

        {matrixView === "tabs" ? (
          <div className="space-y-4">
            <div className="flex flex-wrap gap-2">
              {matrixComparisons.map((c, idx) => (
                <button
                  key={idx}
                  onClick={() => setActiveMatrixTab(idx)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all ${
                    activeMatrixTab === idx
                      ? "bg-primary text-primary-foreground shadow-xs"
                      : "bg-card border border-border text-muted-foreground hover:text-foreground hover:bg-muted"
                  } ${focusRing}`}
                >
                  {c.category}
                </button>
              ))}
            </div>

            <div className="rounded-2xl border border-border bg-card p-5 space-y-4 shadow-2xs">
              <div className="text-sm font-bold text-foreground border-b border-border pb-2">
                {matrixComparisons[activeMatrixTab].category}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="rounded-xl border border-success-border bg-success-subtle p-3.5 space-y-1.5">
                  <div className="text-xs font-bold text-success-text">The Idiomatic Pythonic Approach</div>
                  <pre className="font-mono text-xs text-foreground bg-background p-2.5 rounded-lg border border-border overflow-x-auto whitespace-pre-wrap">
                    {matrixComparisons[activeMatrixTab].pythonWay}
                  </pre>
                </div>

                <div className="rounded-xl border border-danger-border bg-danger-subtle p-3.5 space-y-1.5">
                  <div className="text-xs font-bold text-danger-text">The Unidiomatic / Risky Approach</div>
                  <pre className="font-mono text-xs text-foreground bg-background p-2.5 rounded-lg border border-border overflow-x-auto whitespace-pre-wrap">
                    {matrixComparisons[activeMatrixTab].otherWay}
                  </pre>
                </div>
              </div>

              <div className="space-y-2 text-xs">
                <div>
                  <span className="font-bold text-foreground">Pitfall &amp; Risk: </span>
                  <span className="text-muted-foreground">{matrixComparisons[activeMatrixTab].pitfall}</span>
                </div>
                <div>
                  <span className="font-bold text-primary-text">Senior Engineering Verdict: </span>
                  <span className="text-foreground font-medium">{matrixComparisons[activeMatrixTab].verdict}</span>
                </div>
                <div className="rounded-lg bg-muted p-2.5 font-mono text-2xs text-muted-foreground border border-border">
                  <span className="font-bold text-foreground">CPython Internal Note: </span>
                  {matrixComparisons[activeMatrixTab].cpythonDetail}
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="overflow-x-auto rounded-2xl border border-border">
            <table className="w-full text-left text-xs">
              <thead className="bg-muted text-muted-foreground uppercase tracking-wider font-mono border-b border-border">
                <tr>
                  <th className="p-3">Category</th>
                  <th className="p-3">Pythonic Pattern</th>
                  <th className="p-3">Unidiomatic Alternative</th>
                  <th className="p-3">Engineering Verdict</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border bg-card">
                {matrixComparisons.map((c, idx) => (
                  <tr key={idx} className="hover:bg-muted">
                    <td className="p-3 font-bold text-foreground whitespace-nowrap">{c.category}</td>
                    <td className="p-3 font-mono text-success-text whitespace-pre-wrap">{c.pythonWay}</td>
                    <td className="p-3 font-mono text-danger-text whitespace-pre-wrap">{c.otherWay}</td>
                    <td className="p-3 text-muted-foreground leading-relaxed">{c.verdict}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* =========================================================================
          SECTION 05: SYNTAX REFERENCE & CODE SANDBOX
      ========================================================================= */}
      <section id="syntax-reference" className="scroll-mt-32 space-y-6">
        <div className="flex items-center justify-between border-b border-border pb-2.5">
          <div className="flex items-center gap-2">
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary-subtle text-primary-text">
              <Terminal size={16} />
            </div>
            <div>
              <h2 className="text-lg font-bold tracking-tight text-foreground">05 / Syntax Sandbox &amp; Interactive Reference</h2>
              <p className="text-xs text-muted-foreground">Explore 15 battle-tested Python loop syntax variations with instant outputs.</p>
            </div>
          </div>
        </div>

        {/* Filter Pills */}
        <div className="flex flex-wrap gap-1.5">
          {["all", "basic", "range", "coordinate", "patterns"].map((cat) => (
            <button
              key={cat}
              onClick={() => setActiveSyntaxTab(cat)}
              className={`px-3 py-1 rounded-lg text-2xs font-mono font-semibold uppercase tracking-wider transition-all ${
                activeSyntaxTab === cat
                  ? "bg-primary text-primary-foreground shadow-xs"
                  : "bg-card border border-border text-muted-foreground hover:text-foreground hover:bg-muted"
              } ${focusRing}`}
            >
              {cat === "all" ? "All Patterns (15)" : cat}
            </button>
          ))}
        </div>

        {/* Snippets Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredSyntaxSnippets.map((snip, idx) => (
            <div key={idx} className="rounded-2xl border border-border bg-card p-4 space-y-3 shadow-2xs flex flex-col justify-between">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-foreground">{snip.title}</span>
                  <span className="font-mono text-2xs text-muted-foreground bg-muted px-2 py-0.5 rounded border border-border">
                    {snip.category}
                  </span>
                </div>
                <CodeCard code={snip.code} />
              </div>

              <div className="space-y-2 pt-2 border-t border-border-subtle">
                <div className="rounded-lg bg-muted p-2 font-mono text-2xs text-muted-foreground border border-border">
                  <span className="font-bold text-foreground">Output: </span>
                  {snip.output}
                </div>
                <div className="flex items-center justify-between text-2xs text-muted-foreground">
                  <span>{snip.notes}</span>
                  <button
                    onClick={() => {
                      void navigator.clipboard.writeText(snip.code);
                      setCopiedSnippetIdx(idx);
                      setTimeout(() => setCopiedSnippetIdx(null), 2000);
                    }}
                    className="inline-flex items-center gap-1 text-primary-text hover:underline font-mono"
                  >
                    {copiedSnippetIdx === idx ? <Check size={12} /> : <Copy size={12} />}
                    <span>{copiedSnippetIdx === idx ? "Copied" : "Copy"}</span>
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* =========================================================================
          SECTION 06: HANDS-ON WALKTHROUGHS (TIERED)
      ========================================================================= */}
      <section id="walkthroughs" className="scroll-mt-32 space-y-6">
        <div className="flex items-center gap-2 border-b border-border pb-2.5">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary-subtle text-primary-text">
            <Sparkles size={16} />
          </div>
          <div>
            <h2 className="text-lg font-bold tracking-tight text-foreground">06 / Hands-on Tiered Walkthroughs</h2>
            <p className="text-xs text-muted-foreground">Progression from basic aggregation to warehouse audit and 2D matrix convolution.</p>
          </div>
        </div>

        <div className="space-y-4">
          {workedExamples.map((ex: any, idx: number) => {
            const parsed = parseTierHeading(ex.title);
            const isExpanded = expandedTier === idx;
            const showSolution = tierSolutionsVisible[idx];

            return (
              <div key={idx} className="rounded-2xl border border-border bg-card shadow-2xs overflow-hidden transition-all">
                <button
                  onClick={() => setExpandedTier(isExpanded ? null : idx)}
                  className={`w-full p-4 sm:p-5 text-left flex items-center justify-between gap-3 hover:bg-muted transition-colors ${focusRing}`}
                >
                  <div className="flex items-center gap-3">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-primary-subtle text-primary-text font-mono font-bold text-xs">
                      0{idx + 1}
                    </span>
                    <div>
                      <div className="flex items-center gap-2">
                        {parsed.tier ? (
                          <span className="font-mono text-2xs px-2 py-0.5 rounded-full border border-primary-border bg-primary-subtle text-primary-text font-semibold">
                            {parsed.tier.label}
                          </span>
                        ) : null}
                        <span className="font-bold text-foreground text-sm sm:text-base">{parsed.cleanTitle}</span>
                      </div>
                      <p className="text-xs text-muted-foreground mt-0.5">Difficulty: {ex.difficulty}</p>
                    </div>
                  </div>
                  <ChevronRight size={18} className={`text-muted-foreground transition-transform ${isExpanded ? "rotate-90" : ""}`} />
                </button>

                {isExpanded && (
                  <div className="p-4 sm:p-5 pt-0 border-t border-border space-y-4">
                    <div className="rounded-xl bg-muted p-3 text-xs text-foreground leading-relaxed border border-border">
                      <span className="font-bold text-foreground">Problem Challenge: </span>
                      {ex.problem}
                    </div>

                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-foreground">Executable Implementation</span>
                      <button
                        onClick={() => toggleTierSolution(idx)}
                        className={`inline-flex items-center gap-1.5 text-xs font-semibold text-primary-text hover:underline ${focusRing}`}
                      >
                        {showSolution ? <EyeOff size={14} /> : <Eye size={14} />}
                        <span>{showSolution ? "Hide Solution" : "Inspect Solution"}</span>
                      </button>
                    </div>

                    {showSolution && (
                      <div className="space-y-3">
                        <CodeCard code={ex.solution} />

                        {ex.output && (
                          <div className="rounded-xl border border-border bg-muted p-3 space-y-1">
                            <span className="text-2xs font-mono uppercase tracking-wider text-muted-foreground">Terminal Output:</span>
                            <pre className="font-mono text-xs text-foreground whitespace-pre-wrap">{ex.output}</pre>
                          </div>
                        )}

                        <div className="rounded-xl border border-primary-border bg-primary-subtle p-3 text-xs text-foreground leading-relaxed">
                          <span className="font-bold text-primary-text">In-Depth Architecture Note: </span>
                          {ex.explanation}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* =========================================================================
          SECTION 07: ANTI-PATTERNS & PITFALL TRAPS
      ========================================================================= */}
      <section id="anti-patterns" className="scroll-mt-32 space-y-6">
        <div className="flex items-center gap-2 border-b border-border pb-2.5">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-danger-subtle text-danger-text">
            <Bug size={16} />
          </div>
          <div>
            <h2 className="text-lg font-bold tracking-tight text-foreground">07 / Anti-Patterns &amp; Production Pitfalls</h2>
            <p className="text-xs text-muted-foreground">6 common looping traps that lead to memory leaks, silent truncation, and O(N&sup2;) lockups.</p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="space-y-1.5">
            {pitfalls.map((p: any, idx: number) => {
              const parsed = parseTierHeading(p.name);
              const isActive = activeTrap === idx;
              return (
                <button
                  key={idx}
                  onClick={() => setActiveTrap(idx)}
                  className={`w-full p-3 rounded-xl text-left border transition-all text-xs ${
                    isActive
                      ? "border-danger-border bg-danger-subtle font-bold text-foreground shadow-2xs"
                      : "border-border bg-card text-muted-foreground hover:bg-muted hover:text-foreground"
                  } ${focusRing}`}
                >
                  <div className="flex items-center gap-2">
                    <span className="text-2xs font-mono font-bold text-danger-text">TRAP 0{idx + 1}</span>
                  </div>
                  <div className="truncate mt-0.5">{parsed.cleanTitle}</div>
                </button>
              );
            })}
          </div>

          <div className="md:col-span-2 rounded-2xl border border-danger-border bg-card p-5 space-y-4 shadow-2xs">
            <div className="flex items-center justify-between border-b border-border pb-2">
              <span className="font-bold text-foreground text-sm">
                {parseTierHeading(pitfalls[activeTrap].name).cleanTitle}
              </span>
              <span className="text-2xs font-mono px-2 py-0.5 rounded bg-danger-subtle text-danger-text font-semibold">
                High Production Impact
              </span>
            </div>

            <div className="space-y-2">
              <div className="text-2xs font-mono uppercase tracking-wider text-danger-text font-bold">Buggy Code Anti-Pattern</div>
              <CodeCard code={pitfalls[activeTrap].buggy_code} />
            </div>

            <div className="rounded-xl border border-danger-border bg-danger-subtle p-3 space-y-1 text-xs">
              <span className="font-bold text-danger-text">Error Behavior &amp; Symptom: </span>
              <p className="text-foreground">{pitfalls[activeTrap].error_behavior}</p>
            </div>

            <div className="space-y-1 text-xs text-muted-foreground leading-relaxed">
              <span className="font-bold text-foreground">Why It Happens (Root Cause): </span>
              <p>{pitfalls[activeTrap].why_it_happens}</p>
            </div>

            <div className="space-y-2 pt-2 border-t border-border">
              <div className="text-2xs font-mono uppercase tracking-wider text-success-text font-bold">
                The Battle-Hardened Fix
              </div>
              <CodeCard code={pitfalls[activeTrap].how_to_fix} />
            </div>
          </div>
        </div>
      </section>

      {/* =========================================================================
          SECTION 08: REAL-WORLD SYSTEMS
      ========================================================================= */}
      <section id="real-world" className="scroll-mt-32 space-y-6">
        <div className="flex items-center justify-between border-b border-border pb-2.5">
          <div className="flex items-center gap-2">
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary-subtle text-primary-text">
              <Server size={16} />
            </div>
            <div>
              <h2 className="text-lg font-bold tracking-tight text-foreground">08 / Production Real-World Systems</h2>
              <p className="text-xs text-muted-foreground">How media streaming, fleet logistics, cybersecurity, and quantitative finance run loops.</p>
            </div>
          </div>
        </div>

        {/* Filter Bar */}
        <div className="flex flex-wrap gap-2">
          {["all", "Audio", "Logistics", "Cybersecurity", "Finance"].map((ind) => (
            <button
              key={ind}
              onClick={() => setRealWorldFilter(ind)}
              className={`px-3 py-1 rounded-xl text-xs font-semibold transition-all ${
                realWorldFilter === ind
                  ? "bg-primary text-primary-foreground shadow-xs"
                  : "bg-card border border-border text-muted-foreground hover:text-foreground hover:bg-muted"
              } ${focusRing}`}
            >
              {ind === "all" ? "All Industries" : ind}
            </button>
          ))}
        </div>

        {/* Real-World Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredRealWorld.map((rw: any, idx: number) => {
            const parsed = parseTierHeading(rw.title);
            return (
              <div key={idx} className="rounded-2xl border border-border bg-card p-5 space-y-3.5 shadow-2xs flex flex-col justify-between">
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-mono text-2xs px-2 py-0.5 rounded-full border border-primary-border bg-primary-subtle text-primary-text font-semibold">
                      {rw.industry}
                    </span>
                    <span className="text-2xs text-muted-foreground font-mono">Industry Architecture</span>
                  </div>

                  <h3 className="font-bold text-foreground text-sm sm:text-base leading-snug">
                    {parsed.cleanTitle}
                  </h3>

                  <p className="text-xs text-muted-foreground leading-relaxed">
                    {rw.company_context}
                  </p>

                  <CodeCard code={rw.code} />
                </div>

                <div className="space-y-2 pt-2 border-t border-border text-xs">
                  {rw.output && (
                    <div className="rounded-lg bg-muted p-2.5 font-mono text-2xs text-foreground border border-border whitespace-pre-wrap">
                      <span className="font-bold text-muted-foreground block mb-1">Execution Output:</span>
                      {rw.output}
                    </div>
                  )}
                  <p className="text-muted-foreground leading-relaxed">
                    <span className="font-semibold text-foreground">Architecture Rationale: </span>
                    {rw.explanation}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* =========================================================================
          SECTION 09: INDUSTRY CASE STUDY (NASA JPL)
      ========================================================================= */}
      {caseStudy && (
        <section id="case-study" className="scroll-mt-32 space-y-6">
          <div className="flex items-center gap-2 border-b border-border pb-2.5">
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary-subtle text-primary-text">
              <Globe size={16} />
            </div>
            <div>
              <h2 className="text-lg font-bold tracking-tight text-foreground">09 / NASA Jet Propulsion Laboratory (JPL) Case Study</h2>
              <p className="text-xs text-muted-foreground">Ingesting deep space telemetry from the Perseverance Mars Rover across 100+ million miles.</p>
            </div>
          </div>

          <div className="rounded-2xl border border-primary-border bg-card p-5 sm:p-6 space-y-5 shadow-2xs">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
              <div>
                <span className="font-mono text-xs text-primary-text font-bold uppercase tracking-wider">{caseStudy.company}</span>
                <h3 className="text-base sm:text-lg font-black text-foreground">Mars Rover Telemetry Packet Frame Decoder</h3>
              </div>
              <span className="font-mono text-2xs px-3 py-1 rounded-full bg-primary-subtle text-primary-text font-semibold border border-primary-border">
                Scale: {caseStudy.scale}
              </span>
            </div>

            <p className="text-xs sm:text-sm text-foreground leading-relaxed whitespace-pre-wrap">
              {caseStudy.how_they_use_it}
            </p>

            <div className="space-y-2">
              <div className="text-xs font-bold text-foreground">Production Decoding Algorithm:</div>
              <CodeCard code={caseStudy.code_pattern} />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
              {caseStudy.key_takeaways.map((takeaway: string, tIdx: number) => (
                <div key={tIdx} className="rounded-xl border border-border bg-muted p-3 space-y-1">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-foreground">
                    <CheckCircle2 size={13} className="text-primary-text" />
                    <span>Principle 0{tIdx + 1}</span>
                  </div>
                  <p className="text-xs text-muted-foreground leading-relaxed">{takeaway}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* =========================================================================
          SECTION 10: GUIDED EXERCISES & HANDS-ON LABS
      ========================================================================= */}
      <section id="guided-exercises" className="scroll-mt-32 space-y-6">
        <div className="flex items-center gap-2 border-b border-border pb-2.5">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary-subtle text-primary-text">
            <Code size={16} />
          </div>
          <div>
            <h2 className="text-lg font-bold tracking-tight text-foreground">10 / Guided Exercises &amp; Hands-on Labs</h2>
            <p className="text-xs text-muted-foreground">Solve 3 practical coding problems with live tests and interactive code runners.</p>
          </div>
        </div>

        {/* Lab Navigation Tabs */}
        <div className="flex flex-wrap gap-2">
          {guidedExercises.map((lab: any, idx: number) => (
            <button
              key={idx}
              onClick={() => setActiveExerciseIdx(idx)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all ${
                activeExerciseIdx === idx
                  ? "bg-primary text-primary-foreground shadow-xs"
                  : "bg-card border border-border text-muted-foreground hover:text-foreground hover:bg-muted"
              } ${focusRing}`}
            >
              Lab 0{idx + 1}: {lab.title}
            </button>
          ))}
        </div>

        {/* Selected Lab Details */}
        {guidedExercises[activeExerciseIdx] && (
          <div className="rounded-2xl border border-border bg-card p-5 space-y-4 shadow-2xs">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
              <div>
                <span className="font-mono text-2xs text-primary-text font-bold uppercase tracking-wider">
                  Lab 0{activeExerciseIdx + 1} &bull; {guidedExercises[activeExerciseIdx].difficulty}
                </span>
                <h3 className="text-base font-bold text-foreground">
                  {guidedExercises[activeExerciseIdx].title}
                </h3>
              </div>
              <span className="font-mono text-2xs px-2.5 py-1 rounded-full bg-success-subtle text-success-text font-semibold border border-success-border">
                +{guidedExercises[activeExerciseIdx].xp_reward} XP Reward
              </span>
            </div>

            <p className="text-xs sm:text-sm text-foreground leading-relaxed">
              {guidedExercises[activeExerciseIdx].instructions}
            </p>

            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-foreground">Starter Code Canvas:</span>
                <button
                  onClick={() =>
                    handleCopyCode(guidedExercises[activeExerciseIdx].starter_code, `starter-${activeExerciseIdx}`)
                  }
                  className="inline-flex items-center gap-1 text-2xs font-mono text-primary-text hover:underline"
                >
                  {copiedCode === `starter-${activeExerciseIdx}` ? <Check size={12} /> : <Copy size={12} />}
                  <span>{copiedCode === `starter-${activeExerciseIdx}` ? "Copied" : "Copy Starter"}</span>
                </button>
              </div>
              <CodeCard code={guidedExercises[activeExerciseIdx].starter_code} />
            </div>

            {/* Hints Accordion */}
            {guidedExercises[activeExerciseIdx].hints && (
              <div className="rounded-xl border border-warning-border bg-warning-subtle p-3 space-y-1.5 text-xs">
                <div className="flex items-center gap-1.5 font-bold text-warning-text">
                  <Lightbulb size={14} />
                  <span>Strategic Hints</span>
                </div>
                <ul className="list-disc list-inside space-y-1 text-foreground">
                  {guidedExercises[activeExerciseIdx].hints.map((hint: string, hIdx: number) => (
                    <li key={hIdx}>{renderCodePills(hint)}</li>
                  ))}
                </ul>
              </div>
            )}

            {/* Solution Toggle */}
            <div className="space-y-2 pt-2 border-t border-border">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-foreground">Verified Solution</span>
                <button
                  onClick={() =>
                    setShowSolutionForExercise((prev) => ({
                      ...prev,
                      [activeExerciseIdx]: !prev[activeExerciseIdx],
                    }))
                  }
                  className={`inline-flex items-center gap-1.5 text-xs font-semibold text-primary-text hover:underline ${focusRing}`}
                >
                  {showSolutionForExercise[activeExerciseIdx] ? <EyeOff size={14} /> : <Eye size={14} />}
                  <span>{showSolutionForExercise[activeExerciseIdx] ? "Hide Solution" : "Reveal Solution"}</span>
                </button>
              </div>

              {showSolutionForExercise[activeExerciseIdx] && (
                <div className="space-y-3 pt-2">
                  <CodeCard code={guidedExercises[activeExerciseIdx].solution} />
                  {guidedExercises[activeExerciseIdx].expected_output && (
                    <div className="rounded-lg bg-muted p-2.5 font-mono text-2xs text-muted-foreground border border-border">
                      <span className="font-bold text-foreground">Expected Terminal Output: </span>
                      {guidedExercises[activeExerciseIdx].expected_output}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        )}
      </section>

      {/* =========================================================================
          SECTION 11: PRACTICE TASKS & CAPSTONE PROBLEMS
      ========================================================================= */}
      <section id="practice-tasks" className="scroll-mt-32 space-y-6">
        <div className="flex items-center gap-2 border-b border-border pb-2.5">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary-subtle text-primary-text">
            <CheckCircle2 size={16} />
          </div>
          <div>
            <h2 className="text-lg font-bold tracking-tight text-foreground">11 / Practice Tasks &amp; Project Challenges</h2>
            <p className="text-xs text-muted-foreground">Apply accumulator patterns and running balance calculations to complex workflows.</p>
          </div>
        </div>

        <div className="space-y-4">
          {practiceTasks.map((task: any, idx: number) => {
            const isExpanded = expandedTaskIdx === idx;
            const showSolution = showTaskSolution[idx];

            return (
              <div key={idx} className="rounded-2xl border border-border bg-card shadow-2xs overflow-hidden">
                <button
                  onClick={() => setExpandedTaskIdx(isExpanded ? null : idx)}
                  className={`w-full p-4 sm:p-5 text-left flex items-center justify-between gap-3 hover:bg-muted transition-colors ${focusRing}`}
                >
                  <div className="flex items-center gap-3">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-primary-subtle text-primary-text font-mono font-bold text-xs">
                      P{idx + 1}
                    </span>
                    <div>
                      <h3 className="font-bold text-foreground text-sm sm:text-base">{task.title}</h3>
                      <p className="text-xs text-muted-foreground mt-0.5">Estimated Time: {task.estimated_time_minutes || 15} minutes</p>
                    </div>
                  </div>
                  <ChevronRight size={18} className={`text-muted-foreground transition-transform ${isExpanded ? "rotate-90" : ""}`} />
                </button>

                {isExpanded && (
                  <div className="p-4 sm:p-5 pt-0 border-t border-border space-y-4">
                    <p className="text-xs sm:text-sm text-foreground leading-relaxed">{task.description}</p>

                    <div className="space-y-1.5">
                      <span className="text-2xs font-mono uppercase tracking-wider text-muted-foreground font-bold">
                        Implementation Requirements:
                      </span>
                      <ul className="list-disc list-inside space-y-1 text-xs text-foreground">
                        {task.requirements.map((req: string, rIdx: number) => (
                          <li key={rIdx}>{renderCodePills(req)}</li>
                        ))}
                      </ul>
                    </div>

                    <div className="space-y-2">
                      <span className="text-xs font-bold text-foreground">Starter Code Canvas:</span>
                      <CodeCard code={task.starter_code} />
                    </div>

                    <div className="space-y-2 pt-2 border-t border-border">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-foreground">Solution Implementation</span>
                        <button
                          onClick={() =>
                            setShowTaskSolution((prev) => ({
                              ...prev,
                              [idx]: !prev[idx],
                            }))
                          }
                          className={`inline-flex items-center gap-1.5 text-xs font-semibold text-primary-text hover:underline ${focusRing}`}
                        >
                          {showSolution ? <EyeOff size={14} /> : <Eye size={14} />}
                          <span>{showSolution ? "Hide Solution" : "Inspect Solution"}</span>
                        </button>
                      </div>

                      {showSolution && (
                        <div className="space-y-2 pt-2">
                          <CodeCard code={task.solution} />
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
          SECTION 12: KEY TAKEAWAYS & GLOSSARY
      ========================================================================= */}
      <section id="takeaways-glossary" className="scroll-mt-32 space-y-6">
        <div className="flex items-center gap-2 border-b border-border pb-2.5">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary-subtle text-primary-text">
            <Compass size={16} />
          </div>
          <div>
            <h2 className="text-lg font-bold tracking-tight text-foreground">12 / Key Takeaways &amp; Core Glossary</h2>
            <p className="text-xs text-muted-foreground">The fundamental rules and mental models to carry forward into your engineering career.</p>
          </div>
        </div>

        {/* Takeaways List */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {(enriched.key_takeaways || []).map((t: string, idx: number) => (
            <div key={idx} className="rounded-xl border border-border bg-card p-3.5 flex items-start gap-2.5 shadow-2xs">
              <CheckCircle2 size={16} className="text-primary-text shrink-0 mt-0.5" />
              <p className="text-xs text-foreground leading-relaxed">{renderCodePills(t)}</p>
            </div>
          ))}
        </div>

        {/* Technical Glossary */}
        <div className="rounded-2xl border border-border bg-card p-5 space-y-3 shadow-2xs">
          <div className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Essential Technical Glossary</div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div className="space-y-1">
              <span className="font-bold text-foreground font-mono">Iterable</span>
              <p className="text-muted-foreground leading-relaxed">Any Python object capable of returning its members one at a time (implements __iter__() or __getitem__()).</p>
            </div>
            <div className="space-y-1">
              <span className="font-bold text-foreground font-mono">Iterator</span>
              <p className="text-muted-foreground leading-relaxed">A stateful object representing a stream of data. Returns successive items via __next__() and raises StopIteration when empty.</p>
            </div>
            <div className="space-y-1">
              <span className="font-bold text-foreground font-mono">Accumulator Pattern</span>
              <p className="text-muted-foreground leading-relaxed">Initializing an aggregation variable before a loop and updating it on each iteration to compute totals, counts, or extremes.</p>
            </div>
            <div className="space-y-1">
              <span className="font-bold text-foreground font-mono">Cartesian Product</span>
              <p className="text-muted-foreground leading-relaxed">Generating all coordinate pairings (row, col) between two collections using nested loops.</p>
            </div>
          </div>
        </div>
      </section>

      {/* =========================================================================
          SECTION 13: QUIZ BOOSTER
      ========================================================================= */}
      <section id="quiz-booster" className="scroll-mt-32 space-y-6">
        <div className="flex items-center justify-between border-b border-border pb-2.5">
          <div className="flex items-center gap-2">
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary-subtle text-primary-text">
              <HelpCircle size={16} />
            </div>
            <div>
              <h2 className="text-lg font-bold tracking-tight text-foreground">13 / Knowledge Check &amp; Quiz Booster</h2>
              <p className="text-xs text-muted-foreground">7 exam-level questions testing iteration boundaries, range footprints, and zip behavior.</p>
            </div>
          </div>
          <div className="font-mono text-xs text-muted-foreground">
            Score: {calculateQuizScore()} / {additionalQuizzes.length}
          </div>
        </div>

        {additionalQuizzes.length > 0 && (
          <div className="rounded-2xl border border-border bg-card p-5 sm:p-6 space-y-5 shadow-2xs">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
              <span className="font-mono text-xs font-bold text-primary-text">
                Question {activeQuizQuestion + 1} of {additionalQuizzes.length}
              </span>
              <span className="text-2xs font-mono px-2 py-0.5 rounded bg-muted border border-border text-muted-foreground uppercase">
                {additionalQuizzes[activeQuizQuestion].kind || "concept"} &bull; {additionalQuizzes[activeQuizQuestion].difficulty}
              </span>
            </div>

            <div
              className="text-sm font-semibold text-foreground leading-relaxed max-w-none"
              dangerouslySetInnerHTML={{ __html: additionalQuizzes[activeQuizQuestion].q }}
            />

            <div className="space-y-2">
              {additionalQuizzes[activeQuizQuestion].options.map((opt: string, oIdx: number) => {
                const isSelected = userQuizAnswers[activeQuizQuestion] === oIdx;
                const isRevealed = revealedQuizAnswers[activeQuizQuestion];
                const isCorrect = oIdx === additionalQuizzes[activeQuizQuestion].answer;

                let btnStyles = "border-border bg-card text-foreground hover:bg-muted";
                if (isRevealed) {
                  if (isCorrect) {
                    btnStyles = "border-success bg-success-subtle text-success-text font-bold";
                  } else if (isSelected) {
                    btnStyles = "border-danger bg-danger-subtle text-danger-text font-bold";
                  }
                } else if (isSelected) {
                  btnStyles = "border-primary bg-primary-subtle text-primary-text font-bold";
                }

                return (
                  <button
                    key={oIdx}
                    onClick={() => handleSelectQuizOption(activeQuizQuestion, oIdx)}
                    className={`w-full p-3 rounded-xl border text-left text-xs transition-all flex items-center justify-between ${btnStyles} ${focusRing}`}
                  >
                    <span>{opt}</span>
                    {isRevealed && isCorrect && <Check size={16} className="text-success-text shrink-0" />}
                    {isRevealed && isSelected && !isCorrect && <XCircle size={16} className="text-danger-text shrink-0" />}
                  </button>
                );
              })}
            </div>

            {revealedQuizAnswers[activeQuizQuestion] && (
              <div className="rounded-xl border border-primary-border bg-primary-subtle p-3.5 space-y-1 text-xs">
                <span className="font-bold text-primary-text">Explanation: </span>
                <p className="text-foreground leading-relaxed">{additionalQuizzes[activeQuizQuestion].explain}</p>
              </div>
            )}

            <div className="flex items-center justify-between pt-2 border-t border-border">
              <button
                disabled={activeQuizQuestion === 0}
                onClick={() => setActiveQuizQuestion((p) => Math.max(0, p - 1))}
                className={`px-3 py-1.5 rounded-lg border border-border text-xs font-semibold ${
                  activeQuizQuestion === 0
                    ? "opacity-40 cursor-not-allowed text-muted-foreground"
                    : "text-foreground hover:bg-muted"
                } ${focusRing}`}
              >
                Previous
              </button>
              <button
                disabled={activeQuizQuestion === additionalQuizzes.length - 1}
                onClick={() => setActiveQuizQuestion((p) => Math.min(additionalQuizzes.length - 1, p + 1))}
                className={`px-3 py-1.5 rounded-lg bg-primary text-primary-foreground text-xs font-semibold ${
                  activeQuizQuestion === additionalQuizzes.length - 1
                    ? "opacity-40 cursor-not-allowed"
                    : "hover:bg-primary"
                } ${focusRing}`}
              >
                Next Question
              </button>
            </div>
          </div>
        )}
      </section>

      {/* =========================================================================
          SECTION 14: STUDY GUIDE, FAQS & REFERENCE
      ========================================================================= */}
      <section id="faq-reference" className="scroll-mt-32 space-y-6">
        <div className="flex items-center gap-2 border-b border-border pb-2.5">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary-subtle text-primary-text">
            <BookOpen size={16} />
          </div>
          <div>
            <h2 className="text-lg font-bold tracking-tight text-foreground">14 / Study Guide &amp; Official References</h2>
            <p className="text-xs text-muted-foreground">Search queries, reference quick cards, and frequently asked developer questions.</p>
          </div>
        </div>

        {/* 6 Curated Google Searches */}
        <div className="space-y-2">
          <div className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Targeted Search Queries for Mastery</div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {[
              { query: "python iterator protocol GET_ITER FOR_ITER ceval.c", intent: "Bytecode Architecture" },
              { query: "python range memory 48 bytes c struct start stop step", intent: "Memory Profiling" },
              { query: "python zip strict=True PEP 618 length mismatch", intent: "Defensive Coding" },
              { query: "python enumerate start=1 index tuple unpacking", intent: "Idiomatic Patterns" },
              { query: "python modify list during iteration silent bug", intent: "Debugging Pitfalls" },
              { query: "python loop else clause break search algorithm", intent: "Control Flow Mechanics" },
            ].map((s, idx) => (
              <a
                key={idx}
                href={`https://www.google.com/search?q=${encodeURIComponent(s.query)}`}
                target="_blank"
                rel="noreferrer"
                className={`rounded-xl border border-border bg-card p-3 flex items-center justify-between gap-2 hover:border-primary-border hover:bg-muted transition-all ${focusRing}`}
              >
                <div className="space-y-0.5">
                  <div className="font-mono text-xs font-semibold text-foreground">{s.query}</div>
                  <div className="text-2xs text-muted-foreground">{s.intent}</div>
                </div>
                <Search size={14} className="text-muted-foreground shrink-0" />
              </a>
            ))}
          </div>
        </div>

        {/* 3 Developer Reference Quick Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
          <div className="rounded-xl border border-border bg-card p-3.5 space-y-1.5 shadow-2xs">
            <div className="flex items-center justify-between text-xs font-bold text-foreground">
              <span>range()</span>
              <span className="font-mono text-2xs text-primary-text">Built-in</span>
            </div>
            <p className="text-2xs text-muted-foreground leading-relaxed">
              range(stop), range(start, stop), range(start, stop, step). 48-byte immutable arithmetic sequence. Exclusive stop.
            </p>
          </div>

          <div className="rounded-xl border border-border bg-card p-3.5 space-y-1.5 shadow-2xs">
            <div className="flex items-center justify-between text-xs font-bold text-foreground">
              <span>enumerate()</span>
              <span className="font-mono text-2xs text-primary-text">Built-in</span>
            </div>
            <p className="text-2xs text-muted-foreground leading-relaxed">
              enumerate(iterable, start=0). Wraps iterators into (index, item) 2-tuples at native C-level speed.
            </p>
          </div>

          <div className="rounded-xl border border-border bg-card p-3.5 space-y-1.5 shadow-2xs">
            <div className="flex items-center justify-between text-xs font-bold text-foreground">
              <span>zip()</span>
              <span className="font-mono text-2xs text-primary-text">Built-in</span>
            </div>
            <p className="text-2xs text-muted-foreground leading-relaxed">
              zip(*iterables, strict=False). Traverses parallel iterables in lockstep. In Python 3.10+, strict=True verifies matching lengths.
            </p>
          </div>
        </div>

        {/* FAQ Accordion */}
        <div className="space-y-2 pt-2">
          <div className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Frequently Asked Questions</div>
          <div className="space-y-2">
            {(enriched.faq || []).map((faqItem: any, idx: number) => (
              <div key={idx} className="rounded-xl border border-border bg-card p-4 space-y-1.5 shadow-2xs">
                <div className="font-bold text-foreground text-xs sm:text-sm flex items-start gap-2">
                  <span className="text-primary-text font-mono text-xs">Q:</span>
                  <span>{faqItem.question}</span>
                </div>
                <p className="text-xs text-muted-foreground leading-relaxed pl-4">{faqItem.answer}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* =========================================================================
          PAGE FOOTER: Next Steps & Quick Launch Actions
      ========================================================================= */}
      <section className="rounded-2xl border border-primary-border bg-card p-6 sm:p-8 text-center space-y-5 shadow-sm">
        <div className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-primary-subtle text-primary-text">
          <Repeat size={24} />
        </div>

        <div className="space-y-2 max-w-lg mx-auto">
          <h3 className="text-xl sm:text-2xl font-black text-foreground">
            Definite Iteration Mastered!
          </h3>
          <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
            {enriched.summary_next_steps ||
              "Next, proceed to Lesson 6: while Loops, break, and continue, where you will explore condition-driven indefinite loops, sentinel polling, loop control statements, and loop termination safety."}
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-3">
          <button
            onClick={() => scrollToSection("guided-exercises")}
            className={`inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-xs sm:text-sm font-bold text-primary-foreground shadow-sm hover:bg-primary transition-all ${focusRing}`}
          >
            <Code size={16} />
            <span>Launch Practice Labs</span>
          </button>
          <button
            onClick={() => scrollToSection("quiz-booster")}
            className={`inline-flex items-center gap-2 rounded-xl border border-border bg-card px-5 py-2.5 text-xs sm:text-sm font-bold text-foreground hover:bg-muted transition-all ${focusRing}`}
          >
            <HelpCircle size={16} />
            <span>Attempt Quiz Booster</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 text-left max-w-2xl mx-auto">
          <div className="rounded-xl border border-border bg-muted p-3.5 space-y-1">
            <div className="flex items-center gap-1.5 text-xs font-bold text-foreground">
              <CheckCircle2 size={13} className="text-primary-text" />
              <span>48-Byte Memory Efficiency</span>
            </div>
            <p className="text-xs text-muted-foreground">range() objects generate values on-the-fly without allocating gigabytes in RAM.</p>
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
