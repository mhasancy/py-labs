import { issueCertificate } from "@/db/queries/certificates";
import { FINAL_PASS_RATIO } from "@/lib/assessment-contract";
import { lessonHref } from "@/lib/lesson-url";
import { releasedCourse } from "@/lib/course-catalog";
import { finalTargetId } from "@/lib/courses";
import { certificateHref, courseHref, finalExamHref } from "@/lib/course-url";
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { ArrowRight, Award, BookOpen, CheckCircle2, Circle, GraduationCap, ShieldCheck } from "lucide-react";
import { Logo } from "@/components/logo";
import { PrintCertificateButton } from "@/components/print-certificate-button";
import { ButtonLink, Progress } from "@/components/ui";
import { PageHero, Window } from "@/components/run-it";
import { courseModules } from "@/content";
import { progressSnapshot } from "@/db/queries/analytics";
import { formatDateTime } from "@/lib/date";
import { currentUser, signInPath } from "@/lib/session";

type Params = { params: Promise<{ courseId: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { courseId } = await params;
  const course = releasedCourse(courseId);
  if (!course) return { title: "Certificate not found" };
  return { title: `${course.name} certificate`, description: `Your PyLabs certificate for ${course.name}.` };
}

const formatDate = (stamp: number) => formatDateTime(stamp);

/**
 * One course's certificate: the checks until they pass, then the printable
 * certificate. issueCertificate re-checks every requirement in SQL at commit.
 * Unknown and unreleased ids are a 404.
 */
export default async function CertificatePage({ params }: Params) {
  const { courseId } = await params;
  const course = releasedCourse(courseId);
  if (!course) notFound();
  const user = await currentUser();
  if (!user) redirect(await signInPath(certificateHref(course.id)));

  const modules = courseModules(course.id);
  const LESSONS = modules.flatMap((courseModule) => courseModule.lessons);
  const snapshot = await progressSnapshot(user.id);
  const lessonsCompleted = LESSONS.filter((lesson) => snapshot.lessons[lesson.id]?.completed).length;
  const finalExam = snapshot.quizzes[`final:${finalTargetId(course)}`];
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
    const lessonsLeft = LESSONS.length - lessonsCompleted;
    const checks = [
      { label: "Complete every lesson", pass: courseComplete, value: `${lessonsCompleted}/${LESSONS.length}` },
      { label: "Score 80% on the final exam", pass: finalPassed, value: `${finalScore}%` },
    ];
    return (
      <div className="mx-auto max-w-5xl space-y-8">
        <PageHero
          id="certificate-title"
          eyebrow={`${course.name} certificate`}
          title="Keep going"
          lede={
            issuance?.revoked
              ? "This certificate was revoked. Contact support for review."
              : "Complete the requirements below to unlock your printable certificate."
          }
          panel={
            <Window label="certificate checks" status={<Award size={14} className="text-highlight-text" aria-hidden="true" />} testId="certificate-checks">
              <ul className="-m-5 divide-y divide-border-subtle">
                {checks.map((check) => (
                  <li key={check.label} className="flex items-center gap-3 px-4 py-3 text-sm">
                    {check.pass ? (
                      <CheckCircle2 size={18} className="shrink-0 text-success-text" aria-hidden="true" />
                    ) : (
                      <Circle size={18} className="shrink-0 text-muted-foreground" aria-hidden="true" />
                    )}
                    <span className="min-w-0 flex-1">{check.label}</span>
                    <span className="font-mono text-xs tabular-nums text-muted-foreground">{check.value}</span>
                    <span className="sr-only">{check.pass ? ", done" : ", not done"}</span>
                  </li>
                ))}
              </ul>
            </Window>
          }
        />
        <div className="grid gap-4 md:grid-cols-2">
          {!courseComplete ? (
            <section aria-labelledby="certificate-lessons" className="flex flex-col rounded-xl border border-border bg-card p-5 sm:p-6">
              <div className="flex flex-wrap items-baseline justify-between gap-3">
                <div>
                  <h2 id="certificate-lessons" className="flex items-center gap-2 text-lg font-semibold">
                    <BookOpen size={18} className="text-primary-text" aria-hidden="true" /> Complete every lesson
                  </h2>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {lessonsLeft} lesson{lessonsLeft === 1 ? " remains" : "s remain"}.
                  </p>
                </div>
                <p className="font-mono text-sm font-medium tabular-nums">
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
                  className="press rounded-full"
                  data-testid="button-resume-lesson"
                >
                  {nextIncompleteLesson ? `Resume: ${nextIncompleteLesson.title}` : "Go to lessons"}
                  <ArrowRight size={14} aria-hidden="true" />
                </ButtonLink>
                <ButtonLink href={courseHref(course.id)} variant="outline" size="sm" className="press rounded-full">
                  View the course
                </ButtonLink>
              </div>
            </section>
          ) : null}
          {!finalPassed ? (
            <section aria-labelledby="certificate-final" className="flex flex-col rounded-xl border border-border bg-card p-5 sm:p-6">
              <div className="flex flex-wrap items-baseline justify-between gap-3">
                <div>
                  <h2 id="certificate-final" className="flex items-center gap-2 text-lg font-semibold">
                    <GraduationCap size={18} className="text-primary-text" aria-hidden="true" /> Score 80% on the final exam
                  </h2>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {finalExam
                      ? `Your best score is ${finalExam.best}/${finalExam.total} (${finalScore}%). You need 80% to pass.`
                      : `Take the final exam covering all ${modules.length} modules of ${course.name} to certify your skills.`}
                  </p>
                </div>
                <p className="font-mono text-sm font-medium tabular-nums">{finalScore}%</p>
              </div>
              <Progress value={finalScore} label="Final exam score" className="mt-4" />
              <div className="mt-5 flex flex-wrap items-center gap-3 border-t border-border-subtle pt-4">
                <ButtonLink href={finalExamHref(course.id)} size="sm" className="press rounded-full" data-testid="button-take-final-exam">
                  {finalExam ? "Retake final exam" : "Take final exam"}
                  <ArrowRight size={14} aria-hidden="true" />
                </ButtonLink>
                <ButtonLink href="/quizzes" variant="outline" size="sm" className="press rounded-full">
                  Practice quiz bank
                </ButtonLink>
              </div>
            </section>
          ) : null}
        </div>
      </div>
    );
  }

  return (
    <div className="certificate-page mx-auto max-w-5xl space-y-8">
      <PageHero
        id="certificate-title"
        eyebrow={`${course.name} certificate`}
        title="Your certificate is ready"
        lede="Print it now or save it as a PDF for your records."
        actions={<PrintCertificateButton />}
      />
      <section
        id="certificate"
        data-testid="certificate"
        aria-label="Certificate of completion"
        className="certificate rounded-2xl border-2 border-highlight-border bg-card p-6 shadow-card sm:p-12"
      >
        <div className="flex items-start justify-between gap-5 text-primary-text">
          <Logo size={54} />
          <Award size={36} className="text-highlight-text" aria-hidden="true" />
        </div>
        <div className="mt-12 border-y border-border py-8 text-center sm:py-12">
          <p className="font-mono text-xs font-medium uppercase tracking-wider text-highlight-text">
            Certificate of completion
          </p>
          <p className="mt-6 text-sm text-muted-foreground">This certifies that</p>
          <h2 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">
            {issuance.recipient_name}
          </h2>
          <p className="mt-8 text-sm text-muted-foreground">has completed</p>
          <p className="mt-2 text-xl font-semibold">
            {course.name}
          </p>
          <p className="mx-auto mt-5 max-w-xl text-sm leading-relaxed text-muted-foreground">
            The course lessons were completed and the server-scored final exam
            was passed with a score of at least 80%.
          </p>
        </div>
        <dl className="mt-8 grid gap-5 text-sm sm:grid-cols-3">
          <div>
            <dt className="font-mono text-xs font-medium uppercase tracking-wider text-muted-foreground">Issue date</dt>
            <dd className="mt-1 font-medium">{formatDate(completionAt)}</dd>
          </div>
          <div>
            <dt className="font-mono text-xs font-medium uppercase tracking-wider text-muted-foreground">Assessment standard</dt>
            <dd className="mt-1 font-medium tabular-nums">80% final exam</dd>
          </div>
          <div>
            <dt className="font-mono text-xs font-medium uppercase tracking-wider text-muted-foreground">Verification ID</dt>
            <dd className="mt-1 break-all font-mono text-xs font-medium">{verificationId}</dd>
          </div>
        </dl>
        <p className="mt-5 text-sm">
          <a className="font-medium text-primary-text underline underline-offset-4" href={`/certificate/verify/${verificationId}`}>
            Verify this certificate
          </a>
          . Completion is based on lesson participation and a server-scored, unproctored final exam.
        </p>
        <p className="mt-8 flex items-center gap-2 border-t border-border pt-5 text-sm text-success-text">
          <ShieldCheck size={17} aria-hidden="true" /> Server-scored course completion
        </p>
      </section>
    </div>
  );
}
