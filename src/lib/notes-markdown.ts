/**
 * Builds the Markdown file a learner downloads from /notes (WI-25). Pure, so
 * the route handler stays a thin authorization and header wrapper. The file is
 * Markdown, not HTML, so nothing is escaped, but control characters that can
 * corrupt a text editor or terminal are removed (tab and newline stay).
 */
export type ExportNote = { title: string; href?: string; body: string; updatedAt: number };

// C0 controls except tab (\t) and line feed (\n), DEL, and C1 controls.
const CONTROL = /[\u0000-\u0008\u000b-\u001f\u007f-\u009f]/g;

export function stripControl(text: string): string {
  return text.replace(/\r\n?/g, "\n").replace(CONTROL, "");
}

/** UTC date as YYYY-MM-DD, used in the file name and the title line. */
export function exportDate(now: number): string {
  return new Date(now).toISOString().slice(0, 10);
}

export function notesFileName(now: number): string {
  return `pylabs-notes-${exportDate(now)}.md`;
}

/** A heading keeps to one line: a title can never start a second heading. */
function headingText(title: string): string {
  return stripControl(title).replace(/\s+/g, " ").trim() || "Untitled";
}

export function notesToMarkdown(notes: ExportNote[], now: number, base: string): string {
  const root = base.replace(/\/+$/, "");
  const lines = [`# My PyLabs notes`, "", `Downloaded on ${exportDate(now)}. ${notes.length} ${notes.length === 1 ? "note" : "notes"}, the one you changed last on top.`, ""];
  for (const note of notes) {
    lines.push(`## ${headingText(note.title)}`, "");
    if (note.href) lines.push(`Page: <${root}${note.href}>`, "");
    lines.push(`Last changed ${exportDate(note.updatedAt)}.`, "", stripControl(note.body).trimEnd(), "");
  }
  return `${lines.join("\n").trimEnd()}\n`;
}
