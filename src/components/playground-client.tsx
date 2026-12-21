"use client";

/**
 * A two-pane playground: code on the left, a terminal-style output pane on
 * the right, separated by a draggable divider, with a full view toggle (fills
 * the browser window) and a fullscreen toggle (fills the screen).
 *
 * - The split percentage lives in state and is dragged with Pointer Events
 *   (one code path for mouse, touch and pen); arrow keys nudge it too.
 * - Below the lg breakpoint the panes stack vertically and the divider
 *   disappears, since stacking is the better mobile layout anyway.
 * - Interactive input() prompts right in the output terminal.
 * - Cloud file saving into PyLabs Drive with duplicate detection. Saving is
 *   explicit (Save or Ctrl+S): no autosave, so typing makes no server calls.
 * - "Open from Drive" modal to browse and switch between Python projects.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  AlertTriangle,
  Check,
  Copy,
  Expand,
  FileCode,
  FilePlus2,
  Files,
  Footprints,
  FolderOpen,
  HardDrive,
  Maximize2,
  Minimize2,
  Minus,
  Pencil,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Shrink,
  Square,
  TerminalSquare,
  Trash2,
} from "lucide-react";
import { Button, ButtonLink, Input, Spinner } from "@/components/ui";
import { IconTip } from "@/components/ui/tooltip";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { RuntimeChip } from "@/components/code";
import { addIndentGuides, loadCodeMirror, PYTHON_MODE, type CmEditor, type CmLineHandle } from "@/lib/editor";
import { TerminalText } from "@/components/terminal-text";
import { StepThrough } from "@/components/step-through";
import { ErrorHelpDetails } from "@/components/error-help";
import { explainError, type ErrorHelp } from "@/lib/error-help";
import { isPythonPrepared, prewarmPython, runPython, submitPythonInput, type InputRequest } from "@/lib/python";
import { DocumentSaveQueue } from "@/lib/document-save-queue";
import { markDriveDirty } from "@/lib/drive-refresh";
import { createOutputBatcher, type OutputBatcher } from "@/lib/output-batcher";
import { cleanTurtleTraceback, splitTurtleOutput, usesTurtle, wrapTurtleSource, type TurtleDrawing } from "@/lib/turtle";
import { TurtleCanvas } from "@/components/turtle-canvas";
import { RunCharts } from "@/components/run-charts";
import {
  listPlaygroundFiles,
  loadPlaygroundFile,
  savePlaygroundFile,
} from "@/app/actions/playground";
import { ClientDate } from "@/components/client-date";
import { PlaygroundShare } from "@/components/playground-share";
import { PlaygroundFiles, type DriveLoadState } from "@/components/playground-files";
import { loadWorkspaceFiles } from "@/app/actions/playground";
import { isWithin, joinFolder, normalizeFolder, parentFolder, relativeTo } from "@/lib/drive-folders";
import { NavTooltip } from "@/components/nav-tooltip";
import { ConfirmModal } from "@/components/confirm-modal";
import {
  EMPTY_WORKSPACE,
  addFiles,
  addFolder,
  applyRun,
  loadedBytes,
  markSaved,
  removeEntry,
  replaceDriveFiles,
  runFiles,
  upsertSavedFile,
  usesFiles,
  type Workspace,
} from "@/lib/playground-workspace";

const START = `# The playground runs Python in your browser.\n# Press Ctrl+Enter (or Cmd+Enter) to run.\n\nprint("Hello, PyLabs!")\n\nname = "Ada"\nage = 10\n\nprint(f"{name} is {age} years old.")\nprint(f"Next year, {name} will be {age + 1}.")\n`;

const DEFAULT_EDITOR_FONT_SIZE = 14;
const MIN_EDITOR_FONT_SIZE = 12;
const MAX_EDITOR_FONT_SIZE = 24;
const FONT_SIZE_STORAGE_KEY = "pylabs-playground-font-size";

function formatByteSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export type PlaygroundClientProps = {
  user?: { id: number; name: string; email: string } | null;
  initialFile?: { id: number; name: string; code: string; version?: number; readOnly?: boolean; folder?: string } | null;
  /** A cheat sheet row opened with `?snippet=cs:<module>:<n>`: a new, unsaved file. */
  initialSnippet?: { name: string; code: string } | null;
};

/** Marks the line an error names, as lessons do, and takes the last mark off. */
function markErrorLine(editor: CmEditor | null, mark: { current: CmLineHandle | null }, line: number | null) {
  if (!editor) return;
  if (mark.current) {
    editor.removeLineClass(mark.current, "background", "cm-error-line");
    editor.removeLineClass(mark.current, "gutter", "cm-error-gutter");
    mark.current = null;
  }
  if (line === null || line < 1 || line > editor.lineCount()) return;
  mark.current = editor.addLineClass(line - 1, "background", "cm-error-line");
  editor.addLineClass(line - 1, "gutter", "cm-error-gutter");
  editor.scrollIntoView?.({ line: line - 1, ch: 0 }, 40);
}

