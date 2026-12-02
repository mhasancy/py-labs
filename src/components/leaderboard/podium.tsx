import { Award, Crown, Medal } from "lucide-react";
import { Badge } from "@/components/ui";

export type PodiumRow = { userId: number; name: string; xp: number; isYou: boolean; detail: string };

const PLACES = [
  { label: "Champion", open: "champion", Icon: Crown },
  { label: "Runner-up", open: "runner-up", Icon: Medal },
  { label: "Third", open: "third place", Icon: Award },
] as const;
// On wide screens the champion stands in the middle: second, first, third.
const ORDER = ["md:order-2", "md:order-1", "md:order-3"] as const;

/**
 * A champion's colour family. Course boards use the highlight; All courses passes
 * each course's identity tone (1 primary, 2 highlight, 3 info, as `data-course-tone`).
 */
export type ChampionTone = "primary" | "highlight" | "info";
const TONES: Record<ChampionTone, { card: string; tag: string; tile: string }> = {
  primary: {
    card: "border-primary-border bg-primary-subtle",
    tag: "border-primary-border text-primary-text",
    tile: "bg-primary text-primary-foreground",
  },
  highlight: {
    card: "border-highlight-border bg-highlight-subtle",
    tag: "border-highlight-border text-highlight-text",
    tile: "bg-highlight text-highlight-foreground",
  },
  info: {
    card: "border-info-border bg-info-subtle",
    tag: "border-info-border text-info-text",
    tile: "bg-info text-info-foreground",
  },
};
/** Course identity tone by released-course position, matching `data-course-tone`. */
export const courseTone = (index: number): ChampionTone => (["primary", "highlight", "info"] as const)[index % 3];

/** One podium place: the champion lit and raised, an empty place said plainly with how to take it. */
export function PlaceCard({
  row,
  place,
  openNote,
  closed = false,
  tone = "highlight",
  className = "",
}: {
  row: PodiumRow | null;
  /** 0 champion, 1 runner-up, 2 third. */
  place: 0 | 1 | 2;
  openNote: string;
  /** A closed season: an empty place stays empty, so it is not "yet". */
  closed?: boolean;
  /** The champion's colour; other places stay neutral. */
  tone?: ChampionTone;
  className?: string;
}) {
  const { label, open, Icon } = PLACES[place];
  const first = place === 0;
  const colour = TONES[tone];
  return (
    <article
      className={`rounded-lg border p-panel ${className} ${first ? `${colour.card} md:py-block` : "border-border bg-card"} ${
        row?.isYou ? "ring-2 ring-primary" : ""
      }`}
    >
      <div className="flex items-center justify-between gap-3">
        <span
          className={`inline-flex items-center rounded-sm border bg-background px-2 py-0.5 text-sm font-medium ${
            first ? colour.tag : "border-border text-muted-foreground"
          }`}
        >
          #{place + 1} {label}
        </span>
        <span
          className={`flex size-10 items-center justify-center rounded-md ${
            first ? colour.tile : "border border-border bg-background text-muted-foreground"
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
          <p className="mt-4 text-item text-muted-foreground">{closed ? `No ${open}` : `No ${open} yet`}</p>
          <p className="mt-1 text-sm text-muted-foreground">{openNote}</p>
        </>
      )}
    </article>
  );
}

/** The first three of a board as podium cards. Server rendered, no motion. */
export function Podium({ rows, label, openNote, closed = false }: { rows: readonly PodiumRow[]; label: string; openNote: string; closed?: boolean }) {
  return (
    <section aria-label={label} className="grid items-end gap-3 md:grid-cols-3">
      {([0, 1, 2] as const).map((place) => (
        <PlaceCard
          key={rows[place]?.userId ?? `open-${place}`}
          row={rows[place] ?? null}
          place={place}
          openNote={openNote}
          closed={closed}
          className={ORDER[place]}
        />
      ))}
    </section>
  );
}
