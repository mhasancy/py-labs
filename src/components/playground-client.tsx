"use client";

/**
 * A two-pane playground: code on the left, a terminal-style output pane on
 * the right, separated by a draggable divider, with a fullscreen toggle.
 *
 * - The split percentage lives in state and is dragged with Pointer Events
 *   (one code path for mouse, touch and pen); arrow keys nudge it too.
 * - Below the lg breakpoint the panes stack vertically and the divider
 *   disappears, since stacking is the better mobile layout anyway.
 * - Interactive input() prompts right in the output terminal.
 * - Cloud file saving & autosave into PyLabs Drive with duplicate detection.
 * - "Open from Drive" modal to browse and switch between Python projects.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  AlertTriangle,
  Check,
  Copy,
  CornerDownLeft,
  FileCode,
  FolderOpen,
  HardDrive,
  Loader2,
  Maximize2,
  Minimize2,
  Minus,
  Pencil,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  TerminalSquare,
  Trash2,
  Wand2,
} from "lucide-react";
import { Button, ButtonLink, Input } from "@/components/ui";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { RuntimeChip } from "@/components/code";
import { loadCodeMirror, type CmEditor } from "@/lib/editor";
import { prewarmPython, runPython, type InputRequest } from "@/lib/python";
import { logPlaygroundRun } from "@/app/actions/learn";
import {
  listPlaygroundFiles,
  loadPlaygroundFile,
  savePlaygroundFile,
} from "@/app/actions/playground";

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

function formatByteSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export type PlaygroundClientProps = {
  user?: { id: number; name: string; email: string } | null;
  initialFile?: { id: number; name: string; code: string } | null;
};

export function PlaygroundClient({ user, initialFile }: PlaygroundClientProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const editorRef = useRef<CmEditor | null>(null);
  const initialCode = initialFile?.code ?? START;
  const sourceRef = useRef(initialCode);
  const lastSavedCode = useRef(initialCode);
  const promptRef = useRef<HTMLInputElement>(null);
  /** Answers already accepted by the current program, oldest first. */
  const answersRef = useRef<string[]>([]);
  const workspaceRef = useRef<HTMLDivElement>(null);
  const rowRef = useRef<HTMLDivElement>(null);
  const draggingRef = useRef(false);

  const [ready, setReady] = useState(false);
  const [source, setSource] = useState(initialCode);
  const [output, setOutput] = useState("");
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  /** Set while a run is parked on an input() the learner has not answered. */
  const [prompt, setPrompt] = useState<InputRequest | null>(null);
  const [reply, setReply] = useState("");
  /** Editor pane width as a percentage of the split row (lg+ only). */
  const [split, setSplit] = useState(63);
  /** Full-viewport mode. Drives the layout on its own, with no API needed. */
  const [expanded, setExpanded] = useState(false);
  const [editorFontSize, setEditorFontSize] = useState(DEFAULT_EDITOR_FONT_SIZE);
  const [fontPreferenceLoaded, setFontPreferenceLoaded] = useState(false);

  // File identity & Cloud saving state
  const [fileId, setFileId] = useState<number | null>(initialFile?.id ?? null);
  const [filename, setFilename] = useState<string>(initialFile?.name ?? "main.py");
  const [editingFilename, setEditingFilename] = useState(false);
  const [filenameInput, setFilenameInput] = useState<string>(
    initialFile?.name ?? "main.py",
  );
  const [saveStatus, setSaveStatus] = useState<
    "saved" | "saving" | "unsaved" | "error"
  >("saved");
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [autosave, setAutosave] = useState(true);

  // Duplicate prompt dialog
  const [duplicateModalOpen, setDuplicateModalOpen] = useState(false);
  const [duplicateInfo, setDuplicateInfo] = useState<{
    existingFileId: number;
    filename: string;
    suggestedName: string;
  } | null>(null);
  const [renameInput, setRenameInput] = useState("");

  // Drive files modal
  const [driveModalOpen, setDriveModalOpen] = useState(false);
  const [driveFiles, setDriveFiles] = useState<
    { id: number; name: string; size: number; createdAt: number }[]
  >([]);
  const [loadingDriveFiles, setLoadingDriveFiles] = useState(false);

  useEffect(() => {
    sourceRef.current = source;
  }, [source]);

  useEffect(() => {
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

  const run = useCallback(() => runWith([]), [runWith]);

  const answer = useCallback(() => {
    void runWith([...answersRef.current, reply]);
  }, [reply, runWith]);

  // Execute Save to Drive
  const executeSave = useCallback(
    async (opts?: {
      overwrite?: boolean;
      customFilename?: string;
      targetFileId?: number;
      isAutosave?: boolean;
    }) => {
      if (!user) return;
      const targetName = opts?.customFilename ?? filename;
      setSaveStatus("saving");
      setSaveMessage(null);

      const targetId =
        opts?.targetFileId ?? (opts?.customFilename ? null : fileId);

      try {
        const res = await savePlaygroundFile({
          fileId: targetId,
          filename: targetName,
          code: sourceRef.current,
          overwrite: opts?.overwrite,
        });

        if (res.ok) {
          setFileId(res.fileId);
          setFilename(res.filename);
          setFilenameInput(res.filename);
          lastSavedCode.current = sourceRef.current;
          setSaveStatus("saved");
          setSaveMessage("Saved to PyLabs Drive");
          setDuplicateModalOpen(false);
          setDuplicateInfo(null);
        } else if (res.duplicate) {
          setSaveStatus("unsaved");
          setDuplicateInfo({
            existingFileId: res.existingFileId!,
            filename: res.filename!,
            suggestedName: res.suggestedName!,
          });
          setRenameInput("");

          // Background autosave should not interrupt typing with an intrusive modal.
          // Explicit save clicks (or Ctrl+S) open the duplicate resolution dialog.
          if (!opts?.isAutosave) {
            setDuplicateModalOpen(true);
          } else {
            setSaveMessage(
              `"${res.filename}" already exists. Click Save to overwrite or rename.`,
            );
          }
        } else {
          setSaveStatus("error");
          setSaveMessage(res.message);
        }
      } catch {
        setSaveStatus("error");
        setSaveMessage("Could not save to Drive.");
      }
    },
    [user, fileId, filename],
  );

  const executeSaveRef = useRef(executeSave);
  useEffect(() => {
    executeSaveRef.current = executeSave;
  }, [executeSave]);

  // Autosave (1500ms debouncing, matching notes)
  useEffect(() => {
    if (!user || !autosave) return;
    if (source === lastSavedCode.current) {
      setSaveStatus("saved");
      return;
    }

    setSaveStatus("unsaved");

    const timer = window.setTimeout(() => {
      if (!duplicateModalOpen) {
        void executeSave({ isAutosave: true });
      }
    }, 1500);

    return () => window.clearTimeout(timer);
  }, [source, user, autosave, executeSave, duplicateModalOpen]);

  // Global Ctrl+S / Cmd+S handler
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        if (user) {
          void executeSave();
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [user, executeSave]);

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
          extraKeys: {
            "Ctrl-Enter": () => run(),
            "Cmd-Enter": () => run(),
            "Ctrl-S": () => {
              void executeSaveRef.current?.();
              return false;
            },
            "Cmd-S": () => {
              void executeSaveRef.current?.();
              return false;
            },
          },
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

  useEffect(() => {
    const onChange = () => {
      if (!document.fullscreenElement) setExpanded(false);
    };
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);

  const toggleFullscreen = useCallback(() => {
    setExpanded((prev) => {
      const next = !prev;
      void (async () => {
        try {
          if (next) await workspaceRef.current?.requestFullscreen();
          else if (document.fullscreenElement) await document.exitFullscreen();
        } catch {
          /* not permitted here; overlay handles layout */
        }
      })();
      return next;
    });
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      // Escape closes fullscreen
      if (event.key === "Escape" && expanded) {
        setExpanded(false);
        if (document.fullscreenElement) {
          void document.exitFullscreen().catch(() => undefined);
        }
        return;
      }

      // 'f' or 'F' opens/toggles fullscreen when not typing in an input or code editor
      if (
        (event.key === "f" || event.key === "F") &&
        !event.ctrlKey &&
        !event.metaKey &&
        !event.altKey
      ) {
        const target = event.target as HTMLElement | null;
        const isTyping =
          target instanceof HTMLInputElement ||
          target instanceof HTMLTextAreaElement ||
          target?.isContentEditable ||
          target?.closest(".CodeMirror") != null;

        if (!isTyping) {
          event.preventDefault();
          toggleFullscreen();
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [expanded, toggleFullscreen]);

  useEffect(() => {
    const previous = document.body.style.overflow;
    if (expanded) document.body.style.overflow = "hidden";
    const timer = window.setTimeout(() => editorRef.current?.refresh(), 60);
    return () => {
      document.body.style.overflow = previous;
      window.clearTimeout(timer);
    };
  }, [expanded]);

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

  const loadFileIntoEditor = (file: { id: number; name: string; code: string }) => {
    setFileId(file.id);
    setFilename(file.name);
    setFilenameInput(file.name);
    lastSavedCode.current = file.code;
    setSaveStatus("saved");
    setSaveMessage("Loaded from Drive");
    load(file.code);
    setOutput("");
    setDriveModalOpen(false);
  };

  const startNewFile = () => {
    setFileId(null);
    setFilename("main.py");
    setFilenameInput("main.py");
    lastSavedCode.current = START;
    setSaveStatus("saved");
    setSaveMessage(null);
    load(START);
    setOutput("");
    setDriveModalOpen(false);
  };

  const handleOpenDriveModal = async () => {
    setDriveModalOpen(true);
    setLoadingDriveFiles(true);
    try {
      const files = await listPlaygroundFiles();
      setDriveFiles(files);
    } catch {
      setDriveFiles([]);
    } finally {
      setLoadingDriveFiles(false);
    }
  };

  const handleSelectDriveFile = async (targetFileId: number) => {
    setLoadingDriveFiles(true);
    try {
      const res = await loadPlaygroundFile(targetFileId);
      if (res.ok) {
        loadFileIntoEditor({
          id: res.fileId,
          name: res.filename,
          code: res.code,
        });
      }
    } catch {
      // Ignore
    } finally {
      setLoadingDriveFiles(false);
    }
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
      {/* ---------------------------------------------------- top bar */}
      <div className="flex flex-wrap items-center gap-2">
        <RuntimeChip />

        {/* Preset Samples */}
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <span className="flex items-center gap-1 text-muted-fg">
            <Wand2 size={13} /> Samples:
          </span>
          {SAMPLES.map((sample) => (
            <button
              key={sample.label}
              type="button"
              onClick={() => {
                load(sample.code);
                setOutput("");
              }}
              className="rounded border border-border bg-card px-2 py-1 text-fg transition-colors hover:border-primary/50 hover:bg-bg-subtle"
              data-testid={`sample-${sample.label.toLowerCase().replace(/\s+/g, "-")}`}
            >
              {sample.label}
            </button>
          ))}
        </div>

        <Button
          size="sm"
          variant={expanded ? "outline" : "ghost"}
          className="ml-auto gap-1.5"
          onClick={toggleFullscreen}
          title={expanded ? "Exit fullscreen (Esc)" : "Enter fullscreen (Press F)"}
          data-testid="button-fullscreen"
        >
          {expanded ? (
            <>
              <Minimize2 size={14} />
              <span>Exit fullscreen</span>
              <kbd className="hidden text-[10px] font-mono font-semibold bg-bg-subtle px-1.5 py-0.5 rounded border border-border/70 text-muted-fg sm:inline">Esc</kbd>
            </>
          ) : (
            <>
              <Maximize2 size={14} />
              <span>Fullscreen</span>
              <kbd className="hidden text-[10px] font-mono font-semibold bg-bg-subtle px-1.5 py-0.5 rounded border border-border/70 text-muted-fg sm:inline">F</kbd>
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
          <div className="flex min-h-12 items-center gap-2 border-b border-border bg-bg-subtle px-3 py-1.5 lg:h-12 lg:py-0">
            {/* Filename & Status */}
            <div className="flex items-center gap-1.5 min-w-0 flex-1">
              <FileCode size={15} className="text-primary shrink-0" />
              {editingFilename ? (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    let cleaned = filenameInput.trim() || "main.py";
                    if (!cleaned.toLowerCase().endsWith(".py")) {
                      cleaned = `${cleaned}.py`;
                    }
                    setFilename(cleaned);
                    setEditingFilename(false);
                    if (cleaned !== filename) {
                      setFileId(null);
                      setSaveStatus("unsaved");
                    }
                  }}
                  className="flex items-center gap-1"
                >
                  <Input
                    value={filenameInput}
                    onChange={(e) => setFilenameInput(e.target.value)}
                    onBlur={() => {
                      let cleaned = filenameInput.trim() || "main.py";
                      if (!cleaned.toLowerCase().endsWith(".py")) {
                        cleaned = `${cleaned}.py`;
                      }
                      setFilename(cleaned);
                      setEditingFilename(false);
                      if (cleaned !== filename) {
                        setFileId(null);
                        setSaveStatus("unsaved");
                      }
                    }}
                    autoFocus
                    className="h-6 w-32 px-1.5 py-0 text-xs font-mono"
                    data-testid="input-filename"
                  />
                </form>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    if (user) {
                      setFilenameInput(filename);
                      setEditingFilename(true);
                    }
                  }}
                  className="group flex items-center gap-1 rounded px-1.5 py-0.5 hover:bg-card transition-colors text-xs font-mono font-medium text-foreground"
                  title={
                    user
                      ? "Click to rename file"
                      : "Sign in to name and save files to PyLabs Drive"
                  }
                  data-testid="button-filename"
                >
                  <span className="truncate max-w-[140px] sm:max-w-[200px]">
                    {filename}
                  </span>
                  {user ? (
                    <Pencil
                      size={11}
                      className="opacity-0 group-hover:opacity-60 transition-opacity"
                    />
                  ) : null}
                </button>
              )}

              {/* Save Status Badge */}
              {user ? (
                <span
                  className={`inline-flex items-center gap-1 text-[10px] px-1.5 py-0.5 rounded-full font-medium transition-colors ${
                    saveStatus === "saving"
                      ? "text-amber-700 dark:text-amber-400 bg-amber-500/10"
                      : saveStatus === "saved"
                        ? "text-emerald-700 dark:text-emerald-400 bg-emerald-500/10"
                        : saveStatus === "error"
                          ? "text-rose-600 dark:text-rose-400 bg-rose-500/10"
                          : "text-muted-fg bg-bg"
                  }`}
                  title={saveMessage ?? undefined}
                  data-testid="badge-save-status"
                >
                  {saveStatus === "saving" ? (
                    <>
                      <Loader2 size={10} className="animate-spin" />
                      <span>Saving</span>
                    </>
                  ) : saveStatus === "saved" ? (
                    <>
                      <Check size={10} />
                      <span>Saved</span>
                    </>
                  ) : saveStatus === "error" ? (
                    <>
                      <AlertCircle size={10} />
                      <span>Error</span>
                    </>
                  ) : (
                    <>
                      <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
                      <span>Unsaved</span>
                    </>
                  )}
                </span>
              ) : null}
            </div>

            {/* Font size control */}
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

            {/* Open / Drive Modal Button (Signed-in only) */}
            {user ? (
              <Button
                size="sm"
                variant="ghost"
                onClick={handleOpenDriveModal}
                title="Open saved files from PyLabs Drive"
                data-testid="button-open-drive"
              >
                <FolderOpen size={14} />
                <span className="hidden sm:inline">Drive</span>
              </Button>
            ) : null}

            {/* Save Button (Adjacent to Reset, Clear, Run) */}
            {user ? (
              <Button
                size="sm"
                variant={saveStatus === "unsaved" ? "primary" : "outline"}
                onClick={() => executeSave()}
                disabled={saveStatus === "saving"}
                title="Save file to PyLabs Drive (Ctrl+S)"
                data-testid="button-save-file"
              >
                {saveStatus === "saving" ? (
                  <Loader2 size={14} className="animate-spin" />
                ) : (
                  <Save size={14} />
                )}
                <span>Save</span>
              </Button>
            ) : (
              <ButtonLink
                href="/signin?next=/playground"
                size="sm"
                variant="outline"
                title="Sign in to save your files to PyLabs Drive"
                data-testid="link-signin-save"
              >
                <Save size={14} />
                <span className="hidden sm:inline">Save</span>
              </ButtonLink>
            )}

            {/* Autosave Checkbox (Signed-in only) */}
            {user ? (
              <label
                className="hidden xl:flex items-center gap-1.5 text-[11px] font-medium text-muted-fg hover:text-fg cursor-pointer select-none px-1.5 py-0.5 rounded hover:bg-bg-subtle transition-colors"
                title="Automatically save changes to Drive"
              >
                <input
                  type="checkbox"
                  checked={autosave}
                  onChange={(e) => setAutosave(e.target.checked)}
                  style={{ accentColor: "var(--primary)" }}
                  className="size-3.5 rounded border border-border text-primary accent-primary cursor-pointer transition-colors"
                  data-testid="checkbox-autosave"
                />
                <span>Autosave</span>
              </label>
            ) : null}

            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                load(START);
                setOutput("");
              }}
              title="Reset to starter code"
              data-testid="button-reset"
            >
              <RotateCcw size={14} />
              <span className="hidden sm:inline">Reset</span>
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => load("")}
              title="Clear the editor"
              data-testid="button-clear"
            >
              <Trash2 size={14} />
              <span className="hidden sm:inline">Clear</span>
            </Button>
            <Button
              size="sm"
              onClick={run}
              disabled={busy}
              data-testid="button-run"
            >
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
          aria-valuenow={Math.round(split)}
          aria-valuemin={20}
          aria-valuemax={80}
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
          <div className="flex min-h-12 items-center justify-between gap-2 border-b border-border bg-bg-subtle px-3 py-1.5 lg:h-12 lg:py-0">
            <span className="flex items-center gap-1.5 text-xs font-semibold tracking-wide text-muted-fg uppercase">
              <TerminalSquare size={13} /> Output
            </span>
            <div className="ml-auto flex items-center gap-2">
              <span
                aria-live="polite"
                className="text-xs text-muted-fg"
                data-testid="text-run-state"
              >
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
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => {
                  setOutput("");
                  setFailed(false);
                  setPrompt(null);
                }}
                disabled={busy || (!output && !failed && !prompt)}
                className="h-7 px-2 text-xs text-muted-fg hover:text-fg gap-1 rounded-md"
                title="Clear output console"
                data-testid="button-clear-output"
              >
                <Trash2 size={12} />
                <span>Clear</span>
              </Button>
            </div>
          </div>

          <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
            <pre
              className={`m-0 p-4 font-mono text-sm leading-relaxed whitespace-pre-wrap ${
                prompt ? "pb-1" : "flex-1"
              } ${failed ? "text-bad" : "text-fg"}`}
              data-testid="text-output"
            >
              {output ||
                (prompt ? "" : "Nothing yet. Press Run to execute your code.")}
            </pre>

            {prompt ? (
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
          Tip: drag the middle bar to resize panes, or press <strong>F</strong> for fullscreen (<strong>Esc</strong> to exit). Press{" "}
          <strong>Ctrl+Enter</strong> to run, and <strong>Ctrl+S</strong> to
          save to PyLabs Drive.
        </p>
      ) : null}

      {/* ----------------------------------- Duplicate Resolution Dialog */}
      <Dialog
        open={duplicateModalOpen}
        onOpenChange={setDuplicateModalOpen}
      >
        <DialogContent className="sm:max-w-md bg-card text-card-foreground border border-border shadow-2xl">
          <DialogHeader>
            <div className="flex items-center gap-2 text-amber-700 dark:text-amber-400">
              <AlertTriangle size={20} className="shrink-0" />
              <DialogTitle className="text-base sm:text-lg font-bold">File Already Exists</DialogTitle>
            </div>
            <DialogDescription className="text-xs sm:text-sm text-muted-fg mt-1">
              A file named{" "}
              <strong className="text-foreground font-mono font-bold">
                {duplicateInfo?.filename}
              </strong>{" "}
              already exists in your PyLabs Drive. Choose how to save this file:
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3 py-2">
            <div className="flex flex-col gap-2">
              <button
                type="button"
                className="w-full text-left rounded-xl border border-primary/40 bg-primary/5 p-3 hover:border-primary/80 hover:bg-primary/10 transition-all cursor-pointer group focus:outline-hidden focus:ring-2 focus:ring-primary/40"
                onClick={() =>
                  executeSave({
                    customFilename: duplicateInfo?.suggestedName,
                  })
                }
                data-testid="button-save-suggested"
              >
                <div className="flex items-center justify-between font-semibold text-sm text-primary">
                  <span className="flex items-center gap-2">
                    <Copy size={15} className="shrink-0" />
                    <span>Save as &ldquo;{duplicateInfo?.suggestedName}&rdquo;</span>
                  </span>
                  <span className="text-[10px] font-bold text-primary bg-primary/15 px-2 py-0.5 rounded-full">
                    Recommended
                  </span>
                </div>
                <p className="text-xs text-muted-fg mt-1 pl-5.5">
                  Keep the existing file and save your current code under an incremental name.
                </p>
              </button>

              <button
                type="button"
                className="w-full text-left rounded-xl border border-amber-500/40 bg-amber-500/5 p-3 hover:border-amber-500/80 hover:bg-amber-500/10 transition-all cursor-pointer group focus:outline-hidden focus:ring-2 focus:ring-amber-500/40"
                onClick={() =>
                  executeSave({
                    overwrite: true,
                    targetFileId: duplicateInfo?.existingFileId,
                  })
                }
                data-testid="button-overwrite-file"
              >
                <div className="flex items-center gap-2 font-semibold text-sm text-amber-700 dark:text-amber-400">
                  <RefreshCw size={15} className="shrink-0" />
                  <span>Overwrite &ldquo;{duplicateInfo?.filename}&rdquo;</span>
                </div>
                <p className="text-xs text-muted-fg mt-1 pl-5.5">
                  Replace the content of the existing file in your Drive.
                </p>
              </button>
            </div>

            <div className="pt-3 border-t border-border">
              <label className="text-xs font-semibold text-foreground mb-1.5 block">
                Or enter a different filename:
              </label>
              <div className="flex items-center gap-2">
                <Input
                  value={renameInput}
                  onChange={(e) => setRenameInput(e.target.value)}
                  placeholder="e.g. my_script.py"
                  className="h-9 flex-1 min-w-0 text-xs font-mono"
                  data-testid="input-rename-duplicate"
                />
                <Button
                  size="sm"
                  className="h-9 shrink-0 px-4 text-xs font-semibold"
                  onClick={() =>
                    executeSave({ customFilename: renameInput })
                  }
                  disabled={!renameInput.trim()}
                  data-testid="button-save-renamed"
                >
                  Save
                </Button>
              </div>
            </div>
          </div>

          <DialogFooter className="mt-2 flex items-center justify-end">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setDuplicateModalOpen(false)}
            >
              Cancel
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ---------------------------------------- Open from Drive Modal */}
      <Dialog open={driveModalOpen} onOpenChange={setDriveModalOpen}>
        <DialogContent className="sm:max-w-lg max-h-[85vh] flex flex-col bg-card text-card-foreground border border-border shadow-2xl">
          <DialogHeader>
            <div className="flex items-center gap-2 text-primary font-semibold">
              <HardDrive size={18} />
              <DialogTitle>PyLabs Drive Files</DialogTitle>
            </div>
            <DialogDescription>
              Select any Python file from your Drive to open and run in the
              playground.
            </DialogDescription>
          </DialogHeader>

          <div className="flex-1 overflow-y-auto min-h-0 py-2 space-y-2">
            <div className="flex items-center justify-between pb-2 border-b border-border">
              <Button
                variant="outline"
                size="sm"
                onClick={startNewFile}
                className="gap-1.5"
                data-testid="button-new-file"
              >
                <Plus size={14} />
                <span>New Blank File</span>
              </Button>
              <span className="text-xs text-muted-fg">
                {driveFiles.length} file{driveFiles.length === 1 ? "" : "s"}
              </span>
            </div>

            {loadingDriveFiles ? (
              <div className="flex items-center justify-center py-8 text-muted-fg text-sm gap-2">
                <Loader2 size={16} className="animate-spin text-primary" />
                <span>Loading your files…</span>
              </div>
            ) : driveFiles.length === 0 ? (
              <div className="text-center py-8 space-y-2">
                <FileCode
                  size={32}
                  className="mx-auto text-muted-fg opacity-50"
                />
                <p className="text-sm font-medium text-foreground">
                  No Python files yet
                </p>
                <p className="text-xs text-muted-fg max-w-xs mx-auto">
                  Click the Save button in the playground to store your code in
                  PyLabs Drive.
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-border rounded-lg border border-border overflow-hidden">
                {driveFiles.map((f) => {
                  const isCurrent = f.id === fileId;
                  return (
                    <li
                      key={f.id}
                      className={`flex items-center justify-between p-3 transition-colors ${
                        isCurrent
                          ? "bg-primary/5 hover:bg-primary/10"
                          : "hover:bg-card"
                      }`}
                    >
                      <div className="min-w-0 flex-1 pr-3">
                        <div className="flex items-center gap-1.5">
                          <FileCode size={14} className="text-primary shrink-0" />
                          <span className="font-mono text-xs font-semibold text-foreground truncate">
                            {f.name}
                          </span>
                          {isCurrent ? (
                            <span className="text-[10px] bg-primary/15 text-primary px-1.5 py-0.2 rounded font-medium">
                              Current
                            </span>
                          ) : null}
                        </div>
                        <div className="mt-0.5 text-[11px] text-muted-fg">
                          {formatByteSize(f.size)} ·{" "}
                          {new Date(f.createdAt).toLocaleDateString()}
                        </div>
                      </div>
                      <Button
                        size="sm"
                        variant={isCurrent ? "outline" : "primary"}
                        onClick={() => handleSelectDriveFile(f.id)}
                        disabled={isCurrent}
                        data-testid={`button-open-file-${f.id}`}
                      >
                        {isCurrent ? "Editing" : "Open"}
                      </Button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          <DialogFooter>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setDriveModalOpen(false)}
            >
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
