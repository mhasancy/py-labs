import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { PageHeader } from "@/components/ui";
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
    <div className="mx-auto max-w-3xl space-y-8">
      <PageHeader
        eyebrow="Notebook"
        title="Your notes"
        lead="Every note you save while studying, in the order you last updated it."
      />
      <NotesList notes={notes} />
    </div>
  );
}
