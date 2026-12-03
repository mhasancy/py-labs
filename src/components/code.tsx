"use client";

import { useCallback, useEffect, useId, useRef, useState, type ReactNode, type RefObject } from "react";
import { useRouter, usePathname } from "next/navigation";
import {
  Play,
  Square,
  RotateCcw,
  Copy,
  Check,
  Eraser,
  Loader2,
  Terminal,
  Lightbulb,
  CircleCheck,
  CircleAlert,
  AlertTriangle,
  LogIn,
} from "lucide-react";
import { loadCodeMirror, readEditorValue, type CmEditor, type CmLineHandle } from "@/lib/editor";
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
import { Button, ButtonLink, Badge } from "@/components/ui";
import { ConfirmModal } from "@/components/confirm-modal";
import type { ClientExercise } from "@/lib/exercise-projection";
import { revealExerciseHint, revealExerciseSolution } from "@/app/actions/learn";
import { parseTierHeading } from "@/lib/level-tiers";
import { normalizeOutput as normalizePrediction } from "@/lib/lab-tasks";
import { cn } from "@/lib/utils";
import { highlightPython } from "@/components/python-code";

/* --------------------------------------------------------------- editor */

type EditorProps = {
  value: string;
  editorRef?: RefObject<CmEditor | null>;
  onChange?: (value: string) => void;
  onRun?: () => void;
  minHeight?: number;
  readOnly?: boolean;
  errorLine?: number | null;
  allowPaste?: boolean;
  onPasteBlocked?: () => void;
};

