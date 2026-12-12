"use client";

/**
 * The four sections at the foot of a phone screen, always in reach, as on
 * Sololearn and Duolingo (owner's yes, 2026-12-12). Phones only: from `md`
 * the header carries them. The same items as the header (nav-items.ts), so a
 * section is named in one place. It steps aside while a field or editor has
 * focus, so it never sits on the on-screen keyboard, and on admin pages.
 */
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import Link from "@/components/link";
import { NavIcon } from "./nav-icon";
import { PRIMARY_NAV, isNavActive } from "./nav-items";

const TYPING = 'input:not([type="checkbox"]):not([type="radio"]):not([type="button"]):not([type="submit"]), textarea, select, [contenteditable="true"], .cm-editor, .CodeMirror';

export function BottomTabs() {
  const pathname = usePathname();
  const [typing, setTyping] = useState(false);

  useEffect(() => {
    const sync = () => {
      const active = document.activeElement;
      setTyping(Boolean(active && active !== document.body && active.closest(TYPING)));
    };
    // Focus moves after focusout fires, so read it once the move is done.
    const later = () => window.setTimeout(sync, 0);
    document.addEventListener("focusin", sync);
    document.addEventListener("focusout", later);
    return () => {
      document.removeEventListener("focusin", sync);
      document.removeEventListener("focusout", later);
    };
  }, []);

  if (pathname?.startsWith("/admin")) return null;

  return (
    <>
    <div className="bottom-tabs-space" aria-hidden="true" />
    <nav aria-label="Sections" className="bottom-tabs" data-typing={typing ? "" : undefined} data-testid="bottom-tabs">
      <ul>
        {PRIMARY_NAV.map((item) => {
          const current = isNavActive(pathname, item);
          return (
            <li key={item.href}>
              <Link href={item.href} aria-current={current ? "page" : undefined} className="bottom-tab" data-testid={`bottom-${item.testId}`}>
                <NavIcon name={item.icon} size={20} />
                <span>{item.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
    </>
  );
}
