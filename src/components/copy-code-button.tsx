"use client";

import { useRef, useState } from "react";
import { Check, Copy } from "lucide-react";
import { Button } from "@/components/ui";

/**
 * Copies `code` with the Clipboard API and shows "Copied" for a moment. Where
 * the clipboard is refused (an old browser, a page without permission) it
 * selects the code shown in the element `targetId` instead, so Ctrl+C works.
 */
export function CopyCodeButton({ code, targetId, label }: { code: string; targetId: string; label: string }) {
  const [state, setState] = useState<"idle" | "copied" | "selected">("idle");
  const timer = useRef<number | null>(null);

  const settle = (next: "copied" | "selected") => {
    setState(next);
    if (timer.current !== null) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setState("idle"), 1600);
  };

  const selectCode = () => {
    const target = document.getElementById(targetId);
    const selection = window.getSelection();
    if (!target || !selection) return;
    const range = document.createRange();
    range.selectNodeContents(target);
    selection.removeAllRanges();
    selection.addRange(range);
    settle("selected");
  };

  const copy = async () => {
    try {
      if (!navigator.clipboard) throw new Error("no clipboard");
      await navigator.clipboard.writeText(code);
      settle("copied");
    } catch {
      selectCode();
    }
  };

  return (
    <Button type="button" size="sm" variant="ghost" onClick={copy} aria-label={`Copy ${label}`} data-testid="button-copy-row">
      {state === "copied" ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
      <span aria-live="polite">{state === "copied" ? "Copied" : state === "selected" ? "Selected, press Ctrl+C" : "Copy"}</span>
    </Button>
  );
}
