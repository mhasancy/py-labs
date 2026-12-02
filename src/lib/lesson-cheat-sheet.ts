/**
 * A lesson's own cheat sheet, read from its Syntax block: one row per line,
 * the code on the left of a trailing `#` comment and the comment as its note.
 * A whole-line comment such as `# a comment: Python skips this line` splits
 * at its first colon. Public lesson text only; nothing secret goes in here.
 */
export type CheatRow = { code: string; note: string };

const FENCE = /^```[a-z]*\s*$/i;

/** Index of the `#` that starts a trailing comment, ignoring `#` inside quotes; -1 when none. */
function commentStart(line: string): number {
  let quote: string | null = null;
  for (let at = 0; at < line.length; at += 1) {
    const char = line[at];
    if (quote) {
      if (char === "\\") at += 1;
      else if (char === quote) quote = null;
    } else if (char === '"' || char === "'") quote = char;
    else if (char === "#") return at;
  }
  return -1;
}

export function lessonCheatRows(syntax: string | undefined): CheatRow[] {
  if (!syntax) return [];
  const rows: CheatRow[] = [];
  for (const raw of syntax.split("\n")) {
    const line = raw.trimEnd();
    if (!line.trim() || FENCE.test(line.trim())) continue;
    const hash = commentStart(line);
    if (hash < 0) {
      rows.push({ code: line.trim(), note: "" });
    } else if (line.slice(0, hash).trim() === "") {
      const comment = line.slice(hash).trim();
      const colon = comment.indexOf(": ");
      rows.push(colon > 0 ? { code: comment.slice(0, colon), note: comment.slice(colon + 2).trim() } : { code: comment, note: "" });
    } else {
      rows.push({ code: line.slice(0, hash).trim(), note: line.slice(hash + 1).trim() });
    }
  }
  return rows;
}
