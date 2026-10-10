"use client";

import React, { useState, useEffect, useRef } from "react";
import {
  BookOpen,
  Sparkles,
  Play,
  CheckCircle2,
  Zap,
  Globe,
  Rocket,
  ArrowRight,
  Cpu,
  ListChecks,
  ShieldAlert,
  Check,
  Clock,
  Gamepad2,
  RotateCcw,
  Terminal,
  ChevronRight,
  Lightbulb,
  Info,
  Pin,
  Bot,
  Star,
  Bug,
  HelpCircle,
} from "lucide-react";

import { Badge, ButtonLink } from "@/components/ui";
import { CodeCard } from "@/components/code";
import type { LessonSummary } from "@/lib/assessment-contract";

// =========================================================================
// DATA: PRESETS FOR THE INTERACTIVE CODE PLAYGROUND
// =========================================================================

const BEGINNER_PRESETS = [
  {
    id: "hello",
    label: "Hello World",
    icon: Terminal,
    description: "The universal first step in programming: tell Python to display a friendly message on your screen.",
    code: 'print("Hello, World!")\nprint("Welcome to your coding journey with Python!")',
    expectedOutput: "Hello, World!\nWelcome to your coding journey with Python!",
  },
  {
    id: "calculator",
    label: "Fast Math",
    icon: Zap,
    description: "Computers are lightning calculators: multiply, add, and evaluate formulas instantly.",
    code: "print(2 + 3)\nprint(10 * 5)\nprint(2026 - 1989)",
    expectedOutput: "5\n50\n37",
  },
  {
    id: "fun",
    label: "Repeat Text",
    icon: Sparkles,
    description: "Multiply text strings just like numbers to repeat words in one clean line.",
    code: 'print("Python! " * 3)',
    expectedOutput: "Python! Python! Python! ",
  },
  {
    id: "variables",
    label: "Variables & Boxes",
    icon: BookOpen,
    description: "Store numbers in named variables and print them on screen.",
    code: 'name = "Python"\nyear = 1989\nprint(name)\nprint(year)',
    expectedOutput: "Python\n1989",
  },
  {
    id: "oops",
    label: "Oops! (Fix the Bug)",
    icon: Bug,
    description: "Errors are helpful clues! Run this deliberate typo, read the hint, then change Print to lowercase print.",
    code: '# Deliberate typo: capital "Print" instead of lowercase "print"\nPrint("Hello, World!")',
    expectedOutput: "Hello, World!",
  },
];

// =========================================================================
// DATA: SIDE-BY-SIDE LANGUAGE COMPARISONS
// =========================================================================

const LANGUAGE_COMPARISONS = {
  java: {
    name: "Java",
    badge: "5 Lines of Ceremony",
    pythonCode: 'print("Hello, World!")',
    otherCode: `public class Main {
    public static void main(String[] args) {
        System.out.println("Hello, World!");
    }
}`,
    explanation:
      "Java forces you to define a class, a public static method signature, string array parameters, and semicolons before printing a single word. Python gets straight to the point.",
  },
  cpp: {
    name: "C++",
    badge: "Headers & Memory Rituals",
    pythonCode: 'print("Hello, World!")',
    otherCode: `#include <iostream>

int main() {
    std::cout << "Hello, World!" << std::endl;
    return 0;
}`,
    explanation:
      "C++ requires linking IO stream header libraries, declaring an int main function with return exit codes, and namespace stream operators. In Python, clean simplicity is the default.",
  },
  javascript: {
    name: "JavaScript",
    badge: "Browser Heritage",
    pythonCode: 'print("Hello, World!")',
    otherCode: `console.log("Hello, World!");`,
    explanation:
      "JavaScript is concise here too, but Python uses pure natural English words (print instead of console.log) and doesn't require semicolons or browser console objects.",
  },
};

// =========================================================================
// DATA: REAL WORLD DOMAINS (From Screenshot 02)
// =========================================================================

const REAL_WORLD_DOMAINS: {
  title: string;
  icon: React.ComponentType<{ className?: string; size?: number }>;
  desc: React.ReactNode;
}[] = [
  {
    title: "Artificial intelligence",
    icon: Sparkles,
    desc: (
      <>
        Tools such as <code className="px-1.5 py-0.5 rounded bg-primary/10 text-primary font-mono text-xs">TensorFlow</code> and <code className="px-1.5 py-0.5 rounded bg-primary/10 text-primary font-mono text-xs">PyTorch</code> are used to build and train machine learning models.
      </>
    ),
  },
  {
    title: "Data and science",
    icon: Cpu,
    desc: (
      <>
        Libraries such as <code className="px-1.5 py-0.5 rounded bg-primary/10 text-primary font-mono text-xs">NumPy</code> and <code className="px-1.5 py-0.5 rounded bg-primary/10 text-primary font-mono text-xs">pandas</code> help people analyse large amounts of data.
      </>
    ),
  },
  {
    title: "Websites",
    icon: Globe,
    desc: (
      <>
        Frameworks such as <code className="px-1.5 py-0.5 rounded bg-primary/10 text-primary font-mono text-xs">Django</code> and <code className="px-1.5 py-0.5 rounded bg-primary/10 text-primary font-mono text-xs">Flask</code> power many websites and web services.
      </>
    ),
  },
  {
    title: "Automation",
    icon: Terminal,
    desc: "A short script can rename hundreds of files or tidy a spreadsheet in seconds.",
  },
  {
    title: "Games",
    icon: Gamepad2,
    desc: (
      <>
        <code className="px-1.5 py-0.5 rounded bg-primary/10 text-primary font-mono text-xs">Pygame</code> lets you build simple 2D games, a great first project.
      </>
    ),
  },
  {
    title: "Research",
    icon: Rocket,
    desc: "Scientists and engineers use Python to process data from experiments and missions.",
  },
];

// =========================================================================
// DATA: WHEN NOT TO USE PYTHON (Compact & Short)
// =========================================================================

const WHEN_NOT_TO_USE = [
  {
    title: "3D High-End Games",
    icon: Gamepad2,
    reason: "Needs very fast, direct control of the graphics chip.",
    alt: "Use C++ or Rust",
  },
  {
    title: "Mobile Apps (iOS/Android)",
    icon: Globe,
    reason: "Phones need apps built with their own tools.",
    alt: "Use Swift or Kotlin",
  },
  {
    title: "Tiny Microchips",
    icon: Cpu,
    reason: "Python needs more memory than a tiny chip has.",
    alt: "Use C or MicroPython",
  },
  {
    title: "Safety Systems",
    icon: ShieldAlert,
    reason: "Code must never pause, even for a split second.",
    alt: "Use C or Ada",
  },
];

// =========================================================================
// DATA: DID YOU KNOW? (From Screenshot 03)
// =========================================================================

const DID_YOU_KNOW: {
  title: string;
  desc: React.ReactNode;
}[] = [
  {
    title: "A poem inside Python",
    desc: (
      <>
        Type <code className="px-1.5 py-0.5 rounded bg-primary/10 text-primary font-mono text-xs font-semibold">import this</code> and Python prints &quot;The Zen of Python&quot;, a short list of ideas for writing good code.
      </>
    ),
  },
  {
    title: "A hidden comic",
    desc: (
      <>
        Type <code className="px-1.5 py-0.5 rounded bg-primary/10 text-primary font-mono text-xs font-semibold">import antigravity</code> and Python opens a comic from xkcd in your web browser.
      </>
    ),
  },
  {
    title: "Indentation counts",
    desc: "Python uses the spaces at the start of a line to group code, so tidy layout is part of the language.",
  },
  {
    title: "Errors are clues",
    desc: (
      <>
        When something breaks, Python tells you the line and the kind of problem. Try the <code className="px-1.5 py-0.5 rounded bg-primary/10 text-primary font-mono text-xs font-semibold">Oops!</code> example above.
      </>
    ),
  },
];

// =========================================================================
// DATA: KNOWLEDGE CHECK (From Screenshot 04)
// =========================================================================

const INSTINCT_QUESTIONS: {
  id: number;
  title: string;
  code: string | null;
  options: string[];
  correctIdx: number;
  explanation: React.ReactNode;
}[] = [
  {
    id: 1,
    title: "1. What does this print?",
    code: "print(2 + 3)",
    options: ["5", "2+3", "An error"],
    correctIdx: 0,
    explanation: (
      <>
        No quotation marks means Python does the maths. With quotes it would print the text <code className="px-1.5 py-0.5 rounded bg-primary/10 text-primary font-mono text-xs font-semibold">2 + 3</code>.
      </>
    ),
  },
  {
    id: 2,
    title: "2. What does this print?",
    code: 'print("Hi" * 3)',
    options: ["Hi*3", "HiHiHi", "Hi 3 times"],
    correctIdx: 1,
    explanation: (
      <>
        Multiplying text with <code className="px-1.5 py-0.5 rounded bg-primary/10 text-primary font-mono text-xs font-semibold">*</code> repeats it.
      </>
    ),
  },
  {
    id: 3,
    title: "3. What does this program print?",
    code: "x = 4\nx = x + 1\nprint(x)",
    options: ["4", "5", "x + 1"],
    correctIdx: 1,
    explanation: (
      <>
        The second line stores a new value in <code className="px-1.5 py-0.5 rounded bg-primary/10 text-primary font-mono text-xs font-semibold">x</code>, and <code className="px-1.5 py-0.5 rounded bg-primary/10 text-primary font-mono text-xs font-semibold">print</code> shows it.
      </>
    ),
  },
  {
    id: 4,
    title: "4. Python was named after...",
    code: null,
    options: ["A snake", "A comedy show", "Its inventor's pet"],
    correctIdx: 1,
    explanation: "It comes from Monty Python's Flying Circus.",
  },
];

// =========================================================================
// DATA: MYTHS BUSTED (From Screenshot 05 & User Prompt)
// =========================================================================

