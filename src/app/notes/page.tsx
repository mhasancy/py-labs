import { GuideLink } from "@/components/guide-link";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Download } from "lucide-react";
import { PageHero } from "@/components/run-it";
import { Button, ButtonLink } from "@/components/ui";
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
  if (!user) {
    const signIn = await signInPath("/notes");
    // A stale cookie still goes to sign-in with its reason; a guest sees what notes are (gate G6).
    if (new URL(signIn, "http://pylabs.invalid").searchParams.has("reason")) redirect(signIn);
    return <GuestNotes signIn={signIn} />;
  }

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

/** A guest sees what notes do and how to start, not a silent redirect (gate G6). */
function GuestNotes({ signIn }: { signIn: string }) {
  return (
    <div className="page-stack">
      <PageHero
        id="notes-title"
        title="Your notes"
        lede="Write your own notes on any lesson, module or course, then read them all here, download them or share one with a class. Notes are saved to your ID, so sign in with a free ID to start."
      >
        <GuideLink id="notes" label="How notes work" />
      </PageHero>
      <div className="flex flex-wrap items-center gap-3">
        <ButtonLink href={signIn} size="lg">
          Sign in
        </ButtonLink>
        <ButtonLink href="/signup?next=%2Fnotes" size="lg" variant="outline">
          Create a free ID
        </ButtonLink>
      </div>
    </div>
  );
}
