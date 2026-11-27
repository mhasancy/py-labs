import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ArrowRight, BookOpenCheck, Clock3, Layers3, Trophy } from "lucide-react";
import { ReviewSession } from "@/components/review-session";
import { ButtonLink, EmptyState } from "@/components/ui";
import { PageHero, SectionHead, StatStrip, Window } from "@/components/run-it";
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
  const intervals = boxes.join(" → ");
  const nextCardCopy = stats.nextDueAt
    ? `Your next card returns ${formatDue(stats.nextDueAt)}.`
    // queueMissedQuestions makes a new card due immediately, so telling people
    // to come back later sent them away from a card already waiting.
    : "Miss a question in a lesson quiz and it appears here straight away, ready to answer.";

  return (
    <div className="mx-auto max-w-6xl space-y-10">
      <PageHero
        id="review-title"
        eyebrow="Leitner Recall System"
        title="Spaced Memory Review"
        lede="Review cards are created from missed lesson-quiz, module-exam and final-exam questions, then return at useful intervals."
        actions={
          cards.length ? (
            <ButtonLink href="#review-session" className="press rounded-full">
              Start review <ArrowRight size={16} aria-hidden="true" />
            </ButtonLink>
          ) : (
            <ButtonLink href="/quizzes" variant="outline" className="press rounded-full">
              Browse quizzes
            </ButtonLink>
          )
        }
        panel={
          <Window
            label="due now"
            tone={stats.due ? "primary" : "neutral"}
            status={<Clock3 size={14} className="text-primary-text" aria-hidden="true" />}
            testId="review-due-panel"
          >
            <p className="font-mono text-4xl font-medium tabular-nums text-foreground">
              {stats.due} <span className="text-base text-primary-text">{stats.due === 1 ? "card" : "cards"}</span>
            </p>
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{nextCardCopy}</p>
          </Window>
        }
      />

      <StatStrip
        label="Review statistics"
        stats={[
          { label: "Due now", value: stats.due, hint: "Ready for recall" },
          { label: "Tracked cards", value: stats.total, hint: "Missed quiz questions" },
          { label: "Mastered", value: stats.mastered, hint: "At the longest interval" },
          { label: "Next card", value: <span className="text-base">{formatDue(stats.nextDueAt)}</span>, hint: "Your next scheduled review" },
        ]}
      />

      {cards.length ? (
        <section id="review-session" aria-label="Review session" className="scroll-mt-20">
          <ReviewSession cards={cards} />
        </section>
      ) : (
        <EmptyState
          title="Nothing is due right now"
          body={nextCardCopy}
          action={
            <ButtonLink href="/quizzes" size="sm" className="press rounded-full">
              Browse quizzes
            </ButtonLink>
          }
        />
      )}

      <section aria-labelledby="review-schedule" className="space-y-6">
        <SectionHead
          id="review-schedule"
          eyebrow="How the schedule works"
          title="A small box ladder"
          lede={`Missed questions start again at ${intervalLabel(0)}. Each correct recall advances one box, widening the wait from ${intervals}; an incorrect answer returns it to the first box.`}
        />
        <ol className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7" aria-label="Review boxes" data-testid="review-boxes">
          {boxes.map((label, box) => (
            <li
              key={box}
              className={
                box === MASTERED_BOX
                  ? "rounded-xl border border-highlight-border bg-highlight-subtle p-3"
                  : "rounded-xl border border-border bg-card p-3"
              }
            >
              <span className="block font-mono text-xs text-muted-foreground">Box {box + 1}</span>
              <span className="mt-1 block font-mono text-sm font-medium text-foreground">{label}</span>
              {box === MASTERED_BOX ? <span className="mt-1 block text-2xs text-highlight-text">Mastered</span> : null}
            </li>
          ))}
        </ol>
        <div className="grid gap-3 sm:grid-cols-3">
          {[
            { icon: BookOpenCheck, text: "Recall, not rereading" },
            { icon: Layers3, text: "One predictable box at a time" },
            { icon: Trophy, text: "Long waits mark mastery" },
          ].map(({ icon: Icon, text }) => (
            <div key={text} className="flex items-center gap-3 rounded-xl border border-border bg-card p-4">
              <Icon size={17} className="shrink-0 text-primary-text" aria-hidden="true" />
              <p className="text-sm font-medium">{text}</p>
            </div>
          ))}
        </div>
        <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground">
          The schedule follows evidence that spreading practice supports
          lasting retention. Read{" "}
          <a
            className="font-medium text-primary-text underline underline-offset-2"
            href="https://pmc.ncbi.nlm.nih.gov/articles/PMC6760123/"
          >
            Latimier et al.
          </a>{" "}
          on spacing schedules and{" "}
          <a
            className="font-medium text-primary-text underline underline-offset-2"
            href="https://pmc.ncbi.nlm.nih.gov/articles/PMC3983480/"
          >
            Pastötter &amp; Bäuml
          </a>{" "}
          on retrieval practice.
        </p>
      </section>
    </div>
  );
}
