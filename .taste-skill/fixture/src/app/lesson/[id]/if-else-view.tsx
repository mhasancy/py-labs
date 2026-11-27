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
import lessonData from "@/content/lessons-public/if-else.json";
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
  { id: "execution-architecture", label: "03 / Branch Pipeline" },
  { id: "comparison-matrix", label: "04 / Branching Matrix" },
  { id: "syntax-reference", label: "05 / Syntax Sandbox" },
  { id: "walkthroughs", label: "06 / Walkthroughs" },
  { id: "anti-patterns", label: "07 / Anti-Patterns" },
  { id: "real-world", label: "08 / Real-World Systems" },
  { id: "case-study", label: "09 / Stripe Radar Case Study" },
  { id: "guided-exercises", label: "10 / Guided Labs" },
  { id: "practice-tasks", label: "11 / Practice Tasks" },
  { id: "takeaways-glossary", label: "12 / Key Takeaways" },
  { id: "quiz-booster", label: "13 / Quiz Booster" },
  { id: "faq-reference", label: "14 / Study Guide" },
];

export function IfElseView({ lesson, signedIn = false }: { lesson: LessonSummary; signedIn?: boolean }) {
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
      token: "status =",
      name: "Assignment Target & Scope Binding",
      role: "Variable binding target receiving the final evaluated branch outcome.",
      syntax: "identifier = <expression>",
      rules: "In Python, variables defined or assigned inside if-else blocks share the enclosing function or module scope. Unlike C or Java, if blocks do not create block scope.",
      underTheHood: "Emits STORE_FAST in functions or STORE_NAME in module scope, referencing the object pointer produced by whichever branch evaluated.",
      pitfall: "Accidentally using assignment '=' inside conditional expressions instead of equality '=='. Writing 'if x = 5:' produces an immediate SyntaxError at parse time.",
    },
    {
      token: "\"Approved\" if",
      name: "Ternary Consequent & Conditional Gate",
      role: "Inline conditional expression (PEP 308) designating positive branch outcome.",
      syntax: "<true_expr> if <condition> else <false_expr>",
      rules: "Evaluates the condition first. If truthy, evaluates and yields the left-hand expression. If falsy, the left-hand expression is completely skipped (lazy branch evaluation).",
      underTheHood: "Emits POP_JUMP_IF_FALSE. If the condition is false, the VM jumps over the LOAD_CONST 'Approved' instruction directly to the 'else' branch.",
      pitfall: "Writing ternary expressions with complex multi-step side effects. Ternary expressions should be reserved for clean, single-expression value selections.",
    },
    {
      token: "score >= 750",
      name: "Relational Boundary Comparison",
      role: "Mathematical inequality comparing numerical operand against credit threshold.",
      syntax: "<expression> >= <expression>",
      rules: "Dispatches to type(score).__ge__(score, 750). Returns a boolean True or False. Both operands must support ordered comparison.",
      underTheHood: "Emits COMPARE_OP (>=). In CPython's evaluation loop, PyObject_RichCompareBool evaluates the relationship directly in C.",
      pitfall: "Comparing incompatible types, such as comparing a string input to an integer ('750' >= 750), which raises a TypeError in Python 3.",
    },
    {
      token: "and not is_flagged",
      name: "Short-Circuit Guard Conjunction",
      role: "Compound logical conjunction enforcing clean compliance checks.",
      syntax: "and not <expression>",
      rules: "Binds tighter than 'or', but looser than 'not' and comparisons. If the left side (score >= 750) evaluates False, this right-hand condition is never evaluated.",
      underTheHood: "Emits UNARY_NOT followed by JUMP_IF_FALSE_OR_POP. The VM pops the condition and jumps immediately if any conjoined clause fails.",
      pitfall: "Omitting parentheses when combining 'and' with 'or' in complex authorization rules, which can inadvertently grant privileges to unauthorized actors.",
    },
    {
      token: "else \"Review\"",
      name: "Fallback Alternative Branch",
      role: "Default branch executed whenever the primary condition evaluates falsy.",
      syntax: "else <false_expr>",
      rules: "Guarantees that the assignment expression always produces a valid PyObject* reference regardless of condition outcome. Mandatory in ternary expressions.",
      underTheHood: "Emits LOAD_CONST 'Review' targeting the evaluation stack before control flow reunites at the terminal instruction.",
      pitfall: "In ternary expressions, the 'else' clause is strictly required by grammar; omitting 'else' produces an unrecoverable SyntaxError.",
    },
  ];

  // Section 03 - Execution Architecture State
  const [activeStage, setActiveStage] = useState(0);
  const [pipelineMode, setPipelineMode] = useState<"stepper" | "flow">("stepper");

  const architectureStages = [
    {
      number: "01",
      title: "Condition Stack Push & Truthiness Probe",
      actor: "CPython Virtual Machine (Python/ceval.c)",
      mechanism: "The evaluation loop executes the condition expression, pushing the resulting PyObject* onto the operand evaluation stack.",
      byteops: ["LOAD_FAST score", "LOAD_CONST 750", "COMPARE_OP (>=", "PyObject_IsTrue(TOS)"],
      details: "CPython checks truthiness using PyObject_IsTrue(). If the object defines __bool__(), it calls it; otherwise it checks __len__() != 0.",
    },
    {
      number: "02",
      title: "POP_JUMP_IF_FALSE Conditional Branching",
      actor: "CPython Virtual Machine Interpreter",
      mechanism: "The VM inspects the boolean result. If falsy, it pops the stack and jumps the bytecode instruction pointer directly to the next elif or else block.",
      byteops: ["POP_JUMP_IF_FALSE target_offset", "Instruction Pointer (IP) updated", "False path skips indented block"],
      details: "In Python 3.11+, specialized jump instructions (like POP_JUMP_FORWARD_IF_FALSE) enhance CPU branch prediction cache locality.",
    },
    {
      number: "03",
      title: "Branch Execution & JUMP_FORWARD Skip",
      actor: "CPython Code Generator & PVM",
      mechanism: "When a branch condition evaluates truthy, its indented instructions execute. At the end of the block, an unconditional forward jump bypasses all remaining branches.",
      byteops: ["Execute block statements...", "JUMP_FORWARD end_of_if_construct", "Bypasses all subsequent elif/else blocks"],
      details: "This compiler guarantee ensures that once a condition in an if-elif-else ladder succeeds, none of the remaining conditions are ever evaluated.",
    },
    {
      number: "04",
      title: "Stack Normalization & Instruction Resumption",
      actor: "CPython Frame Evaluator",
      mechanism: "All execution paths converge at the instruction immediately following the if-elif-else construct, resuming linear bytecode dispatch.",
      byteops: ["IP arrives at target_offset", "Local variable bindings committed", "Proceed to next statement in frame"],
      details: "Variables assigned inside the selected branch remain bound in the local namespace array (fastlocals) for subsequent use.",
    },
  ];

  // Section 04 - Branching Comparison Matrix State
  const [matrixView, setMatrixView] = useState<"tabs" | "table">("tabs");
  const [activeMatrixTab, setActiveMatrixTab] = useState(0);

  const matrixComparisons = [
    {
      category: "Flat Guard Clauses vs The Arrow Anti-Pattern",
      pythonWay: "if not valid: return None (Early exit keeps happy path flat)",
      otherWay: "if valid:\n    if active:\n        if authorized:\n            return True",
      pitfall: "The 'Pyramid of Doom' causes code to drift rightwards across the editor, making error handling and testing painful.",
      verdict: "Adopt guard clauses: check validation and error conditions early and return immediately, keeping main logic at zero indentation.",
      cpythonDetail: "Early returns emit immediate RETURN_VALUE instructions, discarding local frame allocations without traversing redundant jump trees.",
    },
    {
      category: "if-elif Ladder vs Multiple Independent if Statements",
      pythonWay: "if score >= 90: grade = 'A'\nelif score >= 80: grade = 'B'",
      otherWay: "if score >= 90: grade = 'A'\nif score >= 80: grade = 'B' (Overwrites A with B!)",
      pitfall: "Independent 'if' blocks execute sequentially. A score of 95 matches both, leaving grade set to 'B' instead of 'A'!",
      verdict: "Use 'elif' when conditions are mutually exclusive. Exactly one branch executes.",
      cpythonDetail: "An 'if-elif' structure emits JUMP_FORWARD to bypass remaining branches upon the first match; independent 'if's evaluate every condition.",
    },
    {
      category: "Ternary Conditional Expression vs Multi-line if-else",
      pythonWay: "status = 'Active' if is_online else 'Offline'",
      otherWay: "if is_online:\n    status = 'Active'\nelse:\n    status = 'Offline'",
      pitfall: "Writing 4 lines of boilerplate for a simple variable assignment clutters functions and obscures primary intent.",
      verdict: "Use ternary conditional expressions for clean inline value assignments; use multi-line if-else for blocks with multiple statements.",
      cpythonDetail: "Ternary expressions compile into compact bytecode with fewer frame scope lookups.",
    },
    {
      category: "if-elif Ladder vs Python 3.10+ match...case",
      pythonWay: "match status_code:\n    case 200: ...\n    case 401 | 403: ...\n    case _: ...",
      otherWay: "if status_code == 200: ...\nelif status_code == 401 or status_code == 403: ...",
      pitfall: "Long if-elif chains checking identical variable equalities are verbose and prone to typo bugs.",
      verdict: "Use match...case when dispatching against discrete literals, HTTP codes, or enums; use if-elif for continuous numeric range intervals.",
      cpythonDetail: "match...case compiles into specialized MATCH_MAPPING, MATCH_SEQUENCE, and pattern matching opcodes.",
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
              Module 02 &bull; Lesson 04
            </span>
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full border border-border bg-bg-subtle text-foreground font-mono text-2xs">
              Control Flow &amp; Branching
            </span>
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full border border-emerald-500/30 bg-emerald-500/5 text-emerald-600 dark:text-emerald-400 font-mono text-2xs">
              Guard Clauses &amp; Pattern Matching
            </span>
          </div>

          <h1 className="text-2xl sm:text-3xl md:text-4xl font-black tracking-tight text-foreground">
            {lesson.title}
          </h1>

          <p className="text-sm sm:text-base text-muted-fg leading-relaxed max-w-3xl">
            {enriched.why_this_matters ||
              "Master Python's conditional decision structures, chained inequalities, ternary expressions, early-exit guard clauses, and structural pattern matching to construct resilient software architectures."}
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
            The Mechanics of Conditional Branching &amp; Virtual Machine Jumps
          </h2>
          <div className="text-sm text-foreground/90 leading-relaxed space-y-3 font-normal">
            <p>
              In pure sequential execution, a CPU advances its instruction pointer linearly down a program text. Dynamic intelligence requires deviation: validating credentials before opening database connections, rejecting anomalous transactions before credit cards charge, or decelerating autonomous vehicles when radar spots obstacles.
            </p>
            <p>
              Python expresses decision branching through <code>if...elif...else</code> constructs and modern <strong>structural pattern matching (<code>match...case</code>, PEP 634)</strong>. Rather than using curly braces, Python implements the <strong>off-side rule</strong>, utilizing significant 4-space indentation to define lexical scope.
            </p>
          </div>
        </div>

        {/* 3 Architectural Pillars */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5 pt-2">
          <div className="rounded-2xl border border-border bg-card p-4 sm:p-5 space-y-2.5 shadow-xs hover:border-primary/40 transition-all">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-primary flex items-center gap-1.5">
                <Cpu size={14} />
                1. Bytecode Jump Opcodes
              </span>
              <span className="text-3xs font-mono font-semibold px-2 py-0.5 rounded-full bg-primary/10 text-primary border border-primary/20">
                PVM Core
              </span>
            </div>
            <p className="text-xs text-foreground/90 leading-relaxed font-medium">
              CPython evaluates branch conditions using <code>POP_JUMP_IF_FALSE</code>. When a branch succeeds, an unconditional <code>JUMP_FORWARD</code> instruction guarantees that remaining <code>elif</code> or <code>else</code> blocks are completely bypassed.
            </p>
          </div>

          <div className="rounded-2xl border border-border bg-card p-4 sm:p-5 space-y-2.5 shadow-xs hover:border-amber-500/40 transition-all">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-amber-600 dark:text-amber-400 flex items-center gap-1.5">
                <Sliders size={14} />
                2. Chained Comparison Optimization
              </span>
              <span className="text-3xs font-mono font-semibold px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-300 border border-amber-500/20">
                Syntax
              </span>
            </div>
            <p className="text-xs text-foreground/90 leading-relaxed font-medium">
              Expressions like <code>10 &lt;= x &lt;= 50</code> compile cleanly into <code>(10 &lt;= x) and (x &lt;= 50)</code>. Crucially, the middle operand <code>x</code> is evaluated <strong>exactly once</strong>, preventing redundant computation.
            </p>
          </div>

          <div className="rounded-2xl border border-border bg-card p-4 sm:p-5 space-y-2.5 shadow-xs hover:border-emerald-500/40 transition-all">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5">
                <Zap size={14} />
                3. Guard Clause Flattening
              </span>
              <span className="text-3xs font-mono font-semibold px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-300 border border-emerald-500/20">
                Architecture
              </span>
            </div>
            <p className="text-xs text-foreground/90 leading-relaxed font-medium">
              Inverting conditions into early-return guard clauses eliminates the deeply nested &quot;Arrow Anti-Pattern&quot; (Pyramid of Doom), keeping the primary happy path flat at zero indentation.
            </p>
          </div>
        </div>

        {/* Real-World Analogy Callout Card */}
        <div className="rounded-2xl border border-amber-500/30 bg-amber-500/5 p-4 sm:p-5 space-y-2">
          <div className="flex items-center gap-2 text-xs font-bold text-amber-600 dark:text-amber-400">
            <Lightbulb size={15} />
            <span>Think of it like this: The Railway Switch Track &amp; Inspection Siding</span>
          </div>
          <p className="text-xs sm:text-sm text-foreground/90 leading-relaxed">
            Think of conditional branching like a railway switch yard. A locomotive speeds along the main line. At each switch (<strong>if / elif</strong>), a track sensor reads the signal. If the signal is green (<code>True</code>), the switch throws, sending the train into that specific route. Immediately after the train enters, the line merges past all remaining switches via an express bypass track (<code>JUMP_FORWARD</code>), preventing the train from ever hitting the other sidings. Guard clauses act like early safety derailers at the yard entrance—ejecting bad train cars immediately before they can enter and stall the primary rail yard!
          </p>
        </div>

        {/* Side-by-Side Language Contrast Card */}
        <div className="rounded-2xl border border-border bg-card p-4 sm:p-5 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-bold text-foreground">
              <Globe size={15} className="text-primary" />
              <span>Side-by-Side Contrast: C / Java / JS vs Python Branching Design</span>
            </div>
            <span className="text-3xs font-mono text-muted-fg uppercase">Syntax &amp; Scope Philosophy</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            <div className="rounded-xl border border-border/70 bg-bg-subtle/50 p-3.5 space-y-2">
              <div className="font-bold text-foreground flex items-center gap-1.5">
                <span className="h-1.5 w-1.5 rounded-full bg-rose-500" />
                <span>C / Java Curly Braces &amp; Assignment Traps</span>
              </div>
              <p className="text-muted-fg leading-relaxed text-2xs">
                In C, writing <code>if (x = 5)</code> accidentally assigns <code>5</code> to <code>x</code> and evaluates truthy, creating notorious bugs. Furthermore, single-line unbraced <code>if</code> statements suffer from the &quot;dangling else&quot; ambiguity (as seen in Apple&apos;s famous iOS <code>goto fail;</code> SSL bug).
              </p>
              <div className="rounded-lg bg-card p-2 font-mono text-3xs text-foreground/90 border border-border">
                {`// C/Java: Accidental assignment danger\nif (role = "admin") { // Bugs silently in C!\n    grantAccess();\n}`}
              </div>
            </div>

            <div className="rounded-xl border border-border/70 bg-bg-subtle/50 p-3.5 space-y-2">
              <div className="font-bold text-foreground flex items-center gap-1.5">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                <span>Python Significant Indentation &amp; Syntax Guarantees</span>
              </div>
              <p className="text-muted-fg leading-relaxed text-2xs">
                Python&apos;s parser explicitly forbids assignment <code>=</code> inside <code>if</code> conditions, converting typos into compile-time SyntaxErrors. Indentation is mandatory, completely eliminating dangling else bugs and missing-brace vulnerabilities.
              </p>
              <div className="rounded-lg bg-card p-2 font-mono text-3xs text-foreground/90 border border-border">
                {`# Python: Safe syntax and chained inequalities\nif 18 <= age <= 65 and is_verified:\n    grant_access()\n# if role = "admin": -> SyntaxError at compile time!`}
              </div>
            </div>
          </div>

          <div className="pt-2">
            <CodeCard
              code={`# Try Python's chained comparisons and guard clauses\ndef assess_credit(score: int, is_flagged: bool) -> str:\n    # Guard clause: early exit on fraud flags\n    if is_flagged:\n        return "DECLINED: Security Flag"\n        \n    # Chained comparison and inline ternary\n    if 750 <= score <= 850:\n        return "TIER_1: Prime Preferred"\n    elif 650 <= score < 750:\n        return "TIER_2: Standard Approval"\n    return "TIER_3: Subprime / Review"\n\nprint("Score 800:", assess_credit(800, False))\nprint("Score 700:", assess_credit(700, False))\nprint("Score 800 Flagged:", assess_credit(800, True))`}
              runnable={true}
            />
          </div>
        </div>

        {/* 4-Card Domain Architecture Glossary Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-1">
          <div className="rounded-xl border border-border/70 bg-card p-3.5 space-y-1.5 shadow-2xs">
            <div className="text-xs font-bold text-foreground">POP_JUMP_IF_FALSE</div>
            <p className="text-2xs text-muted-fg leading-relaxed">
              Virtual machine opcode popping TOS truthiness and diverting instruction pointers to alternative branches on zero.
            </p>
          </div>
          <div className="rounded-xl border border-border/70 bg-card p-3.5 space-y-1.5 shadow-2xs">
            <div className="text-xs font-bold text-foreground">The Off-Side Rule</div>
            <p className="text-2xs text-muted-fg leading-relaxed">
              Syntactic rule where lexical indentation depth establishes block boundaries via <code>INDENT</code> and <code>DEDENT</code> tokens.
            </p>
          </div>
          <div className="rounded-xl border border-border/70 bg-card p-3.5 space-y-1.5 shadow-2xs">
            <div className="text-xs font-bold text-foreground">Chained Inequalities</div>
            <p className="text-2xs text-muted-fg leading-relaxed">
              <code>a &lt; b &lt; c</code> compiles into <code>(a &lt; b) and (b &lt; c)</code> with single evaluation of intermediate sub-expressions.
            </p>
          </div>
          <div className="rounded-xl border border-border/70 bg-card p-3.5 space-y-1.5 shadow-2xs">
            <div className="text-xs font-bold text-foreground">match...case (PEP 634)</div>
            <p className="text-2xs text-muted-fg leading-relaxed">
              Structural pattern matching with destructuring, pattern guards, and <code>case _</code> wildcards introduced in Python 3.10.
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
            Dissecting a Production Credit Authorization Statement
          </h2>
          <p className="text-xs sm:text-sm text-muted-fg leading-relaxed">
            Click each constituent token of this credit risk decision statement to inspect assignment scopes, relational comparisons, and bytecode branch jumps.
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
                Control Flow Component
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
                <span>if...elif...else</span>
              </div>
              <div className="text-2xs text-muted-fg pl-4">Mutually exclusive ladders</div>
            </div>
            <div className="rounded-xl border border-border/70 bg-bg-subtle/40 p-2.5 space-y-0.5">
              <div className="text-xs font-bold text-foreground flex items-center gap-1.5">
                <Check size={13} className="text-primary shrink-0" />
                <span>Chained Inequalities</span>
              </div>
              <div className="text-2xs text-muted-fg pl-4">a &lt;= b &lt;= c single eval</div>
            </div>
            <div className="rounded-xl border border-border/70 bg-bg-subtle/40 p-2.5 space-y-0.5">
              <div className="text-xs font-bold text-foreground flex items-center gap-1.5">
                <Check size={13} className="text-primary shrink-0" />
                <span>Ternary x if C else y</span>
              </div>
              <div className="text-2xs text-muted-fg pl-4">Inline value selection</div>
            </div>
            <div className="rounded-xl border border-border/70 bg-bg-subtle/40 p-2.5 space-y-0.5">
              <div className="text-xs font-bold text-foreground flex items-center gap-1.5">
                <Check size={13} className="text-primary shrink-0" />
                <span>Early Guard Clauses</span>
              </div>
              <div className="text-2xs text-muted-fg pl-4">Flatten nested pyramids</div>
            </div>
            <div className="rounded-xl border border-border/70 bg-bg-subtle/40 p-2.5 space-y-0.5">
              <div className="text-xs font-bold text-foreground flex items-center gap-1.5">
                <Check size={13} className="text-primary shrink-0" />
                <span>match...case</span>
              </div>
              <div className="text-2xs text-muted-fg pl-4">PEP 634 pattern dispatch</div>
            </div>
          </div>
        </div>
      </section>

      {/* =========================================================================
          SECTION 03: EXECUTION ARCHITECTURE (CPython Branch Pipeline Stepper vs Flow)
      ========================================================================= */}
      <section id="execution-architecture" className="space-y-6 pt-6 border-t border-border">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-mono font-semibold text-primary uppercase tracking-wider">
            <Cpu size={14} />
            <span>03 / Branch Pipeline</span>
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
            The CPython Bytecode Jump &amp; Evaluation Lifecycle
          </h2>
          <p className="text-xs sm:text-sm text-muted-fg leading-relaxed">
            Follow how the Python Virtual Machine evaluates boolean truthiness, executes conditional jumps, and skips dormant blocks.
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
            <span>04 / Branching Matrix</span>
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
            Architectural Trade-offs: Branching Patterns &amp; Clean Code
          </h2>
          <p className="text-xs sm:text-sm text-muted-fg leading-relaxed">
            Compare flat guard clauses against nested pyramids, mutally exclusive ladders against independent if blocks, and pattern matching against ladder chains.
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
                  {item.category.split(" ")[0]}
                </button>
              ))}
            </div>

            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 text-xs">
                <div className="rounded-xl border border-border/80 bg-bg-subtle/50 p-4 space-y-2">
                  <div className="font-bold text-foreground flex items-center gap-1.5">
                    <CheckCircle2 size={14} className="text-primary" />
                    <span>Idiomatic Clean Pattern</span>
                  </div>
                  <pre className="font-mono text-2xs text-primary bg-card p-2 rounded-lg border border-border whitespace-pre-wrap">
                    {matrixComparisons[activeMatrixTab].pythonWay}
                  </pre>
                </div>

                <div className="rounded-xl border border-border/80 bg-bg-subtle/50 p-4 space-y-2">
                  <div className="font-bold text-foreground flex items-center gap-1.5">
                    <Globe size={14} className="text-muted-fg" />
                    <span>Fragile or Anti-Pattern Variant</span>
                  </div>
                  <pre className="font-mono text-2xs text-muted-fg bg-card p-2 rounded-lg border border-border whitespace-pre-wrap">
                    {matrixComparisons[activeMatrixTab].otherWay}
                  </pre>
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
                      <td className="p-3.5 font-mono text-2xs text-primary whitespace-pre-wrap">{row.pythonWay}</td>
                      <td className="p-3.5 font-mono text-2xs text-muted-fg whitespace-pre-wrap">{row.otherWay}</td>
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
            Complete Conditional Branching Syntax Sandbox
          </h2>
          <p className="text-xs sm:text-sm text-muted-fg leading-relaxed">
            Execute these 15 real-world branching patterns in your browser, covering chained comparisons, truthiness checks, guard clauses, and match...case statements.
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
            Progressive Code Walkthroughs: From Academic Honors to API Gateways
          </h2>
          <p className="text-xs sm:text-sm text-muted-fg leading-relaxed">
            Follow 3 industry architectures illustrating academic grading boundaries, e-commerce discount matrices, and edge API security gateway filters.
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
            Six Critical Conditional Branching Anti-Patterns
          </h2>
          <p className="text-xs sm:text-sm text-muted-fg leading-relaxed">
            Avoid assignment vs comparison bugs, redundant boolean checks, deeply nested arrow pyramids, and unidiomatic collection emptiness traps.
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
            {["all", "fintech", "cloud", "robotics", "healthcare"].map((tab) => (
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
            How Industry Giants Structure Critical Decision Logic
          </h2>
          <p className="text-xs sm:text-sm text-muted-fg leading-relaxed">
            From Stripe fraud classification to Kubernetes horizontal pod autoscalers, LiDAR obstacle collision avoidance, and hospital emergency triage.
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
          SECTION 09: INDUSTRY ARCHITECTURE CASE STUDY (Stripe Radar)
      ========================================================================= */}
      {caseStudy && (
        <section id="case-study" className="space-y-6 pt-6 border-t border-border">
          <div className="flex items-center gap-2 text-xs font-mono font-semibold text-primary uppercase tracking-wider">
            <Server size={14} />
            <span>09 / Stripe Radar Case Study</span>
          </div>

          <div className="rounded-2xl border border-border bg-card p-5 sm:p-7 space-y-6 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/80 pb-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-mono font-bold text-primary uppercase tracking-wider">
                    Fraud Detection Architecture
                  </span>
                  <span className="inline-flex items-center px-2 py-0.5 rounded-full border border-emerald-500/30 bg-emerald-500/5 text-emerald-600 dark:text-emerald-400 font-mono text-3xs font-semibold">
                    Production Architecture
                  </span>
                </div>
                <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
                  {caseStudy.company}: Fraud Screening Rule Evaluation Engine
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
                  Radar Short-Circuit Guard Clause Rule Pattern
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
            Guided Branching Labs &amp; Interactive Debugging
          </h2>
          <p className="text-xs sm:text-sm text-muted-fg leading-relaxed">
            Classify number sign and parity, build mortgage pre-approval risk tier evaluators, and construct pattern-matched HTTP status code routers.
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
            Construct warehouse logistics rating calculators and employee overtime payroll engines without starter scaffolding.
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
          SECTION 12: KEY TAKEAWAYS & GLOSSARY (Glossary Grid + Branch Reference Table)
      ========================================================================= */}
      <section id="takeaways-glossary" className="space-y-6 pt-6 border-t border-border">
        <div className="flex items-center gap-2 text-xs font-mono font-semibold text-primary uppercase tracking-wider">
          <BookOpen size={14} />
          <span>12 / Key Takeaways &amp; Glossary</span>
        </div>

        <div className="space-y-2">
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
            Conditional Branching Reference Summary
          </h2>
          <p className="text-xs sm:text-sm text-muted-fg leading-relaxed">
            Review foundational guidelines for structuring clean decision trees, implementing early exits, and avoiding branching traps.
          </p>
        </div>

        {/* 4-Card Glossary Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          <div className="rounded-2xl border border-border bg-card p-4 space-y-2 shadow-2xs hover:border-primary/40 transition-colors">
            <div className="text-xs font-bold text-primary flex items-center gap-1.5">
              <Cpu size={14} />
              <span>Guard Clauses</span>
            </div>
            <p className="text-2xs text-muted-fg leading-relaxed">
              Early-exit statements handling boundary checks and invalid parameters at the top of functions, keeping primary logic flat.
            </p>
          </div>

          <div className="rounded-2xl border border-border bg-card p-4 space-y-2 shadow-2xs hover:border-amber-500/40 transition-colors">
            <div className="text-xs font-bold text-amber-600 dark:text-amber-400 flex items-center gap-1.5">
              <Sliders size={14} />
              <span>Chained Checks</span>
            </div>
            <p className="text-2xs text-muted-fg leading-relaxed">
              <code>min &lt;= x &lt;= max</code> evaluates the middle expression exactly once, offering expressive mathematical interval verification.
            </p>
          </div>

          <div className="rounded-2xl border border-border bg-card p-4 space-y-2 shadow-2xs hover:border-emerald-500/40 transition-colors">
            <div className="text-xs font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5">
              <Zap size={14} />
              <span>Ternary Assignments</span>
            </div>
            <p className="text-2xs text-muted-fg leading-relaxed">
              <code>a if condition else b</code> evaluates lazily, concisely selecting values without verbose multi-line statement blocks.
            </p>
          </div>

          <div className="rounded-2xl border border-border bg-card p-4 space-y-2 shadow-2xs hover:border-violet-500/40 transition-colors">
            <div className="text-xs font-bold text-violet-600 dark:text-violet-400 flex items-center gap-1.5">
              <Sparkles size={14} />
              <span>Pattern Matching</span>
            </div>
            <p className="text-2xs text-muted-fg leading-relaxed">
              <code>match...case</code> constructs (PEP 634) provide declarative value, sequence, and mapping dispatch with wildcard <code>case _</code> fallbacks.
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

        {/* Quick Branching Architecture Table */}
        <div className="rounded-2xl border border-border bg-card overflow-hidden shadow-xs">
          <div className="p-3.5 bg-bg-subtle border-b border-border flex items-center justify-between">
            <span className="text-xs font-bold text-foreground">Decision Control Flow Constructs Summary</span>
            <span className="text-3xs font-mono text-muted-fg">CPython Standards</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-border/80 font-mono text-2xs text-muted-fg bg-bg-subtle/40 uppercase">
                  <th className="p-2.5 sm:p-3">Construct</th>
                  <th className="p-2.5 sm:p-3">Primary Purpose</th>
                  <th className="p-2.5 sm:p-3">Bytecode Mechanism</th>
                  <th className="p-2.5 sm:p-3">Best Practice Guideline</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60 font-mono text-2xs">
                <tr>
                  <td className="p-2.5 sm:p-3 font-bold text-primary">if statement</td>
                  <td className="p-2.5 sm:p-3 font-sans">Single conditional execution gate</td>
                  <td className="p-2.5 sm:p-3">POP_JUMP_IF_FALSE</td>
                  <td className="p-2.5 sm:p-3 font-sans">Use for early guard clauses and validation checks.</td>
                </tr>
                <tr>
                  <td className="p-2.5 sm:p-3 font-bold text-amber-500">if...elif...else</td>
                  <td className="p-2.5 sm:p-3 font-sans">Mutually exclusive multi-range branching</td>
                  <td className="p-2.5 sm:p-3 text-amber-600 dark:text-amber-400">JUMP_FORWARD on match</td>
                  <td className="p-2.5 sm:p-3 font-sans">Evaluate continuous numeric intervals in descending order.</td>
                </tr>
                <tr>
                  <td className="p-2.5 sm:p-3 font-bold text-emerald-500">x if cond else y</td>
                  <td className="p-2.5 sm:p-3 font-sans">Ternary value selection expression</td>
                  <td className="p-2.5 sm:p-3 text-emerald-600 dark:text-emerald-400">Lazy branch jump</td>
                  <td className="p-2.5 sm:p-3 font-sans">Keep clean on a single line; avoid nested ternaries.</td>
                </tr>
                <tr>
                  <td className="p-2.5 sm:p-3 font-bold text-violet-500">match...case</td>
                  <td className="p-2.5 sm:p-3 font-sans">Structural pattern matching &amp; enum routing</td>
                  <td className="p-2.5 sm:p-3 text-violet-600 dark:text-violet-400">MATCH_MAPPING / SEQUENCE</td>
                  <td className="p-2.5 sm:p-3 font-sans">Use for discrete literals and protocol token matching.</td>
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
            Test Your Mastery: Conditional Decision Structures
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
                        <span>Incorrect. Notice the control flow rule below:</span>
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
            <span>Growth Mindset: Embrace Flat, Simple Logic</span>
          </div>
          <p className="text-xs sm:text-sm text-foreground/90 leading-relaxed">
            The hallmark of a senior software engineer is not complex, deeply nested logic—it is the discipline to write flat, transparent code that reads like clear English prose. By applying early-return guard clauses and concise chained comparisons, you make your software easy to debug, easy to test, and effortless to maintain.
          </p>
        </div>

        <div className="space-y-2">
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
            Frequently Asked Questions
          </h2>
          <p className="text-xs sm:text-sm text-muted-fg leading-relaxed">
            Architectural insights into if-elif ladders, boolean equality pitfalls, guard clauses, and pattern matching.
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
              "Python guard clauses bouncer pattern arrow anti pattern",
              "PEP 634 structural pattern matching match case tutorial",
              "CPython POP_JUMP_IF_FALSE bytecode instruction ceval",
              "Python chained comparisons single evaluation optimization",
              "Python ternary conditional expression PEP 308 syntax",
              "Python truthiness protocols __bool__ __len__ performance",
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
            href="/reference/builtins/bool"
            className="rounded-2xl border border-border bg-card p-4 space-y-1.5 shadow-2xs hover:border-primary/40 transition-colors group"
          >
            <div className="text-xs font-bold text-foreground group-hover:text-primary flex items-center justify-between">
              <span>bool()</span>
              <ArrowRight size={13} className="text-muted-fg group-hover:text-primary transition-transform group-hover:translate-x-0.5" />
            </div>
            <p className="text-2xs text-muted-fg leading-relaxed">
              Standard boolean constructor converting objects to True or False under PyObject_IsTrue.
            </p>
          </Link>

          <Link
            href="/reference/builtins/all"
            className="rounded-2xl border border-border bg-card p-4 space-y-1.5 shadow-2xs hover:border-primary/40 transition-colors group"
          >
            <div className="text-xs font-bold text-foreground group-hover:text-primary flex items-center justify-between">
              <span>all()</span>
              <ArrowRight size={13} className="text-muted-fg group-hover:text-primary transition-transform group-hover:translate-x-0.5" />
            </div>
            <p className="text-2xs text-muted-fg leading-relaxed">
              Short-circuit testing: returns True if every element in an iterable evaluates truthy.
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
              Short-circuit testing: returns True as soon as any element in an iterable evaluates truthy.
            </p>
          </Link>
        </div>

        {/* Authoritative Documentation Links */}
        <div className="flex flex-wrap items-center gap-3 pt-2 text-xs font-mono">
          <a
            href="https://docs.python.org/3/reference/compound_stmts.html#the-if-statement"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 text-primary hover:underline"
          >
            <span>Python 3 Compound Statements: The if Statement</span>
            <ExternalLink size={12} />
          </a>
          <span className="text-muted-fg">&bull;</span>
          <a
            href="https://peps.python.org/pep-0634/"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 text-primary hover:underline"
          >
            <span>PEP 634: Structural Pattern Matching Specification</span>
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
            Ready to Build Resilient Branching Logic?
          </h2>
          <p className="text-xs sm:text-sm text-muted-fg leading-relaxed">
            Solve number sign and parity challenges, build mortgage loan pre-approval engines, and take the lesson quiz to verify your conditional branching mastery.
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
              <span>Flat Guard Clauses</span>
            </div>
            <p className="text-xs text-muted-fg">Eliminate deeply nested arrow pyramids and structure clean early exits.</p>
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
