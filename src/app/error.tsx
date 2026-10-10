"use client";

import { useEffect } from "react";
import { reportClientError } from "@/lib/client-error";
import { safeDigest } from "@/lib/error-reporting";
import { Button } from "@/components/ui";

export default function ErrorPage({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  useEffect(() => {
    reportClientError("error_boundary", error.digest);
  }, [error]);

  return (
    <div className="page-center pop-in">
      <div className="w-full max-w-xl p-7 sm:p-10 text-center glass-card border border-danger-border rounded-2xl shadow-xl">
        <p className="text-sm font-semibold uppercase tracking-wider text-danger-text">Something went wrong</p>
        <h1 className="mt-2 text-2xl sm:text-3xl font-bold text-foreground">This page could not load.</h1>
        <p className="mt-3 text-sm leading-relaxed text-muted-foreground mx-auto max-w-md">
          The request could not finish. Check the latest state before retrying a change.
        </p>
        <Button
          type="button"
          onClick={retry}
          className="mt-6 mx-auto"
        >
          Try again
        </Button>
        {safeDigest(error.digest) ? (
          <p className="mt-4 text-xs text-muted-foreground">Reference: {safeDigest(error.digest)}</p>
        ) : null}
      </div>
    </div>
  );
}
