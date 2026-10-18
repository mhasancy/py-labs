import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Bookmark, Cloud } from "lucide-react";
import { PageHeader } from "@/components/ui";
import { SavedList } from "@/components/saved-list";
import { PageVisitTracker } from "@/components/page-visit-tracker";
import { getCheatSheet, getLesson, getReferenceEntry } from "@/content";
import { listBookmarks } from "@/db/queries/learning";
import type { BookmarkKind } from "@/db/queries/learning";
import { currentUser, signInPath } from "@/lib/session";
import { lessonHref } from "@/lib/lesson-url";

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
  title: "Bookmarks",
  description: "Lessons, reference entries, and cheat sheets you have bookmarked.",
};

export default async function BookmarksPage() {
  const user = await currentUser();
  if (!user) redirect(await signInPath("/bookmarks"));

  const itemsByKind: Record<BookmarkKind, SavedItem[]> = {
    lesson: [],
    reference: [],
    cheatsheet: [],
  };

  const allBookmarks = await listBookmarks(user.id);

  for (const bookmark of allBookmarks) {
    if (bookmark.kind === "lesson") {
      const lesson = getLesson(bookmark.targetId);
      if (lesson) {
        itemsByKind.lesson.push({
          id: bookmark.id,
          kind: "lesson",
          targetId: bookmark.targetId,
          title: lesson.title,
          href: lessonHref(lesson.id),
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

  const totalBookmarks = allBookmarks.length;

  return (
    <div className="mx-auto max-w-5xl space-y-8" data-testid="bookmarks-page">
      <PageHeader
        eyebrow="Personal Library"
        title="Bookmarks"
        lead="Quickly access lessons, reference entries, and cheat sheets you have saved to return to."
      />
      <div className="flex items-center justify-between border-b border-border pb-3">
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Bookmark size={16} className="text-primary-text" />
          <span>
            <strong className="text-foreground">{totalBookmarks}</strong> saved item{totalBookmarks === 1 ? "" : "s"}
          </span>
        </div>
        <div className="flex items-center gap-1.5 rounded-full bg-primary-subtle px-2.5 py-0.5 text-xs font-medium text-primary-text">
          <Cloud size={12} />
          <span>Persistent across devices</span>
        </div>
      </div>
      <SavedList groups={groups} />
      <PageVisitTracker rewardKey="first_bookmarks_visit" />
    </div>
  );
}
