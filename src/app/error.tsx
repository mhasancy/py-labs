"use client";

import { useEffect } from "react";

export default function ErrorPage({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="mx-auto max-w-xl py-12 text-center">
      <div className="card p-8">
        <p className="text-sm font-semibold text-bad">Something went wrong</p>
        <h1 className="mt-2 text-2xl font-bold">This page could not load.</h1>
        <p className="mt-3 text-sm text-muted-fg">
          Your data was not changed. Try the request again.
        </p>
        <button
          type="button"
          onClick={retry}
          className="mt-6 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-fg"
        >
          Try again
        </button>
        {error.digest ? (
          <p className="mt-4 text-xs text-muted-fg">Reference: {error.digest}</p>
        ) : null}
      </div>
    </div>
  );
}
