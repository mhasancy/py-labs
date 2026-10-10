"use client";

import { useEffect } from "react";
import { reportClientError } from "@/lib/client-error";
import { Button } from "@/components/ui";
export default function GlobalError({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  useEffect(() => { reportClientError("error_boundary", error.digest); }, [error]);
  return (
    <html lang="en">
      <body style={{ fontFamily: "system-ui, -apple-system, sans-serif", margin: 0, minHeight: "100dvh", display: "flex", alignItems: "center", justifyContent: "center", background: "#eff1f5", color: "#4c4f69", padding: "1.5rem" }}>
        <main style={{ maxWidth: 520, width: "100%", padding: "2.5rem 2rem", background: "#eff1f5", borderRadius: "1rem", border: "1px solid #ccd0da", boxShadow: "0 10px 25px -8px rgba(76, 79, 105, 0.12)", textAlign: "center" }}>
          <title>Page error · PyLabs</title>
          <p style={{ color: "#d20f39", fontWeight: 600, fontSize: "0.875rem", textTransform: "uppercase", letterSpacing: "0.05em", margin: "0 0 0.5rem 0" }}>System Error</p>
          <h1 style={{ fontSize: "1.75rem", fontWeight: 700, margin: "0 0 0.75rem 0" }}>PyLabs could not load this page.</h1>
          <p style={{ color: "#6c6f85", fontSize: "0.875rem", lineHeight: 1.6, margin: "0 0 1.5rem 0" }}>Check the latest state before retrying a change. If the problem continues, contact support.</p>
          <Button type="button" onClick={retry}>
            Try again
          </Button>
        </main>
      </body>
    </html>
  );
}
