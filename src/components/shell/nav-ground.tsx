"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { useScrollFrame } from "@/components/flow/use-scroll-frame";

function sample() {
  const header = document.getElementById("navigation");
  if (!header) return;
  const box = document.querySelector("[data-top-field] .field")?.getBoundingClientRect();
  // A pinned hero stays in place while the next sheet covers it: a screen of scroll counts as past it.
  const off = !box || box.bottom < header.offsetHeight || window.scrollY > window.innerHeight * 0.9;
  if (off === (header.dataset.offField === "true")) return;
  return () => {
    if (off) header.dataset.offField = "true";
    else delete header.dataset.offField;
  };
}

/**
 * On a page that opens on a field (`data-top-field` on its root), the header
 * starts in the field's colours (flow.css). This marks the header once the
 * field has scrolled out from under it, so it returns to the page's colours.
 */
export function NavGround() {
  const pathname = usePathname();
  useScrollFrame(sample);
  useEffect(() => {
    // The new page's field is in the document only after it has painted.
    const frame = requestAnimationFrame(() => sample()?.());
    return () => cancelAnimationFrame(frame);
  }, [pathname]);
  return null;
}
