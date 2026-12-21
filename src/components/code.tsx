"use client";

import { focusAfter } from "@/lib/focus-after";
import { useCallback, useEffect, useId, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { useRouter, usePathname } from "next/navigation";
import {
  Play,
  Square,
  RotateCcw,
  Copy,
  Check,
  Eraser,
  Terminal,
  Lightbulb,
  CircleCheck,
  CircleAlert,
  AlertTriangle,
  LogIn,
} from "lucide-react";
import { loadCodeMirror, PYTHON_MODE, type CmEditor, type CmLineHandle } from "@/lib/editor";
import { buildWhenNear } from "@/lib/editor-queue";
import { pythonHtml } from "@/lib/python-tokens";
import { TerminalText } from "@/components/terminal-text";
import { createOutputBatcher } from "@/lib/output-batcher";
import {
  gradeExercise,
  isPythonPrepared,
  onRuntimeState,
  prewarmPython,
  runPython,
  type RuntimeState,
} from "@/lib/python";
import Link from "@/components/link";
import { Button, Badge, Spinner } from "@/components/ui";
import { ConfirmModal } from "@/components/confirm-modal";
import type { ClientExercise } from "@/lib/exercise-projection";
import { revealExerciseHint, revealExerciseSolution } from "@/app/actions/learn";
import { AiHint } from "@/components/ai-hint";
import { StuckHelp } from "@/components/lab/stuck-help";
import { parseTierHeading } from "@/lib/level-tiers";
import { normalizeOutput as normalizePrediction } from "@/lib/lab-tasks";
import { explainError, type ErrorHelp } from "@/lib/error-help";
import { ErrorHelpDetails } from "@/components/error-help";
import { RunCharts } from "@/components/run-charts";

/* --------------------------------------------------------------- editor */

type EditorProps = {
  value: string;
  onChange?: (value: string) => void;
  onRun?: () => void;
  minHeight?: number;
  readOnly?: boolean;
  errorLine?: number | null;
  allowPaste?: boolean;
  onPasteBlocked?: () => void;
};

/** A snippet shows its own lines up to 21; a longer program scrolls inside that height. */
const clampLines = (lines: number) => Math.min(21, Math.max(1, lines));
const snippetHeight = (lines: number) => `calc(${clampLines(lines)} * 1.35625rem + 1.2rem + 8px)`;

function useEditor({
  value,
  onChange,
  onRun,
  readOnly,
  errorLine,
  allowPaste = true,
  onPasteBlocked,
}: EditorProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const editorRef = useRef<CmEditor | null>(null);
  const errorHandleRef = useRef<CmLineHandle | null>(null);
  const [ready, setReady] = useState(false);
  const [failedToLoad, setFailedToLoad] = useState(false);
  const valueRef = useRef(value);
  const runRef = useRef(onRun);
  const changeRef = useRef(onChange);
  const onPasteBlockedRef = useRef(onPasteBlocked);

  useEffect(() => {
    valueRef.current = value;
    runRef.current = onRun;
    changeRef.current = onChange;
    onPasteBlockedRef.current = onPasteBlocked;
  }, [value, onRun, onChange, onPasteBlocked]);

  useEffect(() => {
    let cancelled = false;
    let cancelBuild: (() => void) | undefined;
    // All runnable editors share one preparation slot, including standalone practice/reference pages.
    const releasePython = readOnly ? undefined : prewarmPython();
    loadCodeMirror()
      .then((CodeMirror) => {
        if (cancelled || !hostRef.current || editorRef.current) return;
        const host = hostRef.current;
        cancelBuild = buildWhenNear(host.parentElement ?? host, () => {
          let visibleLines = 0;
          const sizeSnippet = (lineCount: number) => {
            // Default no-wrap lines use the theme's 0.875rem font × 1.55 line
            // height, plus theme padding and CodeMirror's 4px line padding on
            // each side. Small examples retain their natural size; longer programs
            // scroll within the capped viewport instead of rendering every line.
            const next = clampLines(lineCount);
            if (next === visibleLines) return false;
            visibleLines = next;
            host.style.setProperty("--snippet-editor-height", snippetHeight(next));
            return true;
          };
          // The reader may have reset it or typed into the basic editor since.
          const text = valueRef.current;
          sizeSnippet(text.split("\n").length);
          const editor = CodeMirror(host, {
            value: text,
            mode: PYTHON_MODE,
            screenReaderLabel: "Python code editor. Press Escape to leave the editor.",
            theme: "PyLabs",
            lineNumbers: true,
            indentUnit: 4,
            tabSize: 4,
            matchBrackets: true,
            styleActiveLine: !readOnly,
            readOnly: readOnly ? "nocursor" : false,
            lineWrapping: false,
            viewportMargin: 10,
            extraKeys: {
              Esc: () => focusAfter(hostRef.current),
              "Ctrl-Enter": () => runRef.current?.(),
              "Cmd-Enter": () => runRef.current?.(),
              "Shift-Enter": () => runRef.current?.(),
              Tab: (cm: CmEditor) =>
                (
                  cm as unknown as { execCommand: (name: string) => void }
                ).execCommand("insertSoftTab"),
            },
          });
          // CodeMirror uses contenteditable on mobile, which needs an explicit
          // textbox role rather than the desktop textarea's implicit semantics.
          editor.getInputField().setAttribute("role", "textbox");
          editor.getInputField().setAttribute("aria-multiline", "true");
          if (!allowPaste) {
            editor.on("paste", (_cm: unknown, e: unknown) => {
              (e as Event).preventDefault();
              onPasteBlockedRef.current?.();
            });
          }
          editor.on("change", () => {
            if (sizeSnippet(editor.lineCount())) editor.refresh();
            changeRef.current?.(editor.getValue());
          });
          editorRef.current = editor;
          if (document.activeElement?.classList.contains("code-still") && host.parentElement?.contains(document.activeElement)) editor.focus();
          setReady(true);
        });
      })
      .catch(() => setFailedToLoad(true));
    return () => {
      cancelled = true;
      cancelBuild?.();
      releasePython?.();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const editor = editorRef.current;
    if (editor && editor.getValue() !== value) editor.setValue(value);
  }, [value]);

  useEffect(() => {
    const editor = editorRef.current;
    if (!editor) return;
    // Clear the previous marked line by identity instead of walking the whole
    // document on every Run. Its handle follows inserts/deletes above it.
    if (errorHandleRef.current) {
      editor.removeLineClass(errorHandleRef.current, "background", "cm-error-line");
      editor.removeLineClass(errorHandleRef.current, "gutter", "cm-error-gutter");
      errorHandleRef.current = null;
    }
    if (errorLine && errorLine >= 1 && errorLine <= editor.lineCount()) {
      errorHandleRef.current = editor.addLineClass(errorLine - 1, "background", "cm-error-line");
      editor.addLineClass(errorLine - 1, "gutter", "cm-error-gutter");
    }
  }, [errorLine, ready]);

  return { hostRef, editorRef, ready, failedToLoad };
}

/** The snippet before its editor is built: highlighted, numbered and the editor's size. */
function StillCode({ source }: { source: string }) {
  const lines = source.split("\n").length;
  return (
    // It can scroll, so the keyboard can reach it; the editor takes the focus over when it is built.
    <pre tabIndex={0} role="group" aria-label="Python code" className="cm-s-PyLabs code-still" style={{ "--snippet-editor-height": snippetHeight(lines) } as CSSProperties}>
      <span aria-hidden="true">{Array.from({ length: lines }, (_, index) => index + 1).join("\n")}</span>
      {/* The tokens are escaped text (lib/python-tokens.ts). */}
      <code dangerouslySetInnerHTML={{ __html: pythonHtml(source) }} />
    </pre>
  );
}

/* ------------------------------------------------------------ code card */

type CodeCardProps = {
  code: string;
  caption?: string;
  expectedOutput?: string;
  runnable?: boolean;
  /** Drops the outer vertical margin, for cards placed inside a spaced panel rather than in prose. */
  flush?: boolean;
  /** Called after each Run that finishes (not a stopped one), with what it printed. */
  onResult?: (result: { ok: boolean; output: string }) => void;
};

/** Trailing spaces and a trailing newline are not a difference worth flagging. */
function normalizeOutput(text: string) {
  return text
    .replace(/\r\n/g, "\n")
    .split("\n")
    .map((line) => line.replace(/\s+$/, ""))
    .join("\n")
    .replace(/\n+$/, "");
}

export function CodeCard({
  code: rawCode,
  caption,
  expectedOutput,
  runnable = true,
  flush = false,
  onResult,
}: CodeCardProps) {
  // Content often ends with a newline, which the editor shows as an empty numbered last line.
  const code = rawCode.replace(/\s+$/, "");
  const [source, setSource] = useState(code);
  const [output, setOutput] = useState<string | null>(null);
  const [charts, setCharts] = useState<string[]>([]);
  const [previousOutput, setPreviousOutput] = useState(false);
  const [concluded, setConcluded] = useState(false);
  const [failed, setFailed] = useState(false);
  const [help, setHelp] = useState<ErrorHelp | null>(null);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [line, setLine] = useState<number | null>(null);
  const [stdin, setStdin] = useState("");
  const [stopped, setStopped] = useState(false);
  const activeRunRef = useRef<AbortController | null>(null);
  const outputBatchRef = useRef<ReturnType<typeof createOutputBatcher> | null>(null);
  const stdinId = useId();
  const needsStdin = /input\s*\(/.test(source);
  /*
    Lesson code blocks ship the output they are documented as producing, and the
    captions invite the reader to check it. That comparison was declared as a
    prop and then dropped on the floor, so the invitation went nowhere. It only
    means anything for unedited, input-free code: once the reader changes the
    source or feeds it their own stdin, a difference is the point of the exercise
    rather than a fault.
  */
  const comparable =
    expectedOutput !== undefined &&
    output !== null &&
    concluded &&
    !failed &&
    !stopped &&
    source === code &&
    stdin.length === 0;
  const matchesExpected =
    comparable && normalizeOutput(output) === normalizeOutput(expectedOutput);

  const stopRun = useCallback(() => {
    const active = activeRunRef.current;
    if (!active) return;
    outputBatchRef.current?.flush();
    outputBatchRef.current?.dispose();
    outputBatchRef.current = null;
    activeRunRef.current = null;
    active.abort();
    // The signal owns this run; a global stop could cancel another card.
    setBusy(false);
    setStopped(true);
    setFailed(false);
    setOutput((current) => current ?? "");
  }, []);

  useEffect(() => () => {
    outputBatchRef.current?.dispose();
    outputBatchRef.current = null;
    activeRunRef.current?.abort();
    activeRunRef.current = null;
  }, []);

  const run = useCallback(async () => {
    if (activeRunRef.current) return;
    const controller = new AbortController();
    activeRunRef.current = controller;
    const isCurrent = () => activeRunRef.current === controller;
    const stream = createOutputBatcher((snapshot) => {
      if (!isCurrent()) return;
      setOutput(snapshot);
      setPreviousOutput(false);
    });
    outputBatchRef.current = stream;
    const dispatchedAt = Date.now();
    let settled = false;
    setBusy(true);
    setStopped(false);
    setLine(null);
    setFailed(false);
    setConcluded(false);
    // Keep the last result readable while a fresh interpreter starts. Only
    // current output (or a complete result) replaces it. A prepared
    // interpreter dispatches within a frame, so show the retention note only
    // for genuinely cold starts, warm re-runs must look exactly like the
    // first run instead of flashing the note.
    setPreviousOutput(!isPythonPrepared());
    setCharts([]);
    try {
      const result = await runPython(source, {
        stdin,
        interactive: false,
        signal: controller.signal,
        onOutput: (chunk) => { if (isCurrent()) stream.append(chunk); },
      });
      if (!isCurrent()) return;
      stream.dispose();
      setPreviousOutput(false);
      setStopped(result.cancelled === true);
      setFailed(!result.ok && !result.cancelled);
      setHelp(result.ok || result.cancelled ? null : explainError(result.error, result));
      setCharts(result.images ?? []);
      setOutput(
        result.ok
          ? result.output || (result.images?.length ? "" : "(no output)")
          : `${result.output}${result.error}`,
      );
      setLine(result.errorLine);
      setConcluded(!result.cancelled);
      settled = !result.cancelled;
      if (!result.cancelled) onResult?.({ ok: result.ok, output: result.output });

    } catch {
      if (!isCurrent()) return;
      stream.dispose();
      setPreviousOutput(false);
      setFailed(true);
      setHelp(null);
      setOutput("Python could not start. Check your connection and try again.");
      setConcluded(true);
      settled = true;
    } finally {
      stream.dispose();
      if (isCurrent()) {
        outputBatchRef.current = null;
        activeRunRef.current = null;
        // An instant warm run would flash Running for a single frame. Hold the
        // busy indicator briefly so the feedback reads as deliberate; a
        // stopped run releases immediately so Stop stays responsive.
        const holdMs = settled ? Math.max(0, 320 - (Date.now() - dispatchedAt)) : 0;
        if (holdMs <= 0) setBusy(false);
        else window.setTimeout(() => { if (activeRunRef.current === null) setBusy(false); }, holdMs);
      } else {
        setBusy(false);
      }
    }
  }, [source, stdin, onResult]);

  const { hostRef, ready, failedToLoad } = useEditor({
    value: source,
    onChange: setSource,
    onRun: run,
    readOnly: !runnable,
    errorLine: line,
  });

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(source);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1400);
    } catch {
      /* clipboard unavailable */
    }
  };

  const parsedCaption = caption ? parseTierHeading(caption) : null;

  return (
    <div data-python-editor className={`${flush ? "" : "my-block "}overflow-hidden rounded-lg border border-border bg-popover`}>
      <div className="flex flex-wrap items-center gap-1.5 border-b border-border px-2 py-2 sm:pl-4">
        <span className="flex min-w-0 flex-1 basis-full flex-wrap items-center gap-2 px-1.5 text-sm font-semibold text-foreground sm:basis-auto sm:px-0">
          {parsedCaption?.tier ? (
            <span className={parsedCaption.tier.className}>
              {parsedCaption.tier.label}
            </span>
          ) : null}
          <span className="truncate max-w-full">
            {parsedCaption ? parsedCaption.cleanTitle : caption ?? "Python"}
          </span>
        </span>
        <Button
          type="button"
          size="sm"
          variant="ghost"
          onClick={copy}
          data-testid="button-copy"
        >
          {copied ? (
            <Check className="size-3.5" />
          ) : (
            <Copy className="size-3.5" />
          )}
          <span className="max-sm:sr-only">{copied ? "Copied" : "Copy"}</span>
        </Button>
        {runnable && (
          <>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => {
                stopRun();
                setStopped(false);
                setSource(code);
                setOutput(null);
                setPreviousOutput(false);
                setLine(null);
              }}
            >
              <RotateCcw className="size-3.5" />
              <span className="max-sm:sr-only">Reset</span>
            </Button>
            <Button type="button" size="sm" variant="outline" onClick={stopRun} disabled={!busy} className="ml-auto w-20 shrink-0 sm:ml-0" data-testid="button-stop"><Square className="size-3.5" /> Stop</Button>
            <Button
              type="button"
              size="sm"
              onClick={run}
              disabled={busy}
              // Busy, it still says what is happening, so it keeps its contrast.
              className="w-24 shrink-0 disabled:opacity-100"
              data-testid="button-run"
            >
              {busy ? (
                <Spinner className="size-3.5" />
              ) : (
                <Play className="size-3.5" />
              )}
              {busy ? "Running" : "Run"}
            </Button>
          </>
        )}
      </div>

      <div ref={hostRef} className="cm-bounded text-sm" />
      {!ready && !failedToLoad && <StillCode source={source} />}
      {failedToLoad ? (
        <div className="bg-muted p-3">
          <p className="mb-2 text-sm text-muted-foreground">
            The enhanced editor is unavailable, so a basic editor is shown.
          </p>
          <textarea
            value={source}
            onChange={(event) => setSource(event.target.value)}
            readOnly={!runnable}
            rows={Math.max(5, source.split("\n").length + 1)}
            aria-label={caption ? `${caption} code` : "Python code"}
            className="w-full resize-y rounded-md border border-input bg-code-ground p-3 font-mono text-code text-foreground"
          />
        </div>
      ) : null}

      {runnable && needsStdin && (
        <div className="border-t border-border px-3 py-2">
          <label htmlFor={stdinId} className="text-sm font-semibold text-muted-foreground">
            Input for input() (one value per line)
          </label>
          <textarea
            id={stdinId}
            value={stdin}
            onChange={(event) => setStdin(event.target.value)}
            disabled={busy}
            rows={2}
            className="mt-1 w-full rounded-md border border-input bg-popover p-2 font-mono text-code"
            placeholder="42"
          />
        </div>
      )}

      {/* Always shown for runnable code, so the card keeps its shape and the first Run does not push the page down. */}
      {(runnable || output !== null || busy) && (
        <div className="border-t border-border" role="region" aria-label={`Output of ${parsedCaption?.cleanTitle ?? code.split("\n")[0].slice(0, 60)}`}>
          <div className="flex items-center justify-between py-1 pr-2 pl-4">
            <span className="flex items-center gap-1.5 text-sm font-semibold text-muted-foreground">
              <Terminal className="size-3.5" /> Output
            </span>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              disabled={busy || output === null}
              onClick={() => {
                setOutput(null);
                setPreviousOutput(false);
                setLine(null);
                setStopped(false);
              }}
            >
              <Eraser className="size-3.5" /> Clear
            </Button>
          </div>
          {previousOutput && output ? (
            <div className="h-5 px-4 text-xs text-muted-foreground" data-testid="previous-output-label">
              {busy ? "Previous run’s output, waiting for new output" : "Previous run’s output"}
            </div>
          ) : null}
          <pre
            aria-label="Python output"
            tabIndex={0}
            className={`m-0 max-h-40 overflow-auto whitespace-pre-wrap px-4 pb-2 font-mono text-code [overflow-anchor:none] ${
              failed ? "text-danger-text" : "text-foreground"
            }`}
            data-testid="text-output"
          >
            {output === null && !busy ? (
              <span className="font-sans text-base text-muted-foreground">Press Run to see what it prints.</span>
            ) : (
              <TerminalText text={output === null ? "" : output.replace(/\n+$/, "")} />
            )}
          </pre>
          {busy ? null : <RunCharts images={charts} />}
          {help && failed && !busy && output !== null ? (
            <ErrorHelpDetails help={help} className="px-4 pb-2" />
          ) : null}
          {comparable ? (
            <p
              className={`px-4 pb-2 text-xs ${
                matchesExpected ? "text-success-text" : "text-warning-text"
              }`}
              data-testid="text-output-match"
            >
              {matchesExpected
                ? "This matches the output shown in the lesson."
                : "This differs from the output shown in the lesson."}
            </p>
          ) : null}
        </div>
      )}
      <span className="sr-only" role={failed && !busy ? "alert" : "status"} aria-live={failed && !busy ? "assertive" : "polite"} aria-atomic="true">{busy ? "Python is running. Stop is available." : stopped ? "Python stopped." : output === null ? "" : failed ? "Python finished with an error. Output is available." : "Python finished. Output is available."}</span>
    </div>
  );
}

