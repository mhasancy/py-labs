import { GuideLink } from "@/components/guide-link";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Download } from "lucide-react";
import { PageHero } from "@/components/run-it";
import { Button } from "@/components/ui";
import { NotesList } from "@/components/notes-list";
import { listNotes } from "@/db/queries/learning";
import { describeNoteKey } from "@/lib/note-context";
import { listOwnClassNoteShares, listShareTargets } from "@/db/queries/classes";
import { currentUser, signInPath } from "@/lib/session";

export const metadata: Metadata = {
  title: "Notes",
  description: "Read and edit your notes.",
};

export default async function NotesPage() {
  const user = await currentUser();
  if (!user) redirect(await signInPath("/notes"));

  const [rows, classShares, classes] = await Promise.all([
    listNotes(user.id),
    listOwnClassNoteShares(user.id),
    listShareTargets(user.id),
  ]);
  const notes = rows.map((note) => {
    const { kind, label, href } = describeNoteKey(note.lessonId);
    const sharedWith = classShares.filter((share) => share.itemId === note.id).map((share) => share.classId);
    return { id: note.id, noteKey: note.lessonId, kind, href, title: label, body: note.body, updatedAt: note.updatedAt, sharedWith };
  });

  return (
    <div className="page-stack">
      <PageHero
        id="notes-title"
        title="Your notes"
        lede={
          <p data-testid="notes-count">
            {notes.length ? `${notes.length} ${notes.length === 1 ? "note" : "notes"}, the one you changed last on top. ` : ""}
            Press Notes on any page to write one; it is saved to your ID. Share a note with a class you teach or are in, and everyone in that class can read it.
          </p>
        }
        actions={
          notes.length ? (
            // A plain link: the file is a download, so it must not be prefetched or routed client-side.
            <Button asChild variant="outline">
              <a href="/notes/export" download data-testid="link-download-notes">
                <Download aria-hidden="true" />
                Download my notes
              </a>
            </Button>
          ) : null
        }
      >
        <GuideLink id="notes" label="How notes work" />
      </PageHero>
      <NotesList owner={user.id} notes={notes} classes={classes.map(({ id, name }) => ({ id, name }))} />
    </div>
  );
}