export function PlaygroundClient({ user, initialFile, initialSnippet }: PlaygroundClientProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const editorRef = useRef<CmEditor | null>(null);
  const errorMarkRef = useRef<CmLineHandle | null>(null);
  const initialCode = initialFile?.code ?? initialSnippet?.code ?? START;
  const initialName = initialFile?.name ?? initialSnippet?.name ?? "main.py";
  const sourceRef = useRef(initialCode);
  const lastSavedCode = useRef(initialCode);
  const lastSavedName = useRef(initialName);
  const [saveQueue] = useState(() => new DocumentSaveQueue());
  const fileLoadGeneration = useRef(0);
  const promptRef = useRef<HTMLInputElement>(null);
  const terminalRef = useRef<HTMLDivElement>(null);
  const followOutputRef = useRef(true);
  const pendingInputRef = useRef<InputRequest | null>(null);
  const activeRunRef = useRef<AbortController | null>(null);
  const outputBatchRef = useRef<OutputBatcher | null>(null);
  const runGenerationRef = useRef(0);
  const runRef = useRef<() => Promise<void>>(async () => {});
  // Lines for input() when this browser cannot pause a program (batch input, AGENTS.md).
  const batchInputRef = useRef<string | null>(null);
  const layoutRef = useRef<HTMLDivElement>(null);
  const rowRef = useRef<HTMLDivElement>(null);
  const draggingRef = useRef(false);

  const [ready, setReady] = useState(false);
  const [source, setSource] = useState(initialCode);
  const [output, setOutput] = useState("");
  // The drawing of the last run that used turtle (lib/turtle.ts).
  const [drawing, setDrawing] = useState<TurtleDrawing | null>(null);
  const [charts, setCharts] = useState<string[]>([]);
  const [showPreviousOutput, setShowPreviousOutput] = useState(false);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  // Step through (WI-20): the source being stepped, and whether it is still recording.
  const [stepSource, setStepSource] = useState<string | null>(null);
  const [stepBusy, setStepBusy] = useState(false);
  // Bumped by every Step through press, so the same code can be stepped again.
  const [stepRun, setStepRun] = useState(0);
  // "What does this mean?" for the last failed run.
  const [help, setHelp] = useState<ErrorHelp | null>(null);
  // Shown once a run reports that live input is unavailable; null hides the box.
  const [batchInput, setBatchInputState] = useState<string | null>(null);
  const setBatchInput = useCallback((value: string | null) => {
    batchInputRef.current = value;
    setBatchInputState(value);
  }, []);
  const [started, setStarted] = useState(false);
  const [stopped, setStopped] = useState(false);
  /** Set while a run is parked on an input() the learner has not answered. */
  const [prompt, setPrompt] = useState<InputRequest | null>(null);
  const [reply, setReply] = useState("");
  const [inputError, setInputError] = useState<string | null>(null);
  /** Editor pane width as a percentage of the split row (lg+ only). */
  const [split, setSplit] = useState(63);
  /** Full-viewport layout, shared by full view and fullscreen. Needs no browser API. */
  const [expanded, setExpanded] = useState(false);
  /** Whether the expanded layout also holds the browser's Fullscreen API. */
  const [fullscreen, setFullscreen] = useState(false);
  const fullscreenRef = useRef(false);
  const [editorFontSize, setEditorFontSize] = useState(DEFAULT_EDITOR_FONT_SIZE);
  const [fontPreferenceLoaded, setFontPreferenceLoaded] = useState(false);
  /** Where the caret is, for the status bar under the code. */
  const [cursor, setCursor] = useState({ line: 1, ch: 1 });

  // The Files panel: the working folder each Run copies into Python (lib/playground-workspace.ts).
  const [workspace, setWorkspaceState] = useState<Workspace>(EMPTY_WORKSPACE);
  const workspaceRef = useRef<Workspace>(EMPTY_WORKSPACE);
  const setWorkspace = useCallback((next: Workspace) => {
    workspaceRef.current = next;
    setWorkspaceState(next);
  }, []);
  const [filesOpen, setFilesOpen] = useState(false);
  /** The Drive folder of the open program; its files are the Drive part of the workspace. */
  const [driveFolder, setDriveFolder] = useState(initialFile && !initialFile.readOnly ? initialFile.folder ?? "" : "");
  const driveFolderRef = useRef(driveFolder);
  const [drive, setDrive] = useState<DriveLoadState>({ status: "idle" });
  const driveLoadRef = useRef<{ folder: string; promise: Promise<void> } | null>(null);
  const driveGeneration = useRef(0);
  const [savingPath, setSavingPath] = useState<string | null>(null);
  const [workspaceMessage, setWorkspaceMessage] = useState<string | null>(null);
  /** A Files panel program waiting on "open it and lose the unsaved changes?". */
  const [pendingOpen, setPendingOpen] = useState<string | null>(null);
  /** Drive folder a new save of the open program goes to, when it came from a folder in the Files panel. */
  const saveFolderRef = useRef<string | null>(null);
  /** Why a program could not open, in words (a silent failure looked like a broken click). */
  const [openError, setOpenError] = useState<string | null>(null);

  // File identity & Cloud saving state
  const [fileId, setFileId] = useState<number | null>(initialFile?.readOnly ? null : initialFile?.id ?? null);
  const fileIdentity = useRef({
    id: initialFile?.readOnly ? null : initialFile?.id ?? null,
    version: initialFile?.version ?? 1,
    name: initialName,
  });
  const [sharedSource, setSharedSource] = useState(initialFile?.readOnly ?? false);
  const [filename, setFilename] = useState<string>(initialName);
  const [editingFilename, setEditingFilename] = useState(false);
  const [filenameInput, setFilenameInput] = useState<string>(
    initialName,
  );
  const [saveStatus, setSaveStatus] = useState<
    "saved" | "saving" | "unsaved" | "error"
  >("saved");
  const [saveMessage, setSaveMessage] = useState<string | null>(null);

  // Duplicate prompt dialog
  const [duplicateModalOpen, setDuplicateModalOpen] = useState(false);
  const [duplicateInfo, setDuplicateInfo] = useState<{
    existingFileId: number;
    existingVersion: number;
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
    saveQueue.activate();
    const loadGeneration = fileLoadGeneration;
    return () => {
      saveQueue.dispose();
      loadGeneration.current++;
    };
  }, [saveQueue]);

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

  /**
   * Loads the Drive files of one folder into the workspace: one request a
   * visit (owner, 2026-12-19), never one a Run. Files from the computer and
   * unsaved program output stay.
   */
  const loadDrive = useCallback((folder: string): Promise<void> => {
    if (!user) return Promise.resolve();
    const pending = driveLoadRef.current;
    if (pending && pending.folder === folder) return pending.promise;
    const generation = ++driveGeneration.current;
    setDrive({ status: "loading" });
    const promise = (async () => {
      try {
        const result = await loadWorkspaceFiles(folder);
        if (generation !== driveGeneration.current) return;
        if ("error" in result) {
          setDrive({ status: "error", message: result.error });
          return;
        }
        const added = replaceDriveFiles(workspaceRef.current, result.files.map((file) => ({ path: file.path, data: loadedBytes(file), driveId: file.id, driveVersion: file.version })));
        setWorkspace(added.workspace);
        setDrive({ status: "ready", skipped: result.skipped + added.skipped.length });
      } catch {
        if (generation === driveGeneration.current) setDrive({ status: "error", message: "Your Drive files could not load. Press Reload to try again." });
      }
    })();
    driveLoadRef.current = { folder, promise };
    return promise;
  }, [user, setWorkspace]);

  useEffect(() => {
    driveFolderRef.current = driveFolder;
  }, [driveFolder]);

  // A program opened from the learner's own Drive brings its folder's files along.
  useEffect(() => {
    if (user && initialFile && !initialFile.readOnly) void loadDrive(initialFile.folder ?? "");
    // Once, for the file the page opened with; later files load in loadFileIntoEditor.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** Adds files or a whole folder from the computer. They stay in this tab; nothing is sent to the app. */
  const addFromComputer = useCallback(async (list: FileList, wholeFolder: boolean, into: string) => {
    const picked = await Promise.all(Array.from(list).map(async (file) => {
      const relative = wholeFolder && file.webkitRelativePath ? file.webkitRelativePath : file.name;
      return { path: joinFolder(into, relative), data: new Uint8Array(await file.arrayBuffer()), source: "computer" as const };
    }));
    const result = addFiles(workspaceRef.current, picked);
    setWorkspace(result.workspace);
    setWorkspaceMessage(
      `${result.added} file${result.added === 1 ? "" : "s"} added.` +
      (result.skipped.length ? ` Left out: ${result.skipped.slice(0, 3).join(" ")}${result.skipped.length > 3 ? ` and ${result.skipped.length - 3} more.` : ""}` : ""),
    );
  }, [setWorkspace]);

  /** Saves one workspace file to the Drive folder it belongs in, replacing its Drive copy when it has one. */
  const saveWorkspaceFile = useCallback(async (path: string) => {
    const entry = workspaceRef.current.entries.find((item) => item.path === path);
    if (!entry || !user) return;
    const slash = path.lastIndexOf("/");
    const name = path.slice(slash + 1);
    const folder = normalizeFolder(joinFolder(driveFolderRef.current, slash > 0 ? path.slice(0, slash) : "")) ?? driveFolderRef.current;
    setSavingPath(path);
    try {
      const headers: Record<string, string> = { "X-File-Name": encodeURIComponent(name), "X-File-Folder": encodeURIComponent(folder) };
      if (entry.driveId !== undefined && entry.driveVersion !== undefined) {
        headers["X-File-Id"] = String(entry.driveId);
        headers["X-File-Version"] = String(entry.driveVersion);
      }
      const response = await fetch("/api/files/upload", { method: "POST", headers, body: new Blob([entry.data.slice().buffer as ArrayBuffer]), credentials: "same-origin" });
      const body = (await response.json().catch(() => null)) as { ok?: boolean; message?: string; fileId?: number; version?: number } | null;
      if (response.ok && body?.ok && typeof body.fileId === "number" && typeof body.version === "number") {
        setWorkspace(markSaved(workspaceRef.current, path, body.fileId, body.version));
        markDriveDirty();
        setWorkspaceMessage(`Saved ${name} to your Drive.`);
      } else {
        setWorkspaceMessage(body?.message ?? `${name} could not be saved. Try again.`);
      }
    } catch {
      setWorkspaceMessage(`${name} could not be saved. Check your connection and try again.`);
    } finally {
      setSavingPath(null);
    }
  }, [user, setWorkspace]);

  const stopRun = useCallback(() => {
    const controller = activeRunRef.current;
    if (!controller) return;
    // Commit the last received text before the run's UI guard is invalidated.
    outputBatchRef.current?.flush();
    outputBatchRef.current?.dispose();
    outputBatchRef.current = null;
    ++runGenerationRef.current;
    activeRunRef.current = null;
    pendingInputRef.current = null;
    controller.abort();
    setPrompt(null);
    setReply("");
    setInputError(null);
    setBusy(false);
    setFailed(false);
    setStopped(true);
  }, []);

  const run = useCallback(async () => {
    // Keyboard shortcuts and rapid clicks cannot create competing logical runs.
    if (activeRunRef.current) return;
    const controller = new AbortController();
    const generation = ++runGenerationRef.current;
    activeRunRef.current = controller;
    const isCurrent = () => runGenerationRef.current === generation && activeRunRef.current === controller;
    // A Run closes the step view, which stops any recording still under way.
    setStepSource(null);
    const frozenSource = sourceRef.current;
    // A program that imports turtle runs with a stand-in that reports its drawing.
    const turtle = usesTurtle(frozenSource);
    const stream = createOutputBatcher((snapshot) => {
      if (!isCurrent()) return;
      setShowPreviousOutput(false);
      setOutput(turtle ? splitTurtleOutput(snapshot).text : snapshot);
    });
    outputBatchRef.current = stream;
    // A Run sends no request to the app (owner, 2026-12-09): the Run log was the
    // Playground's most frequent Worker request and the one Workers Free cut off.
    const dispatchedAt = Date.now();
    let settled = false;
    setBusy(true);
    // A prepared interpreter can dispatch immediately; only a cold Run shows
    // startup. Progress accounting still waits for the actual started message.
    setStarted(isPythonPrepared());
    setStopped(false);
    setFailed(false);
    setHelp(null);
    pendingInputRef.current = null;
    setPrompt(null);
    setReply("");
    setInputError(null);
    // Keep the previous result visible until this run supplies new content.
    // Clearing on click paints an empty terminal during every cold/warm start.
    // A prepared interpreter dispatches within a frame, so only a genuinely
    // cold start shows the retention note, warm re-runs look exactly like the
    // first run instead of flashing it.
    setShowPreviousOutput(!isPythonPrepared());
    followOutputRef.current = true;
    try {
      // A signed-in program that works with files loads its Drive folder first, once a visit.
      if (user && (driveLoadRef.current || usesFiles(frozenSource))) {
        await loadDrive(driveFolderRef.current);
        if (!isCurrent()) return;
      }
      const handedIn = workspaceRef.current;
      const batch = batchInputRef.current;
      const result = await runPython(turtle ? wrapTurtleSource(frozenSource) : frozenSource, {
        files: runFiles(handedIn, fileIdentity.current.id),
        // Live input where the browser can pause a program; otherwise the typed lines.
        ...(batch === null ? { interactive: true } : { interactive: false, stdin: batch }),
        signal: controller.signal,
        onStarted: () => {
          if (!isCurrent()) return;
          setStarted(true);
        },
        onInput: (request) => {
          if (!isCurrent()) return;
          stream.flush();
          setShowPreviousOutput(false);
          if (!stream.snapshot()) setOutput("");
          pendingInputRef.current = request;
          setPrompt(request);
          setReply("");
          setInputError(null);
        },
        onOutput: (chunk) => {
          if (!isCurrent()) return;
          stream.append(chunk);
        },
      });
      if (!isCurrent()) return;
      stream.flush();
      setStopped(result.cancelled === true);
      setShowPreviousOutput(false);
      const split = turtle ? splitTurtleOutput(result.output) : { text: result.output, drawing: null };
      const printed = split.text;
      const error = turtle ? cleanTurtleTraceback(result.error) : result.error;
      setDrawing(split.drawing);
      setCharts(result.images ?? []);
      if (result.files?.length || result.removed?.length) {
        setWorkspace(applyRun(workspaceRef.current, result.files, result.removed));
        const names = (result.files ?? []).map((file) => file.path);
        setWorkspaceMessage(
          names.length
            ? `Your program wrote ${names.slice(0, 3).join(", ")}${names.length > 3 ? ` and ${names.length - 3} more` : ""}.${result.filesDropped ? ` ${result.filesDropped} more did not fit (30 files, 2 MB a run).` : ""}`
            : `Your program deleted ${result.removed!.join(", ")}.`,
        );
        setFilesOpen(true);
      } else if (!result.ok && /FileNotFoundError/.test(error)) {
        setWorkspaceMessage("Python could not find that file. Add it here with the buttons above, then check its name, capitals and folder match your code.");
        setFilesOpen(true);
      }
      if (result.inputUnavailable) {
        setFailed(false);
        setBatchInput(batchInputRef.current ?? "");
        setOutput(
          `${printed ? `${printed.replace(/\n+$/, "")}\n\n` : ""}This browser cannot pause a program for input(). Type each answer on its own line in the Input box under the output, then press Run again.`,
        );
      } else {
        setFailed(!result.ok && !result.cancelled);
        setHelp(result.ok || result.cancelled ? null : explainError(error, result));
        markErrorLine(editorRef.current, errorMarkRef, result.ok || result.cancelled ? null : result.errorLine);
        setOutput(
          result.ok
            ? printed || (split.drawing ? "(nothing printed, see the drawing below)" : result.images?.length ? "(nothing printed, see the chart below)" : "(no output)")
            : `${printed}${error}`,
        );
      }
      settled = !result.cancelled;
    } catch {
      if (!isCurrent()) return;
      const streamedOutput = turtle ? splitTurtleOutput(stream.snapshot()).text : stream.snapshot();
      stream.flush();
      setDrawing(null); setCharts([]);
      setShowPreviousOutput(false);
      setFailed(true);
      setOutput(`${streamedOutput}${streamedOutput && !streamedOutput.endsWith("\n") ? "\n" : ""}Python could not complete this run. Check the runner connection and try again.`);
      settled = true;
    } finally {
      stream.dispose();
      if (outputBatchRef.current === stream) outputBatchRef.current = null;
      if (isCurrent()) {
        activeRunRef.current = null;
        pendingInputRef.current = null;
        setPrompt(null);
        setReply("");
        setInputError(null);
        // An instant warm run would flash Running for a single frame. Hold the
        // busy indicator briefly so the feedback reads as deliberate; a stopped
        // run releases immediately so Stop stays responsive.
        const holdMs = settled ? Math.max(0, 320 - (Date.now() - dispatchedAt)) : 0;
        if (holdMs <= 0) setBusy(false);
        else window.setTimeout(() => { if (activeRunRef.current === null) setBusy(false); }, holdMs);
      }
    }
  }, [setBatchInput, user, loadDrive, setWorkspace]);

  useEffect(() => { runRef.current = run; }, [run]);
  useEffect(() => () => {
    outputBatchRef.current?.dispose();
    outputBatchRef.current = null;
    ++runGenerationRef.current;
    pendingInputRef.current = null;
    activeRunRef.current?.abort();
    activeRunRef.current = null;
  }, []);

  const answer = useCallback(() => {
    const request = pendingInputRef.current;
    const controller = activeRunRef.current;
    if (!request || request !== prompt || !controller) return;
    // Clear synchronously: a second Enter from the same rendered form is stale.
    pendingInputRef.current = null;
    let accepted = false;
    try { accepted = submitPythonInput(request, reply); } catch { /* Keep a usable prompt when submission fails. */ }
    if (!accepted) {
      if (activeRunRef.current === controller && pendingInputRef.current === null) {
        pendingInputRef.current = request;
        setInputError("This input could not be sent. Use a shorter, single-line answer, or stop and run again.");
      }
      return;
    }
    if (pendingInputRef.current === null) {
      setPrompt(null);
      setReply("");
      setInputError(null);
    }
  }, [prompt, reply]);

  // Execute Save to Drive
  const executeSave = useCallback(
    async (opts?: {
      overwrite?: boolean;
      customFilename?: string;
      targetFileId?: number;
      targetVersion?: number;
    }) => {
      if (!user) return;
      await saveQueue.enqueue(async ({ isCurrent }) => {
        // Read after any earlier save commits: queued saves need its returned
        // file ID/version and the newest draft, never a stale React closure.
        const identity = fileIdentity.current;
        const targetName = opts?.customFilename ?? identity.name;
        const savingCode = sourceRef.current;
        const targetId = opts?.targetFileId ?? (opts?.customFilename ? null : identity.id);
        setSaveStatus("saving");
        setSaveMessage(null);
        try {
          const res = await savePlaygroundFile({
            fileId: targetId,
            filename: targetName,
            code: savingCode,
            overwrite: opts?.overwrite,
            expectedVersion: targetId ? opts?.targetVersion ?? identity.version : undefined,
            folder: saveFolderRef.current ?? driveFolderRef.current,
          });
          if (res.ok) markDriveDirty(); // Even a stale editor response represents a real saved file.
          if (!isCurrent()) return;
          if (res.ok) {
            // The Files panel shows the saved program as it now is, with no reload request.
            const savedIn = saveFolderRef.current ?? driveFolderRef.current;
            if (driveLoadRef.current && isWithin(savedIn, driveFolderRef.current)) {
              setWorkspace(upsertSavedFile(workspaceRef.current, {
                path: joinFolder(relativeTo(savedIn, driveFolderRef.current), res.filename),
                data: new TextEncoder().encode(savingCode),
                driveId: res.fileId,
                driveVersion: res.version,
              }));
            }
            fileIdentity.current = { id: res.fileId, version: res.version, name: res.filename };
            setFileId(res.fileId);
            setSharedSource(false);
            setFilename(res.filename);
            setFilenameInput(res.filename);
            lastSavedCode.current = savingCode;
            lastSavedName.current = res.filename;
            setSaveStatus(sourceRef.current === savingCode ? "saved" : "unsaved");
            setSaveMessage("Saved to PyLabs Drive");
            setDuplicateModalOpen(false);
            setDuplicateInfo(null);
          } else if (res.duplicate) {
            setSaveStatus("unsaved");
            setDuplicateInfo({
              existingFileId: res.existingFileId!,
              existingVersion: res.existingVersion!,
              filename: res.filename!,
              suggestedName: res.suggestedName!,
            });
            setRenameInput("");
            setDuplicateModalOpen(true);
          } else {
            setSaveStatus("error");
            setSaveMessage(res.message);
          }
        } catch {
          // Usually the server stopped the request (Workers Free CPU limit) or
          // the network dropped it. The editor still holds the code.
          if (!isCurrent()) return;
          setSaveStatus("error");
          setSaveMessage("The server was busy and did not confirm this save. Your code is still here. Press Save again.");
        }
      });
    },
    [user, saveQueue, setWorkspace],
  );

  /** Saves for Share: the file as saved, or null when the save did not go through (WI-19). */
  const saveForShare = useCallback(
    async (customFilename?: string) => {
      const before = fileIdentity.current;
      await executeSave(customFilename ? { customFilename } : undefined);
      const after = fileIdentity.current;
      // A successful save replaces the identity; a duplicate name or an error leaves it.
      return after !== before && after.id !== null ? { id: after.id, name: after.name } : null;
    },
    [executeSave],
  );
  const shareFileState = useCallback(
    () => ({ id: fileIdentity.current.id, name: fileIdentity.current.name, dirty: sourceRef.current !== lastSavedCode.current }),
    [],
  );

  const executeSaveRef = useRef(executeSave);
  useEffect(() => {
    executeSaveRef.current = executeSave;
  }, [executeSave]);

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
    // Follow streaming output only while the learner is at the terminal bottom.
    // Scrolling up to inspect earlier output must not pull them back down.
    const terminal = terminalRef.current;
    if (terminal && followOutputRef.current) terminal.scrollTop = terminal.scrollHeight;
  }, [output]);

  useEffect(() => {
    // Focusing a prompt must not scroll the whole page away from the editor.
    if (prompt) {
      // Long transcripts can put the input below the terminal's fold. Scroll
      // this viewport only, keeping the page and editor in their current place.
      const terminal = terminalRef.current;
      followOutputRef.current = true;
      if (terminal) terminal.scrollTop = terminal.scrollHeight;
      promptRef.current?.focus({ preventScroll: true });
    }
  }, [prompt]);

  useEffect(() => {
    const releasePython = prewarmPython();
    let cancelled = false;
    loadCodeMirror()
      .then((CodeMirror) => {
        if (cancelled || !hostRef.current || editorRef.current) return;
        const editor = CodeMirror(hostRef.current, {
          value: sourceRef.current,
          mode: PYTHON_MODE,
          screenReaderLabel: "Python code editor. Press Escape to leave the editor.",
          theme: "PyLabs",
          lineNumbers: true,
          indentUnit: 4,
          tabSize: 4,
          matchBrackets: true,
          styleActiveLine: true,
          viewportMargin: 40,
          extraKeys: {
            Esc: () => document.querySelector<HTMLButtonElement>('[data-testid="button-run"]')?.focus(),
            "Ctrl-Enter": () => { void runRef.current(); },
            "Cmd-Enter": () => { void runRef.current(); },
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
        editor.getInputField().setAttribute("role", "textbox");
        editor.getInputField().setAttribute("aria-multiline", "true");
        editor.on("change", () => {
          // A changed program is no longer the one that failed.
          markErrorLine(editor, errorMarkRef, null);
          sourceRef.current = editor.getValue();
          setSource(sourceRef.current);
          if (!saveQueue.currentBusy) setSaveStatus(
            sourceRef.current === lastSavedCode.current && fileIdentity.current.name === lastSavedName.current ? "saved" : "unsaved",
          );
        });
        editor.on("cursorActivity", () => {
          const position = editor.getCursor?.();
          if (position) setCursor({ line: position.line + 1, ch: position.ch + 1 });
        });
        addIndentGuides(editor);
        editorRef.current = editor;
        setReady(true);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
      releasePython();
    };
  }, [saveQueue]);

  useEffect(() => {
    // Leaving browser fullscreen (Esc, the browser's own control) closes the
    // layout too, unless the learner switched to full view on purpose.
    const onChange = () => {
      if (!document.fullscreenElement && fullscreenRef.current) {
        fullscreenRef.current = false;
        setFullscreen(false);
        setExpanded(false);
      }
    };
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);

  const leaveBrowserFullscreen = useCallback(() => {
    fullscreenRef.current = false;
    setFullscreen(false);
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined);
  }, []);

  /** Fills the screen with the Fullscreen API; the overlay layout still works where it is refused. */
  const toggleFullscreen = useCallback(() => {
    if (fullscreenRef.current) {
      leaveBrowserFullscreen();
      setExpanded(false);
      return;
    }
    fullscreenRef.current = true;
    setFullscreen(true);
    setExpanded(true);
    void (async () => {
      try {
        await layoutRef.current?.requestFullscreen();
      } catch {
        /* not permitted here (a sandboxed frame, iPhone Safari): the overlay
           still fills the window and the button still offers Exit */
      }
    })();
  }, [leaveBrowserFullscreen]);

  /** Fills the browser window only: no Fullscreen API, so it works on every browser. */
  const toggleFullView = useCallback(() => {
    if (fullscreenRef.current) {
      leaveBrowserFullscreen();
      setExpanded(true);
      return;
    }
    setExpanded((prev) => !prev);
  }, [leaveBrowserFullscreen]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      // Escape closes full view and fullscreen
      if (event.key === "Escape" && expanded) {
        // A dialog, a menu or the code editor uses Escape first (the editor's
        // Escape moves focus out of it); the next Escape leaves full view.
        const target = event.target as HTMLElement | null;
        if (
          event.defaultPrevented ||
          target?.closest("[role='dialog'], [role='menu'], [role='listbox'], .CodeMirror, .cm-editor") ||
          document.querySelector("[role='dialog'][data-state='open']")
        ) {
          return;
        }
        setExpanded(false);
        leaveBrowserFullscreen();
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
  }, [expanded, leaveBrowserFullscreen, toggleFullscreen]);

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
    stopRun();
    setShowPreviousOutput(false);
    setStopped(false);
    setFailed(false);
    sourceRef.current = code;
    setSource(code);
    if (!saveQueue.currentBusy) setSaveStatus(code === lastSavedCode.current && fileIdentity.current.name === lastSavedName.current ? "saved" : "unsaved");
    editorRef.current?.setValue(code);
  };

  const invalidateDocument = () => {
    saveQueue.invalidate();
    fileLoadGeneration.current++;
    setDuplicateModalOpen(false);
    setDuplicateInfo(null);
    setEditingFilename(false);
  };

  const commitFilename = () => {
    let cleaned = filenameInput.trim() || "main.py";
    if (!cleaned.toLowerCase().endsWith(".py")) cleaned += ".py";
    setEditingFilename(false);
    setFilenameInput(cleaned);
    if (cleaned === fileIdentity.current.name) return;
    invalidateDocument();
    fileIdentity.current = { id: null, version: 1, name: cleaned };
    setFilename(cleaned);
    setFileId(null);
    setSaveStatus("unsaved");
    setSaveMessage(null);
  };

  const loadFileIntoEditor = (file: { id: number; name: string; code: string; version: number; readOnly: boolean; folder?: string }) => {
    invalidateDocument();
    saveFolderRef.current = null;
    setOpenError(null);
    if (!file.readOnly && (file.folder ?? "") !== driveFolderRef.current) {
      // Another folder: its files replace the Drive files of the old one.
      driveFolderRef.current = file.folder ?? "";
      setDriveFolder(driveFolderRef.current);
      driveLoadRef.current = null;
      setWorkspace(replaceDriveFiles(workspaceRef.current, []).workspace);
      setDrive({ status: "idle" });
      void loadDrive(driveFolderRef.current);
    } else if (!file.readOnly && !driveLoadRef.current) {
      void loadDrive(driveFolderRef.current);
    }
    fileIdentity.current = { id: file.readOnly ? null : file.id, version: file.version, name: file.name };
    setFileId(file.readOnly ? null : file.id);
    setSharedSource(file.readOnly);
    setFilename(file.name);
    setFilenameInput(file.name);
    lastSavedCode.current = file.code;
    lastSavedName.current = file.name;
    setSaveStatus("saved");
    setSaveMessage("Loaded from Drive");
    load(file.code);
    setOutput("");
    setDrawing(null); setCharts([]);
    setDriveModalOpen(false);
    setLoadingDriveFiles(false);
  };

  const startNewFile = () => {
    invalidateDocument();
    saveFolderRef.current = null;
    setOpenError(null);
    fileIdentity.current = { id: null, version: 1, name: "main.py" };
    setFileId(null);
    setSharedSource(false);
    setFilename("main.py");
    setFilenameInput("main.py");
    lastSavedCode.current = START;
    lastSavedName.current = "main.py";
    setSaveStatus("saved");
    setSaveMessage(null);
    load(START);
    setOutput("");
    setDrawing(null); setCharts([]);
    setDriveModalOpen(false);
    setLoadingDriveFiles(false);
  };

  const handleOpenDriveModal = async () => {
    const generation = ++fileLoadGeneration.current;
    setDriveModalOpen(true);
    setLoadingDriveFiles(true);
    try {
      const files = await listPlaygroundFiles();
      if (generation !== fileLoadGeneration.current) return;
      setDriveFiles(files);
    } catch {
      if (generation === fileLoadGeneration.current) setDriveFiles([]);
    } finally {
      if (generation === fileLoadGeneration.current) setLoadingDriveFiles(false);
    }
  };

  /** Opens a Python file from the Files panel; unsaved changes in the editor are confirmed first. */
  const requestOpenWorkspaceFile = (path: string) => {
    if (saveStatus === "unsaved" || saveStatus === "error") setPendingOpen(path);
    else openWorkspaceFile(path);
  };

  /**
   * Opens a program from the Files panel. Its text is already here (the Drive
   * load brought it), so opening sends no request: clicking through files can
   * never run into the Playground request limit.
   */
  const openWorkspaceFile = (path: string) => {
    setPendingOpen(null);
    const entry = workspaceRef.current.entries.find((item) => item.path === path);
    if (!entry) return;
    const name = path.slice(path.lastIndexOf("/") + 1);
    const code = new TextDecoder().decode(entry.data);
    invalidateDocument();
    setOpenError(null);
    // A new save goes to the folder the file sits in; a Drive file keeps its own place.
    saveFolderRef.current = normalizeFolder(joinFolder(driveFolderRef.current, parentFolder(path))) ?? driveFolderRef.current;
    fileIdentity.current = { id: entry.driveId ?? null, version: entry.driveVersion ?? 1, name };
    setFileId(entry.driveId ?? null);
    setSharedSource(false);
    setFilename(name);
    setFilenameInput(name);
    lastSavedCode.current = entry.unsaved ? "" : code;
    lastSavedName.current = name;
    load(code);
    setSaveStatus(entry.unsaved && user ? "unsaved" : "saved");
    setSaveMessage(entry.source === "drive" && !entry.unsaved ? "Opened from Drive" : null);
    setOutput("");
    setDrawing(null); setCharts([]);
  };

  const handleSelectDriveFile = async (targetFileId: number) => {
    const generation = ++fileLoadGeneration.current;
    setLoadingDriveFiles(true);
    try {
      const res = await loadPlaygroundFile(targetFileId);
      if (res.ok && generation === fileLoadGeneration.current) {
        loadFileIntoEditor({
          id: res.fileId,
          name: res.filename,
          code: res.code,
          version: res.version,
          readOnly: res.readOnly,
          folder: res.folder,
        });
      } else if (!res.ok && generation === fileLoadGeneration.current) {
        setOpenError(res.message);
      }
    } catch {
      if (generation === fileLoadGeneration.current) setOpenError("That file could not open. Check your connection and try again.");
    } finally {
      if (generation === fileLoadGeneration.current) setLoadingDriveFiles(false);
    }
  };

  return (
    <div
      ref={layoutRef}
      className={
        expanded
          // The whole window is the editor and the output: no band above them.
          ? "fixed inset-0 [&_section]:rounded-none z-(--layer-fullscreen) flex h-dvh w-screen flex-col overflow-hidden bg-background"
          : "space-y-2"
      }
      data-testid="playground-workspace"
    >
      {sharedSource && !expanded && <p role="status" className="rounded-md border border-border-subtle bg-muted px-3 py-2 text-sm">Shared file: you have read-only access to the original. Edits stay in this editor; Save creates your own copy.</p>}
      {expanded ? null : (
        <div className="flex flex-wrap items-center gap-2">
          <RuntimeChip stableWidth failed={failed && !busy} />
        </div>
      )}

      {/* -------------------------------------------------- split panes */}
      <div
        ref={rowRef}
        className={
          expanded
            ? "flex min-h-0 flex-1 flex-col lg:flex-row"
            : "playground-row flex flex-col lg:flex-row"
        }
        style={{ "--pane": `${split}%` } as React.CSSProperties}
      >
        {/* ---------------------------------------------------- editor */}
        <section
          className="playground-editor-pane flex min-h-0 min-w-0 flex-col overflow-hidden rounded-t-lg border border-border bg-popover max-lg:basis-auto lg:rounded-l-lg lg:rounded-tr-none lg:border-r-0"
          id="playground-code-pane"
          data-testid="pane-editor"
        >
          {/* Compact toolbar: every action but Run and Stop is an icon with a
              tooltip (owner 2026-12-20), so the row stays on one line. */}
          <div className="flex min-h-12 shrink-0 flex-wrap items-center gap-1.5 border-b border-border px-2 py-1.5 sm:px-3" data-testid="editor-toolbar">
            {/* Filename & Status, min-w-0 lets the truncate span absorb
                narrow panes so the toolbar never wraps on desktop widths. */}
            {/* Basis 8rem: the name truncates first; only a very narrow pane wraps the row. */}
            <div className="flex min-w-0 flex-[1_1_8rem] items-center gap-1.5">
              <IconTip label="Files your program can open">
              <Button
                type="button"
                size="sm"
                variant={filesOpen ? "outline" : "ghost"}
                className="relative shrink-0 gap-1.5 px-2 text-foreground"
                onClick={() => {
                  // Opening the panel signed in loads the Drive folder's files, once a visit.
                  if (!filesOpen && user && !driveLoadRef.current) void loadDrive(driveFolderRef.current);
                  setFilesOpen((open) => !open);
                  window.setTimeout(() => editorRef.current?.refresh(), 0);
                }}
                aria-pressed={filesOpen}
                data-testid="button-files"
              >
                <Files aria-hidden="true" className="size-4" />
                <span className="sr-only">Files</span>
                {workspace.entries.length ? (
                  <span className="rounded-sm bg-primary-subtle px-1 text-xs tabular-nums text-primary-text" aria-label={`${workspace.entries.length} files`}>
                    {workspace.entries.length}
                  </span>
                ) : null}
              </Button>
              </IconTip>
              <FileCode className="size-3.5 shrink-0 text-primary-text max-md:hidden" />
              {editingFilename ? (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    commitFilename();
                  }}
                  className="flex items-center gap-1"
                >
                  <Input
                    value={filenameInput}
                    onChange={(e) => setFilenameInput(e.target.value)}
                    onBlur={commitFilename}
                    autoFocus
                    className="h-8 w-36 px-1.5 py-0 text-base font-mono sm:h-6 sm:w-32 sm:text-xs"
                    data-testid="input-filename"
                  />
                </form>
              ) : user ? (
                <button
                  type="button"
                  onClick={() => {
                    setFilenameInput(filename);
                    setEditingFilename(true);
                  }}
                  className="tap group flex min-h-8 min-w-0 items-center gap-1 rounded-sm border border-input px-1.5 font-mono text-sm font-medium text-foreground transition-colors hover:bg-muted"
                  title="Click to rename file"
                  data-testid="button-filename"
                >
                  <span className="min-w-0 max-w-[5.5rem] truncate sm:max-w-[12.5rem]">
                    {filename}
                  </span>
                  <Pencil className="size-3 text-muted-foreground" aria-hidden="true" />
                </button>
              ) : (
                // Signed out the name cannot change, so it is a name and not a control.
                <span
                  className="flex min-h-8 max-w-[5.5rem] items-center truncate px-1.5 font-mono text-sm font-medium sm:max-w-[12.5rem]"
                  data-testid="button-filename"
                >
                  {filename}
                </span>
              )}

              {/* Save status: one small mark beside the name, its word for screen readers and on hover,
                  so it never pushes into the buttons beside it (owner, 2026-12-19). */}
              {user ? (
                <span
                  className={`inline-flex size-6 shrink-0 items-center justify-center rounded-full ${
                    saveStatus === "saving"
                      ? "text-warning-text"
                      : saveStatus === "saved"
                        ? "text-success-text"
                        : saveStatus === "error"
                          ? "text-danger-text"
                          : "text-warning-text"
                  }`}
                  title={saveMessage ?? (saveStatus === "saving" ? "Saving" : saveStatus === "saved" ? "Saved" : saveStatus === "error" ? "Not saved: an error" : "Unsaved changes")}
                  data-testid="badge-save-status"
                >
                  {saveStatus === "saving" ? (
                    <Spinner className="size-3.5" />
                  ) : saveStatus === "saved" ? (
                    <Check aria-hidden="true" className="size-4" />
                  ) : saveStatus === "error" ? (
                    <AlertCircle aria-hidden="true" className="size-4" />
                  ) : (
                    <span aria-hidden="true" className="size-2 rounded-full bg-warning" />
                  )}
                  <span className="sr-only">{saveStatus === "saving" ? "Saving" : saveStatus === "saved" ? "Saved" : saveStatus === "error" ? "Error" : "Unsaved"}</span>
                </span>
              ) : null}
            </div>

            {/* On a phone the file tools take a row of their own, under the name and Run,
                and say their names: a touch screen shows no tooltip (2026-12-21). */}
            <div className="flex shrink-0 flex-wrap items-center gap-1.5 max-sm:order-3 max-sm:w-full max-sm:border-t max-sm:border-border-subtle max-sm:pt-1.5" data-testid="editor-file-tools">
            {/* Open / Drive Modal Button (Signed-in only) */}
            {user ? (
              <IconTip label="Open saved files">
              <Button
                size="sm"
                variant="ghost"
                onClick={handleOpenDriveModal}
                aria-label="Open saved files from PyLabs Drive"
                className="px-2 text-foreground"
                data-testid="button-open-drive"
              >
                <FolderOpen aria-hidden="true" className="size-4" />
                <span className="sm:hidden">Open</span>
              </Button>
              </IconTip>
            ) : null}

            {/* Save Button (Adjacent to Reset, Clear, Run) */}
            {user ? (
              <IconTip label="Save (Ctrl+S)">
              <Button
                size="sm"
                variant={saveStatus === "unsaved" ? "primary" : "outline"}
                onClick={() => executeSave()}
                disabled={saveStatus === "saving"}
                aria-label="Save file to PyLabs Drive"
                className="px-2"
                data-testid="button-save-file"
              >
                {saveStatus === "saving" ? (
                  <Spinner className="size-4" />
                ) : (
                  <Save aria-hidden="true" className="size-4" />
                )}
                <span className="sm:hidden">Save</span>
              </Button>
              </IconTip>
            ) : (
              <IconTip label="Sign in to save your files">
              <ButtonLink
                href="/signin?next=/playground"
                size="sm"
                variant="outline"
                aria-label="Sign in to save your files"
                className="px-2"
                data-testid="link-signin-save"
              >
                <Save aria-hidden="true" className="size-4" />
                <span className="sm:hidden">Save</span>
              </ButtonLink>
              </IconTip>
            )}

            {/* Share: saves when needed, then the Files share dialog for this file. */}
            {user ? <PlaygroundShare fileState={shareFileState} save={saveForShare} disabled={saveStatus === "saving"} /> : null}

            <IconTip label="Reset to the starter code">
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                load(START);
                setOutput("");
                setDrawing(null); setCharts([]);
              }}
              aria-label="Reset to starter code"
              className="px-2 text-foreground"
              data-testid="button-reset"
            >
              <RotateCcw aria-hidden="true" className="size-4" />
              <span className="sm:hidden">Reset</span>
            </Button>
            </IconTip>
            <IconTip label="Clear the editor">
            <Button
              size="sm"
              variant="ghost"
              onClick={() => load("")}
              aria-label="Clear the editor"
              className="px-2 text-foreground"
              data-testid="button-clear"
            >
              <Trash2 aria-hidden="true" className="size-4" />
              <span className="sm:hidden">Clear</span>
            </Button>
            </IconTip>
            </div>
            <div className="ml-auto flex shrink-0 items-center gap-1.5 max-sm:order-2" role="group" aria-label="Program execution">
            <IconTip label="Step through: run once and watch each line, with its variables">
            <Button
              size="sm"
              variant="ghost"
              onClick={() => { setStepSource(sourceRef.current); setStepRun((count) => count + 1); }}
              disabled={busy || stepBusy}
              type="button"
              className="px-2 text-foreground"
              data-testid="button-step-through"
            >
              <Footprints aria-hidden="true" className="size-4" /> <span className="sr-only">Step through</span>
            </Button>
            </IconTip>
            <Button
              size="sm"
              onClick={run}
              disabled={busy || stepBusy}
              // Busy, it still says what is happening, so it keeps its contrast.
              className="w-24 disabled:opacity-100"
              type="button"
              data-testid="button-run"
            >
              {busy ? (
                <Spinner className="size-3.5" />
              ) : (
                <Play className="size-3.5" />
              )}
              {prompt ? "Waiting" : busy ? started ? "Running" : "Starting" : "Run"}
            </Button>
            <Button type="button" size="sm" variant="outline" onClick={stopRun} disabled={!busy}
              className="w-[4.5rem]"
              data-testid="button-stop"><Square aria-hidden="true" className="size-3.5" /> Stop</Button>
            </div>
          </div>

          {openError ? (
            <div role="alert" className="flex items-center gap-2 border-b border-danger-border bg-danger-subtle px-3 py-1.5 text-sm text-danger-text" data-testid="text-open-error">
              <AlertCircle className="size-3.5 shrink-0" aria-hidden="true" />
              <span className="min-w-0 flex-1">{openError}</span>
              <Button type="button" size="sm" variant="ghost" onClick={() => setOpenError(null)}>Dismiss</Button>
            </div>
          ) : null}
          {/* A failed save says why in words, not only in the badge's tooltip. */}
          {saveStatus === "error" && saveMessage ? (
            <div
              role="alert"
              className="flex items-center gap-2 border-b border-danger-border bg-danger-subtle px-3 py-1.5 text-sm text-danger-text"
              data-testid="text-save-error"
            >
              <AlertCircle className="size-3.5 shrink-0" aria-hidden="true" />
              <span className="min-w-0 flex-1">{saveMessage}</span>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => void executeSave()}
                data-testid="button-save-again"
              >
                Save again
              </Button>
            </div>
          ) : null}

          <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
            {filesOpen ? (
              <PlaygroundFiles
                workspace={workspace}
                signedIn={Boolean(user)}
                driveFolderLabel={driveFolder ? `My Drive / ${driveFolder.split("/").join(" / ")}` : "My Drive"}
                drive={drive}
                onAdd={(list, wholeFolder, into) => void addFromComputer(list, wholeFolder, into)}
                onNewFolder={(path) => {
                  const made = addFolder(workspaceRef.current, path);
                  setWorkspace(made.workspace);
                  setWorkspaceMessage(made.problem ?? `Folder ${path} made. Add files to it, or let your program write there.`);
                }}
                onRemove={(path) => setWorkspace(removeEntry(workspaceRef.current, path))}
                onSave={(path) => void saveWorkspaceFile(path)}
                onReloadDrive={() => {
                  driveLoadRef.current = null;
                  void loadDrive(driveFolderRef.current);
                }}
                onClose={() => {
                  setFilesOpen(false);
                  window.setTimeout(() => editorRef.current?.refresh(), 0);
                }}
                savingPath={savingPath}
                message={workspaceMessage}
                onOpen={(path) => requestOpenWorkspaceFile(path)}
                isOpen={(entry) => (fileId !== null ? entry.driveId === fileId : entry.driveId === undefined && entry.path.slice(entry.path.lastIndexOf("/") + 1) === filename)}
              />
            ) : null}
            <div className="relative min-h-0 min-w-0 flex-1">
              <div
                ref={hostRef}
                className="cm-fill absolute inset-0 overflow-hidden text-sm"
                style={
                  {
                    "--editor-font-size": `${editorFontSize}px`,
                  } as React.CSSProperties
                }
              />
              {!ready ? (
                <pre
                  className="absolute inset-0 m-0 overflow-hidden bg-code-ground p-4 font-mono text-foreground"
                  style={{ fontSize: `${editorFontSize}px` }}
                >
                  {source}
                </pre>
              ) : null}
            </div>
          </div>

          {/* Status bar: where the caret is, and the text size, out of the busy toolbar. */}
          {/* The same height and border as the Output pane's bottom row beside it, so the two line up;
              kept short so the code gets the room (owner 2026-12-20). */}
          <div className="flex h-9 shrink-0 items-center justify-between gap-3 border-t border-border px-4 text-xs text-muted-foreground" data-testid="editor-status-bar">
            <span className="tabular-nums" aria-live="off" data-testid="text-cursor-position">
              Line {cursor.line}, column {cursor.ch}
            </span>
            <div className="flex items-center gap-1.5" role="group" aria-label="Code text size">
              {/* The minus and plus are outlined buttons so they read as controls, not faint marks (owner 2026-12-20). */}
              <span className="max-sm:sr-only">Text size</span>
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="size-7 p-0 text-foreground"
                onClick={() => setEditorFontSize((current) => Math.max(MIN_EDITOR_FONT_SIZE, current - 1))}
                disabled={editorFontSize <= MIN_EDITOR_FONT_SIZE}
                aria-label="Smaller code text"
                title="Smaller code text"
                data-testid="button-font-decrease"
              >
                <Minus aria-hidden="true" className="size-4" />
              </Button>
              <button
                type="button"
                className="tap min-w-12 rounded-sm px-1 text-center font-semibold tabular-nums text-foreground hover:bg-muted"
                onClick={() => setEditorFontSize(DEFAULT_EDITOR_FONT_SIZE)}
                title="Back to the usual size"
                aria-live="polite"
                data-testid="text-editor-font-size"
              >
                {editorFontSize}px
              </button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="size-7 p-0 text-foreground"
                onClick={() => setEditorFontSize((current) => Math.min(MAX_EDITOR_FONT_SIZE, current + 1))}
                disabled={editorFontSize >= MAX_EDITOR_FONT_SIZE}
                aria-label="Bigger code text"
                title="Bigger code text"
                data-testid="button-font-increase"
              >
                <Plus aria-hidden="true" className="size-4" />
              </Button>
            </div>
          </div>
        </section>

        {/* --------------------------------------------------- divider */}
        <div
          role="separator"
          aria-orientation="vertical"
          aria-label="Resize code and output panes"
          aria-controls="playground-code-pane"
          aria-valuemin={20}
          aria-valuemax={80}
          aria-valuenow={Math.round(split)}
          aria-valuetext={`Code pane ${Math.round(split)} percent`}
          tabIndex={0}
          onPointerDown={onDividerDown}
          onPointerMove={onDividerMove}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
          onKeyDown={(event) => {
            if (["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) event.preventDefault();
            if (event.key === "ArrowLeft")
              setSplit((value) => Math.max(20, value - 3));
            if (event.key === "ArrowRight")
              setSplit((value) => Math.min(80, value + 3));
            if (event.key === "Home") setSplit(20);
            if (event.key === "End") setSplit(80);
          }}
          className="group hidden w-1.5 shrink-0 cursor-col-resize items-stretch bg-border transition-colors hover:bg-primary focus-visible:bg-primary focus-visible:outline-none lg:flex"
          title="Drag to resize"
          data-testid="divider"
        >
          <span className="pointer-events-none m-auto h-8 w-1 rounded-full bg-muted-foreground group-hover:bg-primary" />
        </div>

        {/* ---------------------------------------------------- output */}
        <section
          className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden rounded-b-lg border border-border bg-popover max-lg:border-t-0 lg:rounded-r-lg lg:rounded-bl-none lg:border-l-0"
          role="region"
          aria-label="Python execution output"
          data-testid="pane-output"
        >
          <div className="flex min-h-12 items-center justify-between gap-2 border-b border-border px-3 py-1.5 lg:h-12 lg:py-0">
            <span className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
              <TerminalSquare className="size-3.5" /> Output
            </span>
            <div className="ml-auto flex items-center gap-2">
              <span
                className="text-xs text-muted-foreground"
                data-testid="text-run-state"
                role={failed && !busy ? "alert" : "status"}
                aria-live={failed && !busy ? "assertive" : "polite"}
                aria-atomic="true"
              >
                {prompt
                  ? "Waiting for input"
                  : busy
                    ? started ? "Running…" : "Starting Python…"
                    : stopped
                      ? "Stopped"
                    : failed
                      ? "Finished with errors"
                      : output
                        ? "Finished"
                        : "Idle"}
              </span>
              <NavTooltip label={expanded && !fullscreen ? "Exit full view (Esc)" : "Full view: fill the browser window"} side="bottom">
                <Button
                  size="sm"
                  variant={expanded && !fullscreen ? "outline" : "ghost"}
                  className="size-8 p-0"
                  onClick={toggleFullView}
                  aria-label={expanded && !fullscreen ? "Exit full view" : "Full view"}
                  aria-pressed={expanded && !fullscreen}
                  data-testid="button-full-view"
                >
                  {expanded && !fullscreen ? <Shrink aria-hidden="true" className="size-4" /> : <Expand aria-hidden="true" className="size-4" />}
                </Button>
              </NavTooltip>
              <NavTooltip label={fullscreen ? "Exit fullscreen (Esc)" : "Fullscreen (F)"} side="bottom">
                <Button
                  size="sm"
                  variant={fullscreen ? "outline" : "ghost"}
                  className="size-8 p-0"
                  onClick={toggleFullscreen}
                  aria-label={fullscreen ? "Exit fullscreen" : "Fullscreen"}
                  aria-pressed={fullscreen}
                  data-testid="button-fullscreen"
                >
                  {fullscreen ? <Minimize2 aria-hidden="true" className="size-4" /> : <Maximize2 aria-hidden="true" className="size-4" />}
                </Button>
              </NavTooltip>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => {
                  setOutput("");
                  setDrawing(null); setCharts([]);
                  setFailed(false);
                  setHelp(null);
                  setStopped(false);
                  setPrompt(null);
                }}
                disabled={busy || (!output && !failed && !prompt)}
                className="h-7 px-2 text-xs text-muted-foreground hover:text-foreground gap-1 rounded-md"
                title="Clear output console"
                data-testid="button-clear-output"
              >
                <Trash2 className="size-3" />
                <span>Clear</span>
              </Button>
            </div>
          </div>

          {stepSource !== null ? (
            <>
              {source !== stepSource ? (
                <p role="status" className="m-0 shrink-0 border-b border-border px-4 py-1.5 text-xs text-warning-text" data-testid="text-step-stale">
                  The code changed after this step-through started. Press Step through again to follow the new code.
                </p>
              ) : null}
              <StepThrough key={stepRun} source={stepSource} onClose={() => setStepSource(null)} onBusyChange={setStepBusy} />
            </>
          ) : null}
          {/* The terminal stays mounted while stepping; it is only hidden. */}
          <div ref={terminalRef} className={`flex min-h-0 flex-1 flex-col overflow-y-auto [overflow-anchor:none] ${prompt ? "cursor-text" : ""} ${stepSource !== null ? "hidden" : ""}`} data-testid="terminal-scroll"
            onScroll={(event) => {
              const terminal = event.currentTarget;
              followOutputRef.current = terminal.scrollHeight - terminal.scrollTop - terminal.clientHeight <= 24;
            }}
            onClick={() => {
              // Like a real terminal: a click anywhere returns the caret to the
              // waiting input, unless the learner is selecting output to copy.
              if (prompt && !window.getSelection()?.toString()) promptRef.current?.focus({ preventScroll: true });
            }}>
            {showPreviousOutput && output ? (
              <div className="h-5 shrink-0 px-4 pt-1 text-xs text-muted-foreground" data-testid="previous-output-label">
                {busy ? "Previous run’s output, waiting for new output" : "Previous run’s output"}
              </div>
            ) : null}
            <pre
              className={`m-0 shrink-0 px-4 pt-2 pb-1 font-mono text-sm whitespace-pre-wrap ${failed ? "text-danger-text" : "text-foreground"}`}
              data-testid="text-output"
              tabIndex={0}
              aria-label="Python output"
            >
              <TerminalText
                text={
                  output
                    ? // While waiting, keep a trailing newline so the input starts on the line the program left the cursor on.
                      prompt ? output : output.replace(/\n+$/, "")
                    : prompt || busy
                      ? ""
                      : "Nothing yet. Press Run to execute your code."
                }
              />
              {prompt ? (
                // Typed straight after the program's prompt text, on the same line, as in a terminal.
                // The input sits in the <pre> for layout and belongs to the form below through form=.
                <input
                  id="playground-answer"
                  form="playground-answer-form"
                  ref={promptRef}
                  value={reply}
                  onChange={(event) => setReply(event.target.value)}
                  autoComplete="off"
                  autoCapitalize="off"
                  autoCorrect="off"
                  spellCheck={false}
                  enterKeyHint="enter"
                  maxLength={16384}
                  aria-describedby={`playground-input-description${inputError ? " playground-input-error" : ""}`}
                  aria-invalid={inputError ? true : undefined}
                  // Grows with the answer, one character cell at a time, like terminal text.
                  style={{ width: `${Math.min(reply.length + 1, 200)}ch` }}
                  className="m-0 inline max-w-full rounded-none border-0 bg-transparent p-0 align-baseline font-mono text-base text-primary-text caret-primary outline-none sm:text-sm"
                  data-terminal-input=""
                  data-testid="input-answer"
                />
              ) : null}
            </pre>
            {drawing && (!busy || showPreviousOutput) ? <TurtleCanvas drawing={drawing} /> : null}
            {!busy || showPreviousOutput ? <RunCharts images={charts} /> : null}
            {help && failed && !busy ? <ErrorHelpDetails help={help} className="px-4 pb-2" /> : null}

            {prompt ? (
              <form
                id="playground-answer-form"
                className="contents"
                data-testid="form-input-prompt"
                onSubmit={(event) => {
                  event.preventDefault();
                  answer();
                }}
              >
                <label htmlFor="playground-answer" className="sr-only">Your input</label>
                <span id="playground-input-description" className="sr-only" data-testid="text-input-prompt">{prompt.prompt || "Your program is asking for a value"}</span>
              </form>
            ) : null}
            <div className="min-h-12 shrink-0" aria-hidden="true" />
            {inputError && <p id="playground-input-error" role="alert" className="px-4 pb-3 text-xs text-danger-text">{inputError}</p>}
          </div>

          {batchInput !== null && stepSource === null ? (
            <div className="shrink-0 border-t border-border px-4 py-2">
              <label htmlFor="playground-stdin" className="text-sm font-semibold text-muted-foreground">
                Input for input() (one value per line)
              </label>
              <textarea
                id="playground-stdin"
                value={batchInput}
                onChange={(event) => setBatchInput(event.target.value)}
                disabled={busy}
                rows={2}
                maxLength={16384}
                className="mt-1 w-full rounded-md border border-input bg-popover p-2 font-mono text-code"
                placeholder="42"
                data-testid="input-playground-stdin"
              />
            </div>
          ) : null}

          <p className={`m-0 h-9 shrink-0 items-center border-t border-border px-4 text-xs text-muted-foreground ${stepSource !== null ? "hidden" : "flex"}`} data-testid="terminal-help">
            {prompt ? "Type a value and press Enter to continue. Stop cancels this run."
              : "Output appears here. Code edits apply to your next run."}
          </p>
        </section>
      </div>

      <ConfirmModal
        open={pendingOpen !== null}
        onOpenChange={(open) => { if (!open) setPendingOpen(null); }}
        title="Open another file?"
        description={pendingOpen ? <>Your changes to <span className="font-mono font-semibold text-foreground">{filename}</span> are not saved. Open <span className="font-mono font-semibold text-foreground">{pendingOpen}</span> anyway?</> : null}
        tone="warn"
        confirmText="Open without saving"
        cancelText="Keep editing"
        onConfirm={() => { if (pendingOpen) openWorkspaceFile(pendingOpen); }}
      />

      {/* ----------------------------------- Duplicate Resolution Dialog */}
      <Dialog
        open={duplicateModalOpen}
        onOpenChange={setDuplicateModalOpen}
      >
        <DialogContent className="sm:max-w-md bg-card text-card-foreground border border-border">
          <DialogHeader>
            <div className="flex items-center gap-2 text-warning-text">
              <AlertTriangle className="size-5 shrink-0" />
              <DialogTitle>File already exists</DialogTitle>
            </div>
            <DialogDescription className="text-xs sm:text-sm text-muted-foreground mt-1">
              A file named{" "}
              <strong className="text-foreground font-mono font-semibold">
                {duplicateInfo?.filename}
              </strong>{" "}
              already exists in your PyLabs Drive. Choose how to save this file:
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3 py-2">
            <div className="flex flex-col gap-2">
              <button
                type="button"
                className="w-full cursor-pointer rounded-md border border-primary-border bg-primary-subtle p-3 text-left transition-colors hover:border-primary"
                onClick={() =>
                  executeSave({
                    customFilename: duplicateInfo?.suggestedName,
                  })
                }
                data-testid="button-save-suggested"
              >
                <div className="flex items-center justify-between font-semibold text-sm text-primary-text">
                  <span className="flex items-center gap-2">
                    <Copy className="size-3.5 shrink-0" />
                    <span>Save as &ldquo;{duplicateInfo?.suggestedName}&rdquo;</span>
                  </span>
                  <span className="text-xs font-semibold text-primary-text">
                    Recommended
                  </span>
                </div>
                <p className="text-sm mt-1 pl-affix text-muted-foreground">
                  Keep the existing file and save your current code under an incremental name.
                </p>
              </button>

              <button
                type="button"
                className="w-full cursor-pointer rounded-md border border-warning-border bg-warning-subtle p-3 text-left transition-colors hover:border-warning"
                onClick={() =>
                  executeSave({
                    overwrite: true,
                    targetFileId: duplicateInfo?.existingFileId,
                    targetVersion: duplicateInfo?.existingVersion,
                  })
                }
                data-testid="button-overwrite-file"
              >
                <div className="flex items-center gap-2 font-semibold text-sm text-warning-text">
                  <RefreshCw className="size-3.5 shrink-0" />
                  <span>Overwrite &ldquo;{duplicateInfo?.filename}&rdquo;</span>
                </div>
                <p className="text-sm mt-1 pl-affix text-muted-foreground">
                  Replace the content of the existing file in your Drive.
                </p>
              </button>
            </div>

            <div className="pt-4 border-t border-border">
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
        <DialogContent className="sm:max-w-lg max-h-[85vh] flex flex-col bg-card text-card-foreground border border-border">
          <DialogHeader>
            <div className="flex items-center gap-2 text-primary-text font-semibold">
              <HardDrive className="size-5" />
              <DialogTitle>PyLabs Drive files</DialogTitle>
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
                <FilePlus2 aria-hidden="true" className="size-3.5" />
                <span>New blank file</span>
              </Button>
              <span className="text-xs text-muted-foreground">
                {driveFiles.length} file{driveFiles.length === 1 ? "" : "s"}
              </span>
            </div>

            {loadingDriveFiles ? (
              <div className="flex items-center justify-center py-group text-muted-foreground text-sm gap-2">
                <Spinner className="text-primary-text" />
                <span>Loading your files…</span>
              </div>
            ) : driveFiles.length === 0 ? (
              <div className="text-center py-group space-y-2">
                <FileCode
                  className="size-6 mx-auto text-muted-foreground opacity-50"
                />
                <p className="text-sm font-medium text-foreground">
                  No Python files yet
                </p>
                <p className="text-sm max-w-xs mx-auto text-muted-foreground">
                  Click the Save button in the playground to store your code in
                  PyLabs Drive.
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-border-subtle border-b border-border-subtle">
                {driveFiles.map((f) => {
                  const isCurrent = f.id === fileId;
                  return (
                    <li
                      key={f.id}
                      className={`flex items-center justify-between p-3 transition-colors ${
                        isCurrent
                          ? "bg-primary-subtle hover:bg-primary-subtle"
                          : "hover:bg-card"
                      }`}
                    >
                      <div className="min-w-0 flex-1 pr-3">
                        <div className="flex items-center gap-1.5">
                          <FileCode className="size-3.5 text-primary-text shrink-0" />
                          <span className="font-mono text-xs font-semibold text-foreground truncate">
                            {f.name}
                          </span>
                          {isCurrent ? (
                            <span className="text-xs bg-primary-subtle text-primary-text px-1.5 rounded-sm font-medium">
                              Current
                            </span>
                          ) : null}
                        </div>
                        <div className="mt-0.5 text-xs text-muted-foreground">
                          {formatByteSize(f.size)} ·{" "}
                          <ClientDate stamp={f.createdAt} />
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