type ExerciseCardProps = {
  exercise: ClientExercise;
  exerciseId: string;
  title?: string;
  passed: boolean;
  initialStatus?: string;
  signedIn?: boolean;
  /**
   * A visitor without an account may still write and check the task (the Lab).
   * Hints and the solution keep asking them to sign in; `onResult` decides
   * what, if anything, is kept.
   */
  guestRuns?: boolean;
  /**
   * "Predict, then run": the program is read-only, the learner types what it
   * will print, and a run compares the prediction with the real output.
   */
  predict?: boolean;
  /** Shown next to the title, for example a Lab task kind. */
  badge?: ReactNode;
  /**
   * A Lab task whose written hints, once used up, lead to "Arrange the lines"
   * and a line-by-line reveal instead of the whole solution at once (WI-21).
   */
  stuckHelp?: boolean;
  /**
   * Saves the attempt. It may resolve to the server's verdict when the server
   * checks something the browser cannot (a Lab refactor rule or prediction);
   * the card then shows that verdict instead of its own.
   */
  onResult: (result: {
    passed: boolean;
    hintsUsed: number;
    code: string;
    reportedOutput: string;
    solutionViewed?: boolean;
    prediction?: string;
  }) => void | ServerVerdict | Promise<void | ServerVerdict>;
};

