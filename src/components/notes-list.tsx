"use client";

import { useMemo, useState } from "react";
import Link from "@/components/link";
import { ButtonLink, EmptyState, Input } from "@/components/ui";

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
        body="Open any lesson and write in the box under it. What you write appears here."
        action={<ButtonLink href="/courses">Choose a lesson</ButtonLink>}
      />
    );
  }

  return (
    <div className="space-y-4">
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
        <ul className="border-b border-border-subtle" role="list">
          {filteredNotes.map((note) => (
            <li key={note.id} className="border-t border-border-subtle first:border-t-0">
              <Link
                href={lessonHref(note.lessonId)}
                className="row-link block py-2.5 hover:bg-muted"
                data-testid={`link-note-${note.id}`}
              >
                {/* The room of the chevron is given back, so the columns stand on the page's lines. */}
                <div className="frame gap-y-1 lg:-mr-9">
                <div className="lg:col-span-3">
                  <h2 className="text-lg leading-snug font-bold tracking-tight">{note.title}</h2>
                  <time dateTime={new Date(note.updatedAt).toISOString()} className="text-sm text-muted-foreground">
                    Updated {formatDate(note.updatedAt)}
                  </time>
                </div>
                <p className="measure line-clamp-4 text-base leading-relaxed whitespace-pre-wrap lg:col-span-9">{note.body}</p>
                </div>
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
