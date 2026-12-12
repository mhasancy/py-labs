"use client";

import { Printer } from "lucide-react";
import { Button } from "@/components/ui";

/** Opens the browser's print dialog, where "Save as PDF" is one of the printers. */
export function PrintPageButton({ testId }: { testId: string }) {
  return (
    <Button type="button" variant="outline" size="sm" onClick={() => window.print()} data-testid={testId}>
      <Printer aria-hidden="true" /> Print or save as PDF
    </Button>
  );
}
