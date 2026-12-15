"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Link2 } from "lucide-react";
import { Button } from "@/components/ui";

type State = "idle" | "copied" | "manual";

/**
 * Copies the full address of a certificate's public verification page, so a
 * learner can share it. When the browser blocks the clipboard, the address is
 * shown instead so it can be copied by hand.
 */
export function CopyCertificateLinkButton({ path }: { path: string }) {
  const [state, setState] = useState<State>("idle");
  const [url, setUrl] = useState("");
  const timer = useRef<number | undefined>(undefined);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  const copy = async () => {
    const full = new URL(path, window.location.origin).href;
    setUrl(full);
    try {
      await navigator.clipboard.writeText(full);
      setState("copied");
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setState("idle"), 2000);
    } catch {
      setState("manual");
    }
  };

  return (
    <>
      <Button type="button" variant="outline" onClick={copy} data-testid="button-copy-certificate-link">
        {state === "copied" ? <Check aria-hidden="true" className="size-4" /> : <Link2 aria-hidden="true" className="size-4" />}
        {state === "copied" ? "Link copied" : "Copy link"}
      </Button>
      <span role="status" className="sr-only">
        {state === "copied" ? "Link copied. Anyone with the link can check this certificate." : ""}
      </span>
      {state === "manual" ? (
        <p className="w-full text-sm text-muted-foreground" data-testid="text-certificate-link">
          Copy this link: <span className="font-mono break-all text-foreground">{url}</span>
        </p>
      ) : null}
    </>
  );
}
