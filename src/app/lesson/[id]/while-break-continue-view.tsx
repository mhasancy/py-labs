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
  ArrowRight,
} from "lucide-react";
import { CodeCard } from "@/components/code";
import type { LessonSummary } from "@/lib/assessment-contract";
import lessonData from "@/content/lessons-public/while-break-continue.json";
import { useLessonSecrets } from "./use-lesson-secrets";
import { parseTierHeading } from "@/lib/level-tiers";
import { renderCodePills, focusRing, RevealNotice } from "./shared";

const NAV_ITEMS = [
  { id: "foundations", label: "01 / Foundations" },
  { id: "syntax-anatomy", label: "02 / Syntax Anatomy" },
  { id: "execution-architecture", label: "03 / Jump Engine" },
  { id: "comparison-matrix", label: "04 / Flow Matrix" },
  { id: "syntax-reference", label: "05 / Syntax Sandbox" },
  { id: "walkthroughs", label: "06 / Walkthroughs" },
  { id: "anti-patterns", label: "07 / Anti-Patterns" },
  { id: "real-world", label: "08 / Real-World Systems" },
  { id: "case-study", label: "09 / AWS SDK Case Study" },
  { id: "guided-exercises", label: "10 / Guided Labs" },
  { id: "practice-tasks", label: "11 / Practice Tasks" },
  { id: "takeaways-glossary", label: "12 / Key Takeaways" },
  { id: "quiz-booster", label: "13 / Quiz Booster" },
  { id: "faq-reference", label: "14 / Study Guide" },
];

