import { issueCertificate } from "@/db/queries/certificates";
import { FINAL_PASS_RATIO } from "@/lib/assessment-contract";
import { lessonHref } from "@/lib/lesson-url";
import { courseHref } from "@/lib/courses";
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { ArrowRight, Award, BookOpen, CheckCircle2, GraduationCap } from "lucide-react";
import { Logo } from "@/components/logo";
import { PrintCertificateButton } from "@/components/print-certificate-button";
import { ButtonLink, Card, PageHeader, Progress } from "@/components/ui";
import { courseModules, getCourse } from "@/content";
import { progressSnapshot } from "@/db/queries/analytics";
import { currentUser, signInPath } from "@/lib/session";

export const metadata: Metadata = {
  title: "Certificate",
  description: "Your PyLabs course completion certificate.",
};

import { formatDateTime } from "@/lib/date";

const formatDate = (stamp: number) => formatDateTime(stamp);

export default async function CertificatePage({ params }: { params: Promise<{ courseId: string }> }) {
  const { courseId } = await params;
  const course = getCourse(courseId);
  if (!course?.released) notFound();
  const LESSONS = courseModules(course.id).flatMap((courseModule) => courseModule.lessons);
  const user = await currentUser();
  if (!user) redirect(await signInPath(`/certificate/${course.id}`));

  const snapshot = await progressSnapshot(user.id);
  const lessonsCompleted = LESSONS.filter((lesson) => snapshot.lessons[lesson.id]?.completed).length;
  const finalExam = snapshot.quizzes[`final:${course.id}`];
  const finalRatio = finalExam ? finalExam.best / finalExam.total : 0;
  const finalScore = Math.round(finalRatio * 100);
  const courseComplete = LESSONS.every(
    (lesson) => snapshot.lessons[lesson.id]?.completed,
  );
  const finalPassed = finalRatio >= FINAL_PASS_RATIO;
  const issuance = courseComplete && finalPassed ? await issueCertificate(user.id, course.id) : undefined;
  const eligible = Boolean(issuance && issuance.revoked === 0);

  const nextIncompleteLesson = LESSONS.find(
    (lesson) => !snapshot.lessons[lesson.id]?.completed,
  );

  const completionAt = issuance?.issued_at ?? user.createdAt;
  const verificationId = issuance?.id ?? "";

  if (!eligible || !issuance || !finalExam) {
    return (
      <div className="mx-auto max-w-5xl space-y-8">
        <PageHeader
          eyebrow="Course certificate"
          title="Keep going"
          lead={issuance?.revoked ? "This certificate was revoked. Contact support for review." : "Complete the requirements below to unlock your printable certificate."}
        />
        <div className="space-y-4">
          {!courseComplete ? (
            <Card className="p-5 sm:p-6">
              <div className="flex flex-wrap items-baseline justify-between gap-3">
                <div>
                  <h2 className="flex items-center gap-2 text-lg font-semibold">
                    <BookOpen size={18} className="text-primary-text" /> Complete every lesson
                  </h2>
                  <p className="mt-1 text-sm text-muted-foreground">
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
              <div className="mt-5 flex flex-wrap items-center gap-3 border-t border-border-subtle pt-4">
                <ButtonLink
                  href={nextIncompleteLesson ? lessonHref(nextIncompleteLesson.id) : courseHref(course.id)}
                  size="sm"
                  data-testid="button-resume-lesson"
                >
                  {nextIncompleteLesson ? `Resume: ${nextIncompleteLesson.title}` : "Go to lessons"}
                  <ArrowRight size={14} className="ml-1.5" />
                </ButtonLink>
                <ButtonLink href={courseHref(course.id)} variant="outline" size="sm">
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
                    <GraduationCap size={18} className="text-primary-text" /> Score 80% on the final exam
                  </h2>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {finalExam
                      ? `Your best score is ${finalExam.best}/${finalExam.total} (${finalScore}%). You need 80% to pass.`
                      : "Take the course final exam to certify your skills."}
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
              <div className="mt-5 flex flex-wrap items-center gap-3 border-t border-border-subtle pt-4">
                <ButtonLink href={`/exam/final/${course.id}`} size="sm" data-testid="button-take-final-exam">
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
    <div className="certificate-page mx-auto max-w-5xl space-y-8">
      <PageHeader
        eyebrow="Course certificate"
        title="Your certificate is ready"
        lead="Print it now or save it as a PDF for your records."
        actions={<PrintCertificateButton />}
      />
      <section
        id="certificate"
        data-testid="certificate"
        className="certificate rounded-2xl border-2 border-primary-border bg-card p-6 shadow-[var(--shadow-card)] sm:p-10"
      >
        <div className="flex items-start justify-between gap-5 text-primary-text">
          <Logo size={54} />
          <Award size={36} aria-hidden="true" />
        </div>
        <div className="mt-10 border-y border-border py-8 text-center sm:py-12">
          <p className="text-xs font-semibold tracking-[0.18em] text-primary-text uppercase">
            Certificate of completion
          </p>
          <p className="mt-6 text-sm text-muted-foreground">This certifies that</p>
          <h2 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">
            {issuance.recipient_name}
          </h2>
          <p className="mt-7 text-sm text-muted-foreground">has completed</p>
          <p className="mt-2 text-xl font-semibold">
            {course.name}
          </p>
          <p className="mx-auto mt-5 max-w-xl text-sm leading-relaxed text-muted-foreground">
            The course lessons were completed and the server-scored final exam
            was passed with a score of at least 80%.
          </p>
        </div>
        <div className="mt-7 grid gap-5 text-sm sm:grid-cols-3">
          <div>
            <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
              Issue date
            </p>
            <p className="mt-1 font-medium">{formatDate(completionAt)}</p>
          </div>
          <div>
            <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
              Assessment standard
            </p>
            <p className="mt-1 font-medium tabular-nums">
              80% final exam
            </p>
          </div>
          <div>
            <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
              Verification ID
            </p>
            <p className="mt-1 break-all font-mono text-xs font-medium">
              {verificationId}
            </p>
          </div>
        </div>
        <p className="mt-5 text-sm"><a className="underline" href={`/certificate/verify/${verificationId}`}>Verify this certificate</a>. Completion is based on lesson participation and a server-scored, unproctored final exam.</p>
        <div className="mt-9 flex items-center gap-2 border-t border-border pt-5 text-sm text-success-text">
          <CheckCircle2 size={17} /> Server-scored course completion
        </div>
      </section>
    </div>
  );
}
