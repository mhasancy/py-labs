import { Compass } from "lucide-react";
import Link from "@/components/link";

/**
 * A "How this works" link under a feature page's heading. It opens the
 * feature's entry on /guide (`#f-<id>`), so every feature explains itself in
 * one place, and carries the Guide's own menu icon so a reader can tell where
 * it goes before pressing it. It takes the size of the text around it: 16px
 * in a page head, 14px inside a line of small print. A page head gives it room
 * (`head-more` in trace.css). The id must be a public entry in
 * src/lib/guide/entries.ts; tests/guide-link-ids.test.ts checks it.
 */
export function GuideLink({ id, label }: { id: string; label: string }) {
  return (
    <Link href={`/guide#f-${id}`} className="guide-link text-link inline-flex items-center gap-1.5">
      <Compass className="size-4 shrink-0" aria-hidden="true" />
      {label}
    </Link>
  );
}
