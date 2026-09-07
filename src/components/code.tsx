"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter, usePathname } from "next/navigation";
import {
  Play,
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
  Lock,
} from "lucide-react";
import { loadCodeMirror, type CmEditor } from "@/lib/editor";
import {
  gradeExercise,
  onRuntimeState,
  runPython,
  type RuntimeState,
} from "@/lib/python";
import { Button, Badge } from "@/components/ui";
import { ConfirmModal } from "@/components/confirm-modal";
import type { Exercise } from "@/content";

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
    loadCodeMirror()
      .then((CodeMirror) => {
        if (cancelled || !hostRef.current || editorRef.current) return;
        const editor = CodeMirror(hostRef.current, {
          value,
          mode: "python",
          theme: "PyLabs",
          lineNumbers: true,
          indentUnit: 4,
          tabSize: 4,
          matchBrackets: true,
          styleActiveLine: !readOnly,
          readOnly: readOnly ? "nocursor" : false,
          viewportMargin: Infinity,
          extraKeys: {
            "Ctrl-Enter": () => runRef.current?.(),
            "Cmd-Enter": () => runRef.current?.(),
            "Shift-Enter": () => runRef.current?.(),
            Tab: (cm: CmEditor) =>
              (
                cm as unknown as { execCommand: (name: string) => void }
              ).execCommand("insertSoftTab"),
          },
        });
        if (!allowPaste) {
          editor.on("paste", (_cm: unknown, e: unknown) => {
            (e as Event).preventDefault();
            onPasteBlockedRef.current?.();
          });
        }
        editor.on("change", () => changeRef.current?.(editor.getValue()));
        editorRef.current = editor;
        setReady(true);
      })
      .catch(() => setFailedToLoad(true));
    return () => {
      cancelled = true;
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
    for (let line = 0; line < editor.lineCount(); line += 1) {
      editor.removeLineClass(line, "background", "cm-error-line");
      editor.removeLineClass(line, "gutter", "cm-error-gutter");
    }
    if (errorLine && errorLine >= 1 && errorLine <= editor.lineCount()) {
      editor.addLineClass(errorLine - 1, "background", "cm-error-line");
      editor.addLineClass(errorLine - 1, "gutter", "cm-error-gutter");
    }
  }, [errorLine]);

  return { hostRef, editorRef, ready, failedToLoad };
}

/* ------------------------------------------------------------ code card */

