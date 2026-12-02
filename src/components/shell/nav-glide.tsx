"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { usePathname } from "next/navigation";

/**
 * One pointer for the whole primary nav: it glides to the section under the
 * mouse or the keyboard and comes back to the current one. The links keep their
 * own pointers (`shell-link`) until this is live, so without JavaScript the
 * current section is still marked.
 */
export function NavGlide({ label, className, children }: { label: string; className?: string; children: ReactNode }) {
  const ref = useRef<HTMLElement>(null);
  const pathname = usePathname();

  useEffect(() => {
    const nav = ref.current;
    if (!nav) return;
    const go = (target: HTMLElement | null) => {
      if (!target) {
        nav.dataset.glide = "idle";
        return;
      }
      nav.style.setProperty("--glide-x", `${target.offsetLeft}px`);
      nav.dataset.glide = "on";
    };
    const home = () => go(nav.querySelector<HTMLElement>('[aria-current="page"], [data-active="true"]'));
    const follow = (event: Event) => {
      const target = (event.target as Element).closest<HTMLElement>(".shell-link");
      if (target) go(target);
    };
    const leave = (event: FocusEvent) => {
      if (!nav.contains(event.relatedTarget as Node | null)) home();
    };
    home();
    nav.addEventListener("pointerover", follow);
    nav.addEventListener("pointerleave", home);
    nav.addEventListener("focusin", follow);
    nav.addEventListener("focusout", leave);
    // The links change width with the font, so the resting place is measured again.
    const observer = new ResizeObserver(home);
    observer.observe(nav);
    return () => {
      nav.removeEventListener("pointerover", follow);
      nav.removeEventListener("pointerleave", home);
      nav.removeEventListener("focusin", follow);
      nav.removeEventListener("focusout", leave);
      observer.disconnect();
    };
  }, [pathname]);

  return (
    <nav ref={ref} aria-label={label} className={className} data-nav-glide>
      {children}
      <span className="nav-glide-pointer" aria-hidden="true" />
    </nav>
  );
}
