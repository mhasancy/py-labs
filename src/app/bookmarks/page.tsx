import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Bookmark, Cloud } from "lucide-react";
import { PageHero, Window } from "@/components/run-it";
import { SavedList } from "@/components/saved-list";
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
    <div className="mx-auto max-w-6xl space-y-10" data-testid="bookmarks-page">
      <PageHero
        id="bookmarks-title"
        eyebrow="Personal Library"
        title="Bookmarks"
        lede="Quickly access lessons, reference entries, and cheat sheets you have saved to return to."
        panel={
          <Window
            label="saved items"
            tone="primary"
            status={
              <span className="flex items-center gap-1.5">
                <Cloud size={13} className="text-primary-text" aria-hidden="true" /> Persistent across devices
              </span>
            }
          >
            <p className="flex items-baseline gap-2 font-mono text-4xl font-medium tabular-nums text-foreground">
              {totalBookmarks}
              <span className="flex items-center gap-1.5 text-base text-primary-text">
                <Bookmark size={16} aria-hidden="true" /> saved item{totalBookmarks === 1 ? "" : "s"}
              </span>
            </p>
            <dl className="mt-4 grid grid-cols-3 gap-2 border-t border-border-subtle pt-3 text-xs">
              {groups.map((group) => (
                <div key={group.kind}>
                  <dt className="text-muted-foreground">{group.label}</dt>
                  <dd className="mt-0.5 font-mono text-base font-medium tabular-nums text-foreground">{group.items.length}</dd>
                </div>
              ))}
            </dl>
          </Window>
        }
      />
      <SavedList groups={groups} />
    </div>
  );
}
