import { clsx } from "clsx";
import type { ClassValue } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

/**
 * The app's own type and space steps (app/system.css). Without this list
 * tailwind-merge takes `text-title` for a colour and drops it as soon as a
 * real text colour follows in the same `cn()` call.
 */
const twMerge = extendTailwindMerge({
  extend: {
    theme: {
      text: ["code", "item", "figure", "lede", "subtitle", "title", "headline", "page", "display", "hero", "close", "md", "2xs", "3xs"],
      spacing: ["panel", "block", "group", "section", "band", "column", "affix", "gutter"],
    },
  },
});

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** Human-readable size. Safe for both server and client components. */
export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KiB`;
  if (bytes < 1024 * 1024 * 1024)
    return `${(bytes / (1024 * 1024)).toFixed(1)} MiB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GiB`;
}