function useEditor({
  value,
  editorRef: outerEditorRef,
  onChange,
  onRun,
  readOnly,
  errorLine,
  allowPaste = true,
  onPasteBlocked,
}: EditorProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const localEditorRef = useRef<CmEditor | null>(null);
  const editorRef = outerEditorRef ?? localEditorRef;
  const errorHandleRef = useRef<CmLineHandle | null>(null);
  const [ready, setReady] = useState(false);
  const [failedToLoad, setFailedToLoad] = useState(false);
  const runRef = useRef(onRun);
  const changeRef = useRef(onChange);
  const onPasteBlockedRef = useRef(onPasteBlocked);

  useEffect(() => {
    runRef.current = onRun;
    changeRef.current = onChange;
    onPasteBlockedRef.current = onPasteBlocked;
  }, [onRun, onChange, onPasteBlocked]);

  useEffect(() => {
    let cancelled = false;
    // All runnable editors share one preparation slot, including standalone practice/reference pages.
    const releasePython = readOnly ? undefined : prewarmPython();
    loadCodeMirror()
      .then((CodeMirror) => {
        if (cancelled || !hostRef.current || editorRef.current) return;
        const host = hostRef.current;
        let visibleLines = 0;
        const sizeSnippet = (lineCount: number) => {
          // Default no-wrap lines use the theme's 0.875rem font × 1.55 line
          // height, plus theme padding and CodeMirror's 4px line padding on
          // each side. Small examples retain their natural size; longer programs
          // scroll within the capped viewport instead of rendering every line.
          const next = Math.min(21, Math.max(1, lineCount));
          if (next === visibleLines) return false;
          visibleLines = next;
          host.style.setProperty("--snippet-editor-height", `calc(${next} * 1.35625rem + 1.2rem + 8px)`);
          return true;
        };
        sizeSnippet(value.split("\n").length);
        const editor = CodeMirror(hostRef.current, {
          value,
          mode: "python",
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
            Esc: () => hostRef.current?.closest('[data-python-editor]')?.querySelector<HTMLButtonElement>('button')?.focus(),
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
        setReady(true);
      })
      .catch(() => setFailedToLoad(true));
    return () => {
      cancelled = true;
      releasePython?.();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const editor = editorRef.current;
    if (editor && editor.getValue() !== value) editor.setValue(value);
  }, [editorRef, value]);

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
  }, [editorRef, errorLine]);

  return { hostRef, editorRef, ready, failedToLoad };
}

/* ------------------------------------------------------------ code card */

type CodeCardProps = {
  code: string;
  caption?: string;
  expectedOutput?: string;
  runnable?: boolean;
  /** Drops the outer vertical margin, for cards placed inside a spaced panel rather than in prose. */
  flush?: boolean;
  /** The public workbench shows the starter program's expected result before its first run. */
  workbench?: { previewOutput: string };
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
  workbench,
}: CodeCardProps) {
  // Content often ends with a newline, which the editor shows as an empty numbered last line.
  const code = rawCode.replace(/\s+$/, "");
  const [source, setSource] = useState(code);
  const [output, setOutput] = useState<string | null>(null);
  const [previousOutput, setPreviousOutput] = useState(false);
  const [concluded, setConcluded] = useState(false);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [line, setLine] = useState<number | null>(null);
  const [stdin, setStdin] = useState("");
  const [stopped, setStopped] = useState(false);
  const editorRef = useRef<CmEditor | null>(null);
  const activeRunRef = useRef<AbortController | null>(null);
  const outputBatchRef = useRef<ReturnType<typeof createOutputBatcher> | null>(null);
  const stdinId = useId();
  const needsStdin = /input\s*\(/.test(source);
  const showsPreview = Boolean(workbench && source === code && output === null && !busy);
  /*
    Lesson code blocks ship the output they are documented as producing, and the
    captions invite the reader to check it. That comparison was declared as a
    prop and then dropped on the floor, so the invitation went nowhere. It only
    means anything for unedited, input-free code: once the reader changes the
    source or feeds it their own stdin, a difference is the point of the exercise
    rather than a fault.
  */
  const comparable =
    !workbench &&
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
    try {
      const program = editorRef.current ? readEditorValue(editorRef.current) : source;
      const result = await runPython(program, {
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
      setOutput(
        result.ok
          ? result.output || "(no output)"
          : `${result.output}${result.error}`,
      );
      setLine(result.errorLine);
      setConcluded(!result.cancelled);
      settled = !result.cancelled;

    } catch {
      if (!isCurrent()) return;
      stream.dispose();
      setPreviousOutput(false);
      setFailed(true);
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
      }
    }
  }, [source, stdin]);

  const { hostRef, ready, failedToLoad } = useEditor({
    value: source,
    editorRef,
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
  const editor = (
    <>
      <div ref={hostRef} className="cm-bounded text-sm" />
      {!ready && !failedToLoad && (
        <pre className={cn("overflow-x-auto bg-muted p-4 text-code leading-relaxed text-foreground", workbench && "cm-s-PyLabs")}>
          {workbench ? <code>{highlightPython(source)}</code> : source}
        </pre>
      )}
      {failedToLoad ? (
        <div className="bg-muted p-3">
          <p className="mb-2 text-xs text-muted-foreground">
            The enhanced editor is unavailable, so a basic editor is shown.
          </p>
          <textarea
            value={source}
            onChange={(event) => setSource(event.target.value)}
            readOnly={!runnable}
            rows={workbench ? 5 : Math.max(5, source.split("\n").length + 1)}
            aria-label={caption ? `${caption} code` : "Python code"}
            className="w-full resize-y rounded-md border border-border bg-background p-3 font-mono text-code leading-relaxed text-foreground"
          />
        </div>
      ) : null}

      {runnable && needsStdin && (
        <div className="border-t border-border px-3 py-2">
          <label htmlFor={stdinId} className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Input for input() (one value per line)
          </label>
          <textarea
            id={stdinId}
            value={stdin}
            onChange={(event) => setStdin(event.target.value)}
            disabled={busy}
            rows={2}
            className="mt-1 w-full rounded-md border border-input bg-background p-2 font-mono text-xs"
            placeholder="42"
          />
        </div>
      )}
    </>
  );

  return (
    <div
      data-python-editor
      className={cn(
        "overflow-hidden rounded-lg border border-border bg-card",
        !flush && "my-6",
        workbench && "home-workbench rounded-xl border-primary-border bg-popover shadow-card",
      )}
    >
      <div className={cn(
        "flex flex-wrap items-center gap-2 border-b border-border bg-muted px-3 py-2",
        workbench && "home-workbench-bar gap-1 bg-popover sm:gap-2 sm:px-4",
      )}>
        <span className={cn(
          "flex min-w-0 flex-1 basis-full flex-wrap items-center gap-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground sm:basis-auto",
          workbench && "basis-auto font-mono font-medium normal-case tracking-normal text-foreground",
        )}>
          {workbench ? <Terminal size={16} className="text-primary-text" aria-hidden="true" /> : null}
          {parsedCaption?.tier ? (
            <span className={parsedCaption.tier.className}>
              {parsedCaption.tier.label}
            </span>
          ) : null}
          <span className="truncate max-w-full">
            {parsedCaption ? parsedCaption.cleanTitle : caption ?? "Python"}
          </span>
        </span>
        {!workbench ? (
          <Button type="button" size="sm" variant="ghost" onClick={copy} data-testid="button-copy">
            {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
            {copied ? "Copied" : "Copy"}
          </Button>
        ) : null}
        {runnable && (
          <>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              aria-label={workbench ? "Reset code" : undefined}
              title={workbench ? "Reset code" : undefined}
              className={workbench ? "press min-h-11 min-w-11 rounded-full" : undefined}
              onClick={() => {
                stopRun();
                setStopped(false);
                setSource(code);
                setOutput(null);
                setPreviousOutput(false);
                setLine(null);
              }}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span className={workbench ? "sr-only" : undefined}>Reset</span>
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={stopRun}
              disabled={!busy}
              className={cn(
                "w-20 shrink-0 transition-colors hover:translate-y-0 active:scale-100",
                workbench && "min-h-11 w-auto rounded-full",
              )}
              data-testid="button-stop"
            >
              <Square className="h-3.5 w-3.5" /> Stop
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={run}
              disabled={busy}
              className={cn("w-24 shrink-0 transition-colors hover:translate-y-0 active:scale-100", workbench && "press min-h-11 w-20 rounded-full sm:w-24")}
              data-testid="button-run"
            >
              {busy ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Play className="h-3.5 w-3.5" />
              )}
              {busy ? "Running" : "Run"}
            </Button>
          </>
        )}
      </div>

      {workbench ? <div className="home-workbench-editor">{editor}</div> : editor}

      {/* Always shown for runnable code, so the card keeps its shape and the first Run does not push the page down. */}
      {(runnable || output !== null || busy) && (
        <div
          className={cn("border-t border-border", workbench && "home-workbench-output min-w-0")}
          role="region"
          aria-label="Python execution output"
        >
          <div className="flex items-center justify-between px-3 py-2">
            <span className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              <Terminal className="h-3.5 w-3.5" /> {showsPreview ? "Expected output" : "Output"}
            </span>
            {!workbench ? (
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
                <Eraser className="h-3.5 w-3.5" /> Clear
              </Button>
            ) : null}
          </div>
          {previousOutput && output ? (
            <div className="h-5 px-4 text-3xs text-muted-foreground" data-testid="previous-output-label">
              {busy ? "Previous run’s output, waiting for new output" : "Previous run’s output"}
            </div>
          ) : null}
          <pre
            aria-label="Python output"
            tabIndex={0}
            className={`m-0 max-h-40 overflow-auto whitespace-pre-wrap px-4 pb-2 font-mono text-code leading-relaxed [overflow-anchor:none] ${
              failed ? "text-danger-text" : "text-foreground"
            }`}
            data-testid="text-output"
          >
            {output === null && !busy ? (
              showsPreview ? <span className="block text-syn-fg">{workbench?.previewOutput}</span> : (
                <span className="font-sans text-sm text-muted-foreground">Press Run to see what it prints.</span>
              )
            ) : (
              <TerminalText text={output === null ? "" : output.replace(/\n+$/, "")} />
            )}
          </pre>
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
   * "Predict, then run": the program is read-only, the learner types what it
   * will print, and a run compares the prediction with the real output.
   */
  predict?: boolean;
  /** Shown next to the title, for example a Lab task kind. */
  badge?: ReactNode;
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
  predict = false,
  badge,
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
  const [previousOutput, setPreviousOutput] = useState(false);
  const [stopped, setStopped] = useState(false);
  const [pendingSaves, setPendingSaves] = useState(0);
  const [saveFailed, setSaveFailed] = useState(false);
  const [solutionEverRevealed, setSolutionEverRevealed] = useState(initialStatus === "solution_revealed");
  const [verdict, setVerdict] = useState<{
    ok: boolean;
    message: string;
    output: string;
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
      setOutput(result.output || "(no output)");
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

  if (!signedIn) {
    const nextUrl = encodeURIComponent(pathname || "/courses");
    return (
      <section
        className="my-8 rounded-lg border border-border bg-card p-5 sm:p-6"
        id={`exercise-${exerciseId.replace(/[^a-z0-9_-]/gi, "-")}`}
        data-exercise-id={exerciseId}
        data-testid="exercise-signin"
      >
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
          <div className="flex items-center gap-2">
            <h2 className="m-0 text-xl font-semibold">{title}</h2>
          </div>
          <span className="text-xs text-muted-foreground">Sign-in required</span>
        </div>

        <div
          className="prose-lesson text-md text-muted-foreground select-none"
          dangerouslySetInnerHTML={{ __html: exercise.prompt }}
        />

        <div className="mt-5 rounded-xl border border-dashed border-border bg-muted p-6 text-center">
          <h3 className="text-base font-semibold text-foreground">Sign in to practise</h3>
          <p className="mx-auto mt-1 max-w-md text-xs text-muted-foreground leading-relaxed">
            Sign in to access the interactive Python editor, write and run code checks against automated tests, use hints, and save your practice. Practice does not award XP.
          </p>
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
            <ButtonLink href={`/signin?next=${nextUrl}`} variant="primary" size="sm">
              <LogIn size={14} aria-hidden="true" /> Sign in to practise
            </ButtonLink>
            <ButtonLink href={`/signup?next=${nextUrl}`} variant="outline" size="sm">
              Create free account
            </ButtonLink>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section
      data-python-editor
      className="my-8 rounded-lg border border-border bg-card p-4 sm:p-5"
      id={`exercise-${exerciseId.replace(/[^a-z0-9_-]/gi, "-")}`}
      data-exercise-id={exerciseId}
    >
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <h2 className="m-0 text-xl font-semibold">{title}</h2>
        {badge}
        {passed || (verdict?.ok && !solutionEverRevealed) ? (
          <Badge tone="good" className="gap-1">
            <CircleCheck className="h-3.5 w-3.5" /> Practice complete
          </Badge>
        ) : initialStatus === "solution_revealed" || solutionEverRevealed ? (
          <Badge tone="warn">Solution viewed</Badge>
        ) : (
          <Badge tone="neutral">Not passed yet</Badge>
        )}
      </div>

      <div
        className="prose-lesson text-md select-none"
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
            className="w-full resize-y rounded-md border border-border bg-background p-3 font-mono text-code leading-relaxed text-foreground"
            data-testid="input-prediction"
          />
        </div>
      ) : null}

      <div className="mt-4 overflow-hidden rounded-md border border-border">
        <div ref={hostRef} className="cm-bounded text-sm" />
        {!ready && !failedToLoad && (
          <pre className="overflow-x-auto bg-muted p-4 text-code text-foreground">
            {source}
          </pre>
        )}
        {failedToLoad ? (
          <div className="bg-muted p-3">
            <p className="mb-2 text-xs text-muted-foreground">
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
              className="w-full resize-y rounded-md border border-border bg-background p-3 font-mono text-code leading-relaxed text-foreground"
            />
          </div>
        ) : null}
      </div>

      {pasteBlockedNotice && (
        <div className="mt-2 flex items-center gap-2 rounded-md border border-warning-border bg-warning-subtle p-2.5 text-xs text-foreground animate-in fade-in">
          <CircleAlert className="h-4 w-4 shrink-0 text-warning-text" />
          <span>
            <strong>Pasting is disabled</strong> in practice exercises to help you learn by typing. You can still paste in the Playground!
          </span>
        </div>
      )}

      <p className="mt-3 mb-2 text-xs text-muted-foreground">
        Tip: Make sure variable names and printed values match the prompt instructions.
      </p>

      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          onClick={check}
          disabled={busy}
          className={`${predict ? "w-44" : "w-36"} shrink-0 transition-colors hover:translate-y-0 active:scale-100`}
          data-testid="button-check"
        >
          {busy ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Play className="h-4 w-4" />
          )}
          {busy ? "Checking" : predict ? "Run and compare" : "Run checks"}
        </Button>
        <Button type="button" variant="outline" onClick={stopRun} disabled={!busy} className="w-20 shrink-0 transition-colors hover:translate-y-0 active:scale-100" data-testid="button-stop"><Square className="h-4 w-4" /> Stop</Button>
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
          <Lightbulb className="h-4 w-4" />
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
          <RotateCcw className="h-4 w-4" /> Reset code
        </Button>
        {(verdict?.ok || hintsShown >= exercise.hintCount) && (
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

      {(output !== null || busy) && (
        <div className="mt-3 overflow-hidden rounded-md border border-border bg-background" role="region" aria-label="Practice execution output">
          <div className="flex h-9 items-center gap-1.5 px-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            <Terminal className="h-3.5 w-3.5" /> Output
          </div>
          {previousOutput && output ? (
            <div className="h-5 px-3 text-3xs text-muted-foreground" data-testid="previous-output-label">
              {busy ? "Previous run’s output, waiting for new output" : "Previous run’s output"}
            </div>
          ) : null}
          <pre className="m-0 max-h-40 overflow-auto whitespace-pre-wrap px-3 pb-2 font-mono text-xs [overflow-anchor:none]" tabIndex={0} aria-label="Practice output" data-testid="text-output">
            <TerminalText text={output === null ? "" : output.replace(/\n+$/, "")} />
          </pre>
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
              <CircleCheck className="h-4 w-4 text-primary-text" />
            ) : (
              <CircleAlert className="h-4 w-4 text-danger-text" />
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
        </div>
      )}


      {showSolution && signedIn && solution !== null && (
        <div className="mt-4">
          <div className="mb-2 flex items-center justify-between">
            <p className="m-0 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              {predict ? "What the program prints" : "One possible solution"}
            </p>
          </div>
          <p className="mb-2 text-xs text-muted-foreground">
            Use the solution to understand the approach, then try again on your own. Browser checks record practice, not verified mastery.
          </p>
          <pre
            className="overflow-x-auto rounded-md bg-muted p-3 font-mono text-code text-foreground select-none"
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

export function RuntimeChip({ compact = false, stableWidth = false }: { compact?: boolean; stableWidth?: boolean }) {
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

  const dot =
    state === "ready" || state === "finished"
      ? "bg-primary"
      : state === "error"
        ? "bg-danger"
        : state === "idle" || state === "stopped"
          ? "bg-bg-subtle-foreground"
          : "bg-warning animate-pulse";

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border border-border px-2.5 py-1 text-xs text-muted-foreground${stableWidth ? " w-40 shrink-0" : ""}`}
      title={LABELS[state]}
      data-testid="chip-runtime"
      role="status"
      aria-live="polite"
    >
      <span className={`h-1.5 w-1.5 rounded-full ${dot}`} />
      {!compact && LABELS[state]}
    </span>
  );
}
