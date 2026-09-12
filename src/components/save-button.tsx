"use client";

import { useState, useTransition } from "react";
import { Bookmark, Sparkles } from "lucide-react";
import { toggleSaved } from "@/app/actions/learn";
import { Button } from "@/components/ui";
import { emitXpToast } from "@/components/xp-toast";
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
  const [xpNotice, setXpNotice] = useState<number | null>(null);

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
      if (result.data.xpAwarded && result.data.xpAwarded > 0) {
        setXpNotice(result.data.xpAwarded);
        emitXpToast(result.data.xpAwarded, "First bookmark saved");
        window.setTimeout(() => setXpNotice(null), 3000);
      }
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
      {xpNotice ? (
        <span
          className="absolute -top-7 left-1/2 -translate-x-1/2 flex items-center gap-1 rounded-full bg-primary px-2 py-0.5 text-[11px] font-bold text-primary-foreground shadow-md animate-in fade-in zoom-in-95 duration-200"
          role="status"
        >
          <Sparkles size={11} />
          +{xpNotice} XP
        </span>
      ) : null}
    </div>
  );
}