const QUICK_MINDSET_MYTHS = [
  {
    quote: '"I\'m not a maths person."',
    reply: "Python rewards careful, step-by-step thinking. You build that skill as you go.",
  },
  {
    quote: '"Coding is for experts."',
    reply: "Every expert once printed their first line. You are at the same starting point.",
  },
  {
    quote: '"Errors mean I\'m bad at this."',
    reply: "Errors are normal. They are clues, and programmers read them every day.",
  },
];

const DETAILED_MYTHS: {
  title: string;
  question: string;
  reality: React.ReactNode;
}[] = [
  {
    title: "Myth: You must be a math genius",
    question: "Do I need advanced calculus or trigonometry to learn Python?",
    reality: (
      <>
        Most everyday programming uses basic arithmetic{" "}
        <span className="inline-flex items-center gap-1 whitespace-nowrap">
          (<code className="px-1.5 py-0.5 rounded bg-primary/10 text-primary font-mono text-xs font-semibold">+</code>,{" "}
          <code className="px-1.5 py-0.5 rounded bg-primary/10 text-primary font-mono text-xs font-semibold">-</code>,{" "}
          <code className="px-1.5 py-0.5 rounded bg-primary/10 text-primary font-mono text-xs font-semibold">*</code>,{" "}
          <code className="px-1.5 py-0.5 rounded bg-primary/10 text-primary font-mono text-xs font-semibold">/</code>)
        </span>{" "}
        and clear logical steps. If you can follow a recipe or sort books on a shelf, you can write wonderful Python code!
      </>
    ),
  },
  {
    title: "Myth: Python is too slow for real companies",
    question: "Can Python handle big professional tech operations?",
    reality: (
      <>
        Python orchestrates modern AI and cloud infrastructure. Computation-heavy engines (like <code className="px-1.5 py-0.5 rounded bg-primary/10 text-primary font-mono text-xs font-semibold">PyTorch</code> and databases) run in <code className="px-1.5 py-0.5 rounded bg-primary/10 text-primary font-mono text-xs font-semibold">C++</code> under the hood, while Python provides the clean, joyful steering wheel.
      </>
    ),
  },
];

// =========================================================================
// DATA: KEY TAKEAWAYS & FAQS (Section 14 & 16)
// =========================================================================

const KEY_TAKEAWAYS: React.ReactNode[] = [
  (
    <>
      Python is designed to read like plain English, keeping your code clean and easy to understand.
    </>
  ),
  (
    <>
      First released in 1991 by Guido van Rossum; guided by &apos;The Zen of Python&apos; (<code className="px-1.5 py-0.5 rounded bg-primary/10 text-primary font-mono text-xs font-semibold">import this</code>): simple is better than complex.
    </>
  ),
  (
    <>
      Python reads your code and runs it one step at a time, from top to bottom.
    </>
  ),
  (
    <>
      Python looks after types and memory for you, so you can focus on your idea.
    </>
  ),
  (
    <>
      Powers modern technology worldwide—from AI (<code className="px-1.5 py-0.5 rounded bg-primary/10 text-primary font-mono text-xs font-semibold">PyTorch</code>) and data science (<code className="px-1.5 py-0.5 rounded bg-primary/10 text-primary font-mono text-xs font-semibold">Pandas</code>) to web backends.
    </>
  ),
  (
    <>
      Error messages are friendly clues that point to the exact line, not failures to fear.
    </>
  ),
  (
    <>
      Built-in tools like <code className="px-1.5 py-0.5 rounded bg-primary/10 text-primary font-mono text-xs font-semibold">help()</code> and <code className="px-1.5 py-0.5 rounded bg-primary/10 text-primary font-mono text-xs font-semibold">dir()</code> let you inspect any function right inside the terminal.
    </>
  ),
];

const FAQS: Array<{
  question: string;
  answer: React.ReactNode;
}> = [
  {
    question: "Is Python interpreted or compiled?",
    answer: (
      <>
        Python is both: it first compiles your code into bytecode (<code className="px-1.5 py-0.5 rounded bg-primary/10 text-primary font-mono text-xs font-semibold">.pyc</code>), then executes it step-by-step on the virtual machine.
      </>
    ),
  },
  {
    question: "Why is Python so popular in AI and Machine Learning?",
    answer: (
      <>
        Engineers write clean, readable Python while ultra-fast C++ engines (<code className="px-1.5 py-0.5 rounded bg-primary/10 text-primary font-mono text-xs font-semibold">PyTorch</code>) handle heavy computation under the hood.
      </>
    ),
  },
  {
    question: "What is the difference between Python 2 and Python 3?",
    answer: (
      <>
        Python 3 is the modern standard with <code className="px-1.5 py-0.5 rounded bg-primary/10 text-primary font-mono text-xs font-semibold">print()</code> as a function and full Unicode support. Python 2 was retired in 2020.
      </>
    ),
  },
  {
    question: "What is CPython vs PyPy or MicroPython?",
    answer: (
      <>
        <code className="px-1.5 py-0.5 rounded bg-primary/10 text-primary font-mono text-xs font-semibold">CPython</code> is the standard official version. Specialized variants exist for speed (<code className="px-1.5 py-0.5 rounded bg-primary/10 text-primary font-mono text-xs font-semibold">PyPy</code>) or circuits (<code className="px-1.5 py-0.5 rounded bg-primary/10 text-primary font-mono text-xs font-semibold">MicroPython</code>).
      </>
    ),
  },
];

// =========================================================================
// DATA: TOKEN BREAKDOWN (Section 02)
// =========================================================================

const TOKEN_DETAILS: Record<string, {
  label: string;
  role: string;
  badge: string;
  desc: React.ReactNode;
  activeClass: string;
  inactiveClass: string;
}> = {
  func: {
    label: "print",
    role: "The command (a function)",
    badge: "Built-in Command",
    desc: (
      <>
        <code className="px-1.5 py-0.5 rounded bg-primary/10 border border-primary/20 font-mono text-primary text-xs font-semibold">print</code> is a built-in Python command. It tells the computer: show whatever is inside my brackets on the screen. Think of it as a megaphone.
      </>
    ),
    activeClass: "bg-primary text-primary-fg ring-4 ring-primary/20 scale-105 shadow-md",
    inactiveClass: "bg-primary/10 text-primary hover:bg-primary/20",
  },
  open: {
    label: "(",
    role: "The opening bracket",
    badge: "Opening Bracket",
    desc: (
      <>
        Brackets hold the things you give to a command. They always come in pairs, one to open (<code className="px-1.5 py-0.5 rounded bg-amber-500/10 border border-amber-500/20 font-mono text-amber-600 dark:text-amber-400 text-xs font-bold">(</code>) and one to close (<code className="px-1.5 py-0.5 rounded bg-amber-500/10 border border-amber-500/20 font-mono text-amber-600 dark:text-amber-400 text-xs font-bold">)</code>).
      </>
    ),
    activeClass: "bg-amber-500 text-white ring-4 ring-amber-500/20 scale-105 shadow-md",
    inactiveClass: "bg-amber-500/10 text-amber-600 dark:text-amber-400 hover:bg-amber-500/20",
  },
  str: {
    label: '"Welcome to Python!"',
    role: "The text (a string)",
    badge: "String Literal",
    desc: (
      <>
        Words inside quote marks are called a <code className="px-1.5 py-0.5 rounded bg-emerald-500/10 border border-emerald-500/20 font-mono text-emerald-600 dark:text-emerald-400 text-xs font-semibold">string</code>. The quotes tell Python where the text starts and ends. Without them, Python would look for a stored value with that name.
      </>
    ),
    activeClass: "bg-emerald-500 text-white ring-4 ring-emerald-500/20 scale-105 shadow-md",
    inactiveClass: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/20",
  },
  close: {
    label: ")",
    role: "The closing bracket",
    badge: "Closing Bracket",
    desc: "This closes the pair. If you forget it, Python tells you the bracket was never closed.",
    activeClass: "bg-amber-500 text-white ring-4 ring-amber-500/20 scale-105 shadow-md",
    inactiveClass: "bg-amber-500/10 text-amber-600 dark:text-amber-400 hover:bg-amber-500/20",
  },
};

// =========================================================================
// DATA: TURTLE GEOMETRIC SHAPES
// =========================================================================

type TurtleShapeKey = "square" | "triangle" | "star" | "flower";

const TURTLE_SHAPES: Record<TurtleShapeKey, { label: string; code: string; points: [number, number][] }> = {
  square: {
    label: "Square",
    code: "import turtle\nt = turtle.Turtle()\n\nfor i in range(4):\n    t.forward(120)\n    t.right(90)",
    points: [
      [70, 70],
      [190, 70],
      [190, 190],
      [70, 190],
      [70, 70],
    ],
  },
  triangle: {
    label: "Triangle",
    code: "import turtle\nt = turtle.Turtle()\n\nfor i in range(3):\n    t.forward(140)\n    t.left(120)",
    points: [
      [130, 60],
      [200, 185],
      [60, 185],
      [130, 60],
    ],
  },
  star: {
    label: "5-Point Star",
    code: "import turtle\nt = turtle.Turtle()\n\nfor i in range(5):\n    t.forward(140)\n    t.right(144)",
    points: [
      [130, 45],
      [180, 199],
      [49, 104],
      [211, 104],
      [80, 199],
      [130, 45],
    ],
  },
  flower: {
    label: "Flower Pattern",
    code: "import turtle\nt = turtle.Turtle()\n\nfor i in range(12):\n    t.circle(45)\n    t.left(30)",
    points: (() => {
      const pts: [number, number][] = [];
      const cx = 130;
      const cy = 130;
      for (let petal = 0; petal < 12; petal++) {
        const angle = (petal * 30 * Math.PI) / 180;
        for (let a = 0; a <= 360; a += 15) {
          const rad = (a * Math.PI) / 180;
          const r = 45;
          const px = cx + Math.cos(angle) * (r * Math.sin(rad)) - Math.sin(angle) * (r * (1 - Math.cos(rad)));
          const py = cy + Math.sin(angle) * (r * Math.sin(rad)) + Math.cos(angle) * (r * (1 - Math.cos(rad)));
          pts.push([px, py]);
        }
      }
      return pts;
    })(),
  },
};

