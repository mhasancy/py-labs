"use client";

/**
 * Interactive Python REPL terminal typing demonstration matching the original design.
 */

import { useEffect, useState } from "react";

type Snippet = { input: string; output: string; comment?: string };

const SNIPPETS: Snippet[] = [
  {
    input: 'print("Hello from PyLabs!")',
    output: "Hello from PyLabs!",
    comment: "# Run instant CPython in your browser",
  },
  {
    input: "evens = [x for x in range(10) if x % 2 == 0]\nprint(evens)",
    output: "[0, 2, 4, 6, 8]",
    comment: "# Pythonic list comprehensions",
  },
  {
    input: 'greet = lambda name: f"Welcome, {name}!"\nprint(greet("Python Developer"))',
    output: "Welcome, Python Developer!",
    comment: "# Lambdas & modern f-strings",
  },
  {
    input: "data = {k: v**2 for k, v in enumerate(range(1, 5))}\nprint(data)",
    output: "{0: 1, 1: 4, 2: 9, 3: 16}",
    comment: "# Dictionary comprehensions",
  },
];

const KEYWORDS = new Set([
  "def",
  "class",
  "import",
  "from",
  "for",
  "while",
  "if",
  "else",
  "elif",
  "return",
  "yield",
  "lambda",
  "in",
  "is",
  "not",
  "and",
  "or",
]);

const BUILTINS = new Set([
  "print",
  "range",
  "len",
  "list",
  "dict",
  "set",
  "tuple",
  "enumerate",
  "zip",
  "map",
  "filter",
  "sum",
  "min",
  "max",
  "abs",
]);

