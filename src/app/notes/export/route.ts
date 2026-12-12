import { NextResponse } from "next/server";
import { listNotes } from "@/db/queries/learning";
import { describeNoteKey } from "@/lib/note-context";
import { enforceRateLimit } from "@/lib/rate-limit";
import { notesFileName, notesToMarkdown } from "@/lib/notes-markdown";
import { FALLBACK_APP_URL } from "@/lib/seo";
import { currentUser } from "@/lib/session";

const PRIVATE = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };

/**
 * Downloads every note of the signed-in learner as one Markdown file (WI-25).
 * Reads on primary through listNotes, like the notes page, and only ever the
 * caller's own rows.
 */
export async function GET() {
  const user = await currentUser();
  if (!user) return new NextResponse("Sign in to download your notes.", { status: 401, headers: PRIVATE });
  if (!await enforceRateLimit("notesExport", String(user.id))) {
    return new NextResponse("Too many downloads. Please try again later.", { status: 429, headers: PRIVATE });
  }
  const now = Date.now();
  const notes = (await listNotes(user.id)).map((note) => {
    const { label, href } = describeNoteKey(note.lessonId);
    return { title: label, href, body: note.body, updatedAt: note.updatedAt };
  });
  const body = notesToMarkdown(notes, now, process.env.NEXT_PUBLIC_APP_URL || FALLBACK_APP_URL);
  return new NextResponse(body, {
    status: 200,
    headers: {
      ...PRIVATE,
      "Content-Type": "text/markdown; charset=utf-8",
      "Content-Disposition": `attachment; filename="${notesFileName(now)}"`,
    },
  });
}
