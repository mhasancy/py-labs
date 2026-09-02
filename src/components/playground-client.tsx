"use client";

/**
 * A two-pane playground: code on the left, a terminal-style output pane on
 * the right, separated by a draggable divider, with a fullscreen toggle.
 *
 * - The split percentage lives in state and is dragged with Pointer Events
 *   (one code path for mouse, touch and pen); arrow keys nudge it too.
 * - Below the lg breakpoint the panes stack vertically and the divider
 *   disappears, since stacking is the better mobile layout anyway.
 * - There is no separate input box. A program that calls input() stops at
 *   the prompt and asks for the value inside the output pane, the way a
 *   terminal does, instead of making the learner guess up front how many
 *   values their program will want and in what order.
 * - Fullscreen is a fixed full-viewport overlay, not the native Fullscreen
 *   API. The overlay is what actually produces the layout, so it behaves the
 *   same in every context: iOS Safari, and embedded iframes, where
 *   requestFullscreen() is refused unless the parent opted in with
 *   allow="fullscreen". Native fullscreen is then requested on top as a bonus
 *   to hide the browser chrome, and its failure changes nothing.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import {
  Loader2,
  Maximize2,
  Minimize2,
  Minus,
  Play,
  Plus,
  RotateCcw,
  CornerDownLeft,
  TerminalSquare,
  Trash2,
  Wand2,
} from "lucide-react";
import { Button } from "@/components/ui";
import { RuntimeChip } from "@/components/code";
import { loadCodeMirror, type CmEditor } from "@/lib/editor";
import { prewarmPython, runPython, type InputRequest } from "@/lib/python";
import { logPlaygroundRun } from "@/app/actions/learn";

const START = `# The playground runs Python in your browser.\n# Press Ctrl+Enter (or Cmd+Enter) to run.\n\nnames = ["Ada", "Linus", "Grace"]\nfor i, name in enumerate(names, start=1):\n    print(i, name.upper())\n`;

const DEFAULT_EDITOR_FONT_SIZE = 14;
const MIN_EDITOR_FONT_SIZE = 12;
const MAX_EDITOR_FONT_SIZE = 24;
const FONT_SIZE_STORAGE_KEY = "pylabs-playground-font-size";

const SAMPLES = [
  {
    label: "User input",
    code: `name = input("What is your name? ")\nage = int(input("How old are you? "))\n\nprint(f"Hello, {name}! Next year you will be {age + 1}.")\n`,
  },
  {
    label: "FizzBuzz",
    code: `for n in range(1, 21):\n    if n % 15 == 0:\n        print("FizzBuzz")\n    elif n % 3 == 0:\n        print("Fizz")\n    elif n % 5 == 0:\n        print("Buzz")\n    else:\n        print(n)\n`,
  },
  {
    label: "Word counter",
    code: `text = "the quick brown fox jumps over the lazy dog the fox"\ncounts = {}\nfor word in text.split():\n    counts[word] = counts.get(word, 0) + 1\n\nfor word, count in sorted(counts.items(), key=lambda pair: -pair[1]):\n    print(f"{word:<6} {count}")\n`,
  },
  {
    label: "Dataclass",
    code: `from dataclasses import dataclass\n\n@dataclass\nclass Book:\n    title: str\n    pages: int\n\n    def summary(self):\n        return f"{self.title} ({self.pages} pages)"\n\nfor book in [Book("Dune", 412), Book("Emma", 474)]:\n    print(book.summary())\n`,
  },
  {
    label: "Generator",
    code: `def fib():\n    a, b = 0, 1\n    while True:\n        yield a\n        a, b = b, a + b\n\nfrom itertools import islice\nprint(list(islice(fib(), 12)))\n`,
  },
];

export function PlaygroundClient() {
  const hostRef = useRef<HTMLDivElement>(null);
  const editorRef = useRef<CmEditor | null>(null);
  const sourceRef = useRef(START);
  const promptRef = useRef<HTMLInputElement>(null);
  /** Answers already accepted by the current program, oldest first. */
  const answersRef = useRef<string[]>([]);
  const workspaceRef = useRef<HTMLDivElement>(null);
  const rowRef = useRef<HTMLDivElement>(null);
  const draggingRef = useRef(false);

  const [ready, setReady] = useState(false);
  const [source, setSource] = useState(START);
  const [output, setOutput] = useState("");
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  /** Set while a run is parked on an input() the learner has not answered. */
  const [prompt, setPrompt] = useState<InputRequest | null>(null);
  const [reply, setReply] = useState("");
  /** Editor pane width as a percentage of the split row (lg+ only). */
  const [split, setSplit] = useState(55);
  /** Full-viewport mode. Drives the layout on its own, with no API needed. */
  const [expanded, setExpanded] = useState(false);
  const [editorFontSize, setEditorFontSize] = useState(
    DEFAULT_EDITOR_FONT_SIZE,
  );
  const [fontPreferenceLoaded, setFontPreferenceLoaded] = useState(false);

  useEffect(() => {
    sourceRef.current = source;
  }, [source]);

  useEffect(() => {
    // Read after hydration: the server has no localStorage, and scheduling the
    // read avoids a mismatched first render while still restoring the choice
    // before the learner is likely to interact with the editor.
    const timer = window.setTimeout(() => {
      try {
        const stored = Number.parseInt(
          window.localStorage.getItem(FONT_SIZE_STORAGE_KEY) ?? "",
          10,
        );
        if (
          Number.isFinite(stored) &&
          stored >= MIN_EDITOR_FONT_SIZE &&
          stored <= MAX_EDITOR_FONT_SIZE
        ) {
          setEditorFontSize(stored);
        }
      } catch {
        /* Storage can be unavailable in privacy-restricted contexts. */
      } finally {
        setFontPreferenceLoaded(true);
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!fontPreferenceLoaded) return;
    try {
      window.localStorage.setItem(
        FONT_SIZE_STORAGE_KEY,
        String(editorFontSize),
      );
    } catch {
      /* Font controls still work for this visit when storage is unavailable. */
    }
    const frame = window.requestAnimationFrame(() =>
      editorRef.current?.refresh(),
    );
    return () => window.cancelAnimationFrame(frame);
  }, [editorFontSize, fontPreferenceLoaded]);

  /**
   * Runs the buffer with the answers collected so far. A program that asks for
   * more than it was given comes back with `needsInput`, and answering it runs
   * the whole thing again with the list one longer. Replaying is what makes an
   * asynchronous prompt possible against a synchronous interpreter; see the
   * note on INPUT_SHIM in src/lib/python.ts. It also means the transcript is
   * rebuilt from scratch each time, which is why the output is replaced rather
   * than appended to.
   */
  const runWith = useCallback(async (answers: string[]) => {
    setBusy(true);
    setFailed(false);
    setPrompt(null);
    setOutput("");
    try {
      const chunks: string[] = [];
      const result = await runPython(sourceRef.current, {
        answers,
        interactive: true,
        onOutput: (chunk) => {
          chunks.push(chunk);
          setOutput(chunks.join(""));
        },
      });
      // Logged for the streak and the playground badge. Deliberately not
      // awaited: the result is already on screen and a slow write should not
      // hold the UI. Signed-out visitors are a no-op on the server.
      void logPlaygroundRun();

      if (result.needsInput) {
        answersRef.current = answers;
        setFailed(false);
        setOutput(result.output);
        setPrompt(result.needsInput);
        setReply("");
        return;
      }

      answersRef.current = answers;
      setFailed(!result.ok);
      setOutput(
        result.ok
          ? result.output || "(no output)"
          : `${result.output}${result.error}`,
      );
    } catch {
      setFailed(true);
      setOutput("Python could not start. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }, []);

  /** A fresh run always starts with no answers; the program re-asks for them. */
  const run = useCallback(() => runWith([]), [runWith]);

  const answer = useCallback(() => {
    void runWith([...answersRef.current, reply]);
  }, [reply, runWith]);

  useEffect(() => {
    if (prompt) promptRef.current?.focus();
  }, [prompt]);

  useEffect(() => {
    prewarmPython();
    let cancelled = false;
    loadCodeMirror()
      .then((CodeMirror) => {
        if (cancelled || !hostRef.current || editorRef.current) return;
        const editor = CodeMirror(hostRef.current, {
          value: sourceRef.current,
          mode: "python",
          theme: "PyLabs",
          lineNumbers: true,
          indentUnit: 4,
          tabSize: 4,
          matchBrackets: true,
          styleActiveLine: true,
          viewportMargin: 40,
          extraKeys: { "Ctrl-Enter": () => run(), "Cmd-Enter": () => run() },
        });
        editor.on("change", () => setSource(editor.getValue()));
        editorRef.current = editor;
        setReady(true);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [run]);

  // Leaving native fullscreen by any route (Esc, F11, the browser's own exit
  // affordance) should collapse the overlay with it, so the button label and
  // the layout never disagree with what the user sees.
  useEffect(() => {
    const onChange = () => {
      if (!document.fullscreenElement) setExpanded(false);
    };
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);

  // Esc also leaves the overlay on its own, for the contexts where native
  // fullscreen was refused and so no fullscreenchange event is coming.
  useEffect(() => {
    if (!expanded) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setExpanded(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [expanded]);

  // The overlay covers the page, so the page behind it must not scroll.
  // CodeMirror 5 measures once and caches, so it also needs a nudge after the
  // panes change size or it keeps painting at the old dimensions.
  useEffect(() => {
    const previous = document.body.style.overflow;
    if (expanded) document.body.style.overflow = "hidden";
    const timer = window.setTimeout(() => editorRef.current?.refresh(), 60);
    return () => {
      document.body.style.overflow = previous;
      window.clearTimeout(timer);
    };
  }, [expanded]);

  const toggleFullscreen = () => {
    const next = !expanded;
    setExpanded(next);
    // Purely cosmetic: hide the browser's own chrome where we are allowed to.
    // Every rejection here is expected and harmless, because the overlay has
    // already done the real work.
    void (async () => {
      try {
        if (next) await workspaceRef.current?.requestFullscreen();
        else if (document.fullscreenElement) await document.exitFullscreen();
      } catch {
        /* not permitted here; the overlay stands in for it */
      }
    })();
  };

  /* ---------------------------------------------------------- the divider */

  const onDividerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    draggingRef.current = true;
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const onDividerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current || !rowRef.current) return;
    const rect = rowRef.current.getBoundingClientRect();
    const pct = ((event.clientX - rect.left) / rect.width) * 100;
    setSplit(Math.min(80, Math.max(20, Math.round(pct))));
  };

  const endDrag = () => {
    if (!draggingRef.current) return;
    draggingRef.current = false;
    editorRef.current?.refresh();
  };

  const load = (code: string) => {
    setSource(code);
    editorRef.current?.setValue(code);
  };

  return (
    <div
      ref={workspaceRef}
      className={
        expanded
          ? "fixed inset-0 z-100 flex h-screen w-screen flex-col gap-3 overflow-hidden bg-bg p-2 sm:p-4"
          : "space-y-3"
      }
      data-testid="playground-workspace"
    >
      {/* ------------------------------------------------------- toolbar */}
      <div className="flex flex-wrap items-center gap-2">
        <RuntimeChip />
        {SAMPLES.map((sample) => (
          <Button
            key={sample.label}
            size="sm"
            variant="outline"
            onClick={() => load(sample.code)}
            title={`Load example: ${sample.label}`}
          >
            <Wand2 size={14} /> {sample.label}
          </Button>
        ))}
        <Button
          size="sm"
          variant={expanded ? "outline" : "ghost"}
          className="ml-auto"
          onClick={toggleFullscreen}
          title={expanded ? "Leave fullscreen (Esc)" : "Fill the whole window"}
          data-testid="button-fullscreen"
        >
          {expanded ? (
            <>
              <Minimize2 size={14} /> Exit fullscreen
              <span className="hidden text-xs text-muted-fg sm:inline">Esc</span>
            </>
          ) : (
            <>
              <Maximize2 size={14} /> Fullscreen
            </>
          )}
        </Button>
      </div>

      {/* -------------------------------------------------- split panes */}
      <div
        ref={rowRef}
        className={
          expanded
            ? "flex min-h-0 flex-1 flex-col lg:flex-row"
            : "flex h-[34rem] flex-col lg:h-[70vh] lg:flex-row"
        }
        style={{ "--pane": `${split}%` } as React.CSSProperties}
      >
        {/* ---------------------------------------------------- editor */}
        <section
          className="playground-editor-pane flex min-h-0 min-w-0 flex-col overflow-hidden rounded-t-xl border-b border-border bg-card max-lg:basis-auto lg:rounded-l-xl lg:rounded-tr-none lg:border-r-0"
          data-testid="pane-editor"
        >
          <div className="flex items-center gap-2 border-b border-border bg-bg-subtle px-3 py-2">
            <span className="min-w-0 flex-1 font-mono text-xs font-semibold text-muted-fg">
              main.py
            </span>
            <div
              className="flex items-center rounded-md border border-border bg-card"
              role="group"
              aria-label="Editor font size"
            >
              <Button
                type="button"
                size="sm"
                variant="ghost"
                className="h-7 w-7 rounded-r-none p-0"
                onClick={() =>
                  setEditorFontSize((current) =>
                    Math.max(MIN_EDITOR_FONT_SIZE, current - 1),
                  )
                }
                disabled={editorFontSize <= MIN_EDITOR_FONT_SIZE}
                aria-label="Decrease editor font size"
                title="Decrease editor font size"
                data-testid="button-font-decrease"
              >
                <Minus size={13} />
              </Button>
              <span
                className="min-w-11 border-x border-border px-1 text-center text-[11px] tabular-nums text-muted-fg"
                aria-live="polite"
                data-testid="text-editor-font-size"
              >
                {editorFontSize}px
              </span>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                className="h-7 w-7 rounded-l-none p-0"
                onClick={() =>
                  setEditorFontSize((current) =>
                    Math.min(MAX_EDITOR_FONT_SIZE, current + 1),
                  )
                }
                disabled={editorFontSize >= MAX_EDITOR_FONT_SIZE}
                aria-label="Increase editor font size"
                title="Increase editor font size"
                data-testid="button-font-increase"
              >
                <Plus size={13} />
              </Button>
            </div>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                load(START);
                setOutput("");
              }}
              title="Reset to starter code"
            >
              <RotateCcw size={14} />
              <span className="hidden sm:inline">Reset</span>
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => load("")}
              title="Clear the editor"
            >
              <Trash2 size={14} />
              <span className="hidden sm:inline">Clear</span>
            </Button>
            <Button size="sm" onClick={run} disabled={busy} data-testid="button-run">
              {busy ? (
                <Loader2 size={14} className="animate-spin" />
              ) : (
                <Play size={14} />
              )}
              {busy ? "Running" : "Run"}
            </Button>
          </div>
          <div className="relative min-h-0 flex-1">
            <div
              ref={hostRef}
              className="cm-host cm-fill absolute inset-0 overflow-hidden text-sm"
              style={
                {
                  "--editor-font-size": `${editorFontSize}px`,
                } as React.CSSProperties
              }
            />
            {!ready ? (
              <pre
                className="absolute inset-0 m-0 overflow-x-auto bg-code-bg p-4 font-mono leading-relaxed text-fg"
                style={{ fontSize: `${editorFontSize}px` }}
              >
                {source}
              </pre>
            ) : null}
          </div>
        </section>

        {/* --------------------------------------------------- divider */}
        <div
          role="separator"
          aria-orientation="vertical"
          aria-label="Drag to resize the code and output panes"
          tabIndex={0}
          onPointerDown={onDividerDown}
          onPointerMove={onDividerMove}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
          onKeyDown={(event) => {
            if (event.key === "ArrowLeft")
              setSplit((value) => Math.max(20, value - 3));
            if (event.key === "ArrowRight")
              setSplit((value) => Math.min(80, value + 3));
          }}
          className="group hidden w-1.5 shrink-0 cursor-col-resize items-stretch border-border bg-border transition-colors hover:bg-primary/50 focus-visible:bg-primary focus-visible:outline-none lg:flex"
          title="Drag to resize"
          data-testid="divider"
        >
          <span className="pointer-events-none m-auto h-8 w-1 rounded-full bg-muted-fg/50 group-hover:bg-primary" />
        </div>

        {/* ---------------------------------------------------- output */}
        <section
          className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden rounded-b-xl border-t border-border bg-card lg:rounded-r-xl lg:rounded-bl-none lg:border-t-0"
          data-testid="pane-output"
        >
          <div className="flex items-center gap-2 border-b border-border bg-bg-subtle px-3 py-2">
            <span className="flex items-center gap-1.5 text-xs font-semibold tracking-wide text-muted-fg uppercase">
              <TerminalSquare size={13} /> Output
            </span>
            <span className="ml-auto text-xs text-muted-fg" data-testid="text-run-state">
              {busy
                ? "Running…"
                : prompt
                  ? "Waiting for input"
                  : failed
                    ? "Finished with errors"
                    : output
                      ? "Done"
                      : "Idle"}
            </span>
          </div>

          <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
            <pre
              className={`m-0 p-4 font-mono text-sm leading-relaxed whitespace-pre-wrap ${
                prompt ? "pb-1" : "flex-1"
              } ${failed ? "text-bad" : "text-fg"}`}
              data-testid="text-output"
            >
              {output || (prompt ? "" : "Nothing yet. Press Run to execute your code.")}
            </pre>

            {prompt ? (
              /* The prompt sits in the output flow rather than in a panel of
                 its own, so the transcript reads top to bottom like a terminal:
                 whatever the program printed, then what it is asking for. */
              <form
                className="flex items-center gap-2 px-4 pt-0 pb-4 font-mono text-sm"
                data-testid="form-input-prompt"
                onSubmit={(event) => {
                  event.preventDefault();
                  answer();
                }}
              >
                <label
                  htmlFor="playground-answer"
                  className="shrink-0 whitespace-pre-wrap text-fg"
                  data-testid="text-input-prompt"
                >
                  {prompt.prompt || "Input:"}
                </label>
                <input
                  id="playground-answer"
                  ref={promptRef}
                  value={reply}
                  onChange={(event) => setReply(event.target.value)}
                  autoComplete="off"
                  spellCheck={false}
                  aria-label={
                    prompt.prompt
                      ? `Your program is asking: ${prompt.prompt}`
                      : "Your program is asking for a value"
                  }
                  className="min-w-0 flex-1 border-0 border-b border-border bg-transparent py-0.5 font-mono text-sm text-fg outline-none focus:border-primary"
                  data-testid="input-answer"
                />
                <Button
                  type="submit"
                  size="sm"
                  variant="outline"
                  className="shrink-0 px-2 py-1 text-xs"
                  data-testid="button-answer"
                >
                  <CornerDownLeft size={13} /> Enter
                </Button>
              </form>
            ) : null}
          </div>

          {prompt ? (
            <p className="m-0 border-t border-border bg-bg-subtle px-3 py-1.5 text-xs text-muted-fg">
              Your program called <code>input()</code>. Type a value and press
              Enter to carry on.
            </p>
          ) : null}
        </section>
      </div>

      {!expanded ? (
        <p className="text-xs text-muted-fg">
          Tip: drag the middle bar to resize the panes, or go fullscreen for a
          distraction-free run. Press Ctrl+Enter to run without leaving the
          keyboard.
        </p>
      ) : null}
    </div>
  );
}
