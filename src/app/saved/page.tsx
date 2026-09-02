import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { PageHeader } from "@/components/ui";
import { SavedList } from "@/components/saved-list";
import { getCheatSheet, getLesson, getReferenceEntry } from "@/content";
import { listBookmarks } from "@/lib/queries";
import type { BookmarkKind } from "@/lib/queries";
import { currentUser, signInPath } from "@/lib/session";

type SavedItem = {
  id: number;
  kind: BookmarkKind;
  targetId: string;
  title: string;
  href: string;
};

const GROUPS: Array<{ kind: BookmarkKind; label: string }> = [
  { kind: "lesson", label: "Lessons" },
  { kind: "reference", label: "Reference" },
  { kind: "cheatsheet", label: "Cheat sheets" },
];

export const metadata: Metadata = {
  title: "Saved items",
  description: "Lessons and course references you have saved.",
};

export default async function SavedPage() {
  const user = await currentUser();
  if (!user) redirect(await signInPath("/saved"));

  const itemsByKind: Record<BookmarkKind, SavedItem[]> = {
    lesson: [],
    reference: [],
    cheatsheet: [],
  };

  for (const bookmark of await listBookmarks(user.id)) {
    if (bookmark.kind === "lesson") {
      const lesson = getLesson(bookmark.targetId);
      if (lesson) {
        itemsByKind.lesson.push({
          id: bookmark.id,
          kind: "lesson",
          targetId: bookmark.targetId,
          title: lesson.title,
          href: `/lesson/${lesson.id}`,
        });
      }
      continue;
    }

    if (bookmark.kind === "reference") {
      const found = getReferenceEntry(bookmark.targetId);
      if (found) {
        itemsByKind.reference.push({
          id: bookmark.id,
          kind: "reference",
          targetId: bookmark.targetId,
          title: found.entry.name,
          href: `/reference/${found.group.category}/${found.entry.id}`,
        });
      }
      continue;
    }

    const sheet = getCheatSheet(bookmark.targetId);
    if (sheet) {
      itemsByKind.cheatsheet.push({
        id: bookmark.id,
        kind: "cheatsheet",
        targetId: bookmark.targetId,
        title: sheet.title,
        href: `/cheatsheet/${sheet.moduleId}`,
      });
    }
  }

  const groups = GROUPS.map((group) => ({
    ...group,
    items: itemsByKind[group.kind],
  }));

  return (
    <div className="mx-auto max-w-3xl space-y-8">
      <PageHeader
        eyebrow="Library"
        title="Saved items"
        lead="Keep the lessons and references you want to return to within reach."
      />
      <SavedList groups={groups} />
    </div>
  );
}
