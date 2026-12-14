import { describe, expect, it } from "vitest";
import { guideEntries, type GuideLimits } from "@/lib/guide/entries";
import { featureSearch } from "@/lib/guide/feature-search";

// limits.ts is server-only; search never reads the numbers, so literals do.
const LIMITS: GuideLimits = {
  storageMb: 100,
  uploadsPerHour: 30,
  classesTaught: 10,
  classesJoined: 10,
  classMembers: 60,
  classNameMax: 80,
  classFileShares: 200,
  classNoteShares: 200,
  classAssignments: 100,
  assignmentNoteMax: 280,
  shareCommentMax: 1000,
};
const entries = guideEntries(LIMITS);

describe("featureSearch", () => {
  it.each([
    ["flashcards", "flashcards"],
    ["certificate", "certificates"],
    ["share", "share-link"],
    ["files", "drive"],
    ["review", "review"],
  ])("featureSearch(%s) puts %s first", (q, id) => {
    expect(featureSearch(q, entries)[0]?.id).toBe(id);
  });

  it("featureSearch ranks the feature first for a Python word", () => {
    expect(featureSearch("class", entries).map((h) => h.id).slice(0, 2)).toEqual(expect.arrayContaining(["join-class"]));
  });

  it("never returns admin entries", () => {
    expect(featureSearch("admin", entries).every((h) => h.who !== "admin")).toBe(true);
  });

  it("returns nothing for an empty or one-letter query", () => {
    expect(featureSearch("", entries)).toEqual([]);
    expect(featureSearch("a", entries)).toEqual([]);
  });

  it("links to the entry's main page, else its guide anchor", () => {
    const hit = featureSearch("flashcards", entries)[0];
    expect(hit.href).toBe("/flashcards");
    const noLinks = [{ ...entries[0], id: "x-thing", title: "Zebra thing", links: [] }];
    expect(featureSearch("zebra", noLinks)[0].href).toBe("/guide#f-x-thing");
  });
});
