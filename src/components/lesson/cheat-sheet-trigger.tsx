"use client";

import type { ComponentProps } from "react";
import { ScrollText } from "lucide-react";
import { Button } from "@/components/ui";

/** One trigger before and after the dialog loads, so the swap cannot be seen. */
export function CheatSheetTrigger({ label, ...props }: ComponentProps<typeof Button> & { label: string }) {
  return (
    <Button type="button" variant="outline" data-testid="button-lesson-cheat-sheet" {...props}>
      <ScrollText className="h-4 w-4" aria-hidden="true" /> {label}
    </Button>
  );
}
