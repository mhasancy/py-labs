"use client";

import NextLink from "next/link";
import { useEffect, useRef, useState, type ComponentProps } from "react";

/** A mouse resting this long means the link; rows sliding under it while the page scrolls do not. */
const REST_MS = 70;

/**
 * The site's link. It prefetches when the reader reaches for it (the mouse
 * rests on it, a touch, keyboard focus), not when it merely scrolls into view:
 * every page is rendered on demand, so a prefetch costs the server a render and
 * database reads, and an index page with a hundred rows used to ask for a
 * hundred of them. Import this instead of "next/link" (docs/DESIGN_SYSTEM.md,
 * Speed).
 */
export default function Link({ prefetch, onMouseEnter, onMouseLeave, onTouchStart, onFocus, ...rest }: ComponentProps<typeof NextLink>) {
  const [reached, setReached] = useState(false);
  const timer = useRef(0);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  return (
    <NextLink
      {...rest}
      prefetch={prefetch ?? (reached ? null : false)}
      onMouseEnter={(event) => {
        window.clearTimeout(timer.current);
        timer.current = window.setTimeout(() => setReached(true), REST_MS);
        onMouseEnter?.(event);
      }}
      onMouseLeave={(event) => {
        window.clearTimeout(timer.current);
        onMouseLeave?.(event);
      }}
      onTouchStart={(event) => {
        setReached(true);
        onTouchStart?.(event);
      }}
      onFocus={(event) => {
        setReached(true);
        onFocus?.(event);
      }}
    />
  );
}
