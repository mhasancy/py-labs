import Link from "@/components/link";

/**
 * A small "How this works" link under a feature page's heading. It opens the
 * feature's entry on /guide (`#f-<id>`), so every feature explains itself in
 * one place. The id must be a public entry in src/lib/guide/entries.ts;
 * tests/guide-link-ids.test.ts checks it.
 */
export function GuideLink({ id, label }: { id: string; label: string }) {
  return (
    <Link href={`/guide#f-${id}`} className="text-link text-sm">
      {label}
    </Link>
  );
}
