import { intervalLabel, MASTERED_BOX } from "@/lib/review";

/**
 * The seven review boxes, drawn as bars that grow with the wait (owner
 * 2026-12-20, feature visibility plan), for a guest who has no cards yet. The
 * waits come from src/lib/review.ts. A signed-in learner sees the same boxes
 * with their own card counts on the review page.
 */
export function ReviewLadder() {
  const boxes = Array.from({ length: MASTERED_BOX + 1 }, (_, box) => intervalLabel(box));
  return (
    <figure className="space-y-3" data-testid="review-ladder">
      <ol className="grid h-40 grid-cols-7 items-end gap-2" aria-label="Review boxes and how long each waits">
        {boxes.map((label, box) => (
          <li key={box} className="flex h-full flex-col gap-1 text-center">
            {/* The bar grows inside its own area, so the labels under it never squeeze the tallest bars to one height. */}
            <span className="flex flex-1 items-end" aria-hidden="true">
              <span
                className={box === MASTERED_BOX ? "block w-full rounded-xs bg-primary" : "block w-full rounded-xs bg-primary-subtle"}
                style={{ height: `${20 + (box / MASTERED_BOX) * 80}%` }}
              />
            </span>
            <span className="text-sm font-semibold">Box {box + 1}</span>
            <span className="text-xs tabular-nums text-muted-foreground">{label}</span>
          </li>
        ))}
      </ol>
      <figcaption className="text-base text-muted-foreground">
        Get a question right and it moves up one box, so it waits longer before it comes back. Get it wrong and it goes back to box 1.
      </figcaption>
    </figure>
  );
}
