"use client";

import { useState, useTransition } from "react";
import { Bookmark } from "lucide-react";
import { toggleSaved } from "@/app/actions/learn";
import { Button } from "@/components/ui";
import type { BookmarkKind } from "@/db/queries/learning";

type SaveButtonProps = {
  kind: BookmarkKind;
  targetId: string;
  initialSaved: boolean;
  label?: boolean;
  onSavedChange?: (saved: boolean) => void;
};

export function SaveButton({
  kind,
  targetId,
  initialSaved,
  label = false,
  onSavedChange,
}: SaveButtonProps) {
  const [saved, setSaved] = useState(initialSaved);
  const [isPending, startTransition] = useTransition();

  const toggle = () => {
    const wasSaved = saved;
    setSaved(!wasSaved);

    startTransition(async () => {
      const result = await toggleSaved(kind, targetId);
      if (!result.ok) {
        setSaved(wasSaved);
        return;
      }
      setSaved(result.data.saved);
      onSavedChange?.(result.data.saved);
    });
  };

  return (
    <div className="relative inline-flex items-center">
      <Button
        type="button"
        variant="outline"
        size={label ? "sm" : "icon"}
        onClick={toggle}
        disabled={isPending}
        aria-label={saved ? "Remove from saved items" : "Save this item"}
        aria-pressed={saved}
        data-testid="button-save"
      >
        <Bookmark size={16} fill={saved ? "currentColor" : "none"} />
        {label ? (saved ? "Remove" : "Save") : null}
      </Button>
    </div>
  );
}
