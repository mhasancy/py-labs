"use client";

import { useEffect } from "react";
import { reportClientError } from "@/lib/client-error";
import { Button } from "@/components/ui";
export default function GlobalError({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  useEffect(() => { reportClientError("error_boundary", error.digest); }, [error]);
  return (
    <html lang="en">
      <body style={{ fontFamily: "system-ui, sans-serif", margin: 0 }}>
        <main style={{ margin: "10vh auto", maxWidth: 560, padding: 24 }}>
          <title>Page error · PyLabs</title>
          <h1>PyLabs could not load this page.</h1>
          <p>Check the latest state before retrying a change. If the problem continues, contact support.</p>
          <Button type="button" onClick={retry}>
            Try again
          </Button>
        </main>
      </body>
    </html>
  );
}
