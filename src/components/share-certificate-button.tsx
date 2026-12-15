"use client";

import { useEffect, useState } from "react";
import { Share2 } from "lucide-react";
import { Button } from "@/components/ui";

/**
 * Opens the device's own share sheet with the certificate's verification
 * address (WI-24). Rendered only where the browser has the Web Share API,
 * mostly phones; elsewhere Copy link does the job.
 */
export function ShareCertificateButton({ path, courseName }: { path: string; courseName: string }) {
  const [supported, setSupported] = useState(false);
  useEffect(() => {
    setSupported(typeof navigator.share === "function");
  }, []);
  if (!supported) return null;

  const share = async () => {
    try {
      await navigator.share({
        title: `${courseName} certificate`,
        text: `My PyLabs certificate for ${courseName}`,
        url: new URL(path, window.location.origin).href,
      });
    } catch {
      // Closing the share sheet rejects; there is nothing to report.
    }
  };

  return (
    <Button type="button" variant="outline" onClick={share} data-testid="button-share-certificate">
      <Share2 aria-hidden="true" className="size-4" />
      Share
    </Button>
  );
}
