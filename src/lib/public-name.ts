/**
 * The name other people see for a learner on public pages (leaderboards and
 * public code links): the first word of their display name and the initial of
 * the last word, as in "Amina R.". Usernames are never shown there, because a
 * username is enough to share a file with someone, and a full name is more
 * than a public page of school learners needs. Pure, safe in client code.
 */
export function publicName(name: string | null | undefined): string {
  const words = (name ?? "").normalize("NFC").trim().split(/\s+/u).filter(Boolean);
  if (!words.length) return "A learner";
  const first = [...words[0]].slice(0, 24).join("");
  if (words.length === 1) return first;
  const initial = [...words[words.length - 1]][0].toLocaleUpperCase("en");
  return `${first} ${initial}.`;
}