function highlightPythonLine(line: string) {
  const tokens: { text: string; color: string }[] = [];
  let remaining = line;

  while (remaining.length > 0) {
    if (remaining.startsWith("#")) {
      tokens.push({ text: remaining, color: "text-slate-600 dark:text-zinc-400 italic" });
      break;
    }

    const strMatch = remaining.match(/^(?:f)?(["'])(?:(?=(\\?))\2.)*?\1/);
    if (strMatch) {
      tokens.push({ text: strMatch[0], color: "text-amber-700 dark:text-[#fde047]" });
      remaining = remaining.slice(strMatch[0].length);
      continue;
    }

    const numMatch = remaining.match(/^\b\d+(?:\.\d+)?\b/);
    if (numMatch) {
      tokens.push({ text: numMatch[0], color: "text-purple-600 dark:text-[#c084fc]" });
      remaining = remaining.slice(numMatch[0].length);
      continue;
    }

    const wordMatch = remaining.match(/^[a-zA-Z_]\w*/);
    if (wordMatch) {
      const word = wordMatch[0];
      if (KEYWORDS.has(word)) {
        tokens.push({ text: word, color: "text-rose-600 dark:text-[#f43f5e] font-semibold" });
      } else if (BUILTINS.has(word)) {
        tokens.push({ text: word, color: "text-cyan-700 dark:text-[#38bdf8] font-medium" });
      } else {
        tokens.push({ text: word, color: "text-slate-800 dark:text-zinc-100" });
      }
      remaining = remaining.slice(word.length);
      continue;
    }

    const opMatch = remaining.match(/^([=+\-*/%<>!&|^~:]+|\s+|[(){}[\].,;])/);
    if (opMatch) {
      const char = opMatch[0];
      const isOp = /^[=+\-*/%<>!&|^~:]+$/.test(char.trim());
      tokens.push({
        text: char,
        color: isOp ? "text-rose-600 dark:text-[#f43f5e]" : "text-slate-700 dark:text-zinc-300",
      });
      remaining = remaining.slice(char.length);
      continue;
    }

    tokens.push({ text: remaining[0], color: "text-slate-800 dark:text-zinc-100" });
    remaining = remaining.slice(1);
  }

  return tokens.map((token, index) => (
    <span key={index} className={token.color}>
      {token.text}
    </span>
  ));
}

export function TerminalTyping() {
  const [snippetIndex, setSnippetIndex] = useState(0);
  const [completedLines, setCompletedLines] = useState<string[]>([]);
  const [currentTypingLine, setCurrentTypingLine] = useState("");
  const [activeLineIndex, setActiveLineIndex] = useState(0);
  const [output, setOutput] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    const sleep = (ms: number) =>
      new Promise<void>((resolve) => {
        const timer = setTimeout(() => resolve(), ms);
        return () => clearTimeout(timer);
      });

    async function runLoop() {
      while (!cancelled) {
        const snippet = SNIPPETS[snippetIndex % SNIPPETS.length];
        const lines = snippet.input.split("\n");

        setCompletedLines([]);
        setCurrentTypingLine("");
        setActiveLineIndex(0);
        setOutput(null);

        await sleep(400);

        for (let l = 0; l < lines.length; l++) {
          if (cancelled) return;
          setActiveLineIndex(l);
          const line = lines[l];

          for (let c = 0; c <= line.length; c++) {
            if (cancelled) return;
            setCurrentTypingLine(line.slice(0, c));
            const charDelay = line[c - 1] === " " ? 20 : 35 + Math.random() * 25;
            await sleep(charDelay);
          }

          if (cancelled) return;
          await sleep(250);
          setCompletedLines((prev) => [...prev, line]);
          setCurrentTypingLine("");
        }

        if (cancelled) return;
        if (snippet.output) {
          await sleep(350);
          if (cancelled) return;
          setOutput(snippet.output);
        }

        await sleep(3200);
        if (cancelled) return;
        setSnippetIndex((prev) => (prev + 1) % SNIPPETS.length);
      }
    }

    // Fire-and-forget on purpose: the loop is a purely decorative animation and
    // the cleanup below cancels it. `void` records that the floating promise is
    // intentional, and the `catch` keeps an unexpected rejection from surfacing
    // as an unhandled rejection in the console.
    void runLoop().catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [snippetIndex]);

  const currentSnippet = SNIPPETS[snippetIndex % SNIPPETS.length];

  return (
    <div
      className="terminal-window w-full h-full min-h-[260px] flex flex-col overflow-hidden rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#07070f] text-left shadow-xl shadow-slate-900/5 dark:shadow-2xl transition-all hover:border-primary/40 card-glow-top"
      aria-label="Interactive Python terminal simulation"
      role="presentation"
    >
      {/* Terminal Title Bar */}
      <div className="terminal-titlebar flex shrink-0 items-center justify-between gap-3 border-b border-slate-200 dark:border-white/10 bg-slate-100 dark:bg-[#0d0d18] px-4 py-2.5 sm:px-5">
        <div className="flex items-center gap-2 shrink-0">
          <span className="h-3 w-3 rounded-full bg-[#ff5f56]" />
          <span className="h-3 w-3 rounded-full bg-[#ffbd2e]" />
          <span className="h-3 w-3 rounded-full bg-[#27c93f]" />
          <span className="ml-1.5 font-mono text-xs text-slate-700 dark:text-muted-fg tracking-tight font-medium whitespace-nowrap">
            python3.14 --interactive
          </span>
        </div>
        {currentSnippet.comment ? (
          <span className="hidden sm:inline-block font-mono text-xs text-slate-500 dark:text-muted-fg whitespace-nowrap truncate max-w-[180px] lg:max-w-[240px]">
            {currentSnippet.comment}
          </span>
        ) : null}
      </div>

      {/* Terminal Body */}
      <div className="flex-1 p-5 sm:p-6 font-mono text-sm leading-relaxed bg-white dark:bg-[#07070f] overflow-hidden flex flex-col justify-between">
        <div className="space-y-1.5">
          {/* Completed lines */}
          {completedLines.map((line, i) => (
            <div key={i} className="flex items-start">
              <span className="shrink-0 text-primary select-none font-bold mr-2.5">
                {i === 0 ? ">>>" : "..."}
              </span>
              <span className="break-all">{highlightPythonLine(line)}</span>
            </div>
          ))}

          {/* Currently typing line */}
          {output === null && (
            <div className="flex items-start">
              <span className="shrink-0 text-primary select-none font-bold mr-2.5">
                {activeLineIndex === 0 ? ">>>" : "..."}
              </span>
              <span className="break-all">{highlightPythonLine(currentTypingLine)}</span>
              <span className="inline-block w-2 h-4 bg-primary animate-pulse ml-0.5 align-middle select-none shadow-[0_0_8px_var(--primary)]" />
            </div>
          )}
        </div>

        {/* Terminal Output or Status */}
        {output ? (
          <div className="mt-3 rounded-xl border border-primary/25 bg-primary/10 px-4 py-2.5 font-mono text-xs text-cyan-800 dark:text-primary shadow-inner">
            <div className="flex items-center gap-2">
              <span className="select-none text-slate-600 dark:text-muted-fg font-bold">⇒</span>
              <span className="font-semibold">{output}</span>
            </div>
          </div>
        ) : (
          <div className="mt-3 flex items-center justify-between text-[11px] text-slate-600 dark:text-muted-fg select-none font-mono">
            <span># Instant CPython 3.14</span>
            <span>WebAssembly Engine</span>
          </div>
        )}
      </div>
    </div>
  );
}