export function WhileBreakContinueView({ lesson, signedIn = false }: { lesson: LessonSummary; signedIn?: boolean }) {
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
      token: "while",
      name: "Indefinite Loop Initiation Keyword",
      role: "Keyword establishing a conditional repetition block that executes as long as the condition evaluates truthy.",
      syntax: "while <condition>:",
      rules: "Evaluates the condition expression at the loop entry and after every completed iteration. If initially falsy, the loop body never runs.",
      underTheHood: "Emits POP_JUMP_FORWARD_IF_FALSE instruction targeting the instruction following the loop block (or its loop else block).",
      pitfall: "Writing 'while True:' without an internal sleep or I/O wait, pegging the host CPU core at 100% capacity.",
    },
    {
      token: "attempt < max_retries",
      name: "Termination Condition & Invariant",
      role: "Boolean expression guarding the loop entry; must eventually evaluate to False to prevent infinite looping.",
      syntax: "<expression> <relational_op> <expression>",
      rules: "Every counting loop must mutate its invariant variable inside the loop body (e.g. attempt += 1).",
      underTheHood: "Dispatches to PyObject_RichCompareBool in CPython evaluation loop, pushing boolean result to operand stack.",
      pitfall: "Missing the counter increment (attempt += 1), creating a permanent infinite loop that freezes user programs.",
    },
    {
      token: ": (Suite Colon)",
      name: "Lexical Suite Boundary Marker",
      role: "Syntactic punctuation introducing the indented block of statements executed while condition holds.",
      syntax: ":",
      rules: "Mandatory punctuation. Empty bodies require a syntactic placeholder statement such as 'pass' or '...'.",
      underTheHood: "Records the loop checkpoint offset in the bytecode compiler for backward jump instructions (JUMP_BACKWARD).",
      pitfall: "Omitting the colon (SyntaxError) or inconsistent 4-space indentation across nested statements.",
    },
    {
      token: "break",
      name: "Unconditional Forward Jump (Emergency Exit)",
      role: "Immediately terminates the innermost enclosing loop and bypasses any attached loop else block.",
      syntax: "break",
      rules: "Valid only inside a loop body. Exits only the single innermost loop; outer loops continue running.",
      underTheHood: "Emits JUMP_FORWARD targeting the instruction immediately following the loop AND its else clause.",
      pitfall: "Expecting break to terminate multiple levels of nested loops simultaneously; it only terminates the immediate parent loop.",
    },
    {
      token: "continue",
      name: "Iteration Bypass & Jump to Top",
      role: "Abandons the remainder of the current iteration, jumping directly back to the while condition evaluation.",
      syntax: "continue",
      rules: "Valid only inside a loop body. Any statements located after continue in the suite are skipped for that iteration.",
      underTheHood: "Emits JUMP_BACKWARD targeting the loop header condition evaluation.",
      pitfall: "Placing continue before the counter increment (i += 1), causing the loop to skip the increment and repeat forever at that index.",
    },
    {
      token: "else:",
      name: "Natural Completion Fallback Suite",
      role: "Unique Python clause executed if and only if the loop terminates naturally without hitting a break.",
      syntax: "while <condition>:\n    ...\nelse:",
      rules: "Skipped completely if the loop exits via break, return, or unhandled exception. Executes if condition evaluates False naturally.",
      underTheHood: "Positioned directly after the loop body. The normal loop termination jump lands inside else; break jumps completely past it.",
      pitfall: "Expecting the else block to run after a break statement, which causes search-and-found confirmation logic to fail silently.",
    },
  ];

  // Section 03 - Execution Architecture State
  const [activeStage, setActiveStage] = useState(0);
  const [pipelineMode, setPipelineMode] = useState<"stepper" | "flow">("stepper");

  const architectureStages = [
    {
      number: "01",
      title: "Condition Stack Evaluation & Truthiness Probe",
      actor: "CPython Virtual Machine (Python/ceval.c)",
      mechanism: "The loop checkpoint evaluates the condition expression, pushing the resulting PyObject* onto the evaluation stack and testing truthiness via PyObject_IsTrue().",
      byteops: ["LOAD_FAST attempt", "LOAD_FAST max_retries", "COMPARE_OP (<)", "PyObject_IsTrue(TOS)"],
      details: "If the condition object is a custom class, CPython invokes its __bool__() method or checks __len__() != 0.",
    },
    {
      number: "02",
      title: "POP_JUMP_FORWARD_IF_FALSE Conditional Branch",
      actor: "CPython Bytecode Interpreter",
      mechanism: "If the condition evaluates falsy, the VM pops the boolean and jumps instruction pointer forward to the loop else block (or post-loop instruction).",
      byteops: ["POP_JUMP_FORWARD_IF_FALSE else_offset", "Pops condition result", "Advances IP to loop suite"],
      details: "In Python 3.12+, specialized jump opcodes use PEP 659 adaptive bytecode specialization for zero-branch prediction overhead.",
    },
    {
      number: "03",
      title: "Loop Body Execution & Control Overrides",
      actor: "CPython Frame Evaluator",
      mechanism: "The indented suite executes. If break is encountered, JUMP_FORWARD skips the else suite. If continue is hit, JUMP_BACKWARD returns to Stage 1.",
      byteops: ["Execute block statements...", "break -> JUMP_FORWARD exit_offset", "continue -> JUMP_BACKWARD loop_header"],
      details: "Statements following break or continue are marked unreachable and discarded during bytecode peephole optimization.",
    },
    {
      number: "04",
      title: "JUMP_BACKWARD Re-evaluation & else Finalization",
      actor: "CPython Virtual Machine Loop Engine",
      mechanism: "At the bottom of the loop body, an unconditional JUMP_BACKWARD returns to the condition test. When condition fails naturally, execution enters the else suite.",
      byteops: ["JUMP_BACKWARD loop_header", "Condition fails naturally", "Enter loop else: block", "Resume linear bytecode dispatch"],
      details: "Because break bypassed the else block in Stage 3, the else suite only runs when the loop exhausts its natural cycle.",
    },
  ];

  // Section 04 - Comparison Matrix State
  const [matrixView, setMatrixView] = useState<"tabs" | "table">("tabs");
  const [activeMatrixTab, setActiveMatrixTab] = useState(0);

  const matrixComparisons = [
    {
      category: "while Loop vs for Loop",
      pythonWay: "while retry_count < max_retries: (Indefinite, condition-driven, event waiting)",
      otherWay: "for item in collection: (Definite, sequence-driven, finite iterables)",
      pitfall: "Using while to iterate over lists (i = 0; while i < len(items):) is unidiomatic, slow, and prone to off-by-one errors.",
      verdict: "Use 'for' whenever iterating over collections or known counts; use 'while' when repetition depends on external dynamic conditions.",
      cpythonDetail: "for loops emit FOR_ITER in C; while loops evaluate comparison bytecode and jump instructions repeatedly.",
    },
    {
      category: "break vs continue",
      pythonWay: "if found: break (Terminates loop permanently and skips loop else block)",
      otherWay: "if is_corrupt: continue (Abandons current pass, jumps back to condition test)",
      pitfall: "Placing continue before counter increments in while loops creates an unrecoverable infinite loop at that index.",
      verdict: "Use break to bail out early once a goal or error threshold is reached; use continue to filter out unwanted items at the start of a loop.",
      cpythonDetail: "break emits JUMP_FORWARD past the loop else; continue emits JUMP_BACKWARD back to the condition evaluation.",
    },
    {
      category: "Loop else Block vs Post-Loop if Flag",
      pythonWay: "while attempt < max: ... break\nelse: handle_exhaustion()",
      otherWay: "found = False\nwhile attempt < max:\n    if goal: found = True; break\nif not found: handle_exhaustion()",
      pitfall: "Managing auxiliary boolean flags (found = False) clutters function scopes and introduces state synchronization bugs.",
      verdict: "Use Python's built-in loop else clause for search-and-fallback logic. It executes naturally when no break occurred.",
      cpythonDetail: "The loop else suite requires zero auxiliary variables, compiling into clean sequential bytecode blocks.",
    },
    {
      category: "pass Statement vs continue Statement",
      pythonWay: "while not ready: pass (Syntactic no-op: does nothing and continues downward)",
      otherWay: "while not ready: continue (Control statement: jumps immediately back to top)",
      pitfall: "Confusing pass with continue: pass does not alter execution order; statements after pass still execute in that iteration.",
      verdict: "Use pass as an empty syntactic placeholder for stubs or empty blocks; use continue to intentionally skip statements.",
      cpythonDetail: "The CPython peephole optimizer completely strips pass statements, emitting zero bytecode instructions.",
    },
  ];

  // Section 05 - Syntax Sandbox State
  const [activeSyntaxTab, setActiveSyntaxTab] = useState("all");
  const [copiedSnippetIdx, setCopiedSnippetIdx] = useState<number | null>(null);

  const syntaxSnippets = [
    {
      category: "Basic Loops",
      title: "Basic Counter while Loop",
      code: `# 1. Basic counter while loop\ncount = 1\nwhile count <= 3:\n    print(f"Count: {count}")\n    count += 1`,
      output: "Count: 1\nCount: 2\nCount: 3",
      notes: "Must initialize count before loop and mutate it inside the loop body.",
    },
    {
      category: "Loop Control",
      title: "Infinite Loop with Explicit break",
      code: `# 2. while True with break\nattempts = 0\nwhile True:\n    attempts += 1\n    if attempts >= 3:\n        print("Target reached, breaking out")\n        break`,
      output: "Target reached, breaking out",
      notes: "Canonical event-loop pattern. Bounded by an internal break conditional.",
    },
    {
      category: "Loop Control",
      title: "continue Skipping Specific Iterations",
      code: `# 3. continue statement\nnum = 0\nwhile num < 5:\n    num += 1\n    if num == 3:\n        continue\n    print(num, end=" ")\nprint()`,
      output: "1 2 4 5 ",
      notes: "Crucial: num += 1 occurs before continue to prevent an infinite loop at 3.",
    },
    {
      category: "Loop else",
      title: "while else: Natural Completion",
      code: `# 4. while else without break\nk = 1\nwhile k <= 2:\n    print(k, end=" ")\n    k += 1\nelse:\n    print("\\nLoop finished naturally")`,
      output: "1 2 \nLoop finished naturally",
      notes: "The else block executes because the condition k <= 2 became False naturally.",
    },
    {
      category: "Loop else",
      title: "while else: Bypassed by break",
      code: `# 5. while else bypassed by break\nk = 1\nwhile k <= 5:\n    if k == 2:\n        print("Breaking at 2")\n        break\n    k += 1\nelse:\n    print("This line NEVER executes")`,
      output: "Breaking at 2",
      notes: "A break statement jumps completely past the loop AND its else block.",
    },
    {
      category: "Patterns",
      title: "Sentinel Value Polling Loop",
      code: `# 6. Sentinel value loop\nsentinel = -1\nreadings = [24, 28, 31, -1, 40]\nidx = 0\nwhile readings[idx] != sentinel:\n    print(f"Reading: {readings[idx]}")\n    idx += 1`,
      output: "Reading: 24\nReading: 28\nReading: 31",
      notes: "Stops immediately upon encountering the sentinel marker (-1).",
    },
    {
      category: "Patterns",
      title: "Bounded Watchdog Retry Loop",
      code: `# 7. Watchdog retry loop\nmax_retries = 3\nretry_count = 0\nwhile retry_count < max_retries:\n    retry_count += 1\n    print(f"Attempt {retry_count}/{max_retries}")`,
      output: "Attempt 1/3\nAttempt 2/3\nAttempt 3/3",
      notes: "Guarantees that a background service never exceeds its allotted attempt quota.",
    },
    {
      category: "Patterns",
      title: "Two-Pointer Convergence Pattern",
      code: `# 8. Two-pointer palindrome check\nword = "kayak"\nleft, right = 0, len(word) - 1\nis_palindrome = True\nwhile left < right:\n    if word[left] != word[right]:\n        is_palindrome = False\n        break\n    left += 1\n    right -= 1\nprint(f"{word} is palindrome: {is_palindrome}")`,
      output: "kayak is palindrome: True",
      notes: "High-performance O(N) string analysis with O(1) memory consumption.",
    },
    {
      category: "Patterns",
      title: "Exponential Backoff Calculation",
      code: `# 9. Exponential backoff\nattempt = 1\nbase_delay = 0.5\nwhile attempt <= 4:\n    delay = base_delay * (2 ** (attempt - 1))\n    print(f"Retry {attempt}: wait {delay}s")\n    attempt += 1`,
      output: "Retry 1: wait 0.5s\nRetry 2: wait 1.0s\nRetry 3: wait 2.0s\nRetry 4: wait 4.0s",
      notes: "Doubles retry delay on each step to prevent thundering-herd cloud outages.",
    },
    {
      category: "Basic Loops",
      title: "Boolean Flag Loop Control",
      code: `# 10. Boolean flag loop\nis_running = True\ncounter = 0\nwhile is_running:\n    counter += 1\n    if counter == 3:\n        is_running = False\nprint("Loop terminated via flag")`,
      output: "Loop terminated via flag",
      notes: "Clean pattern for background worker threads governed by shared shutdown flags.",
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
  const [showHintsForExercise, setShowHintsForExercise] = useState<Record<number, boolean>>({});
  const toggleExerciseHints = async (idx: number) => {
    if (!showHintsForExercise[idx] && !(await secrets.reveal(`${labsPath}.${idx}.hints`))) return;
    setShowHintsForExercise((prev) => ({ ...prev, [idx]: !prev[idx] }));
  };
  const toggleExerciseSolution = async (idx: number) => {
    if (!showSolutionForExercise[idx] && !(await secrets.reveal(`${labsPath}.${idx}.solution`, `${labsPath}.${idx}.expected_output`))) return;
    setShowSolutionForExercise((prev) => ({ ...prev, [idx]: !prev[idx] }));
  };
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  const handleCopyCode = (text: string, key: string) => {
    void navigator.clipboard.writeText(text);
    setCopiedCode(key);
    setTimeout(() => setCopiedCode(null), 2000);
  };

  // Section 11 - Practice Tasks State
  const [expandedTaskIdx, setExpandedTaskIdx] = useState<number | null>(0);
  const [showTaskSolution, setShowTaskSolution] = useState<Record<number, boolean>>({});
  const toggleTaskSolution = async (idx: number) => {
    if (!showTaskSolution[idx] && !(await secrets.reveal(`${tasksPath}.${idx}.solution`))) return;
    setShowTaskSolution((prev) => ({ ...prev, [idx]: !prev[idx] }));
  };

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

  const calculateQuizScore = () => {
    let score = 0;
    additionalQuizzes.forEach((_: any, i: number) => {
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
              Module 02 &bull; Lesson 06 (Final Lesson)
            </span>
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full border border-border bg-bg-subtle text-foreground font-mono text-2xs">
              Indefinite Iteration
            </span>
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full border border-emerald-500/30 bg-emerald-500/5 text-emerald-600 dark:text-emerald-400 font-mono text-2xs">
              while &bull; break &bull; continue &bull; else
            </span>
          </div>

          <h1 className="text-2xl sm:text-3xl md:text-4xl font-black tracking-tight text-foreground">
            {lesson.title}
          </h1>

          <p className="text-sm sm:text-base text-muted-fg leading-relaxed max-w-3xl">
            {enriched.why_this_matters ||
              "Construct robust indefinite repetition structures using while condition: with mathematically guaranteed termination invariants. Master emergency exits with break, iteration skips with continue, and search validation with the loop else block."}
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
              <div className="text-sm font-bold text-foreground">Beginner to Intermediate</div>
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
          SECTION 01: FOUNDATIONS & MENTAL MODELS
      ========================================================================= */}
      <section id="foundations" className="scroll-mt-32 space-y-6">
        <div className="flex items-center gap-2 border-b border-border pb-2.5">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <BookOpen size={16} />
          </div>
          <div>
            <h2 className="text-lg font-bold tracking-tight text-foreground">01 / Foundations of Indefinite Iteration</h2>
            <p className="text-xs text-muted-fg">Condition-driven loops, loop invariants, and emergency exit statements.</p>
          </div>
        </div>

        {/* Real-World Mental Model / Analogy */}
        <div className="rounded-2xl border border-primary/20 bg-primary/5 p-5 space-y-3">
          <div className="flex items-center gap-2 text-primary font-bold text-sm">
            <Repeat size={16} />
            <span>Mental Model: The Airport Holding Pattern &amp; Air Traffic Control</span>
          </div>
          <p className="text-xs sm:text-sm text-foreground/90 leading-relaxed">
            A commercial airliner arriving at a congested airport does not loop a fixed 5 times. It enters an <strong>indefinite holding pattern</strong>: it circles as long as the runway is occupied (`while runway_busy:`). Each lap, the pilot checks the fuel reserve (loop mutation &amp; safety invariant).
          </p>
          <p className="text-xs sm:text-sm text-foreground/90 leading-relaxed">
            If the runway clears, air traffic control clears the flight to land immediately (<code className="font-mono text-primary font-semibold">break</code>). If fuel hits the emergency threshold before clearance, an emergency landing protocol initiates. If the storm passes and traffic clears naturally, the flight touches down in scheduled order (<code className="font-mono text-primary font-semibold">else</code>).
          </p>
        </div>

        {/* 3 Structural Pillars */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="rounded-2xl border border-border bg-card p-4 space-y-2">
            <div className="flex items-center gap-2 text-xs font-bold text-foreground">
              <Cpu size={14} className="text-primary" />
              <span>1. Initialization</span>
            </div>
            <p className="text-xs text-muted-fg leading-relaxed">
              Before the loop executes its first instruction, state variables (such as attempt counters, buffer pointers, or socket status flags) must be initialized to valid baseline values.
            </p>
          </div>

          <div className="rounded-2xl border border-border bg-card p-4 space-y-2">
            <div className="flex items-center gap-2 text-xs font-bold text-foreground">
              <Zap size={14} className="text-amber-500" />
              <span>2. Termination Invariant</span>
            </div>
            <p className="text-xs text-muted-fg leading-relaxed">
              The boolean condition expression guarding the loop entry must be mathematically provable to eventually evaluate to False, guaranteeing that the program does not hang permanently.
            </p>
          </div>

          <div className="rounded-2xl border border-border bg-card p-4 space-y-2">
            <div className="flex items-center gap-2 text-xs font-bold text-foreground">
              <Layers size={14} className="text-emerald-500" />
              <span>3. State Mutation</span>
            </div>
            <p className="text-xs text-muted-fg leading-relaxed">
              Inside the loop body, statements must systematically advance state (e.g. <code className="font-mono text-foreground font-semibold">attempt += 1</code> or popping items) toward the termination threshold.
            </p>
          </div>
        </div>

        {/* Comparative CodeBlock */}
        <div className="space-y-2 pt-2">
          <div className="text-xs font-bold uppercase tracking-wider text-muted-fg">Comparative Paradigms: Uncontrolled vs Controlled while Loops</div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="rounded-2xl border border-border/80 bg-card p-4 space-y-3">
              <div className="flex items-center justify-between text-xs font-bold text-rose-500 border-b border-border/60 pb-2">
                <span>The Unbounded Loop (Fatal Infinite Hang)</span>
                <span className="font-mono text-2xs bg-rose-500/10 px-2 py-0.5 rounded text-rose-600 dark:text-rose-400">100% CPU Lockup</span>
              </div>
              <CodeCard
                code={`# DANGEROUS: Missing state mutation creates infinite loop\ncount = 1\nwhile count <= 5:\n    print(f"Reading: {count}")\n    # BUG: Forgot count += 1! Loops forever!`}
              />
              <p className="text-xs text-muted-fg">Because count is never updated, count &lt;= 5 evaluates True indefinitely, starving CPU cores.</p>
            </div>

            <div className="rounded-2xl border border-border/80 bg-card p-4 space-y-3">
              <div className="flex items-center justify-between text-xs font-bold text-emerald-500 border-b border-border/60 pb-2">
                <span>The Production Bounded Invariant Loop</span>
                <span className="font-mono text-2xs bg-emerald-500/10 px-2 py-0.5 rounded text-emerald-600 dark:text-emerald-400">Deterministic Exit</span>
              </div>
              <CodeCard
                code={`# SAFE: Strictly bounded mutation with watchdog ceiling\ncount = 1\nwhile count <= 5:\n    print(f"Reading: {count}")\n    count += 1  # Invariant progresses on every pass`}
              />
              <p className="text-xs text-muted-fg">Each iteration increments count, guaranteeing clean loop termination when count reaches 6.</p>
            </div>
          </div>
        </div>
      </section>

      {/* =========================================================================
          SECTION 02: SYNTAX ANATOMY
      ========================================================================= */}
      <section id="syntax-anatomy" className="scroll-mt-32 space-y-6">
        <div className="flex items-center gap-2 border-b border-border pb-2.5">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <Sliders size={16} />
          </div>
          <div>
            <h2 className="text-lg font-bold tracking-tight text-foreground">02 / Interactive Syntax Anatomy</h2>
            <p className="text-xs text-muted-fg">Inspect the syntactic tokens of while loops, break jumps, continue skips, and loop else clauses.</p>
          </div>
        </div>

        {/* Archetype Code Banner */}
        <div className="rounded-2xl border border-border bg-card p-4 sm:p-5 shadow-2xs space-y-4">
          <div className="text-xs font-mono text-muted-fg uppercase tracking-wider">Target Archetype: Bounded Polling Loop with Emergency Break and Loop Else</div>
          
          <div className="flex flex-wrap items-center gap-2 p-3 bg-bg-subtle/80 dark:bg-card/90 rounded-xl font-mono text-sm sm:text-base border border-border/70 overflow-x-auto">
            {anatomyTokens.map((t, idx) => {
              const isSelected = selectedTokenIdx === idx;
              return (
                <button
                  key={idx}
                  onClick={() => setSelectedTokenIdx(idx)}
                  className={`px-2.5 py-1 rounded-lg transition-all font-semibold ${
                    isSelected
                      ? "bg-primary text-primary-fg shadow-xs scale-105"
                      : "text-foreground hover:bg-bg-subtle hover:text-primary"
                  } ${focusRing}`}
                >
                  {t.token}
                </button>
              );
            })}
          </div>

          {/* Token Details Panel */}
          <div className="rounded-xl border border-primary/20 bg-primary/5 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-primary/15 pb-2">
              <span className="font-mono text-xs font-bold text-primary">
                Token: {anatomyTokens[selectedTokenIdx].token}
              </span>
              <span className="text-xs font-bold text-foreground">
                {anatomyTokens[selectedTokenIdx].name}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="space-y-1">
                <span className="font-semibold text-muted-fg uppercase tracking-wider text-2xs">Semantic Role</span>
                <p className="text-foreground leading-relaxed">{anatomyTokens[selectedTokenIdx].role}</p>
              </div>
              <div className="space-y-1">
                <span className="font-semibold text-muted-fg uppercase tracking-wider text-2xs">Grammar Syntax</span>
                <p className="font-mono text-primary font-semibold">{anatomyTokens[selectedTokenIdx].syntax}</p>
              </div>
              <div className="space-y-1">
                <span className="font-semibold text-muted-fg uppercase tracking-wider text-2xs">Language Rules</span>
                <p className="text-foreground leading-relaxed">{anatomyTokens[selectedTokenIdx].rules}</p>
              </div>
              <div className="space-y-1">
                <span className="font-semibold text-muted-fg uppercase tracking-wider text-2xs">Under the Hood (CPython Bytecode)</span>
                <p className="text-foreground leading-relaxed font-mono text-2xs">{anatomyTokens[selectedTokenIdx].underTheHood}</p>
              </div>
            </div>

            <div className="rounded-lg border border-amber-500/20 bg-amber-500/5 p-2.5 flex items-start gap-2 text-xs">
              <AlertTriangle size={14} className="text-amber-500 shrink-0 mt-0.5" />
              <div>
                <span className="font-bold text-amber-600 dark:text-amber-400">Common Pitfall: </span>
                <span className="text-foreground/90">{anatomyTokens[selectedTokenIdx].pitfall}</span>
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
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <Cpu size={16} />
            </div>
            <div>
              <h2 className="text-lg font-bold tracking-tight text-foreground">03 / CPython Jump Engine &amp; Control Flow</h2>
              <p className="text-xs text-muted-fg">How Python&apos;s virtual machine evaluates conditions and jumps instructions.</p>
            </div>
          </div>
          <div className="flex items-center rounded-xl border border-border bg-card p-1 text-2xs font-mono">
            <button
              onClick={() => setPipelineMode("stepper")}
              className={`px-2.5 py-1 rounded-lg transition-colors ${
                pipelineMode === "stepper" ? "bg-primary text-primary-fg font-semibold" : "text-muted-fg hover:text-foreground"
              }`}
            >
              Interactive Stepper
            </button>
            <button
              onClick={() => setPipelineMode("flow")}
              className={`px-2.5 py-1 rounded-lg transition-colors ${
                pipelineMode === "flow" ? "bg-primary text-primary-fg font-semibold" : "text-muted-fg hover:text-foreground"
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
                        ? "border-primary bg-primary/5 shadow-xs"
                        : "border-border bg-card hover:bg-bg-subtle/60 text-muted-fg"
                    } ${focusRing}`}
                  >
                    <div className="text-2xs font-mono font-bold text-primary">STAGE {stage.number}</div>
                    <div className="text-xs font-bold text-foreground truncate mt-1">{stage.title}</div>
                  </button>
                );
              })}
            </div>

            <div className="rounded-2xl border border-border bg-card p-5 space-y-4 shadow-2xs">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs font-bold text-primary">Stage {architectureStages[activeStage].number}:</span>
                  <span className="text-sm font-bold text-foreground">{architectureStages[activeStage].title}</span>
                </div>
                <span className="font-mono text-2xs text-muted-fg bg-bg-subtle px-2 py-0.5 rounded-full border border-border">
                  Actor: {architectureStages[activeStage].actor}
                </span>
              </div>

              <p className="text-xs sm:text-sm text-foreground/90 leading-relaxed">
                {architectureStages[activeStage].mechanism}
              </p>

              <div className="space-y-1.5">
                <div className="text-2xs font-mono uppercase tracking-wider text-muted-fg">Internal Bytecode Instructions</div>
                <div className="flex flex-wrap gap-2">
                  {architectureStages[activeStage].byteops.map((b, bIdx) => (
                    <span
                      key={bIdx}
                      className="font-mono text-xs px-2.5 py-1 rounded-md bg-bg-subtle border border-border/80 text-foreground font-semibold shadow-2xs"
                    >
                      {b}
                    </span>
                  ))}
                </div>
              </div>

              <div className="rounded-xl border border-primary/20 bg-primary/5 p-3 text-xs text-foreground/90 leading-relaxed">
                <span className="font-bold text-primary">CPython 3.12+ Optimization: </span>
                {architectureStages[activeStage].details}
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            {architectureStages.map((stage, idx) => (
              <div key={idx} className="rounded-2xl border border-border bg-card p-4 space-y-2">
                <div className="flex items-center justify-between text-xs border-b border-border/60 pb-1.5">
                  <span className="font-mono font-bold text-primary">Stage {stage.number}: {stage.title}</span>
                  <span className="font-mono text-2xs text-muted-fg">{stage.actor}</span>
                </div>
                <p className="text-xs text-muted-fg leading-relaxed">{stage.mechanism}</p>
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {stage.byteops.map((b, bIdx) => (
                    <span key={bIdx} className="font-mono text-2xs px-2 py-0.5 rounded bg-bg-subtle border border-border text-foreground">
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
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <Layers size={16} />
            </div>
            <div>
              <h2 className="text-lg font-bold tracking-tight text-foreground">04 / Control Flow Comparison Matrix</h2>
              <p className="text-xs text-muted-fg">4 crucial design decisions between loops, jumps, and syntactic placeholders.</p>
            </div>
          </div>
          <div className="flex items-center rounded-xl border border-border bg-card p-1 text-2xs font-mono">
            <button
              onClick={() => setMatrixView("tabs")}
              className={`px-2.5 py-1 rounded-lg transition-colors ${
                matrixView === "tabs" ? "bg-primary text-primary-fg font-semibold" : "text-muted-fg hover:text-foreground"
              }`}
            >
              Card View
            </button>
            <button
              onClick={() => setMatrixView("table")}
              className={`px-2.5 py-1 rounded-lg transition-colors ${
                matrixView === "table" ? "bg-primary text-primary-fg font-semibold" : "text-muted-fg hover:text-foreground"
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
                      ? "bg-primary text-primary-fg shadow-xs"
                      : "bg-card border border-border text-muted-fg hover:text-foreground hover:bg-bg-subtle"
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
                <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-3.5 space-y-1.5">
                  <div className="text-xs font-bold text-emerald-600 dark:text-emerald-400">The Idiomatic Pythonic Approach</div>
                  <pre className="font-mono text-xs text-foreground bg-bg/80 p-2.5 rounded-lg border border-border overflow-x-auto whitespace-pre-wrap">
                    {matrixComparisons[activeMatrixTab].pythonWay}
                  </pre>
                </div>

                <div className="rounded-xl border border-rose-500/20 bg-rose-500/5 p-3.5 space-y-1.5">
                  <div className="text-xs font-bold text-rose-500">The Unidiomatic / Risky Approach</div>
                  <pre className="font-mono text-xs text-foreground bg-bg/80 p-2.5 rounded-lg border border-border overflow-x-auto whitespace-pre-wrap">
                    {matrixComparisons[activeMatrixTab].otherWay}
                  </pre>
                </div>
              </div>

              <div className="space-y-2 text-xs">
                <div>
                  <span className="font-bold text-foreground">Pitfall &amp; Risk: </span>
                  <span className="text-muted-fg">{matrixComparisons[activeMatrixTab].pitfall}</span>
                </div>
                <div>
                  <span className="font-bold text-primary">Senior Engineering Verdict: </span>
                  <span className="text-foreground/90 font-medium">{matrixComparisons[activeMatrixTab].verdict}</span>
                </div>
                <div className="rounded-lg bg-bg-subtle p-2.5 font-mono text-2xs text-muted-fg border border-border/70">
                  <span className="font-bold text-foreground">CPython Internal Note: </span>
                  {matrixComparisons[activeMatrixTab].cpythonDetail}
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="overflow-x-auto rounded-2xl border border-border">
            <table className="w-full text-left text-xs">
              <thead className="bg-bg-subtle/80 text-muted-fg uppercase tracking-wider font-mono border-b border-border">
                <tr>
                  <th className="p-3">Category</th>
                  <th className="p-3">Pythonic Pattern</th>
                  <th className="p-3">Unidiomatic Alternative</th>
                  <th className="p-3">Engineering Verdict</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border bg-card">
                {matrixComparisons.map((c, idx) => (
                  <tr key={idx} className="hover:bg-bg-subtle/40">
                    <td className="p-3 font-bold text-foreground whitespace-nowrap">{c.category}</td>
                    <td className="p-3 font-mono text-emerald-600 dark:text-emerald-400 whitespace-pre-wrap">{c.pythonWay}</td>
                    <td className="p-3 font-mono text-rose-500 whitespace-pre-wrap">{c.otherWay}</td>
                    <td className="p-3 text-muted-fg leading-relaxed">{c.verdict}</td>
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
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <Terminal size={16} />
            </div>
            <div>
              <h2 className="text-lg font-bold tracking-tight text-foreground">05 / Syntax Sandbox &amp; Interactive Reference</h2>
              <p className="text-xs text-muted-fg">Explore 10 resilient loop control patterns with immediate execution previews.</p>
            </div>
          </div>
        </div>

        {/* Filter Pills */}
        <div className="flex flex-wrap gap-1.5">
          {["all", "basic", "loop control", "loop else", "patterns"].map((cat) => (
            <button
              key={cat}
              onClick={() => setActiveSyntaxTab(cat)}
              className={`px-3 py-1 rounded-lg text-2xs font-mono font-semibold uppercase tracking-wider transition-all ${
                activeSyntaxTab === cat
                  ? "bg-primary text-primary-fg shadow-xs"
                  : "bg-card border border-border text-muted-fg hover:text-foreground hover:bg-bg-subtle"
              } ${focusRing}`}
            >
              {cat === "all" ? "All Patterns (10)" : cat}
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
                  <span className="font-mono text-2xs text-muted-fg bg-bg-subtle px-2 py-0.5 rounded border border-border">
                    {snip.category}
                  </span>
                </div>
                <CodeCard code={snip.code} />
              </div>

              <div className="space-y-2 pt-2 border-t border-border/60">
                <div className="rounded-lg bg-bg-subtle p-2 font-mono text-2xs text-muted-fg border border-border/80">
                  <span className="font-bold text-foreground">Output: </span>
                  {snip.output}
                </div>
                <div className="flex items-center justify-between text-2xs text-muted-fg">
                  <span>{snip.notes}</span>
                  <button
                    onClick={() => {
                      void navigator.clipboard.writeText(snip.code);
                      setCopiedSnippetIdx(idx);
                      setTimeout(() => setCopiedSnippetIdx(null), 2000);
                    }}
                    className="inline-flex items-center gap-1 text-primary hover:underline font-mono"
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
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <Sparkles size={16} />
          </div>
          <div>
            <h2 className="text-lg font-bold tracking-tight text-foreground">06 / Hands-on Tiered Walkthroughs</h2>
            <p className="text-xs text-muted-fg">Progression from ATM security pin lockout to exponential backoff and two-pointer sanitizers.</p>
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
                  className={`w-full p-4 sm:p-5 text-left flex items-center justify-between gap-3 hover:bg-bg-subtle/50 transition-colors ${focusRing}`}
                >
                  <div className="flex items-center gap-3">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary font-mono font-bold text-xs">
                      0{idx + 1}
                    </span>
                    <div>
                      <div className="flex items-center gap-2">
                        {parsed.tier ? (
                          <span className="font-mono text-2xs px-2 py-0.5 rounded-full border border-primary/30 bg-primary/5 text-primary font-semibold">
                            {parsed.tier.label}
                          </span>
                        ) : null}
                        <span className="font-bold text-foreground text-sm sm:text-base">{parsed.cleanTitle}</span>
                      </div>
                      <p className="text-xs text-muted-fg mt-0.5">Difficulty: {ex.difficulty}</p>
                    </div>
                  </div>
                  <ChevronRight size={18} className={`text-muted-fg transition-transform ${isExpanded ? "rotate-90" : ""}`} />
                </button>

                {isExpanded && (
                  <div className="p-4 sm:p-5 pt-0 border-t border-border/70 space-y-4">
                    <div className="rounded-xl bg-bg-subtle p-3 text-xs text-foreground/90 leading-relaxed border border-border/80">
                      <span className="font-bold text-foreground">Problem Challenge: </span>
                      {ex.problem}
                    </div>

                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-foreground">Executable Implementation</span>
                      <button
                        onClick={() => toggleTierSolution(idx)}
                        className={`inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline ${focusRing}`}
                      >
                        {showSolution ? <EyeOff size={14} /> : <Eye size={14} />}
                        <span>{showSolution ? "Hide Solution" : "Inspect Solution"}</span>
                      </button>
                    </div>

                    {showSolution && (
                      <div className="space-y-3">
                        <CodeCard code={ex.solution} />

                        {ex.output && (
                          <div className="rounded-xl border border-border bg-bg-subtle p-3 space-y-1">
                            <span className="text-2xs font-mono uppercase tracking-wider text-muted-fg">Terminal Output:</span>
                            <pre className="font-mono text-xs text-foreground whitespace-pre-wrap">{ex.output}</pre>
                          </div>
                        )}

                        <div className="rounded-xl border border-primary/20 bg-primary/5 p-3 text-xs text-foreground/90 leading-relaxed">
                          <span className="font-bold text-primary">In-Depth Architecture Note: </span>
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
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-rose-500/10 text-rose-500">
            <Bug size={16} />
          </div>
          <div>
            <h2 className="text-lg font-bold tracking-tight text-foreground">07 / Anti-Patterns &amp; Production Pitfalls</h2>
            <p className="text-xs text-muted-fg">6 common while loop traps that cause 100% CPU lockups, silent else omissions, and floating inaccuracies.</p>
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
                      ? "border-rose-500/40 bg-rose-500/5 font-bold text-foreground shadow-2xs"
                      : "border-border bg-card text-muted-fg hover:bg-bg-subtle hover:text-foreground"
                  } ${focusRing}`}
                >
                  <div className="flex items-center gap-2">
                    <span className="text-2xs font-mono font-bold text-rose-500">TRAP 0{idx + 1}</span>
                  </div>
                  <div className="truncate mt-0.5">{parsed.cleanTitle}</div>
                </button>
              );
            })}
          </div>

          <div className="md:col-span-2 rounded-2xl border border-rose-500/30 bg-card p-5 space-y-4 shadow-2xs">
            <div className="flex items-center justify-between border-b border-border pb-2">
              <span className="font-bold text-foreground text-sm">
                {parseTierHeading(pitfalls[activeTrap].name).cleanTitle}
              </span>
              <span className="text-2xs font-mono px-2 py-0.5 rounded bg-rose-500/10 text-rose-500 font-semibold">
                High Production Impact
              </span>
            </div>

            <div className="space-y-2">
              <div className="text-2xs font-mono uppercase tracking-wider text-rose-500 font-bold">Buggy Code Anti-Pattern</div>
              <CodeCard code={pitfalls[activeTrap].buggy_code} />
            </div>

            <div className="rounded-xl border border-rose-500/20 bg-rose-500/5 p-3 space-y-1 text-xs">
              <span className="font-bold text-rose-600 dark:text-rose-400">Error Behavior &amp; Symptom: </span>
              <p className="text-foreground/90">{pitfalls[activeTrap].error_behavior}</p>
            </div>

            <div className="space-y-1 text-xs text-muted-fg leading-relaxed">
              <span className="font-bold text-foreground">Why It Happens (Root Cause): </span>
              <p>{pitfalls[activeTrap].why_it_happens}</p>
            </div>

            <div className="space-y-2 pt-2 border-t border-border">
              <div className="text-2xs font-mono uppercase tracking-wider text-emerald-600 dark:text-emerald-400 font-bold">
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
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <Server size={16} />
            </div>
            <div>
              <h2 className="text-lg font-bold tracking-tight text-foreground">08 / Production Real-World Systems</h2>
              <p className="text-xs text-muted-fg">How cloud DevOps, IoT firmware, 60-FPS game loops, and Apache Kafka consume while loops.</p>
            </div>
          </div>
        </div>

        {/* Filter Bar */}
        <div className="flex flex-wrap gap-2">
          {["all", "Cloud", "Embedded", "Game", "Data"].map((ind) => (
            <button
              key={ind}
              onClick={() => setRealWorldFilter(ind)}
              className={`px-3 py-1 rounded-xl text-xs font-semibold transition-all ${
                realWorldFilter === ind
                  ? "bg-primary text-primary-fg shadow-xs"
                  : "bg-card border border-border text-muted-fg hover:text-foreground hover:bg-bg-subtle"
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
                    <span className="font-mono text-2xs px-2 py-0.5 rounded-full border border-primary/30 bg-primary/5 text-primary font-semibold">
                      {rw.industry}
                    </span>
                    <span className="text-2xs text-muted-fg font-mono">Industry Architecture</span>
                  </div>

                  <h3 className="font-bold text-foreground text-sm sm:text-base leading-snug">
                    {parsed.cleanTitle}
                  </h3>

                  <p className="text-xs text-muted-fg leading-relaxed">
                    {rw.company_context}
                  </p>

                  <CodeCard code={rw.code} />
                </div>

                <div className="space-y-2 pt-2 border-t border-border/70 text-xs">
                  {rw.output && (
                    <div className="rounded-lg bg-bg-subtle p-2.5 font-mono text-2xs text-foreground/90 border border-border/80 whitespace-pre-wrap">
                      <span className="font-bold text-muted-fg block mb-1">Execution Output:</span>
                      {rw.output}
                    </div>
                  )}
                  <p className="text-muted-fg leading-relaxed">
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
          SECTION 09: INDUSTRY CASE STUDY (AWS & CLOUDFLARE)
      ========================================================================= */}
      {caseStudy && (
        <section id="case-study" className="scroll-mt-32 space-y-6">
          <div className="flex items-center gap-2 border-b border-border pb-2.5">
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <Globe size={16} />
            </div>
            <div>
              <h2 className="text-lg font-bold tracking-tight text-foreground">09 / AWS &amp; Cloudflare SDK Case Study</h2>
              <p className="text-xs text-muted-fg">Truncated exponential backoff with full jitter across billions of global API requests.</p>
            </div>
          </div>

          <div className="rounded-2xl border border-primary/30 bg-card p-5 sm:p-6 space-y-5 shadow-2xs">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
              <div>
                <span className="font-mono text-xs text-primary font-bold uppercase tracking-wider">{caseStudy.company}</span>
                <h3 className="text-base sm:text-lg font-black text-foreground">Distributed API Retry Engine with Jitter</h3>
              </div>
              <span className="font-mono text-2xs px-3 py-1 rounded-full bg-primary/10 text-primary font-semibold border border-primary/20">
                Scale: {caseStudy.scale}
              </span>
            </div>

            <p className="text-xs sm:text-sm text-foreground/90 leading-relaxed whitespace-pre-wrap">
              {caseStudy.how_they_use_it}
            </p>

            <div className="space-y-2">
              <div className="text-xs font-bold text-foreground">AWS SDK Truncated Backoff Loop:</div>
              <CodeCard code={caseStudy.code_pattern} />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
              {caseStudy.key_takeaways.map((takeaway: string, tIdx: number) => (
                <div key={tIdx} className="rounded-xl border border-border/80 bg-bg-subtle/50 p-3 space-y-1">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-foreground">
                    <CheckCircle2 size={13} className="text-primary" />
                    <span>Principle 0{tIdx + 1}</span>
                  </div>
                  <p className="text-xs text-muted-fg leading-relaxed">{takeaway}</p>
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
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <Code size={16} />
          </div>
          <div>
            <h2 className="text-lg font-bold tracking-tight text-foreground">10 / Guided Exercises &amp; Hands-on Labs</h2>
            <p className="text-xs text-muted-fg">Solve 3 practical algorithms: Hailstone sequences, prime verification, and binary search.</p>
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
                  ? "bg-primary text-primary-fg shadow-xs"
                  : "bg-card border border-border text-muted-fg hover:text-foreground hover:bg-bg-subtle"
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
                <span className="font-mono text-2xs text-primary font-bold uppercase tracking-wider">
                  Lab 0{activeExerciseIdx + 1} &bull; {guidedExercises[activeExerciseIdx].difficulty}
                </span>
                <h3 className="text-base font-bold text-foreground">
                  {guidedExercises[activeExerciseIdx].title}
                </h3>
              </div>
              <span className="font-mono text-2xs px-2.5 py-1 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 font-semibold border border-emerald-500/20">
                +{guidedExercises[activeExerciseIdx].xp_reward} XP Reward
              </span>
            </div>

            <p className="text-xs sm:text-sm text-foreground/90 leading-relaxed">
              {guidedExercises[activeExerciseIdx].instructions}
            </p>

            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-foreground">Starter Code Canvas:</span>
                <button
                  onClick={() =>
                    handleCopyCode(guidedExercises[activeExerciseIdx].starter_code, `starter-${activeExerciseIdx}`)
                  }
                  className="inline-flex items-center gap-1 text-2xs font-mono text-primary hover:underline"
                >
                  {copiedCode === `starter-${activeExerciseIdx}` ? <Check size={12} /> : <Copy size={12} />}
                  <span>{copiedCode === `starter-${activeExerciseIdx}` ? "Copied" : "Copy Starter"}</span>
                </button>
              </div>
              <CodeCard code={guidedExercises[activeExerciseIdx].starter_code} />
            </div>

            {/* Hints Accordion */}
            <RevealNotice message={secrets.noticeFor(labsPath)} />
            {guidedExercises[activeExerciseIdx].hintCount > 0 && (
              <button
                onClick={() => toggleExerciseHints(activeExerciseIdx)}
                className={`inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline ${focusRing}`}
              >
                <Lightbulb size={14} />
                <span>
                  {showHintsForExercise[activeExerciseIdx]
                    ? "Hide Hints"
                    : `Show Hints (${guidedExercises[activeExerciseIdx].hintCount})`}
                </span>
              </button>
            )}
            {showHintsForExercise[activeExerciseIdx] && (
              <div className="rounded-xl border border-amber-500/20 bg-amber-500/5 p-3 space-y-1.5 text-xs">
                <div className="flex items-center gap-1.5 font-bold text-amber-600 dark:text-amber-400">
                  <Lightbulb size={14} />
                  <span>Strategic Hints</span>
                </div>
                <ul className="list-disc list-inside space-y-1 text-foreground/90">
                  {(secrets.get<string[]>(`${labsPath}.${activeExerciseIdx}.hints`) ?? []).map((hint: string, hIdx: number) => (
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
                  onClick={() => toggleExerciseSolution(activeExerciseIdx)}
                  className={`inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline ${focusRing}`}
                >
                  {showSolutionForExercise[activeExerciseIdx] ? <EyeOff size={14} /> : <Eye size={14} />}
                  <span>{showSolutionForExercise[activeExerciseIdx] ? "Hide Solution" : "Reveal Solution"}</span>
                </button>
              </div>

              {showSolutionForExercise[activeExerciseIdx] && (
                <div className="space-y-3 pt-2">
                  <CodeCard code={secrets.get<string>(`${labsPath}.${activeExerciseIdx}.solution`) ?? ""} />
                  {secrets.get<string>(`${labsPath}.${activeExerciseIdx}.expected_output`) && (
                    <div className="rounded-lg bg-bg-subtle p-2.5 font-mono text-2xs text-muted-fg border border-border">
                      <span className="font-bold text-foreground">Expected Terminal Output: </span>
                      {secrets.get<string>(`${labsPath}.${activeExerciseIdx}.expected_output`)}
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
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <CheckCircle2 size={16} />
          </div>
          <div>
            <h2 className="text-lg font-bold tracking-tight text-foreground">11 / Practice Tasks &amp; Project Challenges</h2>
            <p className="text-xs text-muted-fg">Simulate compound interest savings calculators and network token bucket rate limiters.</p>
          </div>
        </div>

        <RevealNotice message={secrets.noticeFor(tasksPath)} />

        <div className="space-y-4">
          {practiceTasks.map((task: any, idx: number) => {
            const isExpanded = expandedTaskIdx === idx;
            const showSolution = showTaskSolution[idx];

            return (
              <div key={idx} className="rounded-2xl border border-border bg-card shadow-2xs overflow-hidden">
                <button
                  onClick={() => setExpandedTaskIdx(isExpanded ? null : idx)}
                  className={`w-full p-4 sm:p-5 text-left flex items-center justify-between gap-3 hover:bg-bg-subtle/50 transition-colors ${focusRing}`}
                >
                  <div className="flex items-center gap-3">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary font-mono font-bold text-xs">
                      P{idx + 1}
                    </span>
                    <div>
                      <h3 className="font-bold text-foreground text-sm sm:text-base">{task.title}</h3>
                      <p className="text-xs text-muted-fg mt-0.5">Estimated Time: {task.estimated_time_minutes || 15} minutes</p>
                    </div>
                  </div>
                  <ChevronRight size={18} className={`text-muted-fg transition-transform ${isExpanded ? "rotate-90" : ""}`} />
                </button>

                {isExpanded && (
                  <div className="p-4 sm:p-5 pt-0 border-t border-border/70 space-y-4">
                    <p className="text-xs sm:text-sm text-foreground/90 leading-relaxed">{task.description}</p>

                    <div className="space-y-1.5">
                      <span className="text-2xs font-mono uppercase tracking-wider text-muted-fg font-bold">
                        Implementation Requirements:
                      </span>
                      <ul className="list-disc list-inside space-y-1 text-xs text-foreground/90">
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
                          onClick={() => toggleTaskSolution(idx)}
                          className={`inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline ${focusRing}`}
                        >
                          {showSolution ? <EyeOff size={14} /> : <Eye size={14} />}
                          <span>{showSolution ? "Hide Solution" : "Inspect Solution"}</span>
                        </button>
                      </div>

                      {showSolution && (
                        <div className="space-y-2 pt-2">
                          <CodeCard code={secrets.get<string>(`${tasksPath}.${idx}.solution`) ?? ""} />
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
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <Compass size={16} />
          </div>
          <div>
            <h2 className="text-lg font-bold tracking-tight text-foreground">12 / Key Takeaways &amp; Core Glossary</h2>
            <p className="text-xs text-muted-fg">The fundamental rules of loop termination safety, jump bytecode, and fallback blocks.</p>
          </div>
        </div>

        {/* Takeaways List */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {(enriched.key_takeaways || []).map((t: string, idx: number) => (
            <div key={idx} className="rounded-xl border border-border bg-card p-3.5 flex items-start gap-2.5 shadow-2xs">
              <CheckCircle2 size={16} className="text-primary shrink-0 mt-0.5" />
              <p className="text-xs text-foreground/90 leading-relaxed">{renderCodePills(t)}</p>
            </div>
          ))}
        </div>

        {/* Technical Glossary */}
        <div className="rounded-2xl border border-border bg-card p-5 space-y-3 shadow-2xs">
          <div className="text-xs font-bold uppercase tracking-wider text-muted-fg">Essential Technical Glossary</div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div className="space-y-1">
              <span className="font-bold text-foreground font-mono">Indefinite Iteration</span>
              <p className="text-muted-fg leading-relaxed">Repetition structures where the number of cycles depends on dynamic runtime conditions rather than a finite collection.</p>
            </div>
            <div className="space-y-1">
              <span className="font-bold text-foreground font-mono">Loop Invariant</span>
              <p className="text-muted-fg leading-relaxed">A mathematical condition that is guaranteed to hold true before, during, and after each loop iteration, proving program correctness.</p>
            </div>
            <div className="space-y-1">
              <span className="font-bold text-foreground font-mono">Sentinel Value</span>
              <p className="text-muted-fg leading-relaxed">A designated marker value (e.g. -1 or None) signaling the end of input or data streams.</p>
            </div>
            <div className="space-y-1">
              <span className="font-bold text-foreground font-mono">Exponential Backoff</span>
              <p className="text-muted-fg leading-relaxed">An algorithm that exponentially increases waiting delay between retries to avoid overwhelming remote servers.</p>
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
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <HelpCircle size={16} />
            </div>
            <div>
              <h2 className="text-lg font-bold tracking-tight text-foreground">13 / Knowledge Check &amp; Quiz Booster</h2>
              <p className="text-xs text-muted-fg">7 exam-level questions testing while condition mutation, break jump targets, and loop else clauses.</p>
            </div>
          </div>
          <div className="font-mono text-xs text-muted-fg">
            Score: {calculateQuizScore()} / {additionalQuizzes.length}
          </div>
        </div>

        <RevealNotice message={secrets.noticeFor(boosterPath)} />

        {additionalQuizzes.length > 0 && (
          <div className="rounded-2xl border border-border bg-card p-5 sm:p-6 space-y-5 shadow-2xs">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
              <span className="font-mono text-xs font-bold text-primary">
                Question {activeQuizQuestion + 1} of {additionalQuizzes.length}
              </span>
              <span className="text-2xs font-mono px-2 py-0.5 rounded bg-bg-subtle border border-border text-muted-fg uppercase">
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
                const isCorrect = oIdx === secrets.get<number>(`${boosterPath}.${activeQuizQuestion}.answer`);

                let btnStyles = "border-border bg-card text-foreground hover:bg-bg-subtle";
                if (isRevealed) {
                  if (isCorrect) {
                    btnStyles = "border-emerald-500 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 font-bold";
                  } else if (isSelected) {
                    btnStyles = "border-rose-500 bg-rose-500/10 text-rose-500 font-bold";
                  }
                } else if (isSelected) {
                  btnStyles = "border-primary bg-primary/10 text-primary font-bold";
                }

                return (
                  <button
                    key={oIdx}
                    onClick={() => handleSelectQuizOption(activeQuizQuestion, oIdx)}
                    className={`w-full p-3 rounded-xl border text-left text-xs transition-all flex items-center justify-between ${btnStyles} ${focusRing}`}
                  >
                    <span>{opt}</span>
                    {isRevealed && isCorrect && <Check size={16} className="text-emerald-500 shrink-0" />}
                    {isRevealed && isSelected && !isCorrect && <XCircle size={16} className="text-rose-500 shrink-0" />}
                  </button>
                );
              })}
            </div>

            {revealedQuizAnswers[activeQuizQuestion] && (
              <div className="rounded-xl border border-primary/20 bg-primary/5 p-3.5 space-y-1 text-xs">
                <span className="font-bold text-primary">Explanation: </span>
                <p className="text-foreground/90 leading-relaxed">{secrets.get<string>(`${boosterPath}.${activeQuizQuestion}.explain`)}</p>
              </div>
            )}

            <div className="flex items-center justify-between pt-2 border-t border-border">
              <button
                disabled={activeQuizQuestion === 0}
                onClick={() => setActiveQuizQuestion((p) => Math.max(0, p - 1))}
                className={`px-3 py-1.5 rounded-lg border border-border text-xs font-semibold ${
                  activeQuizQuestion === 0
                    ? "opacity-40 cursor-not-allowed text-muted-fg"
                    : "text-foreground hover:bg-bg-subtle"
                } ${focusRing}`}
              >
                Previous
              </button>
              <button
                disabled={activeQuizQuestion === additionalQuizzes.length - 1}
                onClick={() => setActiveQuizQuestion((p) => Math.min(additionalQuizzes.length - 1, p + 1))}
                className={`px-3 py-1.5 rounded-lg bg-primary text-primary-fg text-xs font-semibold ${
                  activeQuizQuestion === additionalQuizzes.length - 1
                    ? "opacity-40 cursor-not-allowed"
                    : "hover:bg-primary/90"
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
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <BookOpen size={16} />
          </div>
          <div>
            <h2 className="text-lg font-bold tracking-tight text-foreground">14 / Study Guide &amp; Official References</h2>
            <p className="text-xs text-muted-fg">Search queries, reference quick cards, and frequently asked developer questions.</p>
          </div>
        </div>

        {/* 6 Curated Google Searches */}
        <div className="space-y-2">
          <div className="text-xs font-bold uppercase tracking-wider text-muted-fg">Targeted Search Queries for Mastery</div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {[
              { query: "python while loop else clause break search pattern", intent: "Control Flow Mechanics" },
              { query: "python continue before increment infinite loop bug", intent: "Debugging Pitfalls" },
              { query: "python exponential backoff full jitter aws boto3", intent: "Cloud Resilience" },
              { query: "python two pointer while left < right algorithmic pattern", intent: "Algorithm Engineering" },
              { query: "python pass statement bytecode peephole optimizer", intent: "CPython Compiler Internals" },
              { query: "python while True busy wait time.sleep cpu starvation", intent: "OS Thread Scheduling" },
            ].map((s, idx) => (
              <a
                key={idx}
                href={`https://www.google.com/search?q=${encodeURIComponent(s.query)}`}
                target="_blank"
                rel="noreferrer"
                className={`rounded-xl border border-border bg-card p-3 flex items-center justify-between gap-2 hover:border-primary/50 hover:bg-bg-subtle/50 transition-all ${focusRing}`}
              >
                <div className="space-y-0.5">
                  <div className="font-mono text-xs font-semibold text-foreground">{s.query}</div>
                  <div className="text-2xs text-muted-fg">{s.intent}</div>
                </div>
                <Search size={14} className="text-muted-fg shrink-0" />
              </a>
            ))}
          </div>
        </div>

        {/* 3 Developer Reference Quick Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
          <div className="rounded-xl border border-border bg-card p-3.5 space-y-1.5 shadow-2xs">
            <div className="flex items-center justify-between text-xs font-bold text-foreground">
              <span>while cond:</span>
              <span className="font-mono text-2xs text-primary">Statement</span>
            </div>
            <p className="text-2xs text-muted-fg leading-relaxed">
              Executes suite while condition evaluates truthy. Checked before every iteration. Emits POP_JUMP_FORWARD_IF_FALSE.
            </p>
          </div>

          <div className="rounded-xl border border-border bg-card p-3.5 space-y-1.5 shadow-2xs">
            <div className="flex items-center justify-between text-xs font-bold text-foreground">
              <span>break / continue</span>
              <span className="font-mono text-2xs text-primary">Keywords</span>
            </div>
            <p className="text-2xs text-muted-fg leading-relaxed">
              break terminates innermost loop immediately and bypasses else. continue abandons rest of iteration and jumps to top.
            </p>
          </div>

          <div className="rounded-xl border border-border bg-card p-3.5 space-y-1.5 shadow-2xs">
            <div className="flex items-center justify-between text-xs font-bold text-foreground">
              <span>pass</span>
              <span className="font-mono text-2xs text-primary">Keyword</span>
            </div>
            <p className="text-2xs text-muted-fg leading-relaxed">
              Syntactic placeholder no-op. Emits zero bytecode instructions after peephole optimization. Satisfies syntax requirements.
            </p>
          </div>
        </div>

        {/* FAQ Accordion */}
        <div className="space-y-2 pt-2">
          <div className="text-xs font-bold uppercase tracking-wider text-muted-fg">Frequently Asked Questions</div>
          <div className="space-y-2">
            {(enriched.faq || []).map((faqItem: any, idx: number) => (
              <div key={idx} className="rounded-xl border border-border bg-card p-4 space-y-1.5 shadow-2xs">
                <div className="font-bold text-foreground text-xs sm:text-sm flex items-start gap-2">
                  <span className="text-primary font-mono text-xs">Q:</span>
                  <span>{faqItem.question}</span>
                </div>
                <p className="text-xs text-muted-fg leading-relaxed pl-4">{faqItem.answer}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* =========================================================================
          PAGE FOOTER: Next Steps & Quick Launch Actions
      ========================================================================= */}
      <section className="rounded-2xl border border-primary/30 bg-card p-6 sm:p-8 text-center space-y-5 shadow-sm">
        <div className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
          <Repeat size={24} />
        </div>

        <div className="space-y-2 max-w-lg mx-auto">
          <h3 className="text-xl sm:text-2xl font-black text-foreground">
            Indefinite Iteration Mastered!
          </h3>
          <p className="text-xs sm:text-sm text-muted-fg leading-relaxed">
            {enriched.summary_next_steps ||
              "Congratulations! You have completed Module 2: Operators and Control Flow. You have mastered Python operators, operator precedence, standard I/O and f-strings, conditional branching with if-elif-else, definite iteration with for and range(), and condition-driven loops with while, break, and continue."}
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
              <span>Termination Invariant Safety</span>
            </div>
            <p className="text-xs text-muted-fg">Bounded watchdog loops eliminate runaway 100% CPU lockups in production.</p>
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

      {/* =========================================================================
          MODULE 2 COMPLETION CELEBRATION BANNER (MILESTONE ACHIEVED)
      ========================================================================= */}
      <section className="rounded-3xl border border-primary/30 bg-gradient-to-br from-primary/15 via-card to-card p-6 sm:p-8 space-y-4 shadow-xs">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-primary">
          <Sparkles size={16} />
          <span>Milestone Achieved: Module 02 Completed</span>
        </div>
        <h3 className="text-xl sm:text-2xl font-bold text-foreground">
          Congratulations! You Have Mastered Operators &amp; Control Flow
        </h3>
        <p className="text-sm sm:text-base text-muted-fg leading-relaxed">
          You now master Python operators, operator precedence, standard I/O, conditional branching, pattern matching, definite for loops, 48-byte range() structs, and indefinite while loops with emergency break/continue control. Next up: <strong>Module 03 &bull; Data Structures</strong>.
        </p>
        <div className="pt-2">
          <Link
            href="/module/data-structures"
            className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-xl border border-primary bg-primary text-primary-fg text-sm font-bold shadow-xs hover:opacity-90 transition-all ${focusRing}`}
          >
            <span>Proceed to Module 03: Data Structures</span>
            <ArrowRight size={16} />
          </Link>
        </div>
      </section>
    </div>
  );
}
