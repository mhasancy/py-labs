"use client";

import React, { useState, useEffect, useRef } from "react";
import {
  ArrowRight,
  BookOpen,
  Bot,
  Brain,
  Bug,
  Check,
  CheckCircle2,
  ChevronRight,
  CircleHelp,
  Clock,
  Cpu,
  Gamepad2,
  Globe,
  GraduationCap,
  Info,
  Lightbulb,
  ListChecks,
  Pin,
  Play,
  Repeat,
  Rocket,
  RotateCcw,
  ScrollText,
  ShieldAlert,
  Star,
  Target,
  Terminal,
  Zap,
} from "lucide-react";

import { Badge, ButtonLink } from "@/components/ui";
import { CodeCard } from "@/components/code";
import { highlightPython } from "@/components/python-code";
import { LessonJumpNav } from "@/components/lesson-frame";
import type { LessonSummary } from "@/lib/assessment-contract";

// =========================================================================
// DATA: PRESETS FOR THE INTERACTIVE CODE PLAYGROUND
// =========================================================================

const BEGINNER_PRESETS = [
  {
    id: "hello",
    label: "Hello World",
    icon: Terminal,
    description: "Every coder's first program: tell Python to show a friendly message on your screen.",
    code: 'print("Hello, World!")\nprint("Welcome to your coding journey with Python!")',
    task: "Change the second message so it says hello to you by name.",
  },
  {
    id: "calculator",
    label: "Fast Math",
    icon: Zap,
    description: "Computers are lightning calculators. The last line works out how many hours are in a year.",
    code: "print(2 + 3)\nprint(10 * 5)\nprint(365 * 24)",
    task: "Add a line that works out how many minutes are in a day.",
  },
  {
    id: "fun",
    label: "Repeat Text",
    icon: Repeat,
    description: "Multiply text strings just like numbers to repeat words in one clean line.",
    code: 'print("Python! " * 3)',
    task: "Make Python print your own name 5 times.",
  },
  {
    id: "variables",
    label: "Variables & Boxes",
    icon: BookOpen,
    description: "A variable is a labelled box for a value. Change the name and age to yours, then press Run.",
    code: 'name = "Sam"\nage = 14\nprint("Hi", name)\nprint("Next year you will be", age + 1)',
    task: "Add a line that prints how old you will be in 10 years.",
  },
  {
    id: "oops",
    label: "Oops! (Fix the Bug)",
    icon: Bug,
    description: "Errors are helpful clues! Run this deliberate typo, read the hint, then change Print to lowercase print.",
    code: '# Deliberate typo: capital "Print" instead of lowercase "print"\nPrint("Hello, World!")',
    task: "Once it works, delete one quote mark, run it, and read the new error.",
  },
];

// =========================================================================
// DATA: SIDE-BY-SIDE LANGUAGE COMPARISONS
// =========================================================================

const LANGUAGE_COMPARISONS = {
  java: {
    name: "Java",
    badge: "5 lines",
    pythonCode: 'print("Hello, World!")',
    otherCode: `public class Main {
    public static void main(String[] args) {
        System.out.println("Hello, World!");
    }
}`,
    explanation:
      "Java needs a class, a main method and a semicolon on every line before it can print one sentence. Python gets straight to the point.",
  },
  cpp: {
    name: "C++",
    badge: "6 lines",
    pythonCode: 'print("Hello, World!")',
    otherCode: `#include <iostream>

int main() {
    std::cout << "Hello, World!" << std::endl;
    return 0;
}`,
    explanation:
      "C++ needs an extra include line, a main function and a return statement just to print one line. In Python, the simple version is the default.",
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
    title: "AI and chatbots",
    icon: Brain,
    desc: (
      <>
        Most modern AI, from chatbots to image generators, is built and trained with Python tools such as <code className="px-1.5 py-0.5 rounded bg-primary-subtle text-primary-text font-mono text-xs">PyTorch</code>.
      </>
    ),
  },
  {
    title: "Apps you already use",
    icon: Globe,
    desc: (
      <>
        Instagram runs on <code className="px-1.5 py-0.5 rounded bg-primary-subtle text-primary-text font-mono text-xs">Django</code>, a Python web toolkit. Reddit and Dropbox were built with Python too.
      </>
    ),
  },
  {
    title: "Space and science",
    icon: Rocket,
    desc: "The first picture of a black hole, shared in 2019, was put together with the help of Python tools.",
  },
  {
    title: "Games",
    icon: Gamepad2,
    desc: (
      <>
        The Sims 4 uses Python for game logic and fan-made mods, and <code className="px-1.5 py-0.5 rounded bg-primary-subtle text-primary-text font-mono text-xs">Pygame</code> lets you build your own 2D games.
      </>
    ),
  },
  {
    title: "Data and sport",
    icon: Cpu,
    desc: (
      <>
        <code className="px-1.5 py-0.5 rounded bg-primary-subtle text-primary-text font-mono text-xs">pandas</code> helps people find patterns in data, from football stats to weather records.
      </>
    ),
  },
  {
    title: "Boring jobs, done for you",
    icon: Terminal,
    desc: "A ten-line script can rename hundreds of photos or tidy a spreadsheet in seconds.",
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
        With no quotation marks, Python treats <code className="px-1.5 py-0.5 rounded bg-primary-subtle text-primary-text font-mono text-xs font-semibold">2 + 3</code> as maths and works it out.
      </>
    ),
  },
  {
    id: 5,
    title: "2. Now with quotes. What does this print?",
    code: 'print("2 + 3")',
    options: ["5", "2 + 3", "An error"],
    correctIdx: 1,
    explanation: "Quotes turn it into text, and Python shows text exactly as written. No maths happens.",
  },
  {
    id: 2,
    title: "3. What does this print?",
    code: 'print("Hi" * 3)',
    options: ["Hi*3", "HiHiHi", "Hi 3 times"],
    correctIdx: 1,
    explanation: (
      <>
        Multiplying text with <code className="px-1.5 py-0.5 rounded bg-primary-subtle text-primary-text font-mono text-xs font-semibold">*</code> repeats it.
      </>
    ),
  },
  {
    id: 6,
    title: "4. What happens when you run this?",
    code: "print(Hello)",
    options: ["It prints Hello", "It prints nothing", "An error"],
    correctIdx: 2,
    explanation: (
      <>
        Without quotes, Python looks for a stored value called <code className="px-1.5 py-0.5 rounded bg-primary-subtle text-primary-text font-mono text-xs font-semibold">Hello</code>. There is none, so it stops with a <code className="px-1.5 py-0.5 rounded bg-primary-subtle text-primary-text font-mono text-xs font-semibold">NameError</code>. Words need quotes.
      </>
    ),
  },
  {
    id: 3,
    title: "5. What does this program print?",
    code: "x = 4\nx = x + 1\nprint(x)",
    options: ["4", "5", "x + 1"],
    correctIdx: 1,
    explanation: (
      <>
        The second line stores a new value in <code className="px-1.5 py-0.5 rounded bg-primary-subtle text-primary-text font-mono text-xs font-semibold">x</code>, and <code className="px-1.5 py-0.5 rounded bg-primary-subtle text-primary-text font-mono text-xs font-semibold">print</code> shows it.
      </>
    ),
  },
  {
    id: 4,
    title: "6. Python was named after...",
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
    reply: "Most everyday programming uses basic arithmetic (+, -, *, /) and clear, step-by-step thinking. If you can follow a recipe, you can write Python.",
  },
  {
    quote: '"Coding is for experts."',
    reply: "Every expert once printed their first line. You are at the same starting point.",
  },
  {
    quote: '"Errors mean I\'m bad at this."',
    reply: "Errors are normal. They are clues, and programmers read them every day.",
  },
  {
    quote: '"Python is too slow to be useful."',
    reply: "Python is slower than languages like C++, which is why big 3D games are built in C++. For most programs you will notice no difference, and in AI the heavy maths runs in fast tools behind the scenes. Python is the easy part you write.",
  },
];

