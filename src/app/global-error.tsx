"use client";

import { useEffect } from "react";
import { reportClientError } from "@/lib/client-error";
import { Button } from "@/components/ui";
export default function GlobalError({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  useEffect(() => { reportClientError("error_boundary", error.digest); }, [error]);
  return (
    <html lang="en">
      <body style={{ fontFamily: "system-ui, -apple-system, sans-serif", margin: 0, minHeight: "100dvh", display: "flex", alignItems: "center", justifyContent: "center", background: "#f8fafc", color: "#0f172a", padding: "1.5rem" }}>
        <main style={{ maxWidth: 520, width: "100%", padding: "2.5rem 2rem", background: "#ffffff", borderRadius: "1rem", border: "1px solid #e2e8f0", boxShadow: "0 10px 25px -8px rgba(15, 23, 42, 0.08)", textAlign: "center" }}>
          <title>Page error · PyLabs</title>
          <p style={{ color: "#e11d48", fontWeight: 600, fontSize: "0.875rem", textTransform: "uppercase", letterSpacing: "0.05em", margin: "0 0 0.5rem 0" }}>System error</p>
          <h1 style={{ fontSize: "1.75rem", fontWeight: 700, margin: "0 0 0.75rem 0" }}>PyLabs could not load this page.</h1>
          <p style={{ color: "#64748b", fontSize: "0.875rem", lineHeight: 1.6, margin: "0 0 1.5rem 0" }}>Check the latest state before retrying a change. If the problem continues, contact support.</p>
          <Button type="button" onClick={retry}>
            Try again
          </Button>
        </main>
      </body>
    </html>
  );
}
