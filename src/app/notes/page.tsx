import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { PageHero } from "@/components/run-it";
import { NotesList } from "@/components/notes-list";
import { getLesson } from "@/content";
import { listNotes } from "@/db/queries/learning";
import { pathForLesson } from "@/lib/routes";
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
    href: pathForLesson(note.lessonId),
    title: getLesson(note.lessonId)?.title ?? note.lessonId,
    body: note.body,
    updatedAt: note.updatedAt,
  }));

  return (
    <div className="page-stack">
      <PageHero
        id="notes-title"
        title="Your notes"
        lede={
          <p data-testid="notes-count">
            {notes.length ? `${notes.length} ${notes.length === 1 ? "note" : "notes"}, the one you changed last on top. ` : ""}
            Write a note from any lesson page and it is saved to your ID.
          </p>
        }
      />
      <NotesList notes={notes} />
    </div>
  );
}