export type ServerVerdict = { ok: boolean; message: string };

export function ExerciseCard({
  exercise,
  exerciseId,
  title = "Practice exercise",
  passed,
  initialStatus,
  signedIn = true,
  guestRuns = false,
  predict = false,
  badge,
  stuckHelp = false,
  onResult,
}: ExerciseCardProps) {
  const router = useRouter();
  const pathname = usePathname();
  const [source, setSource] = useState(exercise.starter);
  const [prediction, setPrediction] = useState("");
  const predictionId = useId();
  const [hintsShown, setHintsShown] = useState(0);
  const [busy, setBusy] = useState(false);
  const [output, setOutput] = useState<string | null>(null);
  const [charts, setCharts] = useState<string[]>([]);
  const [previousOutput, setPreviousOutput] = useState(false);
  const [stopped, setStopped] = useState(false);
  const [pendingSaves, setPendingSaves] = useState(0);
  const [saveFailed, setSaveFailed] = useState(false);
  const [solutionEverRevealed, setSolutionEverRevealed] = useState(initialStatus === "solution_revealed");
  const [verdict, setVerdict] = useState<{
    ok: boolean;
    message: string;
    output: string;
    help?: ErrorHelp | null;
    said?: string;
    /** The checked code and its Python error, for an AI hint. */
    code?: string;
    error?: string;
    checkedAt?: number;
  } | null>(null);
  const [line, setLine] = useState<number | null>(null);
  const [showSolution, setShowSolution] = useState(false);
  // Hint and solution text is fetched from the server, which records the
  // reveal first; it is never part of the page payload.
  const [hints, setHints] = useState<string[]>([]);
  const [solution, setSolution] = useState<string | null>(null);
  const [revealing, setRevealing] = useState(false);
  const [revealError, setRevealError] = useState<string | null>(null);
  const [confirmSolutionOpen, setConfirmSolutionOpen] = useState(false);
  const [signInRequiredOpen, setSignInRequiredOpen] = useState(false);
  const [signInReason, setSignInReason] = useState<"hint" | "solution">("solution");
  const [pasteBlockedNotice, setPasteBlockedNotice] = useState(false);
  const activeRunRef = useRef<AbortController | null>(null);
  const outputBatchRef = useRef<ReturnType<typeof createOutputBatcher> | null>(null);
  const mountedRef = useRef(true);
  const saveSequenceRef = useRef(0);

  const stopRun = useCallback(() => {
    const active = activeRunRef.current;
    if (!active) return;
    outputBatchRef.current?.flush();
    outputBatchRef.current?.dispose();
    outputBatchRef.current = null;
    activeRunRef.current = null;
    // Once grading finishes, the runner releases this signal. A pending
    // progress save must never let this Stop button cancel another card's run.
    active.abort();
    setBusy(false);
    setStopped(true);
    setOutput((current) => current ?? "");
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      outputBatchRef.current?.dispose();
      outputBatchRef.current = null;
      activeRunRef.current?.abort();
      activeRunRef.current = null;
    };
  }, []);

  const revealNextHint = useCallback(async () => {
    const index = hintsShown;
    setRevealing(true);
    setRevealError(null);
    try {
      const result = await revealExerciseHint(exerciseId, index);
      if (!mountedRef.current) return;
      if (!result.ok) {
        setRevealError(result.message);
        return;
      }
      setHints((current) => {
        const next = [...current];
        next[index] = result.data.hint;
        return next;
      });
      setHintsShown((count) => Math.max(count, index + 1));
    } catch {
      if (mountedRef.current) setRevealError("The hint could not be loaded. Check your connection and try again.");
    } finally {
      if (mountedRef.current) setRevealing(false);
    }
  }, [exerciseId, hintsShown]);

  /** Fetches the solution (recording the reveal) and shows it; false on failure. */
  const revealSolution = useCallback(async (): Promise<boolean> => {
    setRevealing(true);
    setRevealError(null);
    try {
      const result = await revealExerciseSolution(exerciseId);
      if (!mountedRef.current) return false;
      if (!result.ok) {
        setRevealError(result.message);
        return false;
      }
      setSolution(result.data.solution);
      setSolutionEverRevealed(true);
      setShowSolution(true);
      return true;
    } catch {
      if (mountedRef.current) setRevealError("The solution could not be loaded. Check your connection and try again.");
      return false;
    } finally {
      if (mountedRef.current) setRevealing(false);
    }
  }, [exerciseId]);

  const handlePasteBlocked = useCallback(() => {
    setPasteBlockedNotice(true);
    window.setTimeout(() => setPasteBlockedNotice(false), 4000);
  }, []);

  const check = useCallback(async () => {
    if (activeRunRef.current) return;
    if (predict && !prediction.trim()) {
      setVerdict({ ok: false, message: "Type your prediction first, then run the program to compare.", output: "" });
      return;
    }
    const controller = new AbortController();
    activeRunRef.current = controller;
    const isCurrent = () => activeRunRef.current === controller;
    const stream = createOutputBatcher((snapshot) => {
      if (!isCurrent()) return;
      setOutput(snapshot);
      setPreviousOutput(false);
    });
    outputBatchRef.current = stream;
    const dispatchedAt = Date.now();
    let settled = false;
    // An instant warm check would flash Checking for a single frame; hold the
    // busy indicator briefly so the feedback reads as deliberate. A stopped
    // run releases immediately so Stop stays responsive.
    const releaseBusy = (completed: boolean) => {
      const holdMs = completed ? Math.max(0, 320 - (Date.now() - dispatchedAt)) : 0;
      if (holdMs <= 0) { setBusy(false); return; }
      window.setTimeout(() => { if (activeRunRef.current === null) setBusy(false); }, holdMs);
    };
    setBusy(true);
    setStopped(false);
    // Keep the last verdict readable while a fresh interpreter starts, but
    // only when the start is genuinely cold, warm re-checks finish within a
    // frame and must not flash the retention note.
    setPreviousOutput(!isPythonPrepared());
    setLine(null);
    setCharts([]);
    try {
      const result = await gradeExercise(source, {
        tests: exercise.tests,
        expectedOutput: exercise.expectedOutput,
        signal: controller.signal,
        onOutput: (chunk) => { if (isCurrent()) stream.append(chunk); },
      });
      if (!isCurrent()) return;
      stream.dispose();
      outputBatchRef.current = null;
      if (result.cancelled) {
        setStopped(true);
        // A different card can replace this run. Keep its partial output, but
        // never turn cancellation into a failed, saved practice submission.
        if (result.output) {
          setOutput(result.output);
          setPreviousOutput(false);
        } else {
          setOutput((current) => current ?? "");
        }
        return;
      }
      setCharts(result.images ?? []);
      setOutput(result.output || (result.images?.length ? "" : "(no output)"));
      setPreviousOutput(false);
      const predictionMatches = normalizePrediction(prediction) === normalizePrediction(result.output);
      const passedHere = predict ? result.passed && predictionMatches : result.passed;
      setVerdict({
        ok: passedHere,
        message: predict && result.passed
          ? predictionMatches
            ? "Your prediction matches the output."
            : "Your prediction does not match the output. Compare the two and try again."
          : result.message,
        output: result.output,
        help: result.error === undefined ? null : explainError(result.error, result),
        said: result.error?.split("\n").filter(Boolean).at(-1),
        code: source,
        error: result.error ?? "",
        checkedAt: dispatchedAt,
      });
      setLine(result.errorLine);
      // Browser execution has finished. A server save must not hold the Run
      // button or leave a Stop control attached to a completed interpreter.
      activeRunRef.current = null;
      settled = true;
      releaseBusy(true);
      const saveSequence = ++saveSequenceRef.current;
      setSaveFailed(false);
      setPendingSaves((count) => count + 1);
      void Promise.resolve().then(() => onResult({
          passed: passedHere,
          hintsUsed: hintsShown,
          code: source,
          reportedOutput: result.output,
          solutionViewed: solutionEverRevealed,
          ...(predict ? { prediction } : {}),
        })).then((serverVerdict) => {
        // The server decides Lab rules the browser cannot see; a newer run wins.
        if (serverVerdict && mountedRef.current && saveSequence === saveSequenceRef.current) {
          setVerdict((current) => current && { ...current, ok: serverVerdict.ok, message: serverVerdict.message });
        }
      }).catch(() => {
        // The code was still graded correctly. Its parent owns the separate
        // save-status message, so a network failure must not erase the verdict.
        if (mountedRef.current && saveSequence === saveSequenceRef.current) setSaveFailed(true);
      }).finally(() => {
        if (mountedRef.current) setPendingSaves((count) => Math.max(0, count - 1));
      });
    } catch {
      if (!isCurrent()) return;
      stream.dispose();
      setPreviousOutput(false);
      setOutput("Python could not start. Check your connection and try again.");
      setVerdict({
        ok: false,
        message: "Python could not start. Check your connection and try again.",
        output: "",
      });
      settled = true;
    } finally {
      if (isCurrent()) {
        stream.dispose();
        outputBatchRef.current = null;
        activeRunRef.current = null;
        releaseBusy(settled);
      }
    }
  }, [source, exercise, hintsShown, solutionEverRevealed, onResult, predict, prediction]);

  const { hostRef, ready, failedToLoad } = useEditor({
    value: source,
    onChange: setSource,
    onRun: check,
    readOnly: predict,
    errorLine: line,
    allowPaste: false,
    onPasteBlocked: handlePasteBlocked,
  });

  if (!signedIn && !guestRuns) {
    const nextUrl = encodeURIComponent(pathname || "/courses");
    return (
      <section
        className="my-2 border-t border-border-subtle pt-4 pb-2"
        id={`exercise-${exerciseId.replace(/[^a-z0-9_-]/gi, "-")}`}
        data-exercise-id={exerciseId}
        data-testid="exercise-signin"
      >
        <div className="mb-1 flex flex-wrap items-baseline justify-between gap-x-block gap-y-1">
          <h2 className="m-0 text-subtitle">{title}</h2>
          {/* The page says once what signing in opens; each task only offers the way. */}
          <Link href={`/signin?next=${nextUrl}`} className="text-link inline-flex min-h-6 items-center text-sm font-medium">
            Sign in to write it<span className="sr-only">: {title}</span>
          </Link>
        </div>

        <div
          className="prose-lesson text-base select-none text-muted-foreground"
          dangerouslySetInnerHTML={{ __html: exercise.prompt }}
        />
      </section>
    );
  }

  return (
    <section
      data-python-editor
      className="my-4 rounded-lg border border-border p-panel"
      id={`exercise-${exerciseId.replace(/[^a-z0-9_-]/gi, "-")}`}
      data-exercise-id={exerciseId}
    >
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <h2 className="m-0 text-subtitle">{title}</h2>
        {badge}
        {passed || (verdict?.ok && !solutionEverRevealed) ? (
          <Badge tone="good" className="gap-1">
            <CircleCheck className="size-3.5" /> Practice complete
          </Badge>
        ) : initialStatus === "solution_revealed" || solutionEverRevealed ? (
          <Badge tone="warn">Solution viewed</Badge>
        ) : (
          <Badge tone="neutral">Not passed yet</Badge>
        )}
      </div>

      <div
        className="prose-lesson text-base select-none"
        onCopy={(e) => e.preventDefault()}
        dangerouslySetInnerHTML={{ __html: exercise.prompt }}
      />

      {predict ? (
        <div className="mt-4 space-y-1.5">
          <label htmlFor={predictionId} className="text-sm font-medium text-foreground">
            Your prediction: what will this program print?
          </label>
          <textarea
            id={predictionId}
            value={prediction}
            onChange={(event) => setPrediction(event.target.value)}
            rows={4}
            spellCheck={false}
            autoComplete="off"
            className="w-full resize-y rounded-md border border-input bg-popover p-3 font-mono text-code text-foreground"
            data-testid="input-prediction"
          />
        </div>
      ) : null}

      <div className="mt-4 overflow-hidden rounded-md border border-border">
        <div ref={hostRef} className="cm-bounded text-sm" />
        {!ready && !failedToLoad && <StillCode source={source} />}
        {failedToLoad ? (
          <div className="bg-muted p-3">
            <p className="mb-2 text-sm text-muted-foreground">
              The enhanced editor is unavailable, so a basic editor is shown.
            </p>
            <textarea
              value={source}
              onChange={(event) => setSource(event.target.value)}
              onPaste={(event) => {
                event.preventDefault();
                handlePasteBlocked();
              }}
              rows={Math.max(6, source.split("\n").length + 2)}
              aria-label={`${title} code`}
              className="w-full resize-y rounded-md border border-input bg-code-ground p-3 font-mono text-code text-foreground"
            />
          </div>
        ) : null}
      </div>

      {pasteBlockedNotice && (
        <div className="mt-2 flex items-center gap-2 rounded-md border border-warning-border bg-warning-subtle p-3 text-xs text-foreground animate-in fade-in">
          <CircleAlert className="size-4 shrink-0 text-warning-text" />
          <span>
            <strong>Pasting is disabled</strong> in practice exercises to help you learn by typing. You can still paste in the Playground!
          </span>
        </div>
      )}

      <p className="mt-3 mb-2 text-base text-muted-foreground">
        Tip: Make sure variable names and printed values match the prompt instructions.
      </p>

      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          onClick={check}
          disabled={busy}
          className={`${predict ? "w-44" : "w-36"} shrink-0 disabled:opacity-100`}
          data-testid="button-check"
        >
          {busy ? (
            <Spinner />
          ) : (
            <Play className="size-4" />
          )}
          {busy ? "Checking" : predict ? "Run and compare" : "Run checks"}
        </Button>
        <Button type="button" variant="outline" onClick={stopRun} disabled={!busy} className="w-20 shrink-0" data-testid="button-stop"><Square className="size-4" /> Stop</Button>
        <Button
          type="button"
          variant="outline"
          onClick={() => {
            if (!signedIn) {
              setSignInReason("hint");
              setSignInRequiredOpen(true);
              return;
            }
            void revealNextHint();
          }}
          disabled={revealing || hintsShown >= exercise.hintCount}
          data-testid="button-hint"
        >
          <Lightbulb className="size-4" />
          {hintsShown === 0
            ? "Show a hint"
            : hintsShown >= exercise.hintCount
              ? "No hints left"
              : `Next hint (${hintsShown}/${exercise.hintCount})`}
        </Button>
        <Button
          type="button"
          variant="ghost"
          onClick={() => {
            stopRun();
            setSource(exercise.starter);
            setVerdict(null);
            setOutput(null);
            setPreviousOutput(false);
            setStopped(false);
            saveSequenceRef.current += 1;
            setSaveFailed(false);
            setLine(null);
            setShowSolution(false);
          }}
        >
          <RotateCcw className="size-4" /> Reset code
        </Button>
        {(verdict?.ok || (!stuckHelp && hintsShown >= exercise.hintCount)) && (
          <Button
            type="button"
            variant="ghost"
            onClick={() => {
              if (!signedIn) {
                setSignInReason("solution");
                setSignInRequiredOpen(true);
                return;
              }
              if (!showSolution) {
                if (!solutionEverRevealed) {
                  setConfirmSolutionOpen(true);
                } else if (solution === null) {
                  // Already revealed in an earlier visit: fetch it again.
                  void revealSolution();
                } else {
                  setShowSolution(true);
                }
              } else {
                setShowSolution(false);
              }
            }}
            disabled={revealing}
            data-testid="button-toggle-solution"
          >
            {predict ? (showSolution ? "Hide the output" : "Show the output") : showSolution ? "Hide solution" : "Show solution"}
          </Button>
        )}
      </div>

      <p className="m-0 min-h-6 pt-1 text-xs text-muted-foreground" role="status" aria-live="polite" data-testid="practice-save-status">
        {pendingSaves > 0 && signedIn ? "Saving practice…" : saveFailed ? "Your checks ran, but practice could not be saved. Try again when your connection returns." : ""}
      </p>
      {revealError ? (
        <p className="m-0 text-xs font-medium text-danger-text" role="alert" data-testid="text-reveal-error">
          {revealError}
        </p>
      ) : null}

      {hintsShown > 0 && signedIn && (
        <div className="mt-3 space-y-2">
          <ol className="space-y-2 text-sm">
            {hints.slice(0, hintsShown).map((hint, index) => (
              <li
                key={index}
                className="rounded-md border border-border bg-muted px-3 py-2 text-muted-foreground"
              >
                <span className="mr-1 font-semibold text-foreground">
                  Hint {index + 1}:
                </span>
                {hint}
              </li>
            ))}
          </ol>
        </div>
      )}

      {/* A predict task is answered by a typed output, and the server gives it no AI hint. */}
      {signedIn && !predict && verdict && !verdict.ok && !busy && verdict.code !== undefined ? (
        <AiHint
          key={verdict.checkedAt}
          exerciseId={exerciseId}
          code={verdict.code}
          error={verdict.error ?? ""}
          shown={hintsShown}
          onWrittenHint={(index, hint) => {
            setHints((current) => {
              const next = [...current];
              next[index] = hint;
              return next;
            });
            setHintsShown((count) => Math.max(count, index + 1));
          }}
        />
      ) : null}

      {stuckHelp && signedIn && !verdict?.ok && hintsShown >= exercise.hintCount ? (
        <StuckHelp
          exerciseId={exerciseId}
          solutionViewed={solutionEverRevealed}
          onUseCode={(code) => {
            setSource(code);
            setLine(null);
          }}
          onRevealed={() => {
            if (solutionEverRevealed) return;
            setSolutionEverRevealed(true);
            if (!passed) {
              void Promise.resolve().then(() => onResult({
                passed: false,
                hintsUsed: hintsShown,
                code: source,
                reportedOutput: output ?? "",
                solutionViewed: true,
              }));
            }
          }}
        />
      ) : null}

      {(output !== null || busy) && (
        <div className="mt-3 overflow-hidden rounded-md border border-border bg-background" role="region" aria-label="Practice execution output">
          <div className="flex h-9 items-center gap-1.5 px-3 text-sm font-semibold text-muted-foreground">
            <Terminal className="size-3.5" /> Output
          </div>
          {previousOutput && output ? (
            <div className="h-5 px-3 text-xs text-muted-foreground" data-testid="previous-output-label">
              {busy ? "Previous run’s output, waiting for new output" : "Previous run’s output"}
            </div>
          ) : null}
          <pre className="m-0 max-h-40 overflow-auto whitespace-pre-wrap px-3 pb-2 font-mono text-xs [overflow-anchor:none]" tabIndex={0} aria-label="Practice output" data-testid="text-output">
            <TerminalText text={output === null ? "" : output.replace(/\n+$/, "")} />
          </pre>
          {busy ? null : <RunCharts images={charts} />}
        </div>
      )}


      {verdict && (
        <div
          className={`mt-4 rounded-md border px-3 py-3 text-sm ${
            verdict.ok
              ? "border-primary-border bg-primary-subtle text-foreground"
              : "border-danger-border bg-danger-subtle text-foreground"
          }`}
          data-testid="text-verdict"
          role={busy || stopped ? "region" : verdict.ok ? "status" : "alert"}
          aria-live={busy || stopped ? "off" : verdict.ok ? "polite" : "assertive"}
          aria-atomic="true"
        >
          {busy ? (previousOutput ? <p className="mt-0 mb-2 text-xs text-muted-foreground">Previous check result, running your current code.</p> : null) : stopped ? <p className="mt-0 mb-2 text-xs text-muted-foreground">Previous check result, current checks stopped.</p> : null}
          <p className="m-0 flex items-center gap-2 font-medium">
            {verdict.ok ? (
              <CircleCheck className="size-4 text-primary-text" />
            ) : (
              <CircleAlert className="size-4 text-danger-text" />
            )}
            {verdict.ok ? "Browser practice checks passed." : "Not quite yet."}
          </p>
          {verdict.ok && (
            <p className="mt-1 mb-0 text-muted-foreground">
              {solutionEverRevealed && !passed
                ? "The solution was viewed first, so this is saved as practice, not completion. Browser practice does not award assessment XP."
                : "Practice complete. Browser practice is saved to your progress and does not award assessment XP."}
            </p>
          )}
          {!verdict.ok && (
            <p className="mt-1 mb-0 text-muted-foreground">{verdict.message}</p>
          )}
          {!verdict.ok && verdict.help ? (
            <ErrorHelpDetails help={verdict.help} said={verdict.said} className="mt-2" />
          ) : null}
        </div>
      )}


      {showSolution && signedIn && solution !== null && (
        <div className="mt-4">
          <div className="mb-2 flex items-center justify-between">
            <p className="m-0 text-sm font-semibold text-muted-foreground">
              {predict ? "What the program prints" : "One possible solution"}
            </p>
          </div>
          <p className="mb-2 text-sm text-muted-foreground">
            Use the solution to understand the approach, then try again on your own. Browser checks record practice, not verified mastery.
          </p>
          <pre
            className="overflow-x-auto rounded-md border border-border bg-code-ground p-3 font-mono text-code text-foreground select-none"
            onCopy={(e) => e.preventDefault()}
          >
            {solution}
          </pre>
        </div>
      )}

      <ConfirmModal
        open={confirmSolutionOpen}
        onOpenChange={setConfirmSolutionOpen}
        title="Reveal Solution?"
        description="Try a hint first if you want to solve this yourself. You can also reveal the official solution to learn the approach."
        confirmText="Reveal solution"
        cancelText="Keep trying"
        tone="warn"
        icon={AlertTriangle}
        onConfirm={async () => {
          setConfirmSolutionOpen(false);
          if (!await revealSolution()) return;
          if (!passed && !verdict?.ok) {
            void Promise.resolve().then(() => onResult({
              passed: false,
              hintsUsed: hintsShown,
              code: source,
              reportedOutput: output ?? "",
              solutionViewed: true,
            }));
          }
        }}
      />

      <ConfirmModal
        open={signInRequiredOpen}
        onOpenChange={setSignInRequiredOpen}
        title={signInReason === "hint" ? "Sign In to View Hints" : "Sign In to Reveal Solution"}
        description={
          signInReason === "hint"
            ? "Sign in to view exercise hints and track your progress."
            : "Sign in to reveal solutions and save your practice code."
        }
        confirmText={signInReason === "hint" ? "Sign in to view hint" : "Sign in to view solution"}
        cancelText="Keep trying"
        tone="primary"
        icon={LogIn}
        onConfirm={() => {
          router.push(`/signin?next=${encodeURIComponent(pathname || "/courses")}`);
        }}
      />
      <span className="sr-only" role="status" aria-live="polite">{busy ? "Practice checks are running. Stop is available." : stopped ? "Practice checks stopped." : ""}</span>
    </section>
  );
}

