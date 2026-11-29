import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ReviewSession } from "@/components/review-session";
import { ButtonLink, EmptyState } from "@/components/ui";
import { PageHero, Pointer, SectionHead, StatStrip } from "@/components/run-it";
import { dueAssessmentReviews } from "@/lib/assessment";
import { reviewStats } from "@/db/queries/learning";
import { formatDateTime } from "@/lib/date";
import { intervalLabel, MASTERED_BOX } from "@/lib/review";
import { requireUser, signInPath } from "@/lib/session";

export const metadata: Metadata = {
  title: "Spaced Memory Review",
  description:
    "Revisit missed questions with a simple spaced-repetition schedule.",
};

const formatDue = (stamp: number | null) => formatDateTime(stamp, "-");

export default async function ReviewPage() {
  let user;
  try {
    user = await requireUser();
  } catch (error) {
    if (error instanceof Error && error.message === "UNAUTHENTICATED") {
      redirect(await signInPath("/review"));
    }
    throw error;
  }

  const [stats, cards] = await Promise.all([reviewStats(user.id), dueAssessmentReviews(user.id)]);
  const boxes = Array.from({ length: MASTERED_BOX + 1 }, (_, box) => intervalLabel(box));
  const nextCardCopy = stats.nextDueAt
    ? `Your next card returns ${formatDue(stats.nextDueAt)}.`
    // queueMissedQuestions makes a new card due immediately, so telling people
    // to come back later sent them away from a card already waiting.
    : "Miss a question in a lesson quiz and it appears here straight away, ready to answer.";

  return (
    <div className="space-y-12">
      <div className="space-y-6">
        <PageHero
          id="review-title"
          size="compact"
          title="Spaced Memory Review"
          lede="Questions you missed in a quiz or an exam come back here, just before you would forget them."
          panel={
            <div className="flex items-baseline gap-4 lg:justify-end" data-testid="review-due-panel">
              <p className="text-headline tabular-nums">{stats.due}</p>
              <p className="max-w-60 text-base text-muted-foreground">
                {stats.due === 1 ? "card" : "cards"} due now. {cards.length ? "Each one takes a few seconds." : nextCardCopy}
              </p>
            </div>
          }
        />
        {cards.length ? (
          <section id="review-session" aria-label="Review session" className="mx-auto w-full max-w-4xl scroll-mt-20">
            <ReviewSession cards={cards} />
          </section>
        ) : (
          <EmptyState
            title="Nothing is due right now"
            body={nextCardCopy}
            action={
              <ButtonLink href="/quizzes">
                <Pointer /> Browse quizzes
              </ButtonLink>
            }
          />
        )}
      </div>

      <StatStrip
        label="Review statistics"
        stats={[
          { label: "Due now", value: stats.due, hint: "Ready for recall" },
          { label: "Tracked cards", value: stats.total, hint: "Missed quiz questions" },
          { label: "Mastered", value: stats.mastered, hint: "At the longest interval" },
          { label: "Next card", value: <span className="text-base">{formatDue(stats.nextDueAt)}</span>, hint: "Your next scheduled review" },
        ]}
      />

      <section aria-labelledby="review-schedule" className="grid gap-x-16 gap-y-6 lg:grid-cols-12">
        <div className="lg:col-span-5">
          <SectionHead
            id="review-schedule"
            title="How the schedule works"
            lede={`A missed question starts again at ${intervalLabel(0)}. Each correct recall moves it one box on, so the wait grows. A wrong answer returns it to the first box.`}
          />
          <p className="mt-4 max-w-2xl text-base leading-relaxed text-muted-foreground">
            The schedule follows evidence that spreading practice supports lasting retention. Read{" "}
            <a className="font-semibold text-foreground underline underline-offset-4" href="https://pmc.ncbi.nlm.nih.gov/articles/PMC6760123/">
              Latimier et al.
            </a>{" "}
            on spacing schedules and{" "}
            <a className="font-semibold text-foreground underline underline-offset-4" href="https://pmc.ncbi.nlm.nih.gov/articles/PMC3983480/">
              Pastötter &amp; Bäuml
            </a>{" "}
            on retrieval practice.
          </p>
        </div>
        {/* The ladder: each box waits longer than the one before it, drawn as a longer line. */}
        <ol className="lines lg:col-span-7" aria-label="Review boxes" data-testid="review-boxes">
          {boxes.map((label, box) => (
            <li key={box} className="line items-center" data-state={box === MASTERED_BOX ? "done" : undefined}>
              <span className="line-no">{box + 1}</span>
              <div className="flex items-center gap-4 py-3">
                <span className="w-20 shrink-0 text-base font-semibold tabular-nums">{label}</span>
                <span
                  className={box === MASTERED_BOX ? "h-2 rounded-[1px] bg-primary" : "h-2 rounded-[1px] bg-border"}
                  style={{ width: `${8 + (box / MASTERED_BOX) * 60}%` }}
                  aria-hidden="true"
                />
                {box === MASTERED_BOX ? <span className="text-base font-semibold text-primary-text">Mastered</span> : null}
              </div>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
