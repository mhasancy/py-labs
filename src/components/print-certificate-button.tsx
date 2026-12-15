"use client";

import { Printer } from "lucide-react";
import { Button } from "@/components/ui";

export function PrintCertificateButton() {
  return (
    <Button
      type="button"
      onClick={() => window.print()}
      data-testid="button-print-certificate"
    >
      <Printer className="size-4" /> Print or save as PDF
    </Button>
  );
}