// =========================================================================
// MAIN COMPONENT
// =========================================================================

export function WhatIsPythonView({ lesson }: { lesson: LessonSummary }) {
  void lesson;
  // ---- Token ribbon state ----
  const [activeToken, setActiveToken] = useState<"func" | "open" | "str" | "close">("func");
  const selectedTokenInfo = TOKEN_DETAILS[activeToken];

  // ---- Playground preset state ----
  const [activePreset, setActivePreset] = useState<number>(0);
  const selectedPreset = BEGINNER_PRESETS[activePreset];

  // ---- Language comparison state ----
  const [activeLang, setActiveLang] = useState<"java" | "cpp" | "javascript">("java");
  const selectedLangComparison = LANGUAGE_COMPARISONS[activeLang];

  // ---- Robot Game State ----
  const BOARD_SIZE = 5;
  const ROBOT_LEVELS = [
    {
      goal: { x: 4, y: 0 },
      title: "Level 1: Straight Ahead",
      hint: "Pi is already facing right. Try clicking forward() four times!",
    },
    {
      goal: { x: 4, y: 4 },
      title: "Level 2: The Corner Turn",
      hint: "Walk along the top to column 4, turn right() to face down, then move forward() to the star!",
    },
  ];
  const DIRS = [
    [1, 0], // 0: Right
    [0, 1], // 1: Down
    [-1, 0], // 2: Left
    [0, -1], // 3: Up
  ];

  const [botLevel, setBotLevel] = useState<number>(0);
  const [botProgram, setBotProgram] = useState<("forward" | "left" | "right")[]>([]);
  const [botState, setBotState] = useState<{ x: number; y: number; d: number }>({ x: 0, y: 0, d: 0 });
  const [botRunning, setBotRunning] = useState<boolean>(false);
  const [botMsg, setBotMsg] = useState<{ text: string; ok: boolean } | null>(null);
  const [showBotHint, setShowBotHint] = useState<boolean>(false);

  // ---- Turtle canvas state ----
  const [activeTurtleShape, setActiveTurtleShape] = useState<TurtleShapeKey>("square");
  const [turtleKey, setTurtleKey] = useState<number>(0);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  // ---- Quiz answers state ----
  const [quizAnswers, setQuizAnswers] = useState<Record<number, number>>({});
  const answeredCount = Object.keys(quizAnswers).length;

  const handleSelectQuizOption = (qId: number, oIdx: number) => {
    setQuizAnswers((prev) => ({ ...prev, [qId]: oIdx }));
  };

  // ---- Checklist state ----
  const [checklist, setChecklist] = useState<Record<string, boolean>>(() => {
    if (typeof window === "undefined") {
      return { s1: false, s2: false, s3: false, s4: false, s5: false, s6: false };
    }
    try {
      const saved = localStorage.getItem("whatispython-checklist");
      return saved
        ? (JSON.parse(saved) as Record<string, boolean>)
        : { s1: false, s2: false, s3: false, s4: false, s5: false, s6: false };
    } catch {
      return { s1: false, s2: false, s3: false, s4: false, s5: false, s6: false };
    }
  });

  const toggleChecklist = (key: string) => {
    const next = { ...checklist, [key]: !checklist[key] };
    setChecklist(next);
    try {
      localStorage.setItem("whatispython-checklist", JSON.stringify(next));
    } catch {}
  };

  const completedSteps = Object.values(checklist).filter(Boolean).length;

  // ---- Turtle animated stroke effect (draws one line at a time) ----
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const shape = TURTLE_SHAPES[activeTurtleShape];
    const pts = shape.points;
    const totalSegments = pts.length - 1;
    if (totalSegments <= 0) return;

    // Line-by-line timing: 480ms per individual line segment (flower uses 7ms/pt for smooth petals)
    const segmentDuration = activeTurtleShape === "flower" ? 7 : 480;
    let animId: number;
    let startTime: number | null = null;

    function render(now: number) {
      if (!ctx || !canvas) return;
      if (startTime === null) startTime = now;
      const elapsed = now - startTime;

      const currentSeg = Math.min(totalSegments - 1, Math.floor(elapsed / segmentDuration));
      const segProgress = Math.min(1, (elapsed - currentSeg * segmentDuration) / segmentDuration);
      const isFinished = elapsed >= totalSegments * segmentDuration;

      ctx.clearRect(0, 0, canvas.width, canvas.height);

      // Subtle background graph dots
      ctx.fillStyle = "rgba(100, 116, 139, 0.15)";
      for (let gx = 25; gx < 260; gx += 30) {
        for (let gy = 25; gy < 260; gy += 30) {
          ctx.beginPath();
          ctx.arc(gx, gy, 1, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Draw all fully completed line segments
      ctx.strokeStyle = "#0d9488"; // PyLabs teal tone
      ctx.lineWidth = 3;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";

      ctx.beginPath();
      ctx.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i <= currentSeg; i++) {
        ctx.lineTo(pts[i][0], pts[i][1]);
      }

      // Draw the in-progress line segment currently being animated
      let tipX = pts[currentSeg][0];
      let tipY = pts[currentSeg][1];

      if (!isFinished) {
        const nextPt = pts[currentSeg + 1];
        tipX = tipX + (nextPt[0] - tipX) * segProgress;
        tipY = tipY + (nextPt[1] - tipY) * segProgress;
        ctx.lineTo(tipX, tipY);
      } else {
        ctx.lineTo(pts[totalSegments][0], pts[totalSegments][1]);
        tipX = pts[totalSegments][0];
        tipY = pts[totalSegments][1];
      }
      ctx.stroke();

      // Draw the pen / turtle tip
      ctx.save();
      ctx.fillStyle = "#0d9488";
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(tipX, tipY, isFinished ? 4 : 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      if (!isFinished) {
        animId = requestAnimationFrame(render);
      }
    }

    animId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(animId);
  }, [activeTurtleShape, turtleKey]);

  // ---- Robot game actions ----
  const currentGoal = ROBOT_LEVELS[botLevel].goal;

  const handleSetLevel = (lvl: number) => {
    if (botRunning) return;
    setBotLevel(lvl);
    setBotProgram([]);
    setBotState({ x: 0, y: 0, d: 0 });
    setBotMsg(null);
    setShowBotHint(false);
  };

  const handleAddCommand = (cmd: "forward" | "left" | "right") => {
    if (botRunning || botProgram.length >= 12) return;
    setBotProgram((prev) => [...prev, cmd]);
    setBotMsg(null);
  };

  const handleResetRobot = () => {
    if (botRunning) return;
    setBotProgram([]);
    setBotState({ x: 0, y: 0, d: 0 });
    setBotMsg(null);
  };

  const handleRunRobot = () => {
    if (botRunning || botProgram.length === 0) return;
    setBotRunning(true);
    setBotMsg(null);

    const curState = { x: 0, y: 0, d: 0 };
    setBotState({ ...curState });

    let stepIdx = 0;
    const interval = setInterval(() => {
      if (stepIdx >= botProgram.length) {
        clearInterval(interval);
        setBotRunning(false);
        if (curState.x === currentGoal.x && curState.y === currentGoal.y) {
          setBotMsg({
            text: "Success! Pi safely reached the star! You thought like a computer and built a perfect program.",
            ok: true,
          });
        } else {
          setBotMsg({
            text: "Close! Pi ran all commands but didn't land on the star. Review your steps and try again!",
            ok: false,
          });
        }
        return;
      }

      const cmd = botProgram[stepIdx];
      stepIdx++;

      if (cmd === "left") {
        curState.d = (curState.d + 3) % 4;
      } else if (cmd === "right") {
        curState.d = (curState.d + 1) % 4;
      } else if (cmd === "forward") {
        const nx = curState.x + DIRS[curState.d][0];
        const ny = curState.y + DIRS[curState.d][1];
        if (nx < 0 || ny < 0 || nx >= BOARD_SIZE || ny >= BOARD_SIZE) {
          clearInterval(interval);
          setBotRunning(false);
          setBotMsg({
            text: "Ouch! Pi walked into a wall. Computers follow instructions exactly as written—adjust your steps!",
            ok: false,
          });
          return;
        }
        curState.x = nx;
        curState.y = ny;
      }
      setBotState({ ...curState });
    }, 200);
  };

  return (
    <div className="space-y-10 sm:space-y-14 pb-16">
      {/* =========================================================================
          HERO & OVERVIEW SECTION (Matches PyLabs Platform Header Theme)
      ========================================================================= */}
      <header className="rounded-3xl border border-primary/20 bg-gradient-to-b from-primary/10 via-card to-card p-6 sm:p-9 space-y-6 shadow-xs">
        <div className="space-y-3">
          <div className="inline-flex items-center gap-2 rounded-full border border-primary/30 bg-primary/15 px-3.5 py-1 text-xs font-bold text-primary font-mono">
            <BookOpen size={13} />
            MODULE 01 · LESSON 01
          </div>
          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-foreground">
            Introduction to Python
          </h1>
          <p className="text-sm sm:text-base text-muted-fg leading-relaxed max-w-3xl">
            Python is an open-source, high-level, general-purpose programming language that reads almost like plain English. In about 15 minutes you will guide a robot, draw shapes, run code, and discover where Python is used. No experience needed, and mistakes are welcome!
          </p>
        </div>

        {/* WHAT YOU WILL LEARN (From Screenshot) */}
        <div className="space-y-2 pt-1">
          <div className="text-xs font-mono font-bold uppercase tracking-wider text-muted-fg">
            WHAT YOU WILL LEARN
          </div>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3">
            {[
              { title: "What Python is", desc: "A readable, free language" },
              { title: "Your first line", desc: "print() and a live runner" },
              { title: "Think like a computer", desc: "Exact steps, in order" },
              { title: "Real-world uses", desc: "And when to pick another tool" },
            ].map((milestone, idx) => (
              <div
                key={idx}
                className="rounded-2xl border border-border/80 bg-card p-3 sm:p-4 shadow-2xs hover:border-primary/40 transition-colors"
              >
                <div className="flex items-center gap-2 text-primary font-bold text-sm">
                  <Check size={16} className="text-primary shrink-0" />
                  <span>{milestone.title}</span>
                </div>
                <p className="text-xs text-muted-fg mt-1 pl-6 leading-relaxed">
                  {milestone.desc}
                </p>
              </div>
            ))}
          </div>
        </div>

        {/* Stat Cards (From Screenshot) */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
          <div className="rounded-2xl border border-border/80 bg-card p-4 sm:p-5 shadow-xs">
            <div className="flex items-center gap-2 text-primary text-xs font-semibold uppercase tracking-wider font-mono">
              <Clock size={14} /> ESTIMATED TIME
            </div>
            <div className="mt-1.5 text-xl sm:text-2xl font-bold text-foreground">
              15 minutes
            </div>
            <div className="text-xs text-muted-fg mt-0.5">
              Self-paced, play as you read
            </div>
          </div>

          <div className="rounded-2xl border border-border/80 bg-card p-4 sm:p-5 shadow-xs">
            <div className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400 text-xs font-semibold uppercase tracking-wider font-mono">
              <CheckCircle2 size={14} /> DIFFICULTY
            </div>
            <div className="mt-1.5 text-xl sm:text-2xl font-bold text-foreground">
              Beginner Friendly
            </div>
            <div className="text-xs text-muted-fg mt-0.5">
              Zero coding needed
            </div>
          </div>

          <div className="rounded-2xl border border-border/80 bg-card p-4 sm:p-5 shadow-xs">
            <div className="flex items-center gap-2 text-amber-600 dark:text-amber-400 text-xs font-semibold uppercase tracking-wider font-mono">
              <Zap size={14} /> KNOWLEDGE CHECK
            </div>
            <div className="mt-1.5 text-xl sm:text-2xl font-bold text-foreground">
              4 questions
            </div>
            <div className="text-xs text-muted-fg mt-0.5">
              Instant feedback, no marks lost
            </div>
          </div>
        </div>

        {/* Navigation Jump Pills (From Screenshot) */}
        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-border/60">
          {[
            { label: "Meet Python", href: "#meet" },
            { label: "First line", href: "#first" },
            { label: "Robot", href: "#robot" },
            { label: "Drawing", href: "#draw" },
            { label: "Python vs Java", href: "#compare" },
            { label: "Uses", href: "#uses" },
            { label: "Quiz", href: "#quiz" },
            { label: "Takeaways", href: "#takeaways" },
          ].map((pill, idx) => (
            <a
              key={idx}
              href={pill.href}
              className="inline-flex min-h-11 items-center rounded-full border border-border bg-card px-4 py-1.5 text-xs font-semibold text-muted-fg hover:text-foreground hover:border-primary/50 hover:bg-bg-subtle transition-all shadow-2xs"
            >
              {pill.label}
            </a>
          ))}
        </div>
      </header>

      {/* Python's Golden Rule Banner */}
      <div className="flex items-center gap-3 rounded-xl border border-primary/20 bg-primary/5 px-4 py-3 text-xs sm:text-sm text-foreground shadow-2xs">
        <Sparkles size={16} className="text-primary shrink-0" />
        <p className="leading-relaxed">
          <strong className="text-foreground font-mono">Python&apos;s Golden Rule:</strong>{" "}
          <span className="italic text-primary font-medium">&ldquo;Simple is better than complex. Readability counts.&rdquo;</span>{" "}
          <span className="text-muted-fg">— Code should read like plain English.</span>
        </p>
      </div>

      {/* =========================================================================
          SECTION 01: FOUNDATIONS — MEET PYTHON (From Screenshot 01)
      ========================================================================= */}
      <section id="meet" className="space-y-4">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-primary font-mono">
            Foundations
          </span>
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground mt-1">
            Meet Python
          </h2>
          <p className="text-sm sm:text-base text-muted-fg mt-1.5 leading-relaxed max-w-3xl">
            A programming language is a way to give a computer instructions. Python was designed so those instructions are easy to read and write. If you can read an English sentence, you can start reading Python.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="rounded-2xl border border-border bg-card p-5 shadow-2xs hover:border-primary/40 transition-colors">
            <h3 className="font-bold text-foreground text-base">Easy to read</h3>
            <p className="text-sm text-muted-fg mt-2 leading-relaxed">
              Python code looks like short, clear instructions. You spend your time on ideas, not on strange symbols.
            </p>
          </div>

          <div className="rounded-2xl border border-border bg-card p-5 shadow-2xs hover:border-primary/40 transition-colors">
            <h3 className="font-bold text-foreground text-base">Free and open source</h3>
            <p className="text-sm text-muted-fg mt-2 leading-relaxed">
              Anyone can download Python, read how it works, and help improve it. It runs on Windows, macOS, Linux and small boards like the Raspberry Pi.
            </p>
          </div>

          <div className="rounded-2xl border border-border bg-card p-5 shadow-2xs hover:border-primary/40 transition-colors">
            <h3 className="font-bold text-foreground text-base">Named after comedy</h3>
            <p className="text-sm text-muted-fg mt-2 leading-relaxed">
              The name comes from the British comedy show Monty Python&apos;s Flying Circus, not from the snake. Coding should be fun.
            </p>
          </div>
        </div>

        {/* Technical Version Collapsible Card for Older Students */}
        <details className="group rounded-2xl border border-border bg-card p-5 shadow-2xs transition-colors">
          <summary className="cursor-pointer font-semibold text-primary flex items-center justify-between text-sm select-none list-none">
            <span className="flex items-center gap-2">
              <ChevronRight size={14} className="transition-transform group-open:rotate-90 text-primary shrink-0" />
              <span>Technical version (optional)</span>
            </span>
            <span className="text-xs font-mono text-muted-fg bg-bg-subtle px-2 py-0.5 rounded border border-border">
              CPython &amp; Bytecode
            </span>
          </summary>
          <p className="text-sm text-muted-fg mt-3.5 leading-relaxed pt-3 border-t border-border/60">
            Python is a high-level, general-purpose language. The standard implementation, <code className="px-1.5 py-0.5 rounded bg-primary/10 text-primary font-mono text-xs font-semibold">CPython</code>, compiles your source code to <code className="px-1.5 py-0.5 rounded bg-primary/10 text-primary font-mono text-xs font-semibold">bytecode</code> and runs it on a virtual machine. It is dynamically typed, so types are checked while the program runs, and it manages memory for you. It also ships with a large standard library, which is why a short script can do a lot.
          </p>
        </details>
      </section>

      {/* =========================================================================
          SECTION 02: FIRST SCRIPT — YOUR FIRST LINE OF PYTHON
      ========================================================================= */}
      <section id="first" className="rounded-2xl border border-border bg-card p-6 sm:p-8 shadow-xs space-y-6">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-primary font-mono">
            First script
          </span>
          <h2 className="text-2xl font-bold tracking-tight text-foreground mt-1">
            Your first line of Python
          </h2>
          <p className="text-sm text-muted-fg mt-1">
            Here is a complete Python program. Click each part to see what it does:
          </p>
        </div>

        {/* Visual Token Ribbon */}
        <div className="rounded-xl border border-border bg-bg-subtle/80 p-6 flex flex-wrap items-center justify-center gap-2 sm:gap-3 text-lg sm:text-2xl font-mono">
          <button
            type="button"
            onClick={() => setActiveToken("func")}
            className={`cursor-pointer rounded-lg px-3 py-1.5 font-bold transition-all ${
              activeToken === "func" ? TOKEN_DETAILS.func.activeClass : TOKEN_DETAILS.func.inactiveClass
            }`}
          >
            print
          </button>

          <button
            type="button"
            onClick={() => setActiveToken("open")}
            className={`cursor-pointer rounded-lg px-2.5 py-1.5 font-bold transition-all ${
              activeToken === "open" ? TOKEN_DETAILS.open.activeClass : TOKEN_DETAILS.open.inactiveClass
            }`}
          >
            (
          </button>

          <button
            type="button"
            onClick={() => setActiveToken("str")}
            className={`cursor-pointer rounded-lg px-3 py-1.5 font-bold transition-all ${
              activeToken === "str" ? TOKEN_DETAILS.str.activeClass : TOKEN_DETAILS.str.inactiveClass
            }`}
          >
            &quot;Welcome to Python!&quot;
          </button>

          <button
            type="button"
            onClick={() => setActiveToken("close")}
            className={`cursor-pointer rounded-lg px-2.5 py-1.5 font-bold transition-all ${
              activeToken === "close" ? TOKEN_DETAILS.close.activeClass : TOKEN_DETAILS.close.inactiveClass
            }`}
          >
            )
          </button>
        </div>

        {/* Interactive Deep-Dive Card */}
        <div className="rounded-xl border border-border bg-card p-5 sm:p-6 space-y-2.5 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-mono font-bold uppercase tracking-wider text-primary">
              {selectedTokenInfo.role}
            </span>
            <span className="text-xs font-mono text-muted-fg bg-bg-subtle px-2 py-0.5 rounded border border-border">
              {selectedTokenInfo.badge}
            </span>
          </div>
          <p className="text-sm text-foreground/90 leading-relaxed">
            {selectedTokenInfo.desc}
          </p>
        </div>
      </section>

      {/* =========================================================================
          SECTION 03: TRY YOUR FIRST PYTHON CODE (LIVE PLAYGROUND)
      ========================================================================= */}
      <section className="rounded-2xl border border-border bg-card p-6 sm:p-8 shadow-xs space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border/60 pb-4">
          <div>
            <div className="flex items-center gap-2">
              <Play className="h-5 w-5 text-primary" />
              <h2 className="text-2xl font-bold tracking-tight text-foreground">
                Try Your First Python Code
              </h2>
            </div>
            <p className="text-sm text-muted-fg mt-1">
              Pick an example, change the code if you like, then press Run. This is a small practice runner, so it understands the basics: <code className="px-1.5 py-0.5 rounded bg-primary/10 text-primary font-mono text-xs">print</code>, <code className="px-1.5 py-0.5 rounded bg-primary/10 text-primary font-mono text-xs">maths</code>, <code className="px-1.5 py-0.5 rounded bg-primary/10 text-primary font-mono text-xs">text</code>, <code className="px-1.5 py-0.5 rounded bg-primary/10 text-primary font-mono text-xs">variables</code>, <code className="px-1.5 py-0.5 rounded bg-primary/10 text-primary font-mono text-xs">lists</code>, <code className="px-1.5 py-0.5 rounded bg-primary/10 text-primary font-mono text-xs">if</code> and <code className="px-1.5 py-0.5 rounded bg-primary/10 text-primary font-mono text-xs">loops</code>.
            </p>
          </div>
          <Badge tone="good">100% In-Browser · Fast &amp; Safe</Badge>
        </div>

        {/* Quick Tip Banner */}
        <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-xs sm:text-sm text-foreground/90 flex items-start gap-2.5">
          <Lightbulb size={16} className="text-amber-500 shrink-0 mt-0.5" />
          <div>
            <strong>Quick tip:</strong> words need quotes. Without them, Python looks for a stored value with that name and reports an error if it cannot find one.
          </div>
        </div>

        {/* Preset Selector Tabs */}
        <div className="flex flex-wrap gap-2">
          {BEGINNER_PRESETS.map((preset, idx) => {
            const PresetIcon = preset.icon;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => setActivePreset(idx)}
                className={`inline-flex items-center gap-1.5 cursor-pointer rounded-lg px-3.5 py-1.5 text-xs font-medium transition-all ${
                  activePreset === idx
                    ? "bg-primary text-primary-fg shadow-xs font-semibold"
                    : "bg-card border border-border text-muted-fg hover:text-foreground hover:bg-bg-subtle"
                }`}
              >
                <PresetIcon size={13} className="shrink-0" />
                <span>{preset.label}</span>
              </button>
            );
          })}
        </div>

        <p className="text-xs text-muted-fg font-mono italic flex items-center gap-1.5">
          <Info size={13} className="text-primary shrink-0" />
          <span>{selectedPreset.description}</span>
        </p>

        {/* Live CodeCard Runner */}
        <div key={selectedPreset.id}>
          <CodeCard
            code={selectedPreset.code}
            caption={selectedPreset.label}
            expectedOutput={selectedPreset.expectedOutput}
            runnable={true}
          />
        </div>
      </section>

      {/* =========================================================================
          SECTION 04: THINK LIKE A COMPUTER (THE ROBOT GAME)
      ========================================================================= */}
      <section id="robot" className="rounded-2xl border border-border bg-card p-6 sm:p-8 shadow-xs space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-border/60 pb-4">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-primary font-mono">
              Interactive puzzle
            </span>
            <h2 className="text-2xl font-bold tracking-tight text-foreground mt-1">
              Think Like a Computer: The Robot Game
            </h2>
            <p className="text-sm text-muted-fg mt-1">
              A computer never guesses. It follows your steps exactly, in order. Build a list of moves to help Pi reach the star
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => handleSetLevel(0)}
              className={`inline-flex min-h-11 sm:min-h-9 items-center px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all cursor-pointer ${
                botLevel === 0
                  ? "bg-primary text-primary-fg border-primary shadow-xs"
                  : "bg-card border-border text-muted-fg hover:text-foreground hover:bg-bg-subtle"
              }`}
            >
              Level 1
            </button>
            <button
              type="button"
              onClick={() => handleSetLevel(1)}
              className={`inline-flex min-h-11 sm:min-h-9 items-center px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all cursor-pointer ${
                botLevel === 1
                  ? "bg-primary text-primary-fg border-primary shadow-xs"
                  : "bg-card border-border text-muted-fg hover:text-foreground hover:bg-bg-subtle"
              }`}
            >
              Level 2
            </button>
          </div>
        </div>

        {/* Robot Movement Rules */}
        <div className="rounded-xl border border-border bg-bg-subtle/70 px-4 py-2.5 text-xs text-muted-fg flex items-center gap-2">
          <Pin size={14} className="text-amber-500 shrink-0" />
          <span>
            <strong className="text-foreground">Rule:</strong> Pi starts at the top left, facing right. Pi turns on the spot, and walking into a wall stops the program.
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-center">
          {/* 5x5 Board */}
          <div className="flex flex-col items-center space-y-3">
            <div aria-hidden="true" className="grid grid-cols-5 gap-1.5 sm:gap-2 p-3 sm:p-4 rounded-2xl border border-border bg-bg-subtle/60 w-fit">
              {Array.from({ length: 25 }, (_, i) => {
                const x = i % 5;
                const y = Math.floor(i / 5);
                const isRobot = botState.x === x && botState.y === y;
                const isGoal = currentGoal.x === x && currentGoal.y === y;

                return (
                  <div
                    key={i}
                    className={`flex h-11 w-11 sm:h-12 sm:w-12 items-center justify-center rounded-xl border text-base font-bold transition-all ${
                      isRobot
                        ? "border-primary bg-primary text-primary-fg shadow-md scale-105"
                        : isGoal
                        ? "border-amber-400 bg-amber-400/20 text-amber-500 animate-pulse"
                        : "border-border/60 bg-card text-muted-fg/40"
                    }`}
                  >
                    {isRobot ? (
                      <span className="flex items-center justify-center">
                        <Bot
                          size={20}
                          className="text-primary-fg shrink-0 transition-transform duration-200"
                          style={{ transform: `rotate(${botState.d * 90}deg)` }}
                        />
                      </span>
                    ) : isGoal ? (
                      <Star size={18} className="text-amber-400 fill-amber-400 shrink-0" />
                    ) : (
                      <span className="text-[10px] text-muted-fg/20 font-mono">
                        {x},{y}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="flex items-center gap-4 text-xs text-muted-fg font-mono">
              <span role="status" aria-live="polite" className="flex items-center gap-1.5">
                <Bot size={13} className="text-primary shrink-0" />
                <span>Pi at ({botState.x}, {botState.y})</span>
              </span>
              <span className="flex items-center gap-1.5">
                <Star size={13} className="text-amber-400 fill-amber-400 shrink-0" />
                <span>Target at ({currentGoal.x}, {currentGoal.y})</span>
              </span>
            </div>
          </div>

          {/* Controls & Command Builder */}
          <div className="space-y-4 rounded-2xl border border-border bg-bg-subtle/40 p-5">
            <div>
              <span className="text-xs font-mono font-bold text-primary uppercase tracking-wider">
                Step 1: Add Instructions
              </span>
              <div className="flex flex-wrap gap-2 mt-2">
                <button
                  type="button"
                  disabled={botRunning}
                  onClick={() => handleAddCommand("forward")}
                  className="min-h-11 sm:min-h-9 px-3 py-1.5 rounded-lg border border-border bg-card text-xs font-semibold text-foreground hover:border-primary hover:bg-primary/5 transition-all cursor-pointer disabled:opacity-50"
                >
                  forward()
                </button>
                <button
                  type="button"
                  disabled={botRunning}
                  onClick={() => handleAddCommand("left")}
                  className="min-h-11 sm:min-h-9 px-3 py-1.5 rounded-lg border border-border bg-card text-xs font-semibold text-foreground hover:border-primary hover:bg-primary/5 transition-all cursor-pointer disabled:opacity-50"
                >
                  turn left()
                </button>
                <button
                  type="button"
                  disabled={botRunning}
                  onClick={() => handleAddCommand("right")}
                  className="min-h-11 sm:min-h-9 px-3 py-1.5 rounded-lg border border-border bg-card text-xs font-semibold text-foreground hover:border-primary hover:bg-primary/5 transition-all cursor-pointer disabled:opacity-50"
                >
                  turn right()
                </button>
              </div>
            </div>

            {/* Current Program Stack */}
            <div>
              <div className="flex items-center justify-between text-xs font-mono text-muted-fg mb-1.5">
                <span>Your Program ({botProgram.length}/12 steps):</span>
                {botProgram.length > 0 && !botRunning && (
                  <button
                    type="button"
                    onClick={handleResetRobot}
                    className="text-rose-500 hover:underline cursor-pointer flex items-center gap-1"
                  >
                    <RotateCcw size={11} /> Clear
                  </button>
                )}
              </div>
              <div className="min-h-[46px] p-2.5 rounded-xl border border-border bg-card flex flex-wrap items-center gap-1.5 font-mono text-xs">
                {botProgram.length === 0 ? (
                  <span className="text-muted-fg/60 italic">Click commands above to build instructions...</span>
                ) : (
                  botProgram.map((cmd, idx) => (
                    <span
                      key={idx}
                      className="px-2 py-0.5 rounded bg-primary/10 text-primary border border-primary/20 text-[11px]"
                    >
                      {idx + 1}. {cmd}()
                    </span>
                  ))
                )}
              </div>
            </div>

            {/* Action Bar */}
            <div className="flex items-center gap-2 pt-2 border-t border-border/60">
              <button
                type="button"
                disabled={botRunning || botProgram.length === 0}
                onClick={handleRunRobot}
                className="px-4 py-2 rounded-xl bg-primary text-primary-fg font-semibold text-xs flex items-center gap-1.5 shadow-xs hover:opacity-90 transition-opacity cursor-pointer disabled:opacity-40"
              >
                <Play size={13} />
                {botRunning ? "Executing Steps..." : "Run Program"}
              </button>
              <button
                type="button"
                onClick={() => setShowBotHint(!showBotHint)}
                className="px-3 py-2 rounded-xl border border-border bg-card text-xs font-semibold text-muted-fg hover:text-foreground transition-colors cursor-pointer"
              >
                {showBotHint ? "Hide Hint" : "Need a Hint?"}
              </button>
            </div>

            {showBotHint && (
              <p className="text-xs text-amber-600 dark:text-amber-400 bg-amber-500/10 p-2.5 rounded-lg border border-amber-500/20 leading-relaxed flex items-start gap-1.5">
                <Lightbulb size={14} className="text-amber-500 shrink-0 mt-0.5" />
                <span>{ROBOT_LEVELS[botLevel].hint}</span>
              </p>
            )}

            {botMsg && (
              <div
                className={`p-3 rounded-xl border text-xs leading-relaxed flex items-start gap-2 ${
                  botMsg.ok
                    ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 font-medium"
                    : "border-rose-500/40 bg-rose-500/10 text-rose-700 dark:text-rose-300"
                }`}
              >
                {botMsg.ok ? (
                  <CheckCircle2 size={15} className="text-emerald-500 shrink-0 mt-0.5" />
                ) : (
                  <ShieldAlert size={15} className="text-rose-500 shrink-0 mt-0.5" />
                )}
                <span>{botMsg.text}</span>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* =========================================================================
          SECTION 05: DRAW WITH CODE (PYTHON TURTLE)
      ========================================================================= */}
      <section id="draw" className="rounded-2xl border border-border bg-card p-6 sm:p-8 shadow-xs space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-border/60 pb-4">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-primary font-mono">
              Creative coding
            </span>
            <h2 className="text-2xl font-bold tracking-tight text-foreground mt-1">
              Draw with Code (Python Turtle)
            </h2>
            <p className="text-sm text-muted-fg mt-1">
              Python comes with a drawing tool called <code className="px-1.5 py-0.5 rounded bg-primary/10 text-primary font-mono text-xs font-semibold">turtle</code>. Imagine a pen that walks across the screen. You tell it to move forward and turn, and it draws. Press a button to see the code draw a shape.
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {(["square", "triangle", "star", "flower"] as const).map((shapeKey) => (
              <button
                key={shapeKey}
                type="button"
                onClick={() => {
                  setActiveTurtleShape(shapeKey);
                  setTurtleKey((k) => k + 1);
                }}
                className={`inline-flex min-h-11 sm:min-h-9 items-center px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all cursor-pointer ${
                  activeTurtleShape === shapeKey
                    ? "bg-primary text-primary-fg border-primary shadow-xs"
                    : "bg-card border-border text-muted-fg hover:text-foreground hover:bg-bg-subtle"
                }`}
              >
                {TURTLE_SHAPES[shapeKey].label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-center">
          {/* Canvas Card */}
          <div className="flex flex-col items-center justify-center rounded-2xl border border-border bg-bg-subtle/50 p-4">
            <canvas
              ref={canvasRef}
              width={260}
              height={260}
              className="rounded-xl border border-border/60 bg-card shadow-2xs"
            />
            <div className="flex items-center gap-2 mt-3">
              <button
                type="button"
                onClick={() => setTurtleKey((k) => k + 1)}
                className="inline-flex min-h-11 sm:min-h-9 items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-semibold border border-border bg-card text-muted-fg hover:text-foreground hover:border-primary/50 transition-all cursor-pointer shadow-2xs"
              >
                <RotateCcw size={12} className="text-primary" />
                <span>Replay</span>
              </button>
              <span className="text-xs text-muted-fg font-mono">
                Drawing line by line
              </span>
            </div>
          </div>

          {/* Python Turtle Code */}
          <div className="rounded-2xl border border-border bg-bg-subtle/80 p-5 space-y-3">
            <div className="flex items-center justify-between border-b border-border/60 pb-2">
              <span className="text-xs font-mono font-bold text-primary">
                Python Code: {TURTLE_SHAPES[activeTurtleShape].label}
              </span>
            </div>
            <pre className="font-mono text-xs text-foreground overflow-x-auto p-2 leading-relaxed">
              <code>{TURTLE_SHAPES[activeTurtleShape].code}</code>
            </pre>
            <p className="text-xs text-muted-fg leading-relaxed pt-1 border-t border-border/60 flex items-start gap-1.5">
              <Lightbulb size={14} className="text-primary shrink-0 mt-0.5" />
              <span>
                <strong className="text-foreground">How it works:</strong> The turtle holds a virtual pen. Every <code className="px-1.5 py-0.5 rounded bg-muted font-mono text-primary text-xs">forward(pixels)</code> draws a line, and every <code className="px-1.5 py-0.5 rounded bg-muted font-mono text-primary text-xs">right(degrees)</code> or <code className="px-1.5 py-0.5 rounded bg-muted font-mono text-primary text-xs">left(degrees)</code> turns the pen!
              </span>
            </p>
          </div>
        </div>
      </section>

      {/* =========================================================================
          SECTION 06: WHY PYTHON FEELS EASIER (LANGUAGE COMPARISON)
      ========================================================================= */}
      <section id="compare" className="rounded-2xl border border-border bg-card p-6 sm:p-8 shadow-xs space-y-6">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider text-primary font-mono">
            Direct Comparison
          </span>
          <h2 className="text-2xl font-bold tracking-tight text-foreground mt-1">
            Why Python feels easier
          </h2>
          <p className="text-sm text-muted-fg mt-1">
            Here is the same job, printing a greeting, in <code className="px-1.5 py-0.5 rounded bg-primary/10 text-primary font-mono text-xs font-semibold">Python</code> and in other languages. Pick a tab to compare.
          </p>
        </div>

        {/* Language Tabs */}
        <div className="flex gap-2 border-b border-border pb-3">
          {(["java", "cpp", "javascript"] as const).map((langKey) => (
            <button
              key={langKey}
              type="button"
              onClick={() => setActiveLang(langKey)}
              className={`inline-flex min-h-11 items-center cursor-pointer rounded-lg px-4 py-1.5 text-sm font-medium transition-colors ${
                activeLang === langKey
                  ? "bg-primary text-primary-fg font-semibold shadow-xs"
                  : "text-muted-fg hover:text-foreground hover:bg-bg-subtle"
              }`}
            >
              Python vs {LANGUAGE_COMPARISONS[langKey].name}
            </button>
          ))}
        </div>

        {/* Side-by-Side Comparison Box */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Python Side */}
          <div className="rounded-xl border-2 border-emerald-500/40 bg-emerald-500/5 p-4 space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-emerald-600 dark:text-emerald-400 text-sm flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4" /> Python 3
              </span>
              <span className="text-xs font-mono bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 px-2 py-0.5 rounded">
                1 Clean Line
              </span>
            </div>
            <pre className="overflow-x-auto rounded-lg bg-bg p-3 text-xs font-mono text-foreground border border-border">
              <code>{selectedLangComparison.pythonCode}</code>
            </pre>
            <p className="text-xs text-muted-fg">
              Easy to read, with almost nothing to memorize before you see a result.
            </p>
          </div>

          {/* Other Language Side */}
          <div className="rounded-xl border border-border bg-bg-subtle p-4 space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-muted-fg text-sm">
                {selectedLangComparison.name}
              </span>
              <span className="text-xs font-mono text-muted-fg bg-bg px-2 py-0.5 rounded border border-border">
                {selectedLangComparison.badge}
              </span>
            </div>
            <pre className="overflow-x-auto rounded-lg bg-bg p-3 text-xs font-mono text-foreground border border-border">
              <code>{selectedLangComparison.otherCode}</code>
            </pre>
            <p className="text-xs text-muted-fg">
              {selectedLangComparison.explanation}
            </p>
          </div>
        </div>
      </section>

      {/* =========================================================================
          SECTION 05: ORIGINS: A SHORT HISTORY (From Screenshot 05 / Origins)
      ========================================================================= */}
      <section id="history" className="space-y-4">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider text-primary font-mono">
            Origins
          </span>
          <h2 className="text-2xl font-bold tracking-tight text-foreground mt-1">
            A Short History of Python
          </h2>
          <p className="text-sm text-muted-fg mt-1">
            From a holiday coding project to one of the most popular programming languages:
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {[
            {
              step: 1,
              year: "Late 1980s",
              title: "Winter Project",
              desc: "Guido van Rossum creates Python as a holiday coding project in Amsterdam, focusing on human readability.",
              nextLabel: "Next: 1991",
            },
            {
              step: 2,
              year: "1991",
              title: "First Release",
              desc: "Python 0.9.0 is shared with the world, featuring functions, exception handling, and classes.",
              nextLabel: "Next: 2000",
            },
            {
              step: 3,
              year: "2000",
              title: "Python 2.0",
              desc: "Added shortcuts for building lists and automatic memory cleanup, and the community kept growing.",
              nextLabel: "Next: 2008",
            },
            {
              step: 4,
              year: "2008",
              title: "Python 3.0",
              desc: "A major modernization that cleaned up older inconsistencies and made text handling simpler.",
              nextLabel: "Next: 2020",
            },
            {
              step: 5,
              year: "2020",
              title: "Python 2 Sunset",
              desc: "Python 2 reaches the end of its support.",
              nextLabel: "Next: Today",
            },
            {
              step: 6,
              year: "Today",
              title: "Everywhere",
              desc: "One of the most popular languages for AI, data science, web services, automation, and first-time programmers.",
              nextLabel: null,
            },
          ].map((item, idx) => (
            <div
              key={idx}
              className="relative rounded-2xl border border-border bg-card p-4 space-y-2 hover:border-primary/40 transition-colors shadow-2xs flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-xs font-mono font-bold text-primary bg-primary/10 border border-primary/20">
                    <span className="opacity-60">#{item.step}</span>
                    <span>{item.year}</span>
                  </span>
                  {!item.nextLabel && (
                    <span className="text-[11px] font-mono text-emerald-400 font-semibold">
                      Now
                    </span>
                  )}
                </div>
                <h3 className="font-bold text-sm text-foreground mt-2">{item.title}</h3>
                <p className="text-xs text-muted-fg leading-relaxed mt-1">{item.desc}</p>
              </div>

              {/* Visual right arrow connector between columns on desktop */}
              {idx % 2 === 0 && (
                <div
                  aria-hidden="true"
                  className="hidden md:flex absolute -right-3 top-1/2 -translate-y-1/2 z-10 w-6 h-6 rounded-full bg-card border border-primary/40 text-primary items-center justify-center shadow-xs pointer-events-none"
                >
                  <ArrowRight size={12} />
                </div>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* =========================================================================
          SECTION 06: WHERE PYTHON IS USED (From Screenshot 02)
      ========================================================================= */}
      <section id="uses" className="space-y-4">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-primary font-mono">
            In the real world
          </span>
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground mt-1">
            Where Python is used
          </h2>
          <p className="text-sm text-muted-fg mt-1">
            The skills you learn here carry over to many fields.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {REAL_WORLD_DOMAINS.map((domain, idx) => {
            const Icon = domain.icon;
            return (
              <div
                key={idx}
                className="rounded-2xl border border-border bg-card p-4 space-y-2 hover:border-primary/40 transition-colors shadow-2xs"
              >
                <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-primary/10 text-primary border border-primary/20">
                  <Icon className="h-4 w-4" />
                </div>
                <h3 className="font-bold text-sm text-foreground">{domain.title}</h3>
                <p className="text-xs text-muted-fg leading-relaxed">{domain.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* =========================================================================
          WHEN NOT TO USE PYTHON (Compact & Short in Height)
      ========================================================================= */}
      <section className="rounded-2xl border border-border bg-card p-5 sm:p-6 space-y-4 shadow-xs">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider text-amber-600 dark:text-amber-400 font-mono">
            Engineering Trade-Offs
          </span>
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground mt-0.5">
            When NOT to Use Python
          </h2>
          <p className="text-xs sm:text-sm text-muted-fg mt-0.5">
            No tool is perfect for everything. Here is when engineers pick another language:
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {WHEN_NOT_TO_USE.map((item, idx) => {
            const Icon = item.icon;
            return (
              <div
                key={idx}
                className="rounded-xl border border-border bg-bg-subtle/50 p-3.5 flex flex-col justify-between shadow-2xs"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2">
                    <Icon size={14} className="text-amber-600 dark:text-amber-400 shrink-0" />
                    <h3 className="font-bold text-xs text-foreground truncate">{item.title}</h3>
                  </div>
                  <p className="text-[11px] text-muted-fg leading-relaxed">
                    {item.reason}
                  </p>
                </div>
                <div className="mt-3 pt-1.5 border-t border-border/60 text-[10px] font-mono text-primary font-semibold">
                  → {item.alt}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* =========================================================================
          SECTION 09: FUN FACTS — DID YOU KNOW? (From Screenshot 03)
      ========================================================================= */}
      <section id="surprises" className="space-y-4">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-primary font-mono">
            Fun facts
          </span>
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground mt-1">
            Did you know?
          </h2>
          <p className="text-sm text-muted-fg mt-1">
            Python hides a few surprises. When you install it on your computer, you can try these in the Python prompt.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          {DID_YOU_KNOW.map((fact, idx) => (
            <div
              key={idx}
              className="rounded-2xl border border-border bg-card p-5 space-y-2 shadow-2xs hover:border-primary/40 transition-colors"
            >
              <h3 className="font-bold text-base text-foreground">{fact.title}</h3>
              <p className="text-sm text-muted-fg leading-relaxed">{fact.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* =========================================================================
          SECTION 10: KNOWLEDGE CHECK — CHECK YOUR INSTINCTS (From Screenshot 04)
      ========================================================================= */}
      <section id="quiz" className="rounded-2xl border border-border bg-card p-6 sm:p-8 shadow-xs space-y-6">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-primary font-mono">
            Knowledge check
          </span>
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground mt-1">
            Check your instincts
          </h2>
          <p className="text-sm text-muted-fg mt-1">
            Guess first, then read the explanation. A wrong guess is not a failure. It is where the learning happens.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {INSTINCT_QUESTIONS.map((q) => {
            const selectedOpt = quizAnswers[q.id];
            const hasAnswered = selectedOpt !== undefined;

            return (
              <div
                key={q.id}
                className="rounded-2xl border border-border bg-bg-subtle/40 p-5 space-y-3 flex flex-col justify-between"
              >
                <div className="space-y-3">
                  <h3 className="text-sm sm:text-base font-bold text-foreground">
                    {q.title}
                  </h3>

                  {q.code && (
                    <pre className="rounded-xl border border-border bg-card p-3 text-xs sm:text-sm font-mono text-foreground overflow-x-auto">
                      <code>{q.code}</code>
                    </pre>
                  )}

                  {/* Option Buttons */}
                  <div className="flex flex-wrap gap-2 pt-1">
                    {q.options.map((opt, oIdx) => {
                      const isSelected = selectedOpt === oIdx;
                      const isCorrect = oIdx === q.correctIdx;

                      let btnStyle = "border-border bg-card hover:border-primary/50 text-foreground";
                      if (isSelected) {
                        btnStyle = isCorrect
                          ? "border-emerald-500 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 font-bold"
                          : "border-rose-500 bg-rose-500/15 text-rose-700 dark:text-rose-300 font-bold";
                      }

                      return (
                        <button
                          key={oIdx}
                          type="button"
                          onClick={() => handleSelectQuizOption(q.id, oIdx)}
                          className={`rounded-xl px-4 py-2 text-xs font-semibold border transition-all cursor-pointer ${btnStyle}`}
                        >
                          {opt}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Instant Explanation */}
                {hasAnswered && (
                  <p className="text-xs sm:text-sm text-muted-fg pt-2 border-t border-border/60 leading-relaxed">
                    {q.explanation}
                  </p>
                )}
              </div>
            );
          })}
        </div>

        {/* Footer Answered Count */}
        <div className="pt-2 border-t border-border/60 text-xs font-mono font-bold text-foreground">
          {answeredCount} of 4 answered
        </div>
      </section>

      {/* =========================================================================
          SECTION 10: COMMON DOUBTS — MYTHS, BUSTED (From Screenshot 05 & Prompt)
      ========================================================================= */}
      <section id="myths" className="space-y-5">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-primary font-mono">
            Common doubts
          </span>
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground mt-1">
            Beginner Myths, Busted
          </h2>
          <p className="text-sm text-muted-fg mt-1">
            Do not let these widespread misconceptions hold you back:
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {QUICK_MINDSET_MYTHS.map((myth, idx) => (
            <div
              key={`q${idx}`}
              className="rounded-2xl border border-border bg-card p-5 space-y-2 shadow-2xs"
            >
              <div className="flex items-center gap-1.5 text-xs font-semibold text-primary">
                <Sparkles size={14} className="shrink-0" />
                <span>Myth</span>
              </div>
              <h3 className="font-bold text-base text-foreground">{myth.quote}</h3>
              <p className="text-sm text-muted-fg leading-relaxed">{myth.reply}</p>
            </div>
          ))}
          {DETAILED_MYTHS.map((item, idx) => (
            <div
              key={`d${idx}`}
              className="rounded-2xl border border-border bg-card p-5 space-y-2 shadow-2xs"
            >
              <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-600 dark:text-amber-400">
                <ShieldAlert size={14} className="shrink-0" />
                <span>Myth</span>
              </div>
              <h3 className="font-bold text-base text-foreground">{item.question}</h3>
              <p className="text-sm text-muted-fg leading-relaxed">
                <strong className="text-foreground">Reality:</strong> {item.reality}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* =========================================================================
          SECTION 14: KEY TAKEAWAYS — KEY POINTS & CONCEPT REVIEW
      ========================================================================= */}
      <section id="takeaways" className="space-y-6 pt-4 border-t border-border">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-primary font-mono flex items-center gap-1.5">
            <CheckCircle2 size={14} />
            <span>Key takeaways</span>
          </span>
          <h2 className="text-2xl font-bold tracking-tight text-foreground mt-1">
            Key Points &amp; Concept Review
          </h2>
          <p className="text-sm text-muted-fg mt-1">
            Review these foundational principles and core concepts before moving forward:
          </p>
        </div>

        {/* Outer panel matching screenshot */}
        <div className="rounded-3xl border border-primary/20 bg-primary/5 p-5 sm:p-7 shadow-xs">
          <ul className="grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-3.5">
            {KEY_TAKEAWAYS.map((point, idx) => (
              <li
                key={idx}
                className="flex items-start gap-3 rounded-2xl border border-border/80 bg-card p-4 sm:p-4.5 shadow-2xs hover:border-primary/40 transition-colors"
              >
                <CheckCircle2 size={16} className="text-primary shrink-0 mt-0.5" />
                <span className="text-foreground/90 leading-relaxed font-normal text-xs sm:text-sm">
                  {point}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Optional reference material, collapsed so the lesson ends on the next step */}
      <section id="study-guide" className="space-y-4 border-t border-border pt-6">
        <details className="group rounded-2xl border border-border bg-card p-5 shadow-2xs">
          <summary className="cursor-pointer select-none list-none flex items-center justify-between gap-3 text-sm font-semibold text-foreground">
            <span className="flex items-center gap-2">
              <ChevronRight size={14} className="transition-transform group-open:rotate-90 text-primary shrink-0" />
              Extra help: study tips and common questions (optional)
            </span>
          </summary>
          <div className="mt-5 space-y-6">
        {/* Collapsible Card: How to Excel in This Lesson & Beyond (like the technical version) */}
        <details className="group rounded-2xl border border-border bg-card p-5 shadow-2xs transition-colors">
          <summary className="cursor-pointer font-semibold text-primary flex items-center justify-between text-sm select-none list-none">
            <span className="flex items-center gap-2">
              <ChevronRight size={14} className="transition-transform group-open:rotate-90 text-primary shrink-0" />
              <span>How to Excel in This Lesson &amp; Beyond (optional guide)</span>
            </span>
            <span className="text-xs font-mono text-muted-fg bg-bg-subtle px-2 py-0.5 rounded border border-border">
              Study Guide &amp; Best Practices
            </span>
          </summary>
          <div className="mt-4 pt-4 border-t border-border/60 space-y-4">
            {/* Growth Mindset Callout */}
            <div className="rounded-xl border border-sky-500/30 bg-sky-500/5 p-4 flex items-start gap-3">
              <Lightbulb size={18} className="text-sky-500 shrink-0 mt-0.5" />
              <div className="text-xs sm:text-sm text-foreground/90 leading-relaxed">
                <strong className="text-foreground">Intuition builds in layers:</strong> Every experienced software engineer started by typing <code className="px-1.5 py-0.5 rounded bg-primary/10 text-primary font-mono text-xs font-semibold">print(&quot;Hello, World!&quot;)</code>. You do not need to memorize everything on day one—running code, seeing what happens, and experimenting builds confidence faster than passive reading.
              </div>
            </div>

            {/* Pro Tips Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="rounded-xl border border-border bg-bg-subtle/50 p-4 space-y-1.5">
                <div className="flex items-center gap-2 text-xs font-bold text-foreground">
                  <Terminal size={14} className="text-primary" />
                  <span>Type and Run Code</span>
                </div>
                <p className="text-xs text-muted-fg leading-relaxed">
                  Never just copy-paste. Typing statements yourself trains muscle memory for quotation marks, parentheses, and indentation.
                </p>
              </div>

              <div className="rounded-xl border border-border bg-bg-subtle/50 p-4 space-y-1.5">
                <div className="flex items-center gap-2 text-xs font-bold text-foreground">
                  <Bug size={14} className="text-amber-500" />
                  <span>Read Error Messages</span>
                </div>
                <p className="text-xs text-muted-fg leading-relaxed">
                  Errors are not failures; they are clues. Read the last line of the message first. It names the kind of problem.
                </p>
              </div>

              <div className="rounded-xl border border-border bg-bg-subtle/50 p-4 space-y-1.5">
                <div className="flex items-center gap-2 text-xs font-bold text-foreground">
                  <Sparkles size={14} className="text-emerald-500" />
                  <span>Ask Python for Help</span>
                </div>
                <p className="text-xs text-muted-fg leading-relaxed">
                  Use built-in functions like <code className="px-1 py-0.5 rounded bg-primary/10 text-primary font-mono text-3xs">help()</code> and <code className="px-1 py-0.5 rounded bg-primary/10 text-primary font-mono text-3xs">dir()</code> to learn what a command does, right inside Python.
                </p>
              </div>

              <div className="rounded-xl border border-border bg-bg-subtle/50 p-4 space-y-1.5">
                <div className="flex items-center gap-2 text-xs font-bold text-foreground">
                  <BookOpen size={14} className="text-purple-500" />
                  <span>The Zen of Python</span>
                </div>
                <p className="text-xs text-muted-fg leading-relaxed">
                  Remember: <em className="text-foreground">&ldquo;Readability counts.&rdquo;</em> Clear, simple code is always preferred over clever, complicated tricks.
                </p>
              </div>
            </div>
          </div>
        </details>

        {/* Frequently Asked Questions */}
        <div id="faq" className="space-y-4 pt-2">
          <div className="flex items-center justify-between border-b border-border pb-3">
            <div className="flex items-center gap-2">
              <HelpCircle size={18} className="text-primary" />
              <h3 className="font-bold text-lg text-foreground">
                Frequently Asked Questions
              </h3>
            </div>
            <span className="text-xs font-mono text-muted-fg bg-bg-subtle px-2.5 py-0.5 rounded border border-border">
              4 Questions
            </span>
          </div>

          <div className="space-y-3">
            {FAQS.map((faq, idx) => (
              <details
                key={idx}
                className="group rounded-2xl border border-border/80 bg-card p-4 sm:p-5 shadow-2xs hover:border-primary/40 transition-colors"
              >
                <summary className="cursor-pointer select-none list-none flex items-start justify-between gap-3">
                  <div className="flex items-start gap-2.5">
                    <HelpCircle size={16} className="text-primary shrink-0 mt-0.5" />
                    <h4 className="text-xs sm:text-sm font-bold text-foreground leading-snug group-hover:text-primary transition-colors">
                      {faq.question}
                    </h4>
                  </div>
                  <ChevronRight size={14} className="transition-transform group-open:rotate-90 text-primary shrink-0 mt-0.5" />
                </summary>
                <div className="mt-3 pt-3 border-t border-border/50 text-xs text-muted-fg leading-relaxed">
                  {faq.answer}
                </div>
              </details>
            ))}
          </div>
        </div>
          </div>
        </details>
      </section>

      {/* =========================================================================
          SECTION 12: LEARNING PATH CHECKLIST — YOUR LEARNING PLAN
      ========================================================================= */}
      <section id="path" className="rounded-2xl border border-border bg-card p-6 sm:p-8 space-y-5 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-border/60 pb-3">
          <div>
            <span className="text-xs font-semibold uppercase tracking-wider text-primary font-mono">
              Your Learning Plan
            </span>
            <h2 className="text-2xl font-bold tracking-tight text-foreground mt-1">
              Lesson 1 Checklist
            </h2>
            <p className="text-sm text-muted-fg mt-1">
              Track what you have learned today. Click each item to mark it complete:
            </p>
          </div>
          <span className="text-xs font-mono font-bold text-primary bg-primary/10 border border-primary/20 px-3 py-1 rounded-full self-start sm:self-auto">
            {completedSteps} / 6 Completed
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {[
            { id: "s1", title: "Met Python & its origins", desc: "Learned that Python is high-level, open-source, and named after comedy." },
            { id: "s2", title: "Dissected your first line of code", desc: "Explored the print function, parentheses, and text string quotes." },
            { id: "s3", title: "Ran code in the browser", desc: "Executed Python math and text tricks without any setup needed." },
            { id: "s4", title: "Guided Pi the Robot", desc: "Experienced firsthand how computers execute commands step-by-step." },
            { id: "s5", title: "Understood real-world uses & trade-offs", desc: "Discovered Python superpowers in AI and where other languages are chosen." },
            { id: "s6", title: "Prepared for Lesson 2 labs", desc: "Learned that errors are friendly clues and you are ready to write full scripts!" },
          ].map((item) => {
            const isDone = Boolean(checklist[item.id]);
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => toggleChecklist(item.id)}
                className={`flex items-start gap-3 p-3.5 rounded-xl border text-left transition-all cursor-pointer ${
                  isDone
                    ? "border-emerald-500/40 bg-emerald-500/5 text-foreground"
                    : "border-border bg-bg-subtle/40 hover:bg-bg-subtle text-muted-fg hover:text-foreground"
                }`}
              >
                <div
                  className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border mt-0.5 transition-colors ${
                    isDone
                      ? "border-emerald-500 bg-emerald-500 text-white"
                      : "border-border bg-card"
                  }`}
                >
                  {isDone && <Check size={13} className="stroke-[3]" />}
                </div>
                <div className="min-w-0">
                  <h3 className={`text-xs font-bold ${isDone ? "text-emerald-700 dark:text-emerald-300" : "text-foreground"}`}>
                    {item.title}
                  </h3>
                  <p className="text-[11px] text-muted-fg leading-relaxed mt-0.5">
                    {item.desc}
                  </p>
                </div>
              </button>
            );
          })}
        </div>

        {/* Progress Bar */}
        <div className="space-y-1.5 pt-2">
          <div className="h-2 w-full rounded-full bg-border overflow-hidden">
            <div
              className="h-full bg-primary transition-all duration-300 rounded-full"
              style={{ width: `${(completedSteps / 6) * 100}%` }}
            />
          </div>
        </div>
      </section>

      {/* =========================================================================
          SECTION 13: GUIDED NEXT STEPS (NO LAB IN LESSON 1, ONLY QUIZ + PREVIEW)
      ========================================================================= */}
      <section className="space-y-6 pt-4 border-t border-border">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider text-primary font-mono">
            Check Your Understanding
          </span>
          <h2 className="text-2xl font-bold tracking-tight text-foreground mt-1">
            Ready for Your Next Step?
          </h2>
          <p className="text-sm text-muted-fg mt-1">
            As this is an introductory overview, there are no mandatory coding exercises for this lesson. Simply test your understanding with the quick quiz, then jump straight into writing your first program!
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {/* Card 1: Practice Quiz */}
          <div className="flex flex-col justify-between rounded-2xl border-2 border-primary/40 bg-card p-6 sm:p-7 shadow-sm hover:border-primary transition-all">
            <div className="space-y-3">
              <div className="h-10 w-10 rounded-xl bg-primary/10 flex items-center justify-center text-primary">
                <ListChecks className="h-5 w-5" />
              </div>
              <div>
                <span className="text-xs font-mono font-semibold text-primary">The Immediate Step</span>
                <h3 className="text-xl font-bold text-foreground">Take the Lesson Quiz</h3>
              </div>
              <p className="text-sm text-muted-fg leading-relaxed">
                Take the quick comprehension quiz on a clean, dedicated page with instant explanations. 100% beginner friendly!
              </p>
            </div>
            <div className="mt-6 pt-4 border-t border-border/80">
              <ButtonLink
                href="/quiz/what-is-python"
                className="w-full justify-center text-base py-2.5"
              >
                Take Lesson Quiz <ArrowRight className="ml-1.5 h-4 w-4" />
              </ButtonLink>
            </div>
          </div>

          {/* Card 2: Next Lesson */}
          <div className="flex flex-col justify-between rounded-2xl border border-border bg-card p-6 sm:p-7 shadow-sm hover:border-border/80 transition-all">
            <div className="space-y-3">
              <div className="h-10 w-10 rounded-xl bg-purple-500/10 flex items-center justify-center text-purple-600 dark:text-purple-400">
                <Rocket className="h-5 w-5" />
              </div>
              <div>
                <span className="text-xs font-mono font-semibold text-purple-600 dark:text-purple-400">Coming Up in Lesson 2</span>
                <h3 className="text-xl font-bold text-foreground">Interactive Labs Begin Next!</h3>
              </div>
              <p className="text-sm text-muted-fg leading-relaxed">
                Hands-on coding exercises and lab challenges start in Lesson 2: <strong>&ldquo;Your First Python Program&rdquo;</strong> once you learn how to craft full scripts.
              </p>
            </div>
            <div className="mt-6 pt-4 border-t border-border/80">
              <ButtonLink
                href="/lesson/first-program"
                variant="outline"
                className="w-full justify-center text-base py-2.5"
              >
                Proceed to Lesson 2 <ArrowRight className="ml-1.5 h-4 w-4" />
              </ButtonLink>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
