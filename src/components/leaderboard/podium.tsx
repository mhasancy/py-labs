import { Award, Crown, Medal } from "lucide-react";
import { Badge } from "@/components/ui";

export type PodiumRow = { userId: number; name: string; xp: number; isYou: boolean; detail: string };

const PLACES = [
  { label: "Champion", Icon: Crown },
  { label: "Runner-up", Icon: Medal },
  { label: "Third", Icon: Award },
] as const;
// On wide screens the champion stands in the middle: second, first, third.
const ORDER = ["md:order-2", "md:order-1", "md:order-3"] as const;

/** One podium place: the champion lit and raised, an open place shown as one to win. */
export function PlaceCard({
  row,
  place,
  openNote,
  className = "",
}: {
  row: PodiumRow | null;
  /** 0 champion, 1 runner-up, 2 third. */
  place: 0 | 1 | 2;
  openNote: string;
  className?: string;
}) {
  const { label, Icon } = PLACES[place];
  const first = place === 0;
  return (
    <article
      className={`rounded-lg border p-panel ${className} ${
        first ? "border-highlight-border bg-highlight-subtle md:py-block" : "border-border bg-card"
      } ${row?.isYou ? "ring-2 ring-primary" : ""}`}
    >
      <div className="flex items-center justify-between gap-3">
        <span
          className={`inline-flex items-center rounded-sm border bg-background px-2 py-0.5 text-sm font-medium ${
            first ? "border-highlight-border text-highlight-text" : "border-border text-muted-foreground"
          }`}
        >
          #{place + 1} {label}
        </span>
        <span
          className={`flex size-10 items-center justify-center rounded-md ${
            first ? "bg-highlight text-highlight-foreground" : "border border-border bg-background text-muted-foreground"
          }`}
          aria-hidden="true"
        >
          <Icon className="size-5" />
        </span>
      </div>
      {row ? (
        <>
          <p className={`mt-4 wrap-break-word ${first ? "text-title" : "text-item"}`}>
            {row.name}
            {row.isYou ? (
              <Badge tone="primary" className="ml-2">
                You
              </Badge>
            ) : null}
          </p>
          <p className="mt-1 text-sm text-muted-foreground">{row.detail}</p>
          <p className="mt-3 text-figure tabular-nums">
            {row.xp.toLocaleString()} <span className="text-sm text-primary-text">XP</span>
          </p>
        </>
      ) : (
        <>
          <p className="mt-4 text-item text-muted-foreground">Up for grabs</p>
          <p className="mt-1 text-sm text-muted-foreground">{openNote}</p>
        </>
      )}
    </article>
  );
}

/** The first three of a board as podium cards. Server rendered, no motion. */
export function Podium({ rows, label, openNote }: { rows: readonly PodiumRow[]; label: string; openNote: string }) {
  return (
    <section aria-label={label} className="grid items-end gap-3 md:grid-cols-3">
      {([0, 1, 2] as const).map((place) => (
        <PlaceCard
          key={rows[place]?.userId ?? `open-${place}`}
          row={rows[place] ?? null}
          place={place}
          openNote={openNote}
          className={ORDER[place]}
        />
      ))}
    </section>
  );
}
