"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { EmptyState, Input } from "@/components/ui";

type NoteListItem = {
  id: number;
  lessonId: string;
  title: string;
  body: string;
  updatedAt: number;
};

type NotesListProps = {
  notes: NoteListItem[];
};

import { formatDateTime } from "@/lib/date";
import { lessonHref } from "@/lib/lesson-url";

const formatDate = (stamp: number) => formatDateTime(stamp);

export function NotesList({ notes }: NotesListProps) {
  const [query, setQuery] = useState("");
  const filteredNotes = useMemo(() => {
    const term = query.trim().toLocaleLowerCase();
    if (!term) return notes;
    return notes.filter((note) =>
      `${note.title} ${note.body}`.toLocaleLowerCase().includes(term),
    );
  }, [notes, query]);

  if (!notes.length) {
    return (
      <EmptyState
        title="No notes yet"
        body="Notes you add while studying will appear here."
      />
    );
  }

  return (
    <div className="space-y-5">
      <label className="block max-w-md">
        <span className="sr-only">Search notes</span>
        <Input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search notes"
          data-testid="input-note-search"
        />
      </label>
      {filteredNotes.length ? (
        <ul className="space-y-3" role="list">
          {filteredNotes.map((note) => (
            <li key={note.id}>
              <Link
                href={lessonHref(note.lessonId)}
                className="block rounded-xl border border-border bg-card p-4 shadow-[var(--shadow-card)] transition-colors hover:border-primary-border hover:bg-muted sm:p-5"
                data-testid={`link-note-${note.id}`}
              >
                <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                  <h2 className="font-semibold">{note.title}</h2>
                  <time
                    dateTime={new Date(note.updatedAt).toISOString()}
                    className="text-xs text-muted-foreground"
                  >
                    Updated {formatDate(note.updatedAt)}
                  </time>
                </div>
                <p className="mt-2 line-clamp-3 whitespace-pre-wrap text-sm leading-relaxed text-muted-foreground">
                  {note.body}
                </p>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState
          title="No matching notes"
          body="Try a different word or clear your search."
        />
      )}
    </div>
  );
}
