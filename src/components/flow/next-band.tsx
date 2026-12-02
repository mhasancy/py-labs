"use client";

import Link from "@/components/link";
import { usePathname } from "next/navigation";
import { Pointer } from "@/components/run-it/section-head";
import { nextStop } from "@/lib/flow";
import { TypedText } from "./typed-text";

/**
 * The end of every page with a next stop names the page that follows it (src/lib/flow.ts),
 * so the way through the site is always one press long. The whole band is the
 * link and floods with the brand ground when it is pointed at or focused.
 */
export function NextBand() {
  const pathname = usePathname();
  const stop = nextStop(pathname);
  if (!stop) return null;
  return (
    <nav aria-label="Next page" className="next-band">
      <Link href={stop.href} data-testid="link-next-page">
        <span className="shell-container next-band-row">
          <span className="next-band-kicker">Next</span>
          <span className="next-band-label">
            <Pointer />
            <TypedText key={stop.label} text={stop.label} when="view" />
          </span>
          <span className="next-band-line">{stop.line}</span>
        </span>
      </Link>
    </nav>
  );
}
