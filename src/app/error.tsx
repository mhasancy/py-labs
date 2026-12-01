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
    <div className="page-center">
      <div className="max-w-3xl">
        <p className="font-mono text-code text-danger-text">Something went wrong</p>
        <h1 className="mt-4 text-page">This page could not load.</h1>
        <p className="mt-4 max-w-xl text-lede text-muted-foreground">
          The request could not finish. If you were saving something, check its latest state before you try again.
        </p>
        <Button type="button" size="lg" onClick={retry} className="mt-group">
          Try again
        </Button>
        {safeDigest(error.digest) ? (
          <p className="mt-block font-mono text-xs text-muted-foreground">Reference: {safeDigest(error.digest)}</p>
        ) : null}
      </div>
    </div>
  );
}
