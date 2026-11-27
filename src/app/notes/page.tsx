import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { NotebookPen } from "lucide-react";
import { PageHero, Window } from "@/components/run-it";
import { NotesList } from "@/components/notes-list";
import { getLesson } from "@/content";
import { listNotes } from "@/db/queries/learning";
import { currentUser, signInPath } from "@/lib/session";

export const metadata: Metadata = {
  title: "Notes",
  description: "Review your lesson notes.",
};

export default async function NotesPage() {
  const user = await currentUser();
  if (!user) redirect(await signInPath("/notes"));

  const notes = (await listNotes(user.id)).map((note) => ({
    id: note.id,
    lessonId: note.lessonId,
    title: getLesson(note.lessonId)?.title ?? note.lessonId,
    body: note.body,
    updatedAt: note.updatedAt,
  }));

  return (
    <div className="mx-auto max-w-5xl space-y-10">
      <PageHero
        id="notes-title"
        eyebrow="Notebook"
        title="Your notes"
        lede="Every note you save while studying, in the order you last updated it."
        panel={
          <Window label="notebook" status={<NotebookPen size={14} className="text-primary-text" aria-hidden="true" />} testId="notes-count">
            <p className="font-mono text-4xl font-medium tabular-nums text-foreground">
              {notes.length} <span className="text-base text-primary-text">{notes.length === 1 ? "note" : "notes"}</span>
            </p>
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
              Write a note from any lesson page and it is saved to your ID.
            </p>
          </Window>
        }
      />
      <div className="mx-auto max-w-3xl">
        <NotesList notes={notes} />
      </div>
    </div>
  );
}
