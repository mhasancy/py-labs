import Link from "next/link";
import { ChevronRight } from "lucide-react";

export function Crumbs({
  items,
}: {
  items: { label: string; href?: string }[];
}) {
  return (
    <nav
      aria-label="Breadcrumb"
      className="mb-5 flex flex-wrap items-center gap-1 text-sm"
    >
      {items.map((item, index) => (
        <span
          key={`${item.label}-${index}`}
          className="flex items-center gap-1"
        >
          {index > 0 ? (
            <ChevronRight size={14} className="text-muted-fg" />
          ) : null}
          {item.href ? (
            <Link
              href={item.href}
              className="text-muted-fg hover:text-fg hover:underline"
            >
              {item.label}
            </Link>
          ) : (
            <span className="font-medium">{item.label}</span>
          )}
        </span>
      ))}
    </nav>
  );
}
