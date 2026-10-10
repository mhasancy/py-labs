"use client";

import { useState } from "react";
import Link from "next/link";
import { EmptyState } from "@/components/ui";
import { SaveButton } from "@/components/save-button";
import type { BookmarkKind } from "@/db/queries/learning";

type SavedItem = {
  id: number;
  kind: BookmarkKind;
  targetId: string;
  title: string;
  href: string;
};

type SavedGroup = {
  kind: BookmarkKind;
  label: string;
  items: SavedItem[];
};

type SavedListProps = {
  groups: SavedGroup[];
};

export function SavedList({ groups }: SavedListProps) {
  const [visibleGroups, setVisibleGroups] = useState(groups);

  const removeItem = (id: number) => {
    // The server action has already confirmed the removal before this list changes.
    setVisibleGroups((current) =>
      current.map((group) => ({
        ...group,
        items: group.items.filter((item) => item.id !== id),
      })),
    );
  };

  const hasItems = visibleGroups.some((group) => group.items.length > 0);
  if (!hasItems) {
    return (
      <EmptyState
        title="Nothing saved yet"
        body="Save lessons, reference entries, or cheat sheets to find them quickly here."
      />
    );
  }

  return (
    <div className="space-y-7">
      {visibleGroups.map((group) =>
        group.items.length ? (
          <section key={group.kind}>
            <h2 className="text-lg font-semibold">{group.label}</h2>
            <ul
              className="mt-3 grid gap-3 sm:grid-cols-2"
              role="list"
            >
              {group.items.map((item) => (
                <li
                  key={item.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-border bg-card p-3 sm:px-4 transition-colors hover:border-primary-border"
                >
                  <Link
                    href={item.href}
                    className="min-w-0 flex-1 truncate text-sm font-medium hover:text-primary-text hover:underline"
                    data-testid={`link-saved-${item.id}`}
                  >
                    {item.title}
                  </Link>
                  <SaveButton
                    kind={item.kind}
                    targetId={item.targetId}
                    initialSaved
                    label
                    onSavedChange={(saved) => {
                      if (!saved) removeItem(item.id);
                    }}
                  />
                </li>
              ))}
            </ul>
          </section>
        ) : null,
      )}
    </div>
  );
}
