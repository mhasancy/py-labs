import { getCheatSheet } from "@/content";
import type { CheatSheet, CheatSheetRow } from "@/content/types";

/**
 * A cheat sheet row is named in an address as `cs:<moduleId>:<n>`, with n the
 * row's place on the sheet counted from 1 across every section. The
 * Playground looks the code up here, on the server, so a link never carries
 * code (it would be long, and a link could make the Playground show any text).
 */
const SNIPPET_ID = /^cs:([a-z0-9][a-z0-9-]{0,39}):([1-9]\d{0,2})$/;

export const cheatSheetSnippetId = (moduleId: string, n: number) => `cs:${moduleId}:${n}`;

/** Every row of a sheet in page order, each with its number. */
export function numberedRows(sheet: CheatSheet): { n: number; row: CheatSheetRow }[] {
  return sheet.sections.flatMap((section) => section.rows).map((row, index) => ({ n: index + 1, row }));
}

/** The code and a file name for a snippet id, or null for anything unknown or malformed. */
export function cheatSheetSnippet(value: unknown): { name: string; code: string } | null {
  if (typeof value !== "string") return null;
  const match = SNIPPET_ID.exec(value);
  if (!match) return null;
  const [, moduleId, digits] = match;
  const sheet = getCheatSheet(moduleId);
  if (!sheet) return null;
  const row = numberedRows(sheet)[Number(digits) - 1]?.row;
  if (!row) return null;
  return { name: `${moduleId}-${digits}.py`, code: row.code };
}
