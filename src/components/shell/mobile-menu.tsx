"use client";

/**
 * The one interactive piece of the site header: the mobile drawer built on a
 * native <details>. The header is a server component that survives client-side
 * navigation, so without this island the drawer would stay open after tapping
 * a link (soft navigation keeps the existing DOM, open attribute included).
 * It closes on any internal link or button activation, on route change, on a
 * press outside the drawer, and on Escape (focus inside returns to the toggle).
 */
import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";

export function MobileMenu({
  className,
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDetailsElement>(null);
  const pathname = usePathname();

  useEffect(() => {
    ref.current?.removeAttribute("open");
  }, [pathname]);

  useEffect(() => {
    const details = ref.current;
    if (!details) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!details.contains(event.target as Node)) {
        details.removeAttribute("open");
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || !details.open) return;
      // Focus inside the panel would be left on a hidden control; hand it
      // back to the toggle so the keyboard user stays where they opened it.
      const focusInside = details.contains(document.activeElement);
      details.removeAttribute("open");
      if (focusInside) details.querySelector("summary")?.focus();
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, []);

  return (
    <details
      ref={ref}
      className={className}
      onClickCapture={(event) => {
        if ((event.target as HTMLElement).closest("a, button")) {
          ref.current?.removeAttribute("open");
        }
      }}
    >
      {children}
    </details>
  );
}