// =========================================================================
// DATA: KEY TAKEAWAYS & FAQS (Section 14 & 16)
// =========================================================================

const KEY_TAKEAWAYS: React.ReactNode[] = [
  <>Python is designed to read like plain English, so your code stays clean and easy to understand.</>,
  <>Errors are clues, not failures. Read the last line of the message, fix one thing, and run again.</>,
  <>Python reads your code and runs it one step at a time, from top to bottom.</>,
  <>Python handles many fiddly details for you, so you can focus on your idea.</>,
  <>Python is used for AI (<code className="px-1.5 py-0.5 rounded bg-primary-subtle text-primary-text font-mono text-xs font-semibold">PyTorch</code>), data science (<code className="px-1.5 py-0.5 rounded bg-primary-subtle text-primary-text font-mono text-xs font-semibold">pandas</code>) and websites (<code className="px-1.5 py-0.5 rounded bg-primary-subtle text-primary-text font-mono text-xs font-semibold">Django</code>).</>,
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
        <code className="px-1.5 py-0.5 rounded bg-primary-subtle border border-primary-border font-mono text-primary-text text-xs font-semibold">print</code> is a built-in Python command. It tells the computer: show whatever is inside my brackets on the screen. Think of it as a megaphone.
      </>
    ),
    activeClass: "bg-card border-primary-border shadow-sm",
    inactiveClass: "border-transparent hover:bg-card hover:border-border",
  },
  open: {
    label: "(",
    role: "The opening bracket",
    badge: "Opening Bracket",
    desc: (
      <>
        Brackets (also called parentheses) hold the things you give to a command. They always come in pairs, one to open (<code className="px-1.5 py-0.5 rounded bg-primary-subtle border border-primary-border font-mono text-primary-text text-xs font-semibold">(</code>) and one to close (<code className="px-1.5 py-0.5 rounded bg-primary-subtle border border-primary-border font-mono text-primary-text text-xs font-semibold">)</code>).
      </>
    ),
    activeClass: "bg-card border-primary-border shadow-sm",
    inactiveClass: "border-transparent hover:bg-card hover:border-border",
  },
  str: {
    label: '"Welcome to Python!"',
    role: "The text (a string)",
    badge: "String Literal",
    desc: (
      <>
        Words inside quote marks are called a <code className="px-1.5 py-0.5 rounded bg-primary-subtle border border-primary-border font-mono text-primary-text text-xs font-semibold">string</code>. The quotes tell Python where the text starts and ends. Without them, Python would look for a stored value with that name.
      </>
    ),
    activeClass: "bg-card border-primary-border shadow-sm",
    inactiveClass: "border-transparent hover:bg-card hover:border-border",
  },
  close: {
    label: ")",
    role: "The closing bracket",
    badge: "Closing Bracket",
    desc: "This closes the pair. If you forget it, Python tells you the bracket was never closed.",
    activeClass: "bg-card border-primary-border shadow-sm",
    inactiveClass: "border-transparent hover:bg-card hover:border-border",
  },
};

// =========================================================================
// DATA: TURTLE GEOMETRIC SHAPES
// =========================================================================

type TurtleShapeKey = "square" | "triangle" | "star" | "flower" | "pinwheel";

// Points for `n` repeats of a shape started at the canvas centre, turning `360 / n` degrees between repeats.
function rosette(n: number, shape: (rad: number) => [number, number][]): [number, number][] {
  const pts: [number, number][] = [];
  for (let i = 0; i < n; i++) {
    const turn = (i * 2 * Math.PI) / n;
    for (const [x, y] of shape(turn)) pts.push([130 + x, 130 + y]);
  }
  return pts;
}

const circlePts = (r: number) => (turn: number): [number, number][] => {
  const out: [number, number][] = [];
  for (let a = 0; a <= 360; a += 15) {
    const rad = (a * Math.PI) / 180;
    const px = r * Math.sin(rad);
    const py = r * (1 - Math.cos(rad));
    out.push([Math.cos(turn) * px - Math.sin(turn) * py, Math.sin(turn) * px + Math.cos(turn) * py]);
  }
  return out;
};

