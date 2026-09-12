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
    <div className="mx-auto max-w-xl py-12 text-center">
      <div className="card p-8">
        <p className="text-sm font-semibold text-bad">Something went wrong</p>
        <h1 className="mt-2 text-2xl font-bold">This page could not load.</h1>
        <p className="mt-3 text-sm text-muted-fg">
          The request could not finish. Check the latest state before retrying a change.
        </p>
        <Button
          type="button"
          onClick={retry}
          className="mt-6"
        >
          Try again
        </Button>
        {safeDigest(error.digest) ? (
          <p className="mt-4 text-xs text-muted-fg">Reference: {safeDigest(error.digest)}</p>
        ) : null}
      </div>
    </div>
  );
}
