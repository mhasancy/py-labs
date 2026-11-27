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
import lessonData from "@/content/lessons-public/operator-precedence.json";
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
  { id: "execution-architecture", label: "03 / Evaluation Pipeline" },
  { id: "comparison-matrix", label: "04 / Precedence Matrix" },
  { id: "syntax-reference", label: "05 / Syntax Sandbox" },
  { id: "walkthroughs", label: "06 / Walkthroughs" },
  { id: "anti-patterns", label: "07 / Anti-Patterns" },
  { id: "real-world", label: "08 / Real-World Systems" },
  { id: "case-study", label: "09 / Cloudflare Case Study" },
  { id: "guided-exercises", label: "10 / Guided Labs" },
  { id: "practice-tasks", label: "11 / Practice Tasks" },
  { id: "takeaways-glossary", label: "12 / Key Takeaways" },
  { id: "quiz-booster", label: "13 / Quiz Booster" },
  { id: "faq-reference", label: "14 / Study Guide" },
];

export function OperatorPrecedenceView({ lesson, signedIn = false }: { lesson: LessonSummary; signedIn?: boolean }) {
  const secrets = useLessonSecrets(lesson.id, signedIn);
  const enriched = (lessonData as any).enriched_content || {};
  const workedExamples = enriched.worked_examples || [];
  const pitfalls = enriched.common_pitfalls || [];
  const realWorld = (lessonData as any).real_world_examples || enriched.real_world_examples || [];
  const practiceTasks = (lessonData as any).practice_tasks || enriched.practice_tasks || [];
  const caseStudy = enriched.industry_case_study;
  const guidedExercises = enriched.exercises || (lessonData as any).exercises || [];
  const additionalQuizzes = enriched.additional_quiz_questions || [];
  // Hints, solutions and quiz answers are not in the public JSON; they come from revealLessonSecret.
  const labsPath = enriched.exercises ? "enriched_content.exercises" : "exercises";
  const tasksPath = (lessonData as any).practice_tasks ? "practice_tasks" : "enriched_content.practice_tasks";
  const quizPath = "enriched_content.additional_quiz_questions";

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
      token: "is_authorized =",
      name: "Assignment Target & Evaluation Boundary",
      role: "Variable binding operator with the lowest binding precedence in statements.",
      syntax: "identifier = <expression>",
      rules: "CPython fully evaluates the entire right-hand expression tree down to a concrete PyObject* before storing the reference into the local frame's fastlocals array (STORE_FAST).",
      underTheHood: "STORE_FAST opcode stores the top of stack (TOS) into the local variable slot without altering the operand stack.",
      pitfall: "Assignment '=' cannot be used inside expression conditions (unlike ':=' walrus operator introduced in PEP 572). Writing 'if x = 5:' raises a SyntaxError at compile time.",
    },
    {
      token: "(is_admin or has_token)",
      name: "Explicit Parenthesizing & Logical OR",
      role: "Grouping boundary that forces disjunction evaluation before outer conjunctions.",
      syntax: "(<expr1> or <expr2>)",
      rules: "Parentheses possess the highest precedence in Python (Tier 1). Grouping forces the PEG parser to treat the inner boolean expression as an atomic unit, overriding default 'and > or' precedence.",
      underTheHood: "Generates JUMP_IF_TRUE_OR_POP instructions. If 'is_admin' evaluates truthy, the 'or' short-circuits immediately, yielding True without evaluating 'has_token'.",
      pitfall: "Omitting outer parentheses in 'is_admin or has_token and is_verified' binds 'has_token and is_verified' first, allowing any unverified admin to bypass security checks.",
    },
    {
      token: "and",
      name: "Logical Conjunction & Short-Circuit Gate",
      role: "Intermediate logical operator that requires both truth operands, evaluating left-to-right.",
      syntax: "<left_expr> and <right_expr>",
      rules: "Precedence is strictly higher than 'or', but lower than comparisons ('==', '<') and 'not'. If left operand is falsy, returns left operand immediately without evaluating right operand.",
      underTheHood: "CPython compiles 'and' into JUMP_IF_FALSE_OR_POP. If the TOS is falsy, the VM jumps over the right branch, leaving the falsy operand on top of the stack.",
      pitfall: "'and' does not return a boolean bool; it returns the exact operand that decided the outcome (e.g. '[] and True' returns '[]').",
    },
    {
      token: "not is_banned",
      name: "Unary Logical Inversion",
      role: "Inverts boolean truth value of the operand, binding tighter than binary logical operators.",
      syntax: "not <expression>",
      rules: "Precedence is higher than 'and' and 'or', but lower than comparisons and arithmetic. Invokes PyObject_IsTrue() on the target operand and negates the C integer result (0 to 1, or 1 to 0).",
      underTheHood: "Emits UNARY_NOT opcode, which pops TOS, checks truthiness via PyObject_IsTrue, and pushes True if falsy or False if truthy.",
      pitfall: "Writing 'not x in y' can confuse human readers even though Python parses it as 'not (x in y)'. Always write the dedicated PEP 8 operator 'x not in y'.",
    },
    {
      token: "else DEFAULT_POLICY",
      name: "Conditional Ternary Fallback",
      role: "Lowest precedence expression-level control flow fallback.",
      syntax: "<true_val> if <condition> else <false_val>",
      rules: "Conditional expressions (PEP 308) evaluate lazily. The condition is tested first; exactly one branch evaluates. Right-associative when chained: 'a if c1 else b if c2 else d'.",
      underTheHood: "Emits POP_JUMP_IF_FALSE to branch directly to the 'else' bytecode block, preserving CPU instruction cache locality.",
      pitfall: "Using 'val or DEFAULT' instead of ternary 'val if val is not None else DEFAULT' fails when 'val' is 0, 0.0, or False, because numerical zeros are falsy in Python.",
    },
  ];

  // Section 03 - Execution Architecture State
  const [activeStage, setActiveStage] = useState(0);
  const [pipelineMode, setPipelineMode] = useState<"stepper" | "flow">("stepper");

  const architectureStages = [
    {
      number: "01",
      title: "Lexical Analysis & Token Stream Formation",
      actor: "CPython Tokenizer (Parser/tokenizer.c)",
      mechanism: "Scans raw source text and produces a stream of typed tokens (NUMBER, PLUS, STAR, DOUBLESTAR, LPAR, RPAR, NAME).",
      byteops: ["NUMBER 10", "PLUS", "NUMBER 5", "STAR", "NUMBER 2", "DOUBLESTAR", "NUMBER 3"],
      details: "The lexical tokenizer operates linearly without understanding operator precedence. Parentheses are tagged as distinct LPAR/RPAR tokens that control lexical nesting depth.",
    },
    {
      number: "02",
      title: "PEG Grammar Parsing & AST Depth Assignment",
      actor: "CPython PEG Parser (Parser/pegen.c)",
      mechanism: "Matches token patterns against formal grammar rules in Grammar/python.gram. Higher precedence operators are nested as deeper child nodes in the Abstract Syntax Tree.",
      byteops: ["BinOp(op=Add)", "  left: Constant(10)", "  right: BinOp(op=Mult)", "    left: Constant(5)", "    right: BinOp(op=Pow, left=2, right=3)"],
      details: "Because child nodes in an AST are evaluated before parent nodes, nesting '**' below '*' and '*' below '+' mathematically guarantees deterministic evaluation without lookahead ambiguity.",
    },
    {
      number: "03",
      title: "Bytecode Compilation & Post-Order Traversal",
      actor: "CPython Compiler (Python/compile.c)",
      mechanism: "Performs post-order depth-first traversal of the AST, emitting stack machine bytecode instructions that push operands and execute binary operations.",
      byteops: ["LOAD_CONST 10", "LOAD_CONST 5", "LOAD_CONST 2", "LOAD_CONST 3", "BINARY_OP (POW)", "BINARY_OP (MULT)", "BINARY_OP (ADD)"],
      details: "Notice how BINARY_OP (POW) is emitted first! The stack machine pushes operands and resolves innermost power operations before outer multiplication and addition.",
    },
    {
      number: "04",
      title: "PVM Stack Evaluation & Short-Circuit Dispatch",
      actor: "CPython Virtual Machine (Python/ceval.c)",
      mechanism: "The evaluation loop executes opcodes against the evaluation stack. Short-circuit instructions bypass downstream branch bytecode immediately.",
      byteops: ["2 ** 3 = 8", "5 * 8 = 40", "10 + 40 = 50", "STORE_FAST result"],
      details: "For boolean logic, JUMP_IF_FALSE_OR_POP inspects the TOS using PyObject_IsTrue(). If 0, it skips subsequent evaluation, preventing expensive function calls or crashes.",
    },
  ];

  // Section 04 - Precedence Comparison Matrix State
  const [matrixView, setMatrixView] = useState<"tabs" | "table">("tabs");
  const [activeMatrixTab, setActiveMatrixTab] = useState(0);

  const matrixComparisons = [
    {
      category: "Arithmetic vs Exponentiation",
      pythonWay: "2 ** 3 ** 2 = 512 (Right-to-Left Associative)",
      otherWay: "10 - 4 - 2 = 4 (Left-to-Right Associative)",
      pitfall: "Writing 2 ** 3 ** 2 expecting 64. Power towers evaluate right-to-left: 3**2=9, then 2**9=512.",
      verdict: "Always wrap exponentiation towers in explicit parens: (2 ** 3) ** 2 if left-associativity is intended.",
      cpythonDetail: "Grammar explicitly specifies right-associative recursion: 'power: await_primary \"**\" factor | await_primary'.",
    },
    {
      category: "Logical vs Comparison",
      pythonWay: "x > 10 and x < 20 (Comparisons bind tighter than and/or)",
      otherWay: "(x > 10) && (x < 20) in C/Java",
      pitfall: "Assuming 'and' binds tighter than comparisons. In Python, 'x > 10 and x < 20' is safely parsed as '(x > 10) and (x < 20)'.",
      verdict: "Python comparison operators have higher precedence than logical operators, allowing clean mathematical expressions.",
      cpythonDetail: "Grammar levels: comparison > not_test > and_test > or_test.",
    },
    {
      category: "Bitwise vs Relational (The Deadly Trap)",
      pythonWay: "(flags & MASK) == MASK (Requires explicit parentheses!)",
      otherWay: "flags & MASK == MASK evaluates as flags & (MASK == MASK)",
      pitfall: "Relational '==' has HIGHER precedence than bitwise '&'. Writing 'flags & MASK == MASK' checks if MASK==MASK first (True/1)!",
      verdict: "ALWAYS parenthesize bitwise operations when combining with comparisons or equality checks.",
      cpythonDetail: "Comparison tier sits at Priority 9, while Bitwise AND (&) sits lower at Priority 7.",
    },
    {
      category: "Truthiness vs Identity Fallback",
      pythonWay: "val if val is not None else DEFAULT",
      otherWay: "val or DEFAULT (Dangerous when val == 0 or False)",
      pitfall: "Using 'timeout or 30' when a caller passes timeout=0 (valid non-blocking timeout). Python treats 0 as falsy and overwrites it with 30!",
      verdict: "Use explicit 'is not None' checks for numerical parameters where zero is a valid input.",
      cpythonDetail: "PyObject_IsTrue() returns 0 for integer 0, float 0.0, empty string, and empty collections.",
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
    if (!(await secrets.reveal(`${quizPath}.${qIdx}.answer`, `${quizPath}.${qIdx}.explain`))) return;
    setUserQuizAnswers((prev) => ({ ...prev, [qIdx]: optionIdx }));
    setRevealedQuizAnswers((prev) => ({ ...prev, [qIdx]: true }));
  };

  const [revealedHints, setRevealedHints] = useState<Record<number, boolean>>({});
  const toggleHints = async (idx: number) => {
    if (!revealedHints[idx] && !(await secrets.reveal(`${labsPath}.${idx}.hints`))) return;
    setRevealedHints((prev) => ({ ...prev, [idx]: !prev[idx] }));
  };
  const toggleExerciseSolution = async (idx: number) => {
    if (!showSolutionForExercise[idx] && !(await secrets.reveal(`${labsPath}.${idx}.solution`))) return;
    setShowSolutionForExercise((prev) => ({ ...prev, [idx]: !prev[idx] }));
  };
  const toggleTaskSolution = async (idx: number) => {
    if (!showTaskSolution[idx] && !(await secrets.reveal(`${tasksPath}.${idx}.solution`))) return;
    setShowTaskSolution((prev) => ({ ...prev, [idx]: !prev[idx] }));
  };

  const calculateQuizScore = () => {
    let score = 0;
    additionalQuizzes.forEach((_: any, i: number) => {
      if (userQuizAnswers[i] === secrets.get<number>(`${quizPath}.${i}.answer`)) score++;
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
              Module 02 &bull; Lesson 02
            </span>
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full border border-border bg-bg-subtle text-foreground font-mono text-2xs">
              AST &amp; Grammar Hierarchy
            </span>
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full border border-emerald-500/30 bg-emerald-500/5 text-emerald-600 dark:text-emerald-400 font-mono text-2xs">
              Deterministic Logic
            </span>
          </div>

          <h1 className="text-2xl sm:text-3xl md:text-4xl font-black tracking-tight text-foreground">
            {lesson.title}
          </h1>

          <p className="text-sm sm:text-base text-muted-fg leading-relaxed max-w-3xl">
            {enriched.why_this_matters ||
              "Master CPython's operator precedence rules, right-associative exponentiation, logical stratification, and the PyObject_IsTrue protocol to prevent high-severity security vulnerabilities and calculation bugs."}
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
            The Deterministic Mechanics of Mathematical &amp; Boolean Evaluation
          </h2>
          <div className="text-sm text-foreground/90 leading-relaxed space-y-3 font-normal">
            <p>
              When a program calculates an expression containing multiple operators—such as calculating compound mortgage interest, evaluating flight computer telemetry, or processing an edge firewall rule—the interpreter cannot guess execution order. It must adhere to a mathematically rigorous, deterministic ranking: <strong>operator precedence</strong>.
            </p>
            <p>
              While elementary school arithmetic teaches <strong>PEMDAS</strong> (Parentheses, Exponents, Multiplication, Division, Addition, Subtraction), Python implements a much broader, formal 12-tier hierarchy across all arithmetic, bitwise, comparison, membership, identity, and logical operators.
            </p>
          </div>
        </div>

        {/* 3 Architectural Pillars */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5 pt-2">
          <div className="rounded-2xl border border-border bg-card p-4 sm:p-5 space-y-2.5 shadow-xs hover:border-primary/40 transition-all">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-primary flex items-center gap-1.5">
                <Cpu size={14} />
                1. AST Depth Stratification
              </span>
              <span className="text-3xs font-mono font-semibold px-2 py-0.5 rounded-full bg-primary/10 text-primary border border-primary/20">
                Compiler
              </span>
            </div>
            <p className="text-xs text-foreground/90 leading-relaxed font-medium">
              CPython&apos;s PEG parser constructs an Abstract Syntax Tree where higher-precedence operations sit deeper as child nodes. Because child nodes evaluate before parent nodes, execution order is fixed at compile time.
            </p>
          </div>

          <div className="rounded-2xl border border-border bg-card p-4 sm:p-5 space-y-2.5 shadow-xs hover:border-amber-500/40 transition-all">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-amber-600 dark:text-amber-400 flex items-center gap-1.5">
                <Sliders size={14} />
                2. Right-Associative Power
              </span>
              <span className="text-3xs font-mono font-semibold px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-300 border border-amber-500/20">
                Associativity
              </span>
            </div>
            <p className="text-xs text-foreground/90 leading-relaxed font-medium">
              Almost all binary operators in Python evaluate left-to-right, except exponentiation <code>**</code>, which binds right-to-left. <code>2 ** 3 ** 2</code> is evaluated as <code>2 ** (3 ** 2) = 512</code>, not 64.
            </p>
          </div>

          <div className="rounded-2xl border border-border bg-card p-4 sm:p-5 space-y-2.5 shadow-xs hover:border-emerald-500/40 transition-all">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5">
                <Zap size={14} />
                3. PyObject_IsTrue Protocol
              </span>
              <span className="text-3xs font-mono font-semibold px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-300 border border-emerald-500/20">
                Runtime
              </span>
            </div>
            <p className="text-xs text-foreground/90 leading-relaxed font-medium">
              Python evaluates truthiness universally: it queries the object&apos;s <code>__bool__()</code> method, falls back to <code>__len__() != 0</code>, or defaults to <code>True</code>. Empty containers and numerical zeros evaluate to <code>False</code>.
            </p>
          </div>
        </div>

        {/* Real-World Analogy Callout Card */}
        <div className="rounded-2xl border border-amber-500/30 bg-amber-500/5 p-4 sm:p-5 space-y-2">
          <div className="flex items-center gap-2 text-xs font-bold text-amber-600 dark:text-amber-400">
            <Lightbulb size={15} />
            <span>Think of it like this: The Airport Boarding Priority Protocol</span>
          </div>
          <p className="text-xs sm:text-sm text-foreground/90 leading-relaxed">
            Think of operator precedence like an airline boarding gate. First-class passengers with VIP tickets (<strong>Parentheses</strong>) board the aircraft cabin first and take their seats before anyone else enters the jet bridge. Next, platinum travelers (<strong>Exponentiation &amp; Unary Signs</strong>) board, followed by business class (<strong>Multiplication &amp; Division</strong>) and economy rows (<strong>Addition &amp; Comparisons</strong>). Finally, standby travelers (<strong>Logical OR / AND</strong>) only get called if seats remain open—just like short-circuit evaluation skips unnecessary branches if an outcome is already sealed!
          </p>
        </div>

        {/* Side-by-Side Language Contrast Card */}
        <div className="rounded-2xl border border-border bg-card p-4 sm:p-5 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-bold text-foreground">
              <Globe size={15} className="text-primary" />
              <span>Side-by-Side Contrast: C/Java vs Python Precedence &amp; Truthiness</span>
            </div>
            <span className="text-3xs font-mono text-muted-fg uppercase">Cross-Language Design</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            <div className="rounded-xl border border-border/70 bg-bg-subtle/50 p-3.5 space-y-2">
              <div className="font-bold text-foreground flex items-center gap-1.5">
                <span className="h-1.5 w-1.5 rounded-full bg-rose-500" />
                <span>C / Java Strict Boolean Typing</span>
              </div>
              <p className="text-muted-fg leading-relaxed text-2xs">
                In C and Java, logical operators (<code>&amp;&amp;</code>, <code>||</code>) return strict primitive booleans (<code>true</code> or <code>false</code>). Passing non-boolean types like empty strings or arrays to an <code>if</code> statement raises compile-time type errors in Java, requiring explicit <code>array.length &gt; 0</code> checks.
              </p>
              <div className="rounded-lg bg-card p-2 font-mono text-3xs text-foreground/90 border border-border">
                {`// Java: Requires explicit boolean comparisons\nif (name != null && !name.isEmpty()) {\n    greet(name);\n}`}
              </div>
            </div>

            <div className="rounded-xl border border-border/70 bg-bg-subtle/50 p-3.5 space-y-2">
              <div className="font-bold text-foreground flex items-center gap-1.5">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                <span>Python Value-Preserving Short-Circuiting</span>
              </div>
              <p className="text-muted-fg leading-relaxed text-2xs">
                Python&apos;s <code>and</code> and <code>or</code> operators do <strong>not</strong> return a bool—they return the actual deciding operand object! This enables idiomatic fallback assignments like <code>user_name = input_name or &quot;Guest&quot;</code>, backed by universal truthiness protocols.
              </p>
              <div className="rounded-lg bg-card p-2 font-mono text-3xs text-foreground/90 border border-border">
                {`# Python: Short-circuit returns deciding operand\nuser_name = input_name or "Guest"\nif users:  # Non-empty list evaluates truthy\n    process_batch(users)`}
              </div>
            </div>
          </div>

          <div className="pt-2">
            <CodeCard
              code={`# Try Python's value-preserving short-circuiting in real time\nusername = ""\ndefault_role = "Standard Viewer"\n\n# 'or' returns the first truthy value\nactive_user = username or "Guest"\nprint("Active User:", active_user)\n\n# Exponentiation right-associativity demonstration\nprint("2 ** 3 ** 2 =", 2 ** 3 ** 2)      # 512 (2 ** 9)\nprint("(2 ** 3) ** 2 =", (2 ** 3) ** 2)  # 64 (8 ** 2)`}
              runnable={true}
            />
          </div>
        </div>

        {/* 4-Card Domain Architecture Glossary Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-1">
          <div className="rounded-xl border border-border/70 bg-card p-3.5 space-y-1.5 shadow-2xs">
            <div className="text-xs font-bold text-foreground">AST Precedence Depth</div>
            <p className="text-2xs text-muted-fg leading-relaxed">
              Grammar rules in CPython specify that tighter-binding operators produce child AST nodes evaluated first by virtual machine dispatchers.
            </p>
          </div>
          <div className="rounded-xl border border-border/70 bg-card p-3.5 space-y-1.5 shadow-2xs">
            <div className="text-xs font-bold text-foreground">Right-Associativity</div>
            <p className="text-2xs text-muted-fg leading-relaxed">
              Power towers bind from right to left: <code>a ** b ** c</code> is parsed strictly as <code>a ** (b ** c)</code>, matching mathematical notation.
            </p>
          </div>
          <div className="rounded-xl border border-border/70 bg-card p-3.5 space-y-1.5 shadow-2xs">
            <div className="text-xs font-bold text-foreground">Logical Stratification</div>
            <p className="text-2xs text-muted-fg leading-relaxed">
              Boolean operators follow strict hierarchy: <code>not</code> (highest) &gt; <code>and</code> (middle) &gt; <code>or</code> (lowest precedence).
            </p>
          </div>
          <div className="rounded-xl border border-border/70 bg-card p-3.5 space-y-1.5 shadow-2xs">
            <div className="text-xs font-bold text-foreground">PyObject_IsTrue</div>
            <p className="text-2xs text-muted-fg leading-relaxed">
              CPython internal C API function inspecting <code>nb_bool</code> then <code>sq_length</code>/<code>mp_length</code> to determine boolean truthiness.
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
            Dissecting a Complex Precedence &amp; Authorization Expression
          </h2>
          <p className="text-xs sm:text-sm text-muted-fg leading-relaxed">
            Click each constituent token of this mission-critical authorization policy to reveal CPython&apos;s evaluation order, grammatical binding tiers, and security failure points.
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
                Precedence Tier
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
                <span>Parentheses</span>
              </div>
              <div className="text-2xs text-muted-fg pl-4">Tier 1: Explicit overrides</div>
            </div>
            <div className="rounded-xl border border-border/70 bg-bg-subtle/40 p-2.5 space-y-0.5">
              <div className="text-xs font-bold text-foreground flex items-center gap-1.5">
                <Check size={13} className="text-primary shrink-0" />
                <span>Exponentiation</span>
              </div>
              <div className="text-2xs text-muted-fg pl-4">Tier 2: Right-to-left</div>
            </div>
            <div className="rounded-xl border border-border/70 bg-bg-subtle/40 p-2.5 space-y-0.5">
              <div className="text-xs font-bold text-foreground flex items-center gap-1.5">
                <Check size={13} className="text-primary shrink-0" />
                <span>Multiplication</span>
              </div>
              <div className="text-2xs text-muted-fg pl-4">Tier 4: *, /, //, %</div>
            </div>
            <div className="rounded-xl border border-border/70 bg-bg-subtle/40 p-2.5 space-y-0.5">
              <div className="text-xs font-bold text-foreground flex items-center gap-1.5">
                <Check size={13} className="text-primary shrink-0" />
                <span>Comparisons</span>
              </div>
              <div className="text-2xs text-muted-fg pl-4">Tier 9: ==, !=, in, is</div>
            </div>
            <div className="rounded-xl border border-border/70 bg-bg-subtle/40 p-2.5 space-y-0.5">
              <div className="text-xs font-bold text-foreground flex items-center gap-1.5">
                <Check size={13} className="text-primary shrink-0" />
                <span>Logical AND/OR</span>
              </div>
              <div className="text-2xs text-muted-fg pl-4">Tiers 10-12: Lazy jumps</div>
            </div>
          </div>
        </div>
      </section>

      {/* =========================================================================
          SECTION 03: EXECUTION ARCHITECTURE (CPython Pipeline Stepper vs Flow)
      ========================================================================= */}
      <section id="execution-architecture" className="space-y-6 pt-6 border-t border-border">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-mono font-semibold text-primary uppercase tracking-wider">
            <Cpu size={14} />
            <span>03 / Evaluation Pipeline</span>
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
            The CPython Expression Parsing &amp; Stack Evaluation Pipeline
          </h2>
          <p className="text-xs sm:text-sm text-muted-fg leading-relaxed">
            Follow an expression like <code>10 + 5 * 2 ** 3</code> from source string lexing through PEG parsing to stack bytecode execution.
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
            <span>04 / Precedence Matrix</span>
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
            Architectural Comparison: Python Precedence Invariants
          </h2>
          <p className="text-xs sm:text-sm text-muted-fg leading-relaxed">
            Examine critical evaluation differences between associative exponentiation, comparison chaining, bitwise operator traps, and truthiness fallbacks.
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
                  {item.category}
                </button>
              ))}
            </div>

            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 text-xs">
                <div className="rounded-xl border border-border/80 bg-bg-subtle/50 p-4 space-y-2">
                  <div className="font-bold text-foreground flex items-center gap-1.5">
                    <CheckCircle2 size={14} className="text-primary" />
                    <span>Python Evaluation Rule</span>
                  </div>
                  <div className="font-mono text-2xs text-primary bg-card p-2 rounded-lg border border-border">
                    {matrixComparisons[activeMatrixTab].pythonWay}
                  </div>
                </div>

                <div className="rounded-xl border border-border/80 bg-bg-subtle/50 p-4 space-y-2">
                  <div className="font-bold text-foreground flex items-center gap-1.5">
                    <Globe size={14} className="text-muted-fg" />
                    <span>Alternative / Standard Arithmetic</span>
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
            Complete Operator Precedence Hierarchy &amp; Sandbox
          </h2>
          <p className="text-xs sm:text-sm text-muted-fg leading-relaxed">
            Execute these real-world precedence rules inside Python&apos;s WebAssembly runner directly in your browser.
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
            Progressive Code Walkthroughs: From Formulae to Stream Telemetry
          </h2>
          <p className="text-xs sm:text-sm text-muted-fg leading-relaxed">
            Follow 3 enterprise-grade code architectures illustrating parenthesized financial calculations, secure multi-factor perimeter evaluation, and short-circuit telemetry ingestion.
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
            Six Critical Precedence Anti-Patterns &amp; Fixes
          </h2>
          <p className="text-xs sm:text-sm text-muted-fg leading-relaxed">
            Avoid catastrophic bugs in production: right-to-left power bugs, privilege escalation flaws, bitwise precedence traps, and falsy zero overwrites.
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
            {["all", "fintech", "cloud", "game", "data"].map((tab) => (
              <button
                key={tab}
                onClick={() => setRealWorldFilter(tab)}
                className={`px-2.5 py-1 rounded-lg text-2xs font-mono uppercase transition-all ${
                  realWorldFilter === tab
                    ? "bg-primary text-primary-fg font-semibold"
                    : "text-muted-fg hover:text-foreground hover:bg-bg-subtle"
                }`}
              >
                {tab}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
            How Industry Giants Apply Operator Precedence
          </h2>
          <p className="text-xs sm:text-sm text-muted-fg leading-relaxed">
            From mortgage amortization to AWS IAM permission trees, video game combat damage curves, and ETL pipeline validation.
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
          SECTION 09: INDUSTRY ARCHITECTURE CASE STUDY (Cloudflare WAF)
      ========================================================================= */}
      {caseStudy && (
        <section id="case-study" className="space-y-6 pt-6 border-t border-border">
          <div className="flex items-center gap-2 text-xs font-mono font-semibold text-primary uppercase tracking-wider">
            <Server size={14} />
            <span>09 / Cloudflare Case Study</span>
          </div>

          <div className="rounded-2xl border border-border bg-card p-5 sm:p-7 space-y-6 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/80 pb-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-mono font-bold text-primary uppercase tracking-wider">
                    Edge Security Engine
                  </span>
                  <span className="inline-flex items-center px-2 py-0.5 rounded-full border border-emerald-500/30 bg-emerald-500/5 text-emerald-600 dark:text-emerald-400 font-mono text-3xs font-semibold">
                    Production Architecture
                  </span>
                </div>
                <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
                  {caseStudy.company}: Web Application Firewall Rule Evaluation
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
                  WAF Short-Circuit Rule Evaluation Pattern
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
            Guided Precedence Labs &amp; Interactive Debugging
          </h2>
          <p className="text-xs sm:text-sm text-muted-fg leading-relaxed">
            Put your skills to the test with real compiler exercises. Fix broken pricing logic, build secure authorization evaluators, and construct defensive short-circuit fallback chains.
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

          <RevealNotice message={secrets.noticeFor(labsPath)} />
          {guidedExercises[activeExerciseIdx] && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="inline-flex items-center px-2 py-0.5 rounded-full border border-primary/30 bg-primary/5 text-primary font-mono text-3xs font-semibold">
                      {guidedExercises[activeExerciseIdx].type || "Debugging"}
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
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 font-bold text-primary">
                      <Lightbulb size={14} />
                      <span>Hints &amp; Clues</span>
                    </div>
                    <button
                      onClick={() => toggleHints(activeExerciseIdx)}
                      className={`text-xs font-bold text-primary hover:underline ${focusRing}`}
                    >
                      {revealedHints[activeExerciseIdx] ? "Hide Hints" : `Show Hints (${guidedExercises[activeExerciseIdx].hintCount})`}
                    </button>
                  </div>
                  {revealedHints[activeExerciseIdx] && (
                    <ul className="list-disc list-inside space-y-1 text-2xs text-muted-fg">
                      {(secrets.get<string[]>(`${labsPath}.${activeExerciseIdx}.hints`) ?? []).map((hint: string, hIdx: number) => (
                        <li key={hIdx}>{renderCodePills(hint)}</li>
                      ))}
                    </ul>
                  )}
                </div>
              )}

              {/* Solution Drawer */}
              <div className="space-y-3 pt-2">
                <button
                  onClick={() => toggleExerciseSolution(activeExerciseIdx)}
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
                      code={stripCodeFences(secrets.get<string>(`${labsPath}.${activeExerciseIdx}.solution`))}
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
            Tackle complex algorithmic challenges without starter scaffolding. Calculate barometric pressure at high altitude and validate multi-tiered e-commerce shipping qualification rules.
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
                        onClick={() => toggleTaskSolution(idx)}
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
                          <CodeCard code={stripCodeFences(secrets.get<string>(`${tasksPath}.${idx}.solution`))} runnable={true} />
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
          SECTION 12: KEY TAKEAWAYS & GLOSSARY (Glossary Grid + Precedence Table)
      ========================================================================= */}
      <section id="takeaways-glossary" className="space-y-6 pt-6 border-t border-border">
        <div className="flex items-center gap-2 text-xs font-mono font-semibold text-primary uppercase tracking-wider">
          <BookOpen size={14} />
          <span>12 / Key Takeaways &amp; Glossary</span>
        </div>

        <div className="space-y-2">
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
            Operator Precedence &amp; Evaluation Reference Summary
          </h2>
          <p className="text-xs sm:text-sm text-muted-fg leading-relaxed">
            Consolidate your mastery of operator binding rules, CPython truth value semantics, and production defensive coding guidelines.
          </p>
        </div>

        {/* 4-Card Glossary Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          <div className="rounded-2xl border border-border bg-card p-4 space-y-2 shadow-2xs hover:border-primary/40 transition-colors">
            <div className="text-xs font-bold text-primary flex items-center gap-1.5">
              <Cpu size={14} />
              <span>Right-Associativity</span>
            </div>
            <p className="text-2xs text-muted-fg leading-relaxed">
              Exponentiation (<code>**</code>) evaluates right-to-left: <code>2 ** 3 ** 2</code> = <code>2 ** (3 ** 2)</code> = 512. Always use explicit parentheses if left-grouping is needed.
            </p>
          </div>

          <div className="rounded-2xl border border-border bg-card p-4 space-y-2 shadow-2xs hover:border-amber-500/40 transition-colors">
            <div className="text-xs font-bold text-amber-600 dark:text-amber-400 flex items-center gap-1.5">
              <Sliders size={14} />
              <span>Logical Stratification</span>
            </div>
            <p className="text-2xs text-muted-fg leading-relaxed">
              <code>not</code> binds tighter than <code>and</code>, which binds tighter than <code>or</code>. Unparenthesized expressions like <code>a or b and c</code> parse as <code>a or (b and c)</code>.
            </p>
          </div>

          <div className="rounded-2xl border border-border bg-card p-4 space-y-2 shadow-2xs hover:border-emerald-500/40 transition-colors">
            <div className="text-xs font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5">
              <Zap size={14} />
              <span>Bitwise Trap</span>
            </div>
            <p className="text-2xs text-muted-fg leading-relaxed">
              Equality <code>==</code> binds tighter than bitwise <code>&amp;</code>. Writing <code>flags &amp; MASK == MASK</code> evaluates <code>MASK == MASK</code> first! Wrap as <code>(flags &amp; MASK) == MASK</code>.
            </p>
          </div>

          <div className="rounded-2xl border border-border bg-card p-4 space-y-2 shadow-2xs hover:border-violet-500/40 transition-colors">
            <div className="text-xs font-bold text-violet-600 dark:text-violet-400 flex items-center gap-1.5">
              <Sparkles size={14} />
              <span>PyObject_IsTrue</span>
            </div>
            <p className="text-2xs text-muted-fg leading-relaxed">
              Falsy values: <code>None</code>, <code>False</code>, <code>0</code>, <code>0.0</code>, and empty containers (<code>&quot;&quot;</code>, <code>[]</code>, <code>{}</code>). All other objects evaluate to <code>True</code>.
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

        {/* Quick Precedence Table */}
        <div className="rounded-2xl border border-border bg-card overflow-hidden shadow-xs">
          <div className="p-3.5 bg-bg-subtle border-b border-border flex items-center justify-between">
            <span className="text-xs font-bold text-foreground">CPython Precedence Tier Table (Highest to Lowest)</span>
            <span className="text-3xs font-mono text-muted-fg">Formal Language Grammar</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-border/80 font-mono text-2xs text-muted-fg bg-bg-subtle/40 uppercase">
                  <th className="p-2.5 sm:p-3">Rank</th>
                  <th className="p-2.5 sm:p-3">Operator Class</th>
                  <th className="p-2.5 sm:p-3">Symbols</th>
                  <th className="p-2.5 sm:p-3">Associativity</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60 font-mono text-2xs">
                <tr>
                  <td className="p-2.5 sm:p-3 font-bold text-primary">1 (Highest)</td>
                  <td className="p-2.5 sm:p-3 font-sans">Parentheses, Slicing, Calls</td>
                  <td className="p-2.5 sm:p-3 text-primary">( ), [ ], f(...)</td>
                  <td className="p-2.5 sm:p-3 font-sans">Left-to-right</td>
                </tr>
                <tr>
                  <td className="p-2.5 sm:p-3 font-bold text-amber-500">2</td>
                  <td className="p-2.5 sm:p-3 font-sans">Exponentiation</td>
                  <td className="p-2.5 sm:p-3 text-amber-600 dark:text-amber-400">**</td>
                  <td className="p-2.5 sm:p-3 font-sans text-amber-600 dark:text-amber-400 font-bold">Right-to-left</td>
                </tr>
                <tr>
                  <td className="p-2.5 sm:p-3 font-bold">3</td>
                  <td className="p-2.5 sm:p-3 font-sans">Unary Signs &amp; Bitwise NOT</td>
                  <td className="p-2.5 sm:p-3">+x, -x, ~x</td>
                  <td className="p-2.5 sm:p-3 font-sans">Right-to-left</td>
                </tr>
                <tr>
                  <td className="p-2.5 sm:p-3 font-bold">4</td>
                  <td className="p-2.5 sm:p-3 font-sans">Multiplication &amp; Division</td>
                  <td className="p-2.5 sm:p-3">*, /, //, %</td>
                  <td className="p-2.5 sm:p-3 font-sans">Left-to-right</td>
                </tr>
                <tr>
                  <td className="p-2.5 sm:p-3 font-bold">5</td>
                  <td className="p-2.5 sm:p-3 font-sans">Addition &amp; Subtraction</td>
                  <td className="p-2.5 sm:p-3">+, -</td>
                  <td className="p-2.5 sm:p-3 font-sans">Left-to-right</td>
                </tr>
                <tr>
                  <td className="p-2.5 sm:p-3 font-bold">6-8</td>
                  <td className="p-2.5 sm:p-3 font-sans">Bitwise Shifts &amp; Logic</td>
                  <td className="p-2.5 sm:p-3">&lt;&lt;, &gt;&gt;, &amp;, ^, |</td>
                  <td className="p-2.5 sm:p-3 font-sans">Left-to-right</td>
                </tr>
                <tr>
                  <td className="p-2.5 sm:p-3 font-bold text-emerald-500">9</td>
                  <td className="p-2.5 sm:p-3 font-sans">Comparisons &amp; Identity</td>
                  <td className="p-2.5 sm:p-3 text-emerald-600 dark:text-emerald-400">==, !=, &lt;, &gt;, in, is</td>
                  <td className="p-2.5 sm:p-3 font-sans">Chained</td>
                </tr>
                <tr>
                  <td className="p-2.5 sm:p-3 font-bold">10-12 (Lowest)</td>
                  <td className="p-2.5 sm:p-3 font-sans">Boolean Logic</td>
                  <td className="p-2.5 sm:p-3">not &gt; and &gt; or</td>
                  <td className="p-2.5 sm:p-3 font-sans">Short-circuit lazy</td>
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
            Test Your Mastery: Operator Precedence &amp; Evaluation Order
          </h2>
          <p className="text-xs sm:text-sm text-muted-fg leading-relaxed">
            Answer these 7 deep concept questions. Immediate feedback and architectural explanations are provided on selection.
          </p>
        </div>

        <RevealNotice message={secrets.noticeFor(quizPath)} />
        <div className="rounded-2xl border border-border bg-card p-4 sm:p-6 space-y-6 shadow-xs">
          {/* Question Selector Tabs */}
          <div className="flex flex-wrap items-center gap-1.5 border-b border-border/80 pb-3">
            {additionalQuizzes.map((_: any, qIdx: number) => {
              const isAnswered = revealedQuizAnswers[qIdx];
              const isCorrect = userQuizAnswers[qIdx] === secrets.get<number>(`${quizPath}.${qIdx}.answer`);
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
                  const isCorrect = secrets.get<number>(`${quizPath}.${activeQuizQuestion}.answer`) === optIdx;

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
                    userQuizAnswers[activeQuizQuestion] === secrets.get<number>(`${quizPath}.${activeQuizQuestion}.answer`)
                      ? "border-emerald-500/30 bg-emerald-500/5 text-emerald-950 dark:text-emerald-200"
                      : "border-rose-500/30 bg-rose-500/5 text-rose-950 dark:text-rose-200"
                  }`}
                >
                  <div className="font-bold flex items-center gap-1.5">
                    {userQuizAnswers[activeQuizQuestion] ===
                    secrets.get<number>(`${quizPath}.${activeQuizQuestion}.answer`) ? (
                      <>
                        <CheckCircle2 size={15} className="text-emerald-500" />
                        <span>Correct! Well reasoned.</span>
                      </>
                    ) : (
                      <>
                        <XCircle size={15} className="text-rose-500" />
                        <span>Incorrect. Notice the precedence rules below:</span>
                      </>
                    )}
                  </div>
                  <p className="text-foreground/90 leading-relaxed">
                    {renderCodePills(secrets.get<string>(`${quizPath}.${activeQuizQuestion}.explain`) ?? "")}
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
            <span>Growth Mindset: Clear Intent Beats Clever Code</span>
          </div>
          <p className="text-xs sm:text-sm text-foreground/90 leading-relaxed">
            Never hesitate to write explicit grouping parentheses <code>(...)</code> even when you know Python&apos;s standard precedence would evaluate correctly. In high-velocity engineering organizations, clarity and defensive programming prevent catastrophic production regressions caused by teammates misinterpreting complex expressions.
          </p>
        </div>

        <div className="space-y-2">
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
            Frequently Asked Questions
          </h2>
          <p className="text-xs sm:text-sm text-muted-fg leading-relaxed">
            Architectural clarifications on exponentiation associativity, boolean stratification, and truth value protocols.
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
              "Python operator precedence table official documentation",
              "PEP 572 assignment expressions walrus operator precedence",
              "CPython PyObject_IsTrue nb_bool sq_length protocol",
              "Python right to left associativity exponentiation grammar",
              "Short circuit evaluation security privilege escalation",
              "Python PEG parser Abstract Syntax Tree expression depth",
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
            href="/reference/builtins/all"
            className="rounded-2xl border border-border bg-card p-4 space-y-1.5 shadow-2xs hover:border-primary/40 transition-colors group"
          >
            <div className="text-xs font-bold text-foreground group-hover:text-primary flex items-center justify-between">
              <span>all()</span>
              <ArrowRight size={13} className="text-muted-fg group-hover:text-primary transition-transform group-hover:translate-x-0.5" />
            </div>
            <p className="text-2xs text-muted-fg leading-relaxed">
              Verify that every element in an iterable evaluates truthy under PyObject_IsTrue.
            </p>
          </Link>

          <Link
            href="/reference/builtins/any"
            className="rounded-2xl border border-border bg-card p-4 space-y-1.5 shadow-2xs hover:border-primary/40 transition-colors group"
          >
            <div className="text-xs font-bold text-foreground group-hover:text-primary flex items-center justify-between">
              <span>any()</span>
              <ArrowRight size={13} className="text-muted-fg group-hover:text-primary transition-transform group-hover:translate-x-0.5" />
            </div>
            <p className="text-2xs text-muted-fg leading-relaxed">
              Short-circuit testing: returns True as soon as the first truthy element is encountered.
            </p>
          </Link>

          <Link
            href="/reference/builtins/bool"
            className="rounded-2xl border border-border bg-card p-4 space-y-1.5 shadow-2xs hover:border-primary/40 transition-colors group"
          >
            <div className="text-xs font-bold text-foreground group-hover:text-primary flex items-center justify-between">
              <span>bool()</span>
              <ArrowRight size={13} className="text-muted-fg group-hover:text-primary transition-transform group-hover:translate-x-0.5" />
            </div>
            <p className="text-2xs text-muted-fg leading-relaxed">
              Explicit truthiness constructor converting scalar values and collections to boolean True/False.
            </p>
          </Link>
        </div>

        {/* Authoritative Documentation Links */}
        <div className="flex flex-wrap items-center gap-3 pt-2 text-xs font-mono">
          <a
            href="https://docs.python.org/3/reference/expressions.html#operator-precedence"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 text-primary hover:underline"
          >
            <span>Python 3.12 Expressions &amp; Operator Precedence Spec</span>
            <ExternalLink size={12} />
          </a>
          <span className="text-muted-fg">&bull;</span>
          <a
            href="https://peps.python.org/pep-0617/"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 text-primary hover:underline"
          >
            <span>PEP 617: New PEG Parser for CPython</span>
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
            Ready to Test Your Precedence Skills?
          </h2>
          <p className="text-xs sm:text-sm text-muted-fg leading-relaxed">
            Solve the financial formula debugging lab, configure secure authorization gates, and take the lesson quiz to cement your developer mastery.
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
              <span>Deterministic Formulas</span>
            </div>
            <p className="text-xs text-muted-fg">Group algebraic terms with explicit parens to guarantee invariant outcomes.</p>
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
