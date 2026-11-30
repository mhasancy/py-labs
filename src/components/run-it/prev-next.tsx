import Link from "@/components/link";
import { Pointer } from "./section-head";

export type PrevNextLink = { href: string; kicker: string; title: string };

/** The foot of a page in a sequence: back on the page ground, forward on the brand field. */
export function PrevNext({ prev, next, label }: { prev: PrevNextLink; next: PrevNextLink; label: string }) {
  return (
    <nav className="grid border-y border-border sm:grid-cols-2" aria-label={label}>
      <Link href={prev.href} data-dir="back"
        className="row-link flex min-h-20 flex-col justify-center py-4 pr-6 hover:bg-muted">
        <span className="text-sm text-muted-foreground">{prev.kicker}</span>
        <span className="text-lg leading-snug font-bold tracking-tight">{prev.title}</span>
      </Link>
      <Link
        href={next.href}
        className="flex min-h-20 items-center justify-between gap-4 bg-primary px-4 py-4 text-primary-foreground hover:bg-foreground hover:text-background sm:pl-6"
      >
        <span className="min-w-0">
          <span className="block text-sm">{next.kicker}</span>
          <span className="block text-lg leading-snug font-bold tracking-tight">{next.title}</span>
        </span>
        <Pointer className="text-xl" />
      </Link>
    </nav>
  );
}