const squarePts = (s: number) => (turn: number): [number, number][] =>
  ([[0, 0], [s, 0], [s, s], [0, s], [0, 0]] as [number, number][]).map(([x, y]) => [
    Math.cos(turn) * x - Math.sin(turn) * y,
    Math.sin(turn) * x + Math.cos(turn) * y,
  ]);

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
    points: rosette(12, circlePts(45)),
  },
  pinwheel: {
    label: "Square Pinwheel",
    code: "import turtle\nt = turtle.Turtle()\n\nfor i in range(36):\n    for j in range(4):\n        t.forward(75)\n        t.right(90)\n    t.right(10)",
    points: rosette(36, squarePts(75)),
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
  const [activeLang, setActiveLang] = useState<"java" | "cpp">("java");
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
      hint: "Walk along the top to column 4, turn_right() to face down, then move forward() to the star!",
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
    const segmentDuration = pts.length > 40 ? 7 : 480;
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

      // Colours come from the theme palette so the canvas follows Latte/Mocha.
      const palette = getComputedStyle(document.documentElement);
      const ink = palette.getPropertyValue("--primary").trim();

      // Subtle background graph dots
      ctx.globalAlpha = 0.15;
      ctx.fillStyle = palette.getPropertyValue("--muted-foreground").trim();
      for (let gx = 25; gx < 260; gx += 30) {
        for (let gy = 25; gy < 260; gy += 30) {
          ctx.beginPath();
          ctx.arc(gx, gy, 1, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      ctx.globalAlpha = 1;

      // Draw all fully completed line segments
      ctx.strokeStyle = ink;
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
      ctx.fillStyle = ink;
      ctx.strokeStyle = palette.getPropertyValue("--background").trim();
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
            text: "Ouch! Pi walked into a wall. Computers follow instructions exactly as written, so adjust your steps!",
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
      <header className="rounded-3xl border border-primary-border bg-gradient-to-b from-primary-subtle via-card to-card p-6 pb-4 sm:p-9 sm:pb-4 space-y-6 shadow-xs rounded-b-none border-b-0 mb-0">
        <div className="space-y-3">
          <div className="inline-flex items-center gap-2 rounded-full border border-primary-border bg-primary-subtle px-3.5 py-1 text-xs font-semibold text-primary-text font-mono">
            <BookOpen size={13} />
            MODULE 01 · LESSON 01
          </div>
          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-foreground">
            Introduction to Python
          </h1>
          <p className="text-base text-muted-foreground leading-relaxed max-w-3xl">
            Python is the language behind Instagram, most of today&apos;s AI, and the first picture of a black hole. In about 15 minutes you will run real code, guide a robot and watch code draw. No experience needed, and mistakes are welcome.
          </p>
        </div>

        {/* WHAT YOU WILL LEARN (From Screenshot) */}
        <div className="space-y-2 pt-1">
          <h2 className="text-sm font-semibold text-foreground">What you will learn</h2>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3">
            {[
              { title: "What Python is", desc: "" },
              { title: "Your first line", desc: "" },
              { title: "Think like a computer", desc: "" },
              { title: "Real-world uses", desc: "" },
            ].map((milestone, idx) => (
              <div
                key={idx}
                className="rounded-2xl border border-border bg-card p-3 sm:p-4 shadow-2xs hover:border-primary-border transition-colors"
              >
                <div className="flex items-center gap-2 text-primary-text font-semibold text-sm">
                  <Check size={16} className="text-primary-text shrink-0" />
                  <span>{milestone.title}</span>
                </div>
                <p className="text-sm text-muted-foreground mt-1 pl-6 leading-relaxed">
                  {milestone.desc}
                </p>
              </div>
            ))}
          </div>
        </div>

        <p className="flex flex-wrap items-center justify-between gap-y-1 text-sm text-muted-foreground border-y border-border-subtle py-3">
          <span className="inline-flex items-center gap-1.5"><Clock size={14} className="text-primary-text" /> About 15 minutes</span>
          <span className="inline-flex items-center gap-1.5"><GraduationCap size={14} className="text-primary-text" /> Beginner friendly</span>
          <span className="inline-flex items-center gap-1.5"><ListChecks size={14} className="text-primary-text" /> 6 practice questions, then a 15-question quiz</span>
        </p>

      </header>

      <LessonJumpNav sections={JUMP_SECTIONS} />


      {/* =========================================================================
          SECTION 01: FOUNDATIONS, MEET PYTHON (From Screenshot 01)
      ========================================================================= */}
      <section id="meet" className="space-y-4">
        <div>
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground mt-1">
            Meet Python
          </h2>
          <p className="text-base text-muted-foreground mt-1.5 leading-relaxed max-w-3xl">
            A programming language is a way to give a computer instructions. Python is one of the friendliest: it reads almost like plain English, so if you can read a sentence, you can start reading Python. Guido van Rossum released it in 1991, and today it is one of the most popular languages in the world.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="rounded-2xl border border-border bg-card p-5 shadow-2xs hover:border-primary-border transition-colors">
            <h3 className="font-semibold text-foreground text-base">Easy to read</h3>
            <p className="text-sm text-muted-foreground mt-2 leading-relaxed">
              Short, clear instructions with few strange symbols, so you spend your time on ideas.
            </p>
          </div>

          <div className="rounded-2xl border border-border bg-card p-5 shadow-2xs hover:border-primary-border transition-colors">
            <h3 className="font-semibold text-foreground text-base">Free and open source</h3>
            <p className="text-sm text-muted-foreground mt-2 leading-relaxed">
              Anyone can download Python, read how it works, and help improve it. It runs on Windows, macOS, Linux and small boards like the Raspberry Pi.
            </p>
          </div>

          <div className="rounded-2xl border border-border bg-card p-5 shadow-2xs hover:border-primary-border transition-colors">
            <span className="text-xs font-semibold text-primary-text">Fun fact</span>
            <h3 className="font-semibold text-foreground text-base">Named after comedy</h3>
            <p className="text-sm text-muted-foreground mt-2 leading-relaxed">
              The name comes from the British comedy show Monty Python&apos;s Flying Circus, not from the snake. Coding should be fun.
            </p>
          </div>
        </div>

        {/* Technical Version Collapsible Card for Older Students */}
        <details className="group rounded-2xl border border-border bg-card p-5 shadow-2xs transition-colors">
          <summary className="cursor-pointer font-semibold text-primary-text flex items-center justify-between text-sm select-none list-none">
            <span className="flex items-center gap-2">
              <ChevronRight size={14} className="transition-transform group-open:rotate-90 text-primary-text shrink-0" />
              <span>Technical version (optional)</span>
            </span>
            <span className="text-xs font-mono text-muted-foreground bg-muted px-2 py-0.5 rounded border border-border">
              CPython &amp; Bytecode
            </span>
          </summary>
          <p className="text-sm text-muted-foreground mt-3.5 leading-relaxed pt-3 border-t border-border-subtle">
            Python is a general-purpose language, so you can use it for almost anything. The standard version, <code className="px-1.5 py-0.5 rounded bg-primary-subtle text-primary-text font-mono text-xs font-semibold">CPython</code>, first turns your code into <code className="px-1.5 py-0.5 rounded bg-primary-subtle text-primary-text font-mono text-xs font-semibold">bytecode</code>, a simpler list of steps. A small program inside Python then carries out those steps. Python checks whether a value is a number or text while your program runs, not before, and it frees up memory for you automatically. It also comes with a large collection of ready-made tools, which is why a short script can do a lot.
          </p>
        </details>

        {/* Python's Golden Rule Banner */}
        <div className="flex items-center gap-3 rounded-xl border border-primary-border bg-primary-subtle px-4 py-3 text-sm text-foreground shadow-2xs">
          <ScrollText size={16} className="text-primary-text shrink-0" />
          <p className="leading-relaxed">
            <strong className="text-foreground font-mono">From the Zen of Python:</strong>{" "}
            <span className="italic text-primary-text font-medium">&ldquo;Simple is better than complex. Readability counts.&rdquo;</span>{" "}
            <span className="text-muted-foreground">Type <code className="font-mono text-primary-text">import this</code> in Python to read the whole poem.</span>
          </p>
        </div>
      </section>

      {/* =========================================================================
          SECTION 06: WHERE PYTHON IS USED (From Screenshot 02)
      ========================================================================= */}
      <section id="uses" className="space-y-4">
        <div>
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground mt-1">
            Python is all around you
          </h2>
          <p className="text-base text-muted-foreground mt-1">
            The language you start today also runs some of the biggest things in the world.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {REAL_WORLD_DOMAINS.map((domain, idx) => {
            const Icon = domain.icon;
            return (
              <div
                key={idx}
                className="rounded-2xl border border-border bg-card p-4 space-y-2 hover:border-primary-border transition-colors shadow-2xs"
              >
                <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-primary-subtle text-primary-text border border-primary-border">
                  <Icon className="h-4 w-4" />
                </div>
                <h3 className="font-semibold text-sm text-foreground">{domain.title}</h3>
                <p className="text-sm text-muted-foreground leading-relaxed">{domain.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* =========================================================================
          SECTION 02: FIRST SCRIPT, YOUR FIRST LINE OF PYTHON
      ========================================================================= */}
      <section id="first" className="rounded-2xl border border-border bg-card p-6 sm:p-8 shadow-xs space-y-6">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-foreground mt-1">
            Your first line of Python
          </h2>
          <p className="text-base text-muted-foreground mt-1">
            Here is a complete Python program. Click each part to see what it does:
          </p>
        </div>

        {/* Visual Token Ribbon */}
        <div className="rounded-2xl border border-border bg-muted px-3 py-3 sm:py-4 font-mono flex items-start justify-center gap-x-0 sm:gap-x-0.5 whitespace-nowrap text-xs sm:text-2xl">
          <button
            type="button"
            onClick={() => setActiveToken("func")}
            className={`cursor-pointer flex flex-col items-center rounded-lg border px-1 sm:px-3 py-1.5 font-medium text-syn-builtin transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
              activeToken === "func" ? TOKEN_DETAILS.func.activeClass : TOKEN_DETAILS.func.inactiveClass
            }`}
          >
            <span className="block leading-tight">print</span>
            <span className="block font-sans text-2xs sm:text-xs font-medium text-muted-foreground not-italic mt-0.5">command</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveToken("open")}
            className={`cursor-pointer flex flex-col items-center rounded-lg border px-0.5 sm:px-2 py-1.5 font-medium text-syn-fg transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
              activeToken === "open" ? TOKEN_DETAILS.open.activeClass : TOKEN_DETAILS.open.inactiveClass
            }`}
          >
            <span className="block leading-tight">(</span>
            <span className="block font-sans text-2xs sm:text-xs font-medium text-muted-foreground not-italic mt-0.5">bracket</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveToken("str")}
            className={`cursor-pointer flex flex-col items-center rounded-lg border px-1 sm:px-3 py-1.5 font-medium text-syn-string transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
              activeToken === "str" ? TOKEN_DETAILS.str.activeClass : TOKEN_DETAILS.str.inactiveClass
            }`}
          >
            <span className="block leading-tight">&quot;Welcome to Python!&quot;</span>
            <span className="block font-sans text-2xs sm:text-xs font-medium text-muted-foreground not-italic mt-0.5">text</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveToken("close")}
            className={`cursor-pointer flex flex-col items-center rounded-lg border px-0.5 sm:px-2 py-1.5 font-medium text-syn-fg transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
              activeToken === "close" ? TOKEN_DETAILS.close.activeClass : TOKEN_DETAILS.close.inactiveClass
            }`}
          >
            <span className="block leading-tight">)</span>
            <span className="block font-sans text-2xs sm:text-xs font-medium text-muted-foreground not-italic mt-0.5">bracket</span>
          </button>
        </div>

        {/* Interactive Deep-Dive Card */}
        <div className="rounded-2xl border border-border bg-card p-5 sm:p-6 space-y-2.5 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-mono font-semibold text-primary-text">
              {selectedTokenInfo.role}
            </span>
            <span className="text-xs font-mono text-muted-foreground bg-muted px-2 py-0.5 rounded border border-border">
              {selectedTokenInfo.badge}
            </span>
          </div>
          <p className="text-sm text-foreground leading-relaxed">
            {selectedTokenInfo.desc}
          </p>
        </div>
      </section>

      {/* =========================================================================
          SECTION 03: TRY YOUR FIRST PYTHON CODE (LIVE PLAYGROUND)
      ========================================================================= */}
      <section className="rounded-2xl border border-border bg-card p-6 sm:p-8 shadow-xs space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border-subtle pb-4">
          <div>
            <div className="flex items-center gap-2">
              <Play className="h-5 w-5 text-primary-text" />
              <h2 className="text-2xl font-bold tracking-tight text-foreground">
                Try your first Python code
              </h2>
            </div>
            <p className="text-base text-muted-foreground mt-1">
              Pick an example, change the code if you like, then press Run.
            </p>
          </div>
          <Badge tone="good">Runs in your browser. Nothing to install.</Badge>
        </div>

        {/* Quick Tip Banner */}
        <div className="rounded-2xl border border-primary-border bg-primary-subtle p-4 text-sm text-foreground flex items-start gap-2.5">
          <Lightbulb size={16} className="text-primary-text shrink-0 mt-0.5" />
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
                    ? "bg-primary text-primary-foreground shadow-xs font-semibold"
                    : "bg-card border border-border text-muted-foreground hover:text-foreground hover:bg-muted"
                }`}
              >
                <PresetIcon size={13} className="shrink-0" />
                <span>{preset.label}</span>
              </button>
            );
          })}
        </div>

        <p className="text-sm text-muted-foreground font-mono italic flex items-center gap-1.5">
          <Info size={13} className="text-primary-text shrink-0" />
          <span>{selectedPreset.description}</span>
        </p>
        <p className="flex items-start gap-2 rounded-xl border border-primary-border bg-primary-subtle px-4 py-2.5 text-sm text-foreground">
          <Target size={15} className="text-primary-text shrink-0 mt-0.5" />
          <span><strong>Your turn:</strong> {selectedPreset.task}</span>
        </p>

        {/* Live CodeCard Runner */}
        <div key={selectedPreset.id}>
          <CodeCard
            code={selectedPreset.code}
            caption={selectedPreset.label}
            runnable={true}
          />
          {selectedPreset.id === "oops" && (
            <p className="mt-3 flex items-start gap-2 rounded-2xl border border-primary-border bg-primary-subtle p-3 text-sm text-foreground">
              <Lightbulb size={16} className="mt-0.5 shrink-0 text-primary-text" />
              <span>
                Press Run, then read the <strong>last line</strong> of the red message. It names the problem (<code className="font-mono text-primary-text">NameError</code>) and often says &quot;Did you mean: print&quot;. Fix the capital P and run it again.
              </span>
            </p>
          )}
        </div>
      </section>

      {/* =========================================================================
          SECTION 04: THINK LIKE A COMPUTER (THE ROBOT GAME)
      ========================================================================= */}
      <section id="robot" className="rounded-2xl border border-border bg-card p-6 sm:p-8 shadow-xs space-y-6">
        <div className="space-y-1 border-b border-border-subtle pb-4">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-2xl font-bold tracking-tight text-foreground">
              Think like a computer: the robot game
            </h2>
            <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={() => handleSetLevel(0)}
              className={`inline-flex min-h-11 sm:min-h-9 items-center whitespace-nowrap px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all cursor-pointer ${
                botLevel === 0
                  ? "bg-primary text-primary-foreground border-primary shadow-xs"
                  : "bg-card border-border text-muted-foreground hover:text-foreground hover:bg-muted"
              }`}
            >
              Level 1
            </button>
            <button
              type="button"
              onClick={() => handleSetLevel(1)}
              className={`inline-flex min-h-11 sm:min-h-9 items-center whitespace-nowrap px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all cursor-pointer ${
                botLevel === 1
                  ? "bg-primary text-primary-foreground border-primary shadow-xs"
                  : "bg-card border-border text-muted-foreground hover:text-foreground hover:bg-muted"
              }`}
            >
              Level 2
            </button>
          </div>
          </div>
          <p className="text-base text-muted-foreground">
            Pi is a little robot. A computer never guesses. It follows your steps exactly, in order.<br />Build a list of moves to help Pi reach the star.
          </p>
        </div>

        {/* Robot Movement Rules */}
        <div className="rounded-xl border border-border bg-muted px-4 py-2.5 text-sm text-muted-foreground flex items-center gap-2">
          <Pin size={14} className="text-primary-text shrink-0" />
          <span>
            <strong className="text-foreground">Rule:</strong> Pi starts at the top left, facing right. Pi turns on the spot, and walking into a wall stops the program.
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-center">
          {/* 5x5 Board */}
          <div className="flex flex-col items-center space-y-3">
            {/* Column numbers across the top and row numbers down the side, so the positions below can be read off the board. */}
            <div aria-hidden="true" className="grid grid-cols-[1rem_repeat(5,auto)] gap-1.5 sm:gap-2 p-3 sm:p-4 rounded-2xl border border-border bg-muted w-fit">
              <span />
              {Array.from({ length: 5 }, (_, c) => (
                <span key={`c${c}`} className="text-center text-xs font-mono text-muted-foreground">{c}</span>
              ))}
              {Array.from({ length: 25 }, (_, i) => {
                const x = i % 5;
                const y = Math.floor(i / 5);
                const isRobot = botState.x === x && botState.y === y;
                const isGoal = currentGoal.x === x && currentGoal.y === y;

                return (
                  <React.Fragment key={i}>
                  {x === 0 && (
                    <span className="self-center text-xs font-mono text-muted-foreground">{y}</span>
                  )}
                  <div
                    className={`relative flex h-11 w-11 sm:h-12 sm:w-12 items-center justify-center rounded-xl border text-base font-semibold transition-all ${
                      isRobot
                        ? "border-primary bg-primary text-primary-foreground shadow-md scale-105"
                        : isGoal
                        ? "border-primary bg-primary-subtle text-primary-text animate-pulse motion-reduce:animate-none"
                        : "border-border-subtle bg-card text-muted-foreground"
                    }`}
                  >
                    {isRobot ? (
                      <>
                        <Bot size={20} className="text-primary-foreground shrink-0" />
                        <span
                          aria-hidden="true"
                          className="absolute inset-0 flex items-center justify-end transition-transform duration-200 motion-reduce:transition-none"
                          style={{ transform: `rotate(${botState.d * 90}deg)` }}
                        >
                          <Play size={10} className="mr-0.5 fill-primary-foreground text-primary-foreground" />
                        </span>
                      </>
                    ) : isGoal ? (
                      <Star size={18} className="text-primary-text fill-primary-text shrink-0" />
                    ) : null}
                  </div>
                  </React.Fragment>
                );
              })}
            </div>

            <div className="flex items-center gap-4 text-xs text-muted-foreground font-mono">
              <span role="status" aria-live="polite" className="flex items-center gap-1.5">
                <Bot size={13} className="text-primary-text shrink-0" />
                <span>Pi: column {botState.x}, row {botState.y}</span>
              </span>
              <span className="flex items-center gap-1.5">
                <Star size={13} className="text-primary-text fill-primary-text shrink-0" />
                <span>Star: column {currentGoal.x}, row {currentGoal.y}</span>
              </span>
            </div>
          </div>

          {/* Controls & Command Builder */}
          <div className="space-y-4 rounded-2xl border border-border bg-muted p-5">
            <div>
              <span className="text-xs font-mono font-semibold text-primary-text">
                Step 1: Add Instructions
              </span>
              <div className="flex flex-wrap gap-2 mt-2">
                <button
                  type="button"
                  disabled={botRunning}
                  onClick={() => handleAddCommand("forward")}
                  className="min-h-11 sm:min-h-9 px-3 py-1.5 rounded-lg border border-border bg-card text-sm font-semibold text-foreground hover:border-primary hover:bg-primary-subtle transition-all cursor-pointer disabled:opacity-50"
                >
                  forward()
                </button>
                <button
                  type="button"
                  disabled={botRunning}
                  onClick={() => handleAddCommand("left")}
                  className="min-h-11 sm:min-h-9 px-3 py-1.5 rounded-lg border border-border bg-card text-sm font-semibold text-foreground hover:border-primary hover:bg-primary-subtle transition-all cursor-pointer disabled:opacity-50"
                >
                  turn_left()
                </button>
                <button
                  type="button"
                  disabled={botRunning}
                  onClick={() => handleAddCommand("right")}
                  className="min-h-11 sm:min-h-9 px-3 py-1.5 rounded-lg border border-border bg-card text-sm font-semibold text-foreground hover:border-primary hover:bg-primary-subtle transition-all cursor-pointer disabled:opacity-50"
                >
                  turn_right()
                </button>
              </div>
            </div>

            {/* Current Program Stack */}
            <div>
              <div className="flex items-center justify-between text-xs font-mono text-muted-foreground mb-1.5">
                <span>Your Program ({botProgram.length}/12 steps):</span>
                {botProgram.length > 0 && !botRunning && (
                  <button
                    type="button"
                    onClick={handleResetRobot}
                    className="text-danger-text hover:underline cursor-pointer flex items-center gap-1"
                  >
                    <RotateCcw size={11} /> Clear
                  </button>
                )}
              </div>
              <div className="min-h-[46px] p-2.5 rounded-xl border border-border bg-card flex flex-wrap items-center gap-1.5 font-mono text-xs">
                {botProgram.length === 0 ? (
                  <span className="text-sm text-muted-foreground italic">Click commands above to build instructions...</span>
                ) : (
                  botProgram.map((cmd, idx) => (
                    <span
                      key={idx}
                      className="px-2 py-0.5 rounded bg-primary-subtle text-primary-text border border-primary-border text-sm"
                    >
                      {idx + 1}. {cmd === "forward" ? "forward" : `turn_${cmd}`}()
                    </span>
                  ))
                )}
              </div>
            </div>

            {/* Action Bar */}
            <div className="flex items-center gap-2 pt-2 border-t border-border-subtle">
              <button
                type="button"
                disabled={botRunning || botProgram.length === 0}
                onClick={handleRunRobot}
                className="px-4 py-2 rounded-xl bg-primary text-primary-foreground font-semibold text-sm flex items-center gap-1.5 shadow-xs hover:opacity-90 transition-opacity cursor-pointer disabled:opacity-40"
              >
                <Play size={13} />
                {botRunning ? "Running..." : "Run Program"}
              </button>
              <button
                type="button"
                onClick={() => setShowBotHint(!showBotHint)}
                className="px-3 py-2 rounded-xl border border-border bg-card text-sm font-semibold text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
              >
                {showBotHint ? "Hide hint" : "Need a hint?"}
              </button>
            </div>

            {showBotHint && (
              <p className="text-sm text-primary-text bg-primary-subtle p-2.5 rounded-lg border border-primary-border leading-relaxed flex items-start gap-1.5">
                <Lightbulb size={14} className="text-primary-text shrink-0 mt-0.5" />
                <span>{ROBOT_LEVELS[botLevel].hint}</span>
              </p>
            )}

            {botMsg && (
              <div
                className={`p-3 rounded-2xl border text-xs leading-relaxed flex items-start gap-2 ${
                  botMsg.ok
                    ? "border-success-border bg-success-subtle text-success-text font-medium"
                    : "border-danger-border bg-danger-subtle text-danger-text"
                }`}
              >
                {botMsg.ok ? (
                  <CheckCircle2 size={15} className="text-success-text shrink-0 mt-0.5" />
                ) : (
                  <ShieldAlert size={15} className="text-danger-text shrink-0 mt-0.5" />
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
        <div className="space-y-1 border-b border-border-subtle pb-4">
          <h2 className="text-2xl font-bold tracking-tight text-foreground">
              Draw with code (Python turtle)
            </h2>
          <p className="text-base text-muted-foreground">
              Python comes with a drawing tool called <code className="px-1.5 py-0.5 rounded bg-primary-subtle text-primary-text font-mono text-xs font-semibold">turtle</code>. Imagine a pen that walks across the screen. You tell it to move forward and turn, and it draws. Press a button to watch the code draw a shape. Turtle opens its own window, so it works in Python on your computer, not in the in-page runner.
            </p>
          <div className="flex flex-wrap items-center gap-1.5 pt-2">
            {(Object.keys(TURTLE_SHAPES) as TurtleShapeKey[]).map((shapeKey) => (
              <button
                key={shapeKey}
                type="button"
                onClick={() => {
                  setActiveTurtleShape(shapeKey);
                  setTurtleKey((k) => k + 1);
                }}
                className={`inline-flex whitespace-nowrap min-h-11 sm:min-h-9 items-center px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all cursor-pointer ${
                  activeTurtleShape === shapeKey
                    ? "bg-primary text-primary-foreground border-primary shadow-xs"
                    : "bg-card border-border text-muted-foreground hover:text-foreground hover:bg-muted"
                }`}
              >
                {TURTLE_SHAPES[shapeKey].label}
              </button>
            ))}
            </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-center">
          {/* Canvas Card */}
          <div className="flex flex-col items-center justify-center rounded-2xl border border-border bg-muted p-4">
            <canvas
              ref={canvasRef}
              role="img"
              aria-label={`Drawing of a ${TURTLE_SHAPES[activeTurtleShape].label.toLowerCase()} made by the turtle code`}
              width={260}
              height={260}
              className="rounded-xl border border-border-subtle bg-card shadow-2xs"
            />
            <div className="flex items-center gap-2 mt-3">
              <button
                type="button"
                onClick={() => setTurtleKey((k) => k + 1)}
                className="inline-flex min-h-11 sm:min-h-9 items-center gap-1.5 px-3 py-1 rounded-lg text-sm font-semibold border border-border bg-card text-muted-foreground hover:text-foreground hover:border-primary-border transition-all cursor-pointer shadow-2xs"
              >
                <RotateCcw size={12} className="text-primary-text" />
                <span>Replay</span>
              </button>
              <span className="text-xs text-muted-foreground font-mono">
                Drawing line by line
              </span>
            </div>
          </div>

          {/* Python Turtle Code */}
          <div className="rounded-2xl border border-border bg-muted p-5 space-y-3">
            <div className="flex items-center justify-between border-b border-border-subtle pb-2">
              <span className="text-xs font-mono font-semibold text-primary-text">
                Python Code: {TURTLE_SHAPES[activeTurtleShape].label}
              </span>
            </div>
            <pre className="cm-s-PyLabs font-mono text-sm text-syn-fg overflow-x-auto p-2 leading-relaxed">
              <code>{highlightPython(TURTLE_SHAPES[activeTurtleShape].code)}</code>
            </pre>
            <p className="text-sm text-muted-foreground leading-relaxed pt-1 border-t border-border-subtle flex items-start gap-1.5">
              <Lightbulb size={14} className="text-primary-text shrink-0 mt-0.5" />
              <span>
                <strong className="text-foreground">How it works:</strong> The turtle holds a virtual pen. Every <code className="px-1.5 py-0.5 rounded bg-muted font-mono text-primary-text text-xs">forward(pixels)</code> draws a line, and every <code className="px-1.5 py-0.5 rounded bg-muted font-mono text-primary-text text-xs">right(degrees)</code> or <code className="px-1.5 py-0.5 rounded bg-muted font-mono text-primary-text text-xs">left(degrees)</code> turns the pen!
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
          <h2 className="text-2xl font-bold tracking-tight text-foreground mt-1">
            Why Python feels easier
          </h2>
          <p className="text-base text-muted-foreground mt-1">
            Here is the same job, printing a greeting, in <code className="px-1.5 py-0.5 rounded bg-primary-subtle text-primary-text font-mono text-xs font-semibold">Python</code> and in other languages. Pick a tab to compare.
          </p>
        </div>

        {/* Language Tabs */}
        <div className="flex flex-wrap gap-1.5 border-b border-border pb-3">
          {(["java", "cpp"] as const).map((langKey) => (
            <button
              key={langKey}
              type="button"
              onClick={() => setActiveLang(langKey)}
              className={`inline-flex whitespace-nowrap min-h-11 sm:min-h-9 items-center cursor-pointer rounded-lg border px-3 py-1.5 text-xs font-semibold transition-all ${
                activeLang === langKey
                  ? "bg-primary text-primary-foreground border-primary shadow-xs"
                  : "bg-card border-border text-muted-foreground hover:text-foreground hover:bg-muted"
              }`}
            >
              Python vs {LANGUAGE_COMPARISONS[langKey].name}
            </button>
          ))}
        </div>

        {/* Side-by-Side Comparison Box */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Python Side */}
          <div className="rounded-2xl border border-primary-border bg-primary-subtle p-4 space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-primary-text text-sm flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4" /> Python 3
              </span>
              <span className="text-xs font-mono bg-primary-subtle text-primary-text px-2 py-0.5 rounded">
                1 line
              </span>
            </div>
            <pre className="cm-s-PyLabs overflow-x-auto rounded-lg bg-background p-3 text-xs font-mono text-syn-fg border border-border">
              <code>{highlightPython(selectedLangComparison.pythonCode)}</code>
            </pre>
            <p className="text-sm text-muted-foreground">
              Easy to read, with almost nothing to memorize before you see a result.
            </p>
          </div>

          {/* Other Language Side */}
          <div className="rounded-2xl border border-border bg-muted p-4 space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-muted-foreground text-sm">
                {selectedLangComparison.name}
              </span>
              <span className="text-xs font-mono text-muted-foreground bg-background px-2 py-0.5 rounded border border-border">
                {selectedLangComparison.badge}
              </span>
            </div>
            <pre className="overflow-x-auto rounded-lg bg-background p-3 text-xs font-mono text-foreground border border-border">
              <code>{selectedLangComparison.otherCode}</code>
            </pre>
            <p className="text-sm text-muted-foreground">
              {selectedLangComparison.explanation}
            </p>
          </div>
        </div>
      </section>

      {/* =========================================================================
          SECTION 10: KNOWLEDGE CHECK, CHECK YOUR INSTINCTS (From Screenshot 04)
      ========================================================================= */}
      <section id="quiz" className="rounded-2xl border border-border bg-card p-6 sm:p-8 shadow-xs space-y-6">
        <div>
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground mt-1">
            Check your instincts
          </h2>
          <p className="text-base text-muted-foreground mt-1">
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
                className="rounded-2xl border border-border bg-muted p-5 space-y-3 flex flex-col justify-between"
              >
                <div className="space-y-3">
                  <h3 className="text-sm sm:text-base font-semibold text-foreground">
                    {q.title}
                  </h3>

                  {q.code && (
                    <pre className="cm-s-PyLabs rounded-2xl border border-border bg-card p-3 text-sm font-mono text-syn-fg overflow-x-auto">
                      <code>{highlightPython(q.code)}</code>
                    </pre>
                  )}

                  {/* Option Buttons */}
                  <div className="flex flex-wrap gap-2 pt-1">
                    {q.options.map((opt, oIdx) => {
                      const isSelected = selectedOpt === oIdx;
                      const isCorrect = oIdx === q.correctIdx;

                      let btnStyle = "border-border bg-card hover:border-primary-border text-foreground";
                      // After a guess, show the right answer too, so a wrong guess still teaches.
                      if (hasAnswered && isCorrect) {
                        btnStyle = "border-success bg-success-subtle text-success-text font-semibold";
                      } else if (isSelected) {
                        btnStyle = "border-danger bg-danger-subtle text-danger-text font-semibold";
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
                  <p className="text-sm text-muted-foreground pt-2 border-t border-border-subtle leading-relaxed">
                    <strong className={selectedOpt === q.correctIdx ? "text-success-text" : "text-danger-text"}>
                      {selectedOpt === q.correctIdx ? "Correct! " : `Not quite. The answer is "${q.options[q.correctIdx]}". `}
                    </strong>
                    {q.explanation}
                  </p>
                )}
              </div>
            );
          })}
        </div>

        {/* Footer Answered Count */}
        <div className="pt-2 border-t border-border-subtle text-xs font-mono font-semibold text-foreground">
          {answeredCount < INSTINCT_QUESTIONS.length
            ? `${answeredCount} of ${INSTINCT_QUESTIONS.length} answered`
            : `You got ${INSTINCT_QUESTIONS.filter((q) => quizAnswers[q.id] === q.correctIdx).length} of ${INSTINCT_QUESTIONS.length} right. Change any answer to try again.`}
        </div>
      </section>

      {/* =========================================================================
          SECTION 10: COMMON DOUBTS, MYTHS, BUSTED (From Screenshot 05 & Prompt)
      ========================================================================= */}
      <section id="myths" className="space-y-5">
        <div>
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground mt-1">
            Beginner myths, busted
          </h2>
          <p className="text-base text-muted-foreground mt-1">
            Worried about any of these? You do not need to be.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {QUICK_MINDSET_MYTHS.map((myth, idx) => (
            <div
              key={`q${idx}`}
              className="rounded-2xl border border-border bg-card p-5 space-y-2 shadow-2xs"
            >
              <div className="flex items-center gap-1.5 text-xs font-semibold text-primary-text">
                <CircleHelp size={14} className="shrink-0" />
                <span>Myth</span>
              </div>
              <h3 className="font-semibold text-base text-foreground">{myth.quote}</h3>
              <p className="text-sm text-muted-foreground leading-relaxed">{myth.reply}</p>
            </div>
          ))}
        </div>
      </section>

      {/* =========================================================================
          SECTION 14: KEY TAKEAWAYS, KEY POINTS & CONCEPT REVIEW
      ========================================================================= */}
      <section id="takeaways" className="space-y-6 pt-4 border-t border-border">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-foreground mt-1">
            What to remember
          </h2>
          <p className="text-base text-muted-foreground mt-1">
            You do not need to remember everything today. Keep these five ideas:
          </p>
        </div>

        {/* Outer panel matching screenshot */}
        <div className="rounded-2xl border border-primary-border bg-primary-subtle p-4 sm:p-5 shadow-xs">
          <ul className="grid grid-cols-1 gap-2">
            {KEY_TAKEAWAYS.map((point, idx) => (
              <li
                key={idx}
                className="flex items-start gap-3 rounded-xl border border-border bg-card px-4 py-2.5 shadow-2xs hover:border-primary-border transition-colors"
              >
                <CheckCircle2 size={16} className="text-primary-text shrink-0 mt-0.5" />
                <span className="text-foreground leading-relaxed font-normal text-sm">
                  {point}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* =========================================================================
          WHERE THIS COURSE TAKES YOU, THEN THE LESSON QUIZ
      ========================================================================= */}
      <section id="journey" className="space-y-6 pt-4 border-t border-border">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-foreground mt-1">
            Where this course takes you
          </h2>
          <p className="text-base text-muted-foreground mt-1">
            Today you looked around. From Lesson 2 you write your own programs, one small step at a time.
          </p>
        </div>

        <ol className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {COURSE_JOURNEY.map((stop, idx) => {
            const Icon = stop.icon;
            return (
              <li key={stop.title} className="rounded-2xl border border-border bg-card p-4 space-y-2 shadow-2xs">
                <div className="flex items-center justify-between">
                  <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-primary-subtle text-primary-text border border-primary-border">
                    <Icon className="h-4 w-4" />
                  </div>
                  <span className="text-xs font-mono text-muted-foreground">Step {idx + 1}</span>
                </div>
                <h3 className="font-semibold text-sm text-foreground">{stop.title}</h3>
                <p className="text-sm text-muted-foreground leading-relaxed">{stop.desc}</p>
              </li>
            );
          })}
        </ol>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-2xl border-2 border-primary-border bg-card p-5 sm:p-6 shadow-sm">
          <div className="flex items-start gap-3">
            <div className="h-10 w-10 shrink-0 rounded-xl bg-primary-subtle flex items-center justify-center text-primary-text">
              <ListChecks className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-lg font-semibold text-foreground">Check what you learned</h3>
              <p className="text-sm text-muted-foreground leading-relaxed">
                15 quick questions, with an explanation after every answer. Then carry on to Lesson 2.
              </p>
            </div>
          </div>
          <ButtonLink href="/quiz/what-is-python" className="justify-center text-base py-2.5 shrink-0">
            Take the lesson quiz <ArrowRight className="ml-1.5 h-4 w-4" />
          </ButtonLink>
        </div>
      </section>
    </div>
  );
}

// =========================================================================
// Sections listed in the shared jump bar
// =========================================================================
const JUMP_SECTIONS = [
  { label: "Meet Python", id: "meet" },
  { label: "Uses", id: "uses" },
  { label: "First line", id: "first" },
  { label: "Robot", id: "robot" },
  { label: "Drawing", id: "draw" },
  { label: "Compare", id: "compare" },
  { label: "Practice", id: "quiz" },
  { label: "Takeaways", id: "takeaways" },
  { label: "What's next", id: "journey" },
];

// Real course modules (content/m2 to m12), in order.
const COURSE_JOURNEY = [
  { icon: Repeat, title: "Make programs decide", desc: "Ask the user questions, react with if and else, and repeat work with loops." },
  { icon: BookOpen, title: "Handle lists and text", desc: "Store many values, search and sort them, and clean up text." },
  { icon: Terminal, title: "Write your own tools", desc: "Build functions, read and save files, and design your own classes." },
  { icon: Gamepad2, title: "Build real projects", desc: "Make a guessing game, a secret-code machine, a to-do list and more. Then pass the final exam to earn a certificate." },
];
