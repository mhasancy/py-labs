import { GuideLink } from "@/components/guide-link";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { CircleCheck } from "lucide-react";
import { ReviewSession } from "@/components/review-session";
import { ButtonLink, EmptyState } from "@/components/ui";
import { PageHero, Pointer, SectionHead, StatStrip } from "@/components/run-it";
import { dueAssessmentReviews } from "@/lib/assessment";
import { reviewStats } from "@/db/queries/learning";
import { formatDateTime } from "@/lib/date";
import { intervalLabel, MASTERED_BOX } from "@/lib/review";
import { ReviewLadder } from "@/components/visuals/review-ladder";
import { currentUser, signInPath } from "@/lib/session";

export const metadata: Metadata = {
  title: "Spaced memory review",
  description:
    "Revisit missed questions with a simple spaced-repetition schedule.",
};

const formatDue = (stamp: number | null) => formatDateTime(stamp, "-");

export default async function ReviewPage() {
  const user = await currentUser();
  if (!user) {
    const signIn = await signInPath("/review");
    // A stale cookie still goes to sign-in with its reason; a guest sees what Review is.
    if (new URL(signIn, "http://pylabs.invalid").searchParams.has("reason")) redirect(signIn);
    return <GuestReview signIn={signIn} />;
  }

  const [stats, cards] = await Promise.all([reviewStats(user.id), dueAssessmentReviews(user.id)]);
  const boxes = Array.from({ length: MASTERED_BOX + 1 }, (_, box) => intervalLabel(box));
  const nextCardCopy = stats.nextDueAt
    ? `Your next card returns ${formatDue(stats.nextDueAt)}.`
    // queueMissedQuestions makes a new card due immediately, so telling people
    // to come back later sent them away from a card already waiting.
    : "Miss a question in a lesson quiz and it appears here straight away, ready to answer.";

  return (
    <div className="page-stack">
      <div className="space-y-block">
        <PageHero
          id="review-title"
          title="Spaced memory review"
          lede="Questions you missed in a quiz or an exam come back here, just before you would forget them."
        >
          <GuideLink id="review" label="How review works" />
        </PageHero>
        {cards.length ? (
          <section id="review-session" aria-label="Review session" className="max-w-4xl scroll-mt-20">
            <ReviewSession cards={cards} />
          </section>
        ) : (
          <EmptyState
            icon={CircleCheck}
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
        testId="review-due-panel"
        stats={[
          { label: "Due now", value: stats.due, hint: "Ready for recall" },
          { label: "Tracked cards", value: stats.total, hint: "Missed quiz questions" },
          { label: "Mastered", value: stats.mastered, hint: "At the longest interval" },
          { label: "Next card", value: <span className="text-base">{formatDue(stats.nextDueAt)}</span>, hint: "Your next scheduled review" },
        ]}
      />

      <section aria-labelledby="review-schedule" className="frame gap-y-block">
        <div className="lg:col-span-6">
          <SectionHead
            id="review-schedule"
            title="How the schedule works"
            lede={`A missed question starts again at ${intervalLabel(0)}. Each correct recall moves it one box on, so the wait grows. A wrong answer returns it to the first box.`}
          />
          <p className="mt-4 max-w-2xl text-base text-muted-foreground">
            The schedule follows evidence that spreading practice supports lasting retention. Read{" "}
            <a className="text-link" href="https://pmc.ncbi.nlm.nih.gov/articles/PMC6760123/">
              Latimier et al.
            </a>{" "}
            on spacing schedules and{" "}
            <a className="text-link" href="https://pmc.ncbi.nlm.nih.gov/articles/PMC3983480/">
              Pastötter &amp; Bäuml
            </a>{" "}
            on retrieval practice.
          </p>
        </div>
        {/* The ladder: each box waits longer than the one before it, drawn as a longer line. */}
        <ol className="lines lg:col-span-6" aria-label="Review boxes" data-testid="review-boxes">
          {boxes.map((label, box) => (
            <li key={box} className="line items-center" data-state={box === MASTERED_BOX ? "done" : undefined}>
              <span className="line-no">{box + 1}</span>
              <div className="flex min-w-0 flex-1 items-center gap-4 py-3">
                <span className="w-20 shrink-0 text-base font-semibold tabular-nums">
                  {label}
                  {box === MASTERED_BOX ? <span className="block text-primary-text">Mastered</span> : null}
                </span>
                {/* Every line is drawn on one track that takes the free width, so the ladder holds
                    at any screen width and the last box has the longest line. */}
                <span className="min-w-0 flex-1" aria-hidden="true">
                  <span
                    className={box === MASTERED_BOX ? "block h-2 rounded-xs bg-primary" : "block h-2 rounded-xs bg-border"}
                    style={{ width: `${10 + (box / MASTERED_BOX) * 90}%` }}
                  />
                </span>
                <span className="w-20 shrink-0 pr-3 text-right text-sm tabular-nums text-muted-foreground" data-testid={`review-box-count-${box}`}>
                  {stats.boxCounts[box] === 1 ? "1 card" : `${stats.boxCounts[box] ?? 0} cards`}
                </span>
              </div>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}

/** A guest sees what Review is and how to start, not a silent redirect (plan V4). */
function GuestReview({ signIn }: { signIn: string }) {
  return (
    <div className="page-stack">
      <PageHero
        id="review-title"
        title="Spaced review"
        lede="Questions you miss in a quiz or an exam come back here, just before you would forget them. Sign in with a free ID so PyLabs can remember which ones you missed."
      >
        <GuideLink id="review" label="How review works" />
      </PageHero>
      <div className="flex flex-wrap items-center gap-3">
        <ButtonLink href={signIn} size="lg">
          Sign in
        </ButtonLink>
        <ButtonLink href="/flashcards" size="lg" variant="outline">
          Try flashcards now
        </ButtonLink>
      </div>
      {/* What the seven boxes are, before there are cards to count (owner 2026-12-20). */}
      <section aria-labelledby="review-how" className="max-w-2xl space-y-3">
        <h2 id="review-how" className="text-title">
          How the boxes work
        </h2>
        <ReviewLadder />
      </section>
    </div>
  );
}
