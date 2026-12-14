/**
 * Search over the guide's feature list, so a person who types "flashcards" or
 * "share" finds the part of PyLabs, not only lessons. Client-safe and pure:
 * the caller passes the entries (from `guideEntries(guideLimits())`).
 */
import { entryText, type GuideAudience, type GuideEntry } from "@/lib/guide/entries";

export type FeatureHit = { id: string; title: string; href: string; what: string; who: GuideAudience };

const MIN_SCORE = 15;

export function featureSearch(query: string, entries: GuideEntry[], limit = 4): FeatureHit[] {
  const phrase = query.trim().toLowerCase();
  if (phrase.length < 2) return [];
  const scored: { entry: GuideEntry; score: number; order: number }[] = [];
  entries.forEach((entry, order) => {
    if (entry.who === "admin") return;
    let score = 0;
    // A title match outranks and replaces the "what" match, so two titles that both
    // hold the word tie and fall back to the guide's order.
    if (entry.title.toLowerCase().includes(phrase)) score += 40;
    else if (entry.what.toLowerCase().includes(phrase)) score += 15;
    if (entryText(entry).includes(phrase)) score += 5;
    if (score >= MIN_SCORE) scored.push({ entry, score, order });
  });
  scored.sort((a, b) => b.score - a.score || a.order - b.order);
  return scored.slice(0, limit).map(({ entry }) => ({
    id: entry.id,
    title: entry.title,
    href: entry.links[0]?.href ?? `/guide#f-${entry.id}`,
    what: entry.what,
    who: entry.who,
  }));
}
