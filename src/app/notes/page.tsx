import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { PageHero } from "@/components/run-it";
import { NotesList } from "@/components/notes-list";
import { listNotes } from "@/db/queries/learning";
import { describeNoteKey } from "@/lib/note-context";
import { currentUser, signInPath } from "@/lib/session";

export const metadata: Metadata = {
  title: "Notes",
  description: "Read and edit your notes.",
};

export default async function NotesPage() {
  const user = await currentUser();
  if (!user) redirect(await signInPath("/notes"));

  const notes = (await listNotes(user.id)).map((note) => {
    const { kind, label, href } = describeNoteKey(note.lessonId);
    return { id: note.id, noteKey: note.lessonId, kind, href, title: label, body: note.body, updatedAt: note.updatedAt };
  });

  return (
    <div className="page-stack">
      <PageHero
        id="notes-title"
        title="Your notes"
        lede={
          <p data-testid="notes-count">
            {notes.length ? `${notes.length} ${notes.length === 1 ? "note" : "notes"}, the one you changed last on top. ` : ""}
            Press Notes on any page to write one; it is saved to your ID.
          </p>
        }
      />
      <NotesList owner={user.id} notes={notes} />
    </div>
  );
}
