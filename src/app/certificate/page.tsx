import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Award, CheckCircle2 } from "lucide-react";
import { Logo } from "@/components/logo";
import { PrintCertificateButton } from "@/components/print-certificate-button";
import { Card, PageHeader, Progress } from "@/components/ui";
import { LESSONS } from "@/content";
import { latestLessonCompletionAt, progressSnapshot } from "@/lib/queries";
import { currentUser, signInPath } from "@/lib/session";

export const metadata: Metadata = {
  title: "Certificate",
  description: "Your PyLabs course completion certificate.",
};

const formatDate = (stamp: number) =>
  new Intl.DateTimeFormat("en", {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date(stamp));

export default async function CertificatePage() {
  const user = await currentUser();
  if (!user) redirect(await signInPath("/certificate"));

  const snapshot = await progressSnapshot(user.id);
  const lessonsCompleted = Object.values(snapshot.lessons).filter(
    (lesson) => lesson.completed,
  ).length;
  const finalExam = snapshot.quizzes["final:all"];
  const finalRatio = finalExam ? finalExam.best / finalExam.total : 0;
  const finalScore = Math.round(finalRatio * 100);
  const courseComplete = LESSONS.every(
    (lesson) => snapshot.lessons[lesson.id]?.completed,
  );
  const finalPassed = finalRatio >= 0.7;
  const eligible = courseComplete && finalPassed;

  const completionAt = (await latestLessonCompletionAt(user.id)) ?? user.createdAt;
  const verificationId = `PQ-${user.id.toString(36).toUpperCase()}-${completionAt
    .toString(36)
    .slice(-8)
    .toUpperCase()}`;

  if (!eligible) {
    return (
      <div className="mx-auto max-w-3xl space-y-8">
        <PageHeader
          eyebrow="Course certificate"
          title="Keep going"
          lead="Complete the requirements below to unlock your printable certificate."
        />
        <div className="space-y-4">
          {!courseComplete ? (
            <Card className="p-5 sm:p-6">
              <div className="flex flex-wrap items-baseline justify-between gap-3">
                <div>
                  <h2 className="text-lg font-semibold">
                    Complete every lesson
                  </h2>
                  <p className="mt-1 text-sm text-muted-fg">
                    {LESSONS.length - lessonsCompleted} lesson
                    {LESSONS.length - lessonsCompleted === 1
                      ? " remains"
                      : "s remain"}
                    .
                  </p>
                </div>
                <p className="text-sm font-medium tabular-nums">
                  {lessonsCompleted}/{LESSONS.length}
                </p>
              </div>
              <Progress
                value={(lessonsCompleted / LESSONS.length) * 100}
                label="Lessons completed"
                className="mt-4"
              />
            </Card>
          ) : null}
          {!finalPassed ? (
            <Card className="p-5 sm:p-6">
              <div className="flex flex-wrap items-baseline justify-between gap-3">
                <div>
                  <h2 className="text-lg font-semibold">
                    Score 70% on the final exam
                  </h2>
                  <p className="mt-1 text-sm text-muted-fg">
                    {finalExam
                      ? `Your best score is ${finalExam.best}/${finalExam.total}.`
                      : "Take the final exam after you finish the course."}
                  </p>
                </div>
                <p className="text-sm font-medium tabular-nums">
                  {finalScore}%
                </p>
              </div>
              <Progress
                value={finalScore}
                label="Final exam score"
                className="mt-4"
              />
            </Card>
          ) : null}
        </div>
      </div>
    );
  }

  return (
    <div className="certificate-page mx-auto max-w-4xl space-y-8">
      <PageHeader
        eyebrow="Course certificate"
        title="Your certificate is ready"
        lead="Print it now or save it as a PDF for your records."
        actions={<PrintCertificateButton />}
      />
      <section
        id="certificate"
        data-testid="certificate"
        className="certificate rounded-2xl border-2 border-primary/35 bg-card p-6 shadow-[var(--shadow-card)] sm:p-10"
      >
        <div className="flex items-start justify-between gap-5 text-primary">
          <Logo size={54} />
          <Award size={36} aria-hidden="true" />
        </div>
        <div className="mt-10 border-y border-border py-8 text-center sm:py-12">
          <p className="text-xs font-semibold tracking-[0.18em] text-primary uppercase">
            Certificate of completion
          </p>
          <p className="mt-6 text-sm text-muted-fg">This certifies that</p>
          <h2 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">
            {user.name}
          </h2>
          <p className="mt-7 text-sm text-muted-fg">has completed</p>
          <p className="mt-2 text-xl font-semibold">
            PyLabs | Python from scratch
          </p>
          <p className="mx-auto mt-5 max-w-xl text-sm leading-relaxed text-muted-fg">
            All {LESSONS.length} lessons were completed and the final exam was
            passed with a score of {finalExam.best}/{finalExam.total}.
          </p>
        </div>
        <div className="mt-7 grid gap-5 text-sm sm:grid-cols-3">
          <div>
            <p className="text-xs font-medium tracking-wide text-muted-fg uppercase">
              Completion date
            </p>
            <p className="mt-1 font-medium">{formatDate(completionAt)}</p>
          </div>
          <div>
            <p className="text-xs font-medium tracking-wide text-muted-fg uppercase">
              Total XP
            </p>
            <p className="mt-1 font-medium tabular-nums">
              {snapshot.xp.toLocaleString()}
            </p>
          </div>
          <div>
            <p className="text-xs font-medium tracking-wide text-muted-fg uppercase">
              Verification ID
            </p>
            <p className="mt-1 break-all font-mono text-xs font-medium">
              {verificationId}
            </p>
          </div>
        </div>
        <div className="mt-9 flex items-center gap-2 border-t border-border pt-5 text-sm text-good">
          <CheckCircle2 size={17} /> Verified course completion
        </div>
      </section>
    </div>
  );
}
