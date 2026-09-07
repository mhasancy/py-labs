import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ArrowRight, Award, BookOpen, CheckCircle2, GraduationCap } from "lucide-react";
import { Logo } from "@/components/logo";
import { PrintCertificateButton } from "@/components/print-certificate-button";
import { ButtonLink, Card, PageHeader, Progress } from "@/components/ui";
import { LESSONS } from "@/content";
import {
  getCertificateIssuanceForUser,
  issueCertificate,
  latestLessonCompletionAt,
  progressSnapshot,
} from "@/lib/queries";
import { currentUser, signInPath } from "@/lib/session";
import { CERTIFICATE_PASSING_PERCENT } from "@/lib/scoring";

export const metadata: Metadata = {
  title: "Certificate",
  description: "Your PyLabs course completion certificate.",
};

import { formatDateTime } from "@/lib/date";

const formatDate = (stamp: number) => formatDateTime(stamp);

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
  const finalPassed = finalScore >= CERTIFICATE_PASSING_PERCENT;
  const eligible = courseComplete && finalPassed;

  const nextIncompleteLesson = LESSONS.find(
    (lesson) => !snapshot.lessons[lesson.id]?.completed,
  );

  const completionAt = (await latestLessonCompletionAt(user.id)) ?? user.createdAt;
  let issuance = await getCertificateIssuanceForUser(user.id);
  if (!issuance && eligible) {
    issuance = await issueCertificate({
      userId: user.id,
      userName: user.name,
      finalScore,
      passingScore: CERTIFICATE_PASSING_PERCENT,
    });
  }
  const issuanceId = issuance?.id ?? `PQ-${user.id.toString(36).toUpperCase()}-${completionAt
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
                  <h2 className="flex items-center gap-2 text-lg font-semibold">
                    <BookOpen size={18} className="text-primary" /> Complete every lesson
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
              <div className="mt-5 flex flex-wrap items-center gap-3 border-t border-border/60 pt-4">
                <ButtonLink
                  href={nextIncompleteLesson ? `/lesson/${nextIncompleteLesson.id}` : "/course"}
                  size="sm"
                  data-testid="button-resume-lesson"
                >
                  {nextIncompleteLesson ? `Resume: ${nextIncompleteLesson.title}` : "Go to lessons"}
                  <ArrowRight size={14} className="ml-1.5" />
                </ButtonLink>
                <ButtonLink href="/course" variant="outline" size="sm">
                  View course outline
                </ButtonLink>
              </div>
            </Card>
          ) : null}
          {!finalPassed ? (
            <Card className="p-5 sm:p-6">
              <div className="flex flex-wrap items-baseline justify-between gap-3">
                <div>
                  <h2 className="flex items-center gap-2 text-lg font-semibold">
                    <GraduationCap size={18} className="text-primary" /> Score {CERTIFICATE_PASSING_PERCENT}% on the final exam
                  </h2>
                  <p className="mt-1 text-sm text-muted-fg">
                    {finalExam
                      ? `Your best score is ${finalExam.best}/${finalExam.total} (${finalScore}%). You need ${CERTIFICATE_PASSING_PERCENT}% to pass.`
                      : "Take the 30-question final exam covering all six modules to certify your skills."}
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
              <div className="mt-5 flex flex-wrap items-center gap-3 border-t border-border/60 pt-4">
                <ButtonLink href="/exam/final" size="sm" data-testid="button-take-final-exam">
                  {finalExam ? "Retake final exam" : "Take final exam"}
                  <ArrowRight size={14} className="ml-1.5" />
                </ButtonLink>
                <ButtonLink href="/quizzes" variant="outline" size="sm">
                  Practice quiz bank
                </ButtonLink>
              </div>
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
              <a
                href={`/verify/${issuanceId}`}
                target="_blank"
                rel="noreferrer"
                className="underline hover:text-primary"
              >
                {issuanceId}
              </a>
            </p>
          </div>
        </div>
        <div className="mt-9 flex flex-wrap items-center justify-between gap-4 border-t border-border pt-5 text-sm">
          <div className="flex items-center gap-2 text-good">
            <CheckCircle2 size={17} /> Verified course completion
          </div>
          <a
            href={`/verify/${issuanceId}`}
            target="_blank"
            rel="noreferrer"
            className="text-xs text-muted-fg underline hover:text-foreground"
          >
            Public verification page &rarr;
          </a>
        </div>
      </section>
    </div>
  );
}