type CodeCardProps = {
  code: string;
  caption?: string;
  expectedOutput?: string;
  runnable?: boolean;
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
  code,
  caption,
  expectedOutput,
  runnable = true,
}: CodeCardProps) {
  const [source, setSource] = useState(code);
  const [output, setOutput] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [line, setLine] = useState<number | null>(null);
  const [stdin, setStdin] = useState("");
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
    !failed &&
    source === code &&
    stdin.length === 0;
  const matchesExpected =
    comparable && normalizeOutput(output) === normalizeOutput(expectedOutput);

  const run = useCallback(async () => {
    setBusy(true);
    setLine(null);
    try {
      const result = await runPython(source, { stdin });
      setFailed(!result.ok);
      setOutput(
        result.ok
          ? result.output || "(no output)"
          : `${result.output}${result.error}`,
      );
      setLine(result.errorLine);
    } catch {
      setFailed(true);
      setOutput("Python could not start. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }, [source, stdin]);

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

  return (
    <div className="my-6 overflow-hidden rounded-lg border border-border bg-card">
      <div className="flex flex-wrap items-center gap-2 border-b border-border bg-bg-subtle/40 px-3 py-2">
        <span className="min-w-0 flex-1 basis-full text-xs font-semibold uppercase tracking-wide text-muted-fg sm:basis-auto">
          {caption ?? "Python"}
        </span>
        <Button
          type="button"
          size="sm"
          variant="ghost"
          onClick={copy}
          data-testid="button-copy"
        >
          {copied ? (
            <Check className="h-3.5 w-3.5" />
          ) : (
            <Copy className="h-3.5 w-3.5" />
          )}
          {copied ? "Copied" : "Copy"}
        </Button>
        {runnable && (
          <>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => {
                setSource(code);
                setOutput(null);
                setLine(null);
              }}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={run}
              disabled={busy}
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

      <div ref={hostRef} className="cm-host text-sm" />
      {!ready && !failedToLoad && (
        <pre className="overflow-x-auto bg-code-bg p-4 text-[13px] leading-relaxed text-fg">
          {source}
        </pre>
      )}
      {failedToLoad ? (
        <div className="bg-code-bg p-3">
          <p className="mb-2 text-xs text-muted-fg">
            The enhanced editor is unavailable, so a basic editor is shown.
          </p>
          <textarea
            value={source}
            onChange={(event) => setSource(event.target.value)}
            readOnly={!runnable}
            rows={Math.max(5, source.split("\n").length + 1)}
            aria-label={caption ? `${caption} code` : "Python code"}
            className="w-full resize-y rounded-md border border-border bg-bg p-3 font-mono text-[13px] leading-relaxed text-fg"
          />
        </div>
      ) : null}

      {runnable && needsStdin && (
        <div className="border-t border-border px-3 py-2">
          <label
            htmlFor={`stdin-input-${caption ? caption.replace(/\s+/g, "-").toLowerCase() : "code"}`}
            className="text-xs font-semibold uppercase tracking-wide text-muted-fg"
          >
            Input for input() (one value per line)
          </label>
          <textarea
            id={`stdin-input-${caption ? caption.replace(/\s+/g, "-").toLowerCase() : "code"}`}
            value={stdin}
            onChange={(event) => setStdin(event.target.value)}
            rows={2}
            className="mt-1 w-full rounded-md border border-input bg-bg p-2 font-mono text-xs"
            placeholder="42"
          />
        </div>
      )}

      {output !== null && (
        <div className="border-t border-border">
          <div className="flex items-center justify-between px-3 py-2">
            <span className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-fg">
              <Terminal className="h-3.5 w-3.5" /> Output
            </span>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => {
                setOutput(null);
                setLine(null);
              }}
            >
              <Eraser className="h-3.5 w-3.5" /> Clear
            </Button>
          </div>
          <pre
            aria-live="polite"
            className={`overflow-x-auto whitespace-pre-wrap px-4 pb-4 font-mono text-[13px] leading-relaxed ${
              failed ? "text-bad" : "text-fg"
            }`}
            data-testid="text-output"
          >
            {output}
          </pre>
          {comparable ? (
            <p
              className={`px-4 pb-4 text-xs ${
                matchesExpected ? "text-good" : "text-warn"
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
    </div>
  );
}

/* -------------------------------------------------------------- exercise */

type ExerciseCardProps = {
  exercise: Exercise;
  exerciseId: string;
  title?: string;
  passed: boolean;
  signedIn?: boolean;
  onResult: (result: {
    passed: boolean;
    hintsUsed: number;
    code: string;
    solutionViewed?: boolean;
  }) => void | Promise<void>;
};

export function ExerciseCard({
  exercise,
  exerciseId,
  title = "Practice exercise",
  passed,
  signedIn = true,
  onResult,
}: ExerciseCardProps) {
  const router = useRouter();
  const pathname = usePathname();
  const [source, setSource] = useState(exercise.starter);
  const [hintsShown, setHintsShown] = useState(0);
  const [busy, setBusy] = useState(false);
  const [verdict, setVerdict] = useState<{
    ok: boolean;
    message: string;
    output: string;
  } | null>(null);
  const [line, setLine] = useState<number | null>(null);
  const [showSolution, setShowSolution] = useState(false);
  const [solutionEverRevealed, setSolutionEverRevealed] = useState(false);
  const [confirmSolutionOpen, setConfirmSolutionOpen] = useState(false);
  const [signInRequiredOpen, setSignInRequiredOpen] = useState(false);
  const [pasteBlockedNotice, setPasteBlockedNotice] = useState(false);

  const handlePasteBlocked = useCallback(() => {
    setPasteBlockedNotice(true);
    window.setTimeout(() => setPasteBlockedNotice(false), 4000);
  }, []);

  const check = useCallback(async () => {
    setBusy(true);
    setLine(null);
    try {
      const result = await gradeExercise(source, {
        tests: exercise.tests,
        expectedOutput: exercise.expectedOutput,
      });
      setVerdict({
        ok: result.passed,
        message: result.message,
        output: result.output,
      });
      setLine(result.errorLine);
      try {
        await onResult({
          passed: result.passed,
          hintsUsed: hintsShown,
          code: source,
          solutionViewed: solutionEverRevealed,
        });
      } catch {
        // The code was still graded correctly. Its parent owns the separate
        // save-status message, so a network failure must not erase the verdict.
      }
    } catch {
      setVerdict({
        ok: false,
        message: "Python could not start. Check your connection and try again.",
        output: "",
      });
    } finally {
      setBusy(false);
    }
  }, [source, exercise, hintsShown, solutionEverRevealed, onResult]);

  const { hostRef, ready, failedToLoad } = useEditor({
    value: source,
    onChange: setSource,
    onRun: check,
    errorLine: line,
    allowPaste: false,
    onPasteBlocked: handlePasteBlocked,
  });

  return (
    <section
      className="my-8 rounded-lg border border-border bg-card p-4 sm:p-5"
      id={`exercise-${exerciseId.replace(/[^a-z0-9_-]/gi, "-")}`}
      data-exercise-id={exerciseId}
    >
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <h2 className="m-0 text-xl font-semibold">{title}</h2>
        {passed || verdict?.ok ? (
          <Badge tone="good" className="gap-1">
            <CircleCheck className="h-3.5 w-3.5" /> Passed
          </Badge>
        ) : (
          <Badge>Not passed yet</Badge>
        )}
        {solutionEverRevealed && (
          <Badge tone="warn" className="text-xs">
            Solution viewed (0 XP)
          </Badge>
        )}
      </div>

      <div
        className="prose-lesson text-[15px] select-none"
        onCopy={(e) => e.preventDefault()}
        dangerouslySetInnerHTML={{ __html: exercise.prompt }}
      />

      <div className="mt-4 overflow-hidden rounded-md border border-border">
        <div ref={hostRef} className="cm-host text-sm" />
        {!ready && !failedToLoad && (
          <pre className="overflow-x-auto bg-code-bg p-4 text-[13px] text-fg">
            {source}
          </pre>
        )}
        {failedToLoad ? (
          <div className="bg-code-bg p-3">
            <p className="mb-2 text-xs text-muted-fg">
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
              className="w-full resize-y rounded-md border border-border bg-bg p-3 font-mono text-[13px] leading-relaxed text-fg"
            />
          </div>
        ) : null}
      </div>

      {pasteBlockedNotice && (
        <div className="mt-2 flex items-center gap-2 rounded-md border border-warn/40 bg-warn/10 p-2.5 text-xs text-fg animate-in fade-in">
          <CircleAlert className="h-4 w-4 shrink-0 text-warn" />
          <span>
            <strong>Pasting is disabled</strong> in practice exercises to help you learn by typing. You can still paste in the Playground!
          </span>
        </div>
      )}

      <p className="mt-3 mb-2 text-xs text-muted-fg">
        Tip: Make sure variable names and printed values match the prompt instructions.
      </p>

      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          onClick={check}
          disabled={busy}
          data-testid="button-check"
        >
          {busy ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Play className="h-4 w-4" />
          )}
          {busy ? "Checking" : "Run checks"}
        </Button>
        <Button
          type="button"
          variant="outline"
          onClick={() =>
            setHintsShown((n) => Math.min(n + 1, exercise.hints.length))
          }
          disabled={hintsShown >= exercise.hints.length}
          data-testid="button-hint"
        >
          <Lightbulb className="h-4 w-4" />
          {hintsShown === 0
            ? "Show a hint"
            : hintsShown >= exercise.hints.length
              ? "No hints left"
              : `Next hint (${hintsShown}/${exercise.hints.length})`}
        </Button>
        <Button
          type="button"
          variant="ghost"
          onClick={() => {
            setSource(exercise.starter);
            setVerdict(null);
            setLine(null);
            setShowSolution(false);
          }}
        >
          <RotateCcw className="h-4 w-4" /> Reset code
        </Button>
        {(verdict?.ok || hintsShown >= exercise.hints.length) && (
          <Button
            type="button"
            variant="ghost"
            onClick={() => {
              if (!signedIn) {
                setSignInRequiredOpen(true);
                return;
              }
              if (!showSolution) {
                if (!solutionEverRevealed) {
                  setConfirmSolutionOpen(true);
                } else {
                  setShowSolution(true);
                }
              } else {
                setShowSolution(false);
              }
            }}
            data-testid="button-toggle-solution"
          >
            {showSolution ? "Hide solution" : "Show solution"}
          </Button>
        )}
      </div>

      {hintsShown > 0 && (
        <ol className="mt-3 space-y-2 text-sm">
          {exercise.hints.slice(0, hintsShown).map((hint, index) => (
            <li
              key={hint}
              className="rounded-md border border-border bg-bg-subtle/40 px-3 py-2 text-muted-fg"
            >
              <span className="mr-1 font-semibold text-fg">
                Hint {index + 1}:
              </span>
              {hint}
            </li>
          ))}
        </ol>
      )}

      {verdict && (
        <div
          aria-live="polite"
          className={`mt-4 rounded-md border px-3 py-3 text-sm ${
            verdict.ok
              ? "border-primary/40 bg-primary/10 text-fg"
              : "border-bad/40 bg-bad/10 text-fg"
          }`}
          data-testid="text-verdict"
        >
          <p className="m-0 flex items-center gap-2 font-medium">
            {verdict.ok ? (
              <CircleCheck className="h-4 w-4 text-primary" />
            ) : (
              <CircleAlert className="h-4 w-4 text-bad" />
            )}
            {verdict.ok
              ? solutionEverRevealed
                ? "All checks passed! (0 XP awarded because the solution was viewed)"
                : "All checks passed! Nicely done. (+25 XP)"
              : "Not quite yet."}
          </p>
          {!verdict.ok && (
            <p className="mt-1 mb-0 text-muted-fg">{verdict.message}</p>
          )}
          {verdict.output && (
            <pre className="mt-2 mb-0 overflow-x-auto whitespace-pre-wrap rounded bg-bg/70 p-2 font-mono text-xs">
              {verdict.output}
            </pre>
          )}
        </div>
      )}

      {showSolution && signedIn && (
        <div className="mt-4">
          <div className="mb-2 flex items-center justify-between">
            <p className="m-0 text-xs font-semibold uppercase tracking-wide text-muted-fg">
              One possible solution
            </p>
            <Badge tone="warn" className="text-xs">
              0 XP for this attempt
            </Badge>
          </div>
          <p className="mb-2 text-xs text-muted-fg">
            Viewing the solution forfeits the 25 XP reward for this exercise. You can reset and solve on your own to earn 25 XP!
          </p>
          <pre
            className="overflow-x-auto rounded-md bg-code-bg p-3 font-mono text-[13px] text-fg select-none"
            onCopy={(e) => e.preventDefault()}
          >
            {exercise.solution}
          </pre>
        </div>
      )}

      <ConfirmModal
        open={confirmSolutionOpen}
        onOpenChange={setConfirmSolutionOpen}
        title="Reveal Solution?"
        description="Viewing the solution will forfeit XP for this exercise (0 XP will be awarded). Are you sure you want to reveal the official solution?"
        confirmText="Reveal solution (0 XP)"
        cancelText="Keep trying"
        tone="warn"
        icon={AlertTriangle}
        onConfirm={() => {
          setSolutionEverRevealed(true);
          setShowSolution(true);
          setConfirmSolutionOpen(false);
        }}
      />

      <ConfirmModal
        open={signInRequiredOpen}
        onOpenChange={setSignInRequiredOpen}
        title="Sign In to Reveal Solution"
        description="Official solutions are protected for registered learners. Sign in to reveal solutions, save your code, and claim XP."
        confirmText="Sign in to view solution"
        cancelText="Keep trying"
        tone="primary"
        icon={Lock}
        onConfirm={() => {
          router.push(`/signin?next=${encodeURIComponent(pathname || "/course")}`);
        }}
      />
    </section>
  );
}

/* ---------------------------------------------------------- status chip */

const LABELS: Record<RuntimeState, string> = {
  idle: "Python idle",
  loading: "Starting Python",
  ready: "Python ready",
  running: "Running",
  error: "Python unavailable",
};

export function RuntimeChip({ compact = false }: { compact?: boolean }) {
  const [state, setState] = useState<RuntimeState>("idle");
  useEffect(() => onRuntimeState(setState), []);

  const dot =
    state === "ready"
      ? "bg-primary"
      : state === "error"
        ? "bg-bad"
        : state === "idle"
          ? "bg-bg-subtle-foreground"
          : "bg-warn animate-pulse";

  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-full border border-border px-2.5 py-1 text-xs text-muted-fg"
      title={LABELS[state]}
      data-testid="chip-runtime"
    >
      <span className={`h-1.5 w-1.5 rounded-full ${dot}`} />
      {!compact && LABELS[state]}
    </span>
  );
}
