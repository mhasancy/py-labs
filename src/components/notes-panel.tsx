"use client";

import { useEffect, useRef, useState, useTransition, type ReactNode } from "react";
import Link from "@/components/link";
import { getMyNote, updateNote } from "@/app/actions/learn";
import { markLearningDirty } from "@/lib/learning-refresh";
import { emitBadgeEarned } from "@/components/xp-toast";
import { Button } from "@/components/ui";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { NotesTrigger } from "@/components/dock-triggers";
import { useNoteScope, type NoteContext } from "@/components/note-scope";
import type { Opening } from "@/components/on-intent";

const GENERAL: NoteContext = { key: "general", label: "General" };

/**
 * Unsaved text, kept in memory while the tab lives. Keyed by learner too, so a
 * second account in the same tab never sees the first one's draft.
 */
const drafts = new Map<string, string>();

const switchLabel = (key: string) =>
  key === GENERAL.key ? "General" : key.startsWith("module:") ? "This module" : key.startsWith("course:") ? "This course" : "This lesson";

type NoteFormProps = {
  owner: number;
  noteKey: string;
  /** The saved text when the page already has it; otherwise it is fetched now. */
  initial?: string;
  onSaved?: (noteKey: string, body: string) => void;
  textarea: React.RefObject<HTMLTextAreaElement | null>;
};

function NoteForm({ owner, noteKey, initial, onSaved, textarea }: NoteFormProps) {
  const draft = `${owner}:${noteKey}`;
  // null until the saved text is known: nothing may overwrite a note that was never read.
  const [saved, setSaved] = useState<string | null>(initial ?? null);
  const [body, setBody] = useState(() => drafts.get(draft) ?? initial ?? "");
  const [notice, setNotice] = useState("");
  const [failed, setFailed] = useState("");
  const [pending, startTransition] = useTransition();
  const loaded = useRef(initial !== undefined);

  useEffect(() => {
    if (loaded.current) return;
    let live = true;
    const fail = (message: string) => {
      if (live) setFailed(message);
    };
    getMyNote(noteKey).then(
      (result) => {
        if (!live) return;
        if (!result.ok) return fail(result.message);
        loaded.current = true;
        setSaved(result.data ?? "");
        setBody(drafts.get(draft) ?? result.data ?? "");
      },
      () => fail("Your note could not be loaded. Close this and try again."),
    );
    return () => {
      live = false;
    };
  }, [noteKey, draft]);

  const dirty = saved !== null && body !== saved;

  function save() {
    if (!dirty || pending) return;
    const sent = body;
    setFailed("");
    setNotice("");
    startTransition(async () => {
      try {
        const result = await updateNote(noteKey, sent);
        if (!result.ok) {
          setFailed(result.message);
          return;
        }
        markLearningDirty();
        // Text typed while this save ran stays a draft.
        if (drafts.get(draft) === sent) drafts.delete(draft);
        setSaved(sent);
        setNotice(sent.trim() ? "Saved" : "Note deleted");
        emitBadgeEarned(result.data.newAchievements);
        onSaved?.(noteKey, sent.trim());
      } catch {
        setFailed("Your note could not be saved. It is still here; try again.");
      }
    });
  }

  const status = failed || (saved === null ? "Loading your note" : pending ? "Saving" : dirty ? "Not saved yet" : notice);

  return (
    <div className="grid gap-3">
      <textarea
        ref={textarea}
        value={body}
        readOnly={saved === null}
        onChange={(event) => {
          const next = event.target.value;
          setBody(next);
          if (next === saved) drafts.delete(draft);
          else drafts.set(draft, next);
        }}
        onKeyDown={(event) => {
          if (event.key !== "Enter" || !(event.ctrlKey || event.metaKey)) return;
          // The page behind may run code on the same keys.
          event.preventDefault();
          event.stopPropagation();
          save();
        }}
        rows={8}
        maxLength={8000}
        aria-label="Note"
        placeholder="Write a note…"
        className="min-h-36 w-full resize-y rounded-md border border-input bg-popover px-4 py-3 text-base outline-none placeholder:text-muted-foreground hover:border-muted-foreground focus:border-primary"
        data-testid="input-note"
      />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p role="status" className={failed ? "text-sm text-danger-text" : "text-sm text-muted-foreground"} data-testid="text-note-status">
          {status}
        </p>
        <div className="flex gap-2">
          <DialogClose asChild>
            <Button variant="ghost">Close</Button>
          </DialogClose>
          <Button onClick={save} disabled={!dirty || pending} data-testid="button-save-note">
            Save
          </Button>
        </div>
      </div>
    </div>
  );
}

type NoteDialogProps = {
  owner: number;
  /** The page's context first, General second where the page has one. */
  choices: NoteContext[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
  trigger?: ReactNode;
  initial?: string;
  onSaved?: (noteKey: string, body: string) => void;
  /** Where focus goes on close when there is no trigger. */
  returnFocus?: () => HTMLElement | null;
};

/** One note in a dialog: the dock and the Notes page write through this. */
export function NoteDialog({ owner, choices, open, onOpenChange, trigger, initial, onSaved, returnFocus }: NoteDialogProps) {
  const [picked, setPicked] = useState<string | null>(null);
  const textarea = useRef<HTMLTextAreaElement>(null);
  const active = choices.find((choice) => choice.key === picked) ?? choices[0];

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) setPicked(null);
        onOpenChange(next);
      }}
    >
      {trigger ? <DialogTrigger asChild>{trigger}</DialogTrigger> : null}
      <DialogContent
        data-testid="panel-notes"
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          textarea.current?.focus();
        }}
        onCloseAutoFocus={
          returnFocus
            ? (event) => {
                event.preventDefault();
                returnFocus()?.focus();
              }
            : undefined
        }
      >
        <DialogHeader>
          <DialogTitle>Note for: {active.label}</DialogTitle>
          <DialogDescription className="text-sm">
            Private to you.{" "}
            {trigger ? (
              <Link href="/notes" className="text-link font-medium" onClick={() => onOpenChange(false)}>
                All your notes
              </Link>
            ) : null}
          </DialogDescription>
        </DialogHeader>
        {choices.length > 1 ? (
          <div className="segmented w-fit" role="group" aria-label="Note for">
            {choices.map((choice) => (
              <button key={choice.key} type="button" aria-pressed={choice.key === active.key} onClick={() => setPicked(choice.key)}>
                {switchLabel(choice.key)}
              </button>
            ))}
          </div>
        ) : null}
        <NoteForm key={active.key} owner={owner} noteKey={active.key} initial={initial} onSaved={onSaved} textarea={textarea} />
      </DialogContent>
    </Dialog>
  );
}

/** The loaded dock control: the same trigger as before loading, with the dialog behind it. */
export function NotesPanel({ owner, defaultOpen = false }: { owner: number } & Opening) {
  const [open, setOpen] = useState(defaultOpen);
  const scope = useNoteScope();
  return (
    <div>
      <NoteDialog owner={owner} choices={scope ? [scope, GENERAL] : [GENERAL]} open={open} onOpenChange={setOpen} trigger={<NotesTrigger open={open} />} />
    </div>
  );
}
