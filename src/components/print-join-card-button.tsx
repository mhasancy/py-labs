"use client";

import { Printer } from "lucide-react";
import { Button } from "@/components/ui";

/** Prints a teacher's class page, which in print is only its join card. */
export function PrintJoinCardButton() {
  return (
    <Button type="button" size="sm" variant="outline" onClick={() => window.print()} data-testid="button-print-join-card">
      <Printer aria-hidden="true" /> Print join card
    </Button>
  );
}
