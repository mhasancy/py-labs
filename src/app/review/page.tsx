import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { BookOpenCheck, Clock3, Layers3, Trophy } from "lucide-react";
import { ReviewSession } from "@/components/review-session";
import {
  Badge,
  ButtonLink,
  Card,
  EmptyState,
  PageHeader,
  Stat,
} from "@/components/ui";
import { getLesson } from "@/content";
import { dueReviews, reviewStats } from "@/lib/queries";
import { intervalLabel, MASTERED_BOX } from "@/lib/review";
import { requireUser, signInPath } from "@/lib/session";

export const metadata: Metadata = {
  title: "Review",
  description:
    "Revisit missed questions with a simple spaced-repetition schedule.",
};

const formatDue = (stamp: number | null) => {
  if (!stamp) return "—";
  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(stamp));
};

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

  const [stats, due] = [await reviewStats(user.id), await dueReviews(user.id)];
  const cards = due.flatMap((item) => {
    const question = getLesson(item.lessonId)?.quiz[item.questionIndex];
    return question
      ? [
          {
            lessonId: item.lessonId,
            questionIndex: item.questionIndex,
            question,
          },
        ]
      : [];
  });
  const intervals = Array.from({ length: MASTERED_BOX + 1 }, (_, box) =>
    intervalLabel(box),
  ).join(" → ");
  const nextCardCopy = stats.nextDueAt
    ? `Your next card returns ${formatDue(stats.nextDueAt)}.`
    // queueMissedQuestions makes a new card due immediately, so telling people
    // to come back later sent them away from a card already waiting.
    : "Miss a question in a lesson quiz and it appears here straight away, ready to answer.";

  return (
    <div className="mx-auto max-w-4xl space-y-8">
      <PageHeader
        eyebrow="Spaced review"
        title="Bring tricky ideas back"
        lead="Review cards are created from missed lesson-quiz questions, then return at useful intervals."
      />

      <section
        className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4"
        aria-label="Review statistics"
      >
        <Stat label="Due now" value={stats.due} hint="Ready for recall" />
        <Stat
          label="Tracked cards"
          value={stats.total}
          hint="Missed quiz questions"
        />
        <Stat
          label="Mastered"
          value={stats.mastered}
          hint="At the longest interval"
        />
        <Stat
          label="Next card"
          value={formatDue(stats.nextDueAt)}
          hint="Your next scheduled review"
        />
      </section>

      {cards.length ? (
        <section aria-label="Review session">
          <ReviewSession cards={cards} />
        </section>
      ) : (
        <EmptyState
          title="Nothing is due right now"
          body={nextCardCopy}
          action={
            <ButtonLink href="/quizzes" size="sm">
              Browse quizzes
            </ButtonLink>
          }
        />
      )}

      <Card className="p-5 sm:p-6">
        <div className="flex items-start gap-3">
          <div className="rounded-lg bg-accent p-2 text-primary">
            <Clock3 size={18} />
          </div>
          <div className="min-w-0">
            <Badge tone="primary">How the schedule works</Badge>
            <h2 className="mt-3 text-xl font-semibold">A small box ladder</h2>
            <p className="mt-2 text-sm text-muted-fg">
              Missed questions start again at {intervalLabel(0)}. Each correct
              recall advances one box, widening the wait from {intervals}; an
              incorrect answer returns it to the first box.
            </p>
            <p className="mt-3 text-sm text-muted-fg">
              The schedule follows evidence that spreading practice supports
              lasting retention. Read{" "}
              <a
                className="font-medium text-primary underline underline-offset-2"
                href="https://pmc.ncbi.nlm.nih.gov/articles/PMC6760123/"
              >
                Latimier et al.
              </a>{" "}
              on spacing schedules and{" "}
              <a
                className="font-medium text-primary underline underline-offset-2"
                href="https://pmc.ncbi.nlm.nih.gov/articles/PMC3983480/"
              >
                Pastötter &amp; Bäuml
              </a>{" "}
              on retrieval practice.
            </p>
          </div>
        </div>
        <div className="mt-5 grid gap-3 sm:grid-cols-3">
          <div className="rounded-lg bg-bg-subtle p-3">
            <BookOpenCheck size={17} className="text-primary" />
            <p className="mt-2 text-sm font-medium">Recall, not rereading</p>
          </div>
          <div className="rounded-lg bg-bg-subtle p-3">
            <Layers3 size={17} className="text-primary" />
            <p className="mt-2 text-sm font-medium">
              One predictable box at a time
            </p>
          </div>
          <div className="rounded-lg bg-bg-subtle p-3">
            <Trophy size={17} className="text-primary" />
            <p className="mt-2 text-sm font-medium">Long waits mark mastery</p>
          </div>
        </div>
      </Card>
    </div>
  );
}
