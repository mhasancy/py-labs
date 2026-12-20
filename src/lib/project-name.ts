/**
 * A project lesson's name for lists: "Project: number guessing game" becomes
 * "Number guessing game", in sentence case like every other title (owner
 * 2026-12-20). The stored lesson title keeps its prefix.
 */
export function projectName(title: string): string {
  const name = title.replace(/^Project:\s*/, "");
  return name.charAt(0).toUpperCase() + name.slice(1);
}
