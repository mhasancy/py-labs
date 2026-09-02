"use client";

import { Printer } from "lucide-react";
import { Button } from "@/components/ui";

export function PrintCertificateButton() {
  return (
    <Button
      type="button"
      onClick={() => window.print()}
      className="certificate-print-action"
      data-testid="button-print-certificate"
    >
      <Printer size={16} /> Print or save as PDF
    </Button>
  );
}