/* ---------------------------------------------------------- status chip */

const LABELS: Record<RuntimeState, string> = {
  idle: "Python idle",
  loading: "Starting Python",
  ready: "Python ready",
  running: "Running",
  waiting: "Waiting for input",
  finished: "Finished",
  stopped: "Stopped",
  error: "Python error",
};

export function RuntimeChip({ compact = false, stableWidth = false, failed = false }: { compact?: boolean; stableWidth?: boolean; /** The program ended with an error, so "Finished" alone would say otherwise. */ failed?: boolean }) {
  const [state, setState] = useState<RuntimeState>("idle");
  const activeSinceRef = useRef<number | null>(null);
  const holdTimerRef = useRef<number | undefined>(undefined);
  useEffect(() => {
    const release = onRuntimeState((next) => {
      const now = Date.now();
      window.clearTimeout(holdTimerRef.current);
      if (next === "running" || next === "loading") {
        activeSinceRef.current = now;
        setState(next);
        return;
      }
      const activeFor = activeSinceRef.current === null ? null : now - activeSinceRef.current;
      activeSinceRef.current = null;
      // An instant warm run would flicker Running for a single frame. Hold the
      // active display briefly so the chip reads as deliberate feedback; a
      // waiting prompt still appears immediately because it needs user action.
      if ((next === "finished" || next === "stopped" || next === "error") && activeFor !== null && activeFor < 320) {
        holdTimerRef.current = window.setTimeout(() => setState(next), 320 - activeFor);
        return;
      }
      setState(next);
    });
    return () => {
      release();
      window.clearTimeout(holdTimerRef.current);
    };
  }, []);

  const broken = failed && state === "finished";
  const label = broken ? "Finished with errors" : LABELS[state];
  const dot =
    state === "ready" || (state === "finished" && !broken)
      ? "bg-primary"
      : state === "error" || broken
        ? "bg-danger"
        : state === "idle" || state === "stopped"
          ? "bg-border"
          : "bg-warning animate-pulse";

  return (
    <span
      className={`inline-flex h-8 items-center gap-2 text-xs text-muted-foreground${stableWidth ? " w-40 shrink-0" : ""}`}
      title={label}
      data-testid="chip-runtime"
      role="status"
      aria-live="polite"
    >
      <span className={`size-1.5 rounded-full ${dot}`} />
      {!compact && label}
    </span>
  );
}
