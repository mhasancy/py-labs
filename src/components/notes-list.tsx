"use client";

import { useMemo, useRef, useState, useTransition } from "react";
import Link from "@/components/link";
import { updateNote } from "@/app/actions/learn";
import { Button, ButtonLink, EmptyState, Input } from "@/components/ui";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { NoteDialog } from "@/components/notes-panel";
import { formatDateTime } from "@/lib/date";

export type NoteListItem = {
  id: number;
  noteKey: string;
  kind: "lesson" | "module" | "course" | "general" | "older";
  href?: string;
  title: string;
  body: string;
  updatedAt: number;
};

const KIND_LABEL = { lesson: "Lesson", module: "Module", course: "Course", general: "General", older: "Page removed" } as const;

export function NotesList({ owner, notes }: { owner: number; notes: NoteListItem[] }) {
  const [query, setQuery] = useState("");
  const [items, setItems] = useState(notes);
  const [source, setSource] = useState(notes);
  // A refreshed page replaces the local copy.
  if (source !== notes) {
    setSource(notes);
    setItems(notes);
  }
  const [editing, setEditing] = useState<NoteListItem | null>(null);
  const [removing, setRemoving] = useState<NoteListItem | null>(null);
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();
  const opener = useRef<HTMLElement | null>(null);
  const search = useRef<HTMLInputElement>(null);
  // The row's button may be gone after a delete: the search box stays.
  const returnFocus = () => (opener.current?.isConnected ? opener.current : search.current);

  const filtered = useMemo(() => {
    const term = query.trim().toLocaleLowerCase();
    if (!term) return items;
    return items.filter((note) => `${note.title} ${note.body}`.toLocaleLowerCase().includes(term));
  }, [items, query]);

  function saved(noteKey: string, body: string) {
    setItems((current) =>
      body
        ? current.map((note) => (note.noteKey === noteKey ? { ...note, body, updatedAt: Date.now() } : note))
        : current.filter((note) => note.noteKey !== noteKey),
    );
  }

  function remove(note: NoteListItem) {
    setError("");
    startTransition(async () => {
      try {
        const result = await updateNote(note.noteKey, "");
        if (!result.ok) {
          setError(result.message);
          return;
        }
        saved(note.noteKey, "");
        setRemoving(null);
      } catch {
        setError("The note could not be deleted. Try again.");
      }
    });
  }

  if (!items.length) {
    return (
      <EmptyState
        title="No notes yet"
        body="Press Notes on any page and write. What you save appears here."
        action={<ButtonLink href="/courses">Choose a lesson</ButtonLink>}
      />
    );
  }

  return (
    <div className="space-y-4">
      <label className="block max-w-md">
        <span className="sr-only">Search notes</span>
        <Input
          ref={search}
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search notes"
          data-testid="input-note-search"
        />
      </label>
      {filtered.length ? (
        <ul className="border-b border-border-subtle" role="list">
          {filtered.map((note) => (
            <li key={note.id} className="border-t border-border-subtle py-3 first:border-t-0">
              <div className="frame gap-y-1">
                <div className="lg:col-span-3">
                  <h2 className="text-item">{note.title}</h2>
                  <p className="text-sm text-muted-foreground">
                    {KIND_LABEL[note.kind]}, updated <time dateTime={new Date(note.updatedAt).toISOString()}>{formatDateTime(note.updatedAt)}</time>
                  </p>
                </div>
                <div className="grid gap-2 lg:col-span-9">
                  <p className="measure line-clamp-4 text-base whitespace-pre-wrap">{note.body}</p>
                  <div className="flex flex-wrap items-center gap-2">
                    {note.kind === "older" ? null : (
                      <Button
                        variant="outline"
                        size="sm"
                        aria-label={`Edit the note for ${note.title}`}
                        data-testid={`button-edit-note-${note.id}`}
                        onClick={(event) => {
                          opener.current = event.currentTarget;
                          setEditing(note);
                        }}
                      >
                        Edit
                      </Button>
                    )}
                    <Button
                      variant="ghost"
                      size="sm"
                      aria-label={`Delete the note for ${note.title}`}
                      data-testid={`button-delete-note-${note.id}`}
                      onClick={(event) => {
                        opener.current = event.currentTarget;
                        setError("");
                        setRemoving(note);
                      }}
                    >
                      Delete
                    </Button>
                    {note.href ? (
                      <Link href={note.href} className="text-link text-sm font-medium" data-testid={`link-note-${note.id}`}>
                        Open the {note.kind}
                      </Link>
                    ) : null}
                  </div>
                </div>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState title="No matching notes" body="Try a different word or clear your search." />
      )}

      {editing ? (
        <NoteDialog
          owner={owner}
          choices={[{ key: editing.noteKey, label: editing.title }]}
          initial={editing.body}
          open
          onOpenChange={(open) => {
            if (!open) setEditing(null);
          }}
          onSaved={saved}
          returnFocus={returnFocus}
        />
      ) : null}

      {removing ? (
        <Dialog
          open
          onOpenChange={(open) => {
            if (!open) setRemoving(null);
          }}
        >
          <DialogContent
            onCloseAutoFocus={(event) => {
              event.preventDefault();
              returnFocus()?.focus();
            }}
          >
            <DialogHeader>
              <DialogTitle>Delete this note?</DialogTitle>
              <DialogDescription>Your note for {removing.title} is removed for good.</DialogDescription>
            </DialogHeader>
            {error ? (
              <p role="alert" className="text-sm text-danger-text">
                {error}
              </p>
            ) : null}
            <DialogFooter>
              <DialogClose asChild>
                <Button variant="outline">Keep it</Button>
              </DialogClose>
              <Button variant="danger" disabled={pending} onClick={() => remove(removing)} data-testid="button-confirm-delete-note">
                Delete note
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      ) : null}
    </div>
  );
}
