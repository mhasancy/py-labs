import { issueCertificate } from "@/db/queries/certificates";
import { FINAL_PASS_RATIO } from "@/lib/assessment-contract";
import { releasedCourse } from "@/lib/course-catalog";
import { finalTargetId } from "@/lib/courses";
import { CERTIFICATES_PATH, certificateHref, certificateVerifyHref, courseHref, finalExamHref, QUIZZES_PATH } from "@/lib/course-url";
import { courseFromSlug, pathForLesson } from "@/lib/routes";
import type { CSSProperties } from "react";
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Check, ExternalLink } from "lucide-react";
import { CopyCertificateLinkButton } from "@/components/copy-certificate-link-button";
import { Crumbs } from "@/components/crumbs";
import { Logo } from "@/components/logo";
import { PrintCertificateButton } from "@/components/print-certificate-button";
import { ShareCertificateButton } from "@/components/share-certificate-button";
import { Button, ButtonLink, Progress } from "@/components/ui";
import { Minimap, PageHero, Pointer } from "@/components/run-it";
import { certificateModules } from "@/content";
import { progressSnapshot } from "@/db/queries/analytics";
import { formatDateTime } from "@/lib/date";
import { linkedInAddCertificationUrl } from "@/lib/linkedin";
import { canonicalUrl } from "@/lib/seo";
import { currentUser, signInPath } from "@/lib/session";

type Params = { params: Promise<{ course: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { course: slug } = await params;
  const course = releasedCourse(courseFromSlug(slug)?.id ?? "");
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
  const { course: slug } = await params;
  const course = releasedCourse(courseFromSlug(slug)?.id ?? "");
  if (!course) notFound();
  const user = await currentUser();
  if (!user) redirect(await signInPath(certificateHref(course.id)));

  const modules = certificateModules(course.id);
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
      <div className="space-y-10">
      {/* Spacing as on staging (owner, 2026-12-01), not the page-stack rhythm. */}
          <PageHero
            crumbs={<Crumbs items={[{ label: "Certificates", href: CERTIFICATES_PATH }, { label: course.name }]} />}
            id="certificate-title"
            title="Keep going"
            lede={
              issuance?.revoked
                ? "This certificate was revoked. Contact support for review."
                : `Two checks stand between you and the ${course.name} certificate.`
            }
          />
        <ol className="lines" data-testid="certificate-checks">
          {checks.map((check, index) => (
            <li key={check.label} className="line" data-state={check.pass ? "done" : index === checks.findIndex((item) => !item.pass) ? "now" : undefined}>
              <span className="line-no pl-3">{index + 1}</span>
              <div className="flex items-center gap-4 py-4 pr-3">
                <span className="min-w-0 flex-1 text-item">{check.label}</span>
                <span className="text-item tabular-nums">{check.value}</span>
                <span className="flex size-5 items-center justify-center" aria-hidden="true">
                  {check.pass ? <Check size={20} className="text-success-text" /> : null}
                </span>
                <span className="sr-only">{check.pass ? ", done" : ", not done"}</span>
              </div>
            </li>
          ))}
        </ol>
        <div className="grid gap-x-16 gap-y-8 md:grid-cols-2">
          {!courseComplete ? (
            <section aria-labelledby="certificate-lessons" className="border-t-2 border-foreground pt-4">
              <h2 id="certificate-lessons" className="text-subtitle">
                Complete every lesson
              </h2>
              <p className="text-base text-muted-foreground">
                {lessonsLeft} lesson{lessonsLeft === 1 ? " remains" : "s remain"}.
              </p>
              <Progress value={(lessonsCompleted / LESSONS.length) * 100} label="Lessons completed" className="mt-4" />
              <div className="mt-5 flex flex-wrap items-center gap-2.5">
                <ButtonLink
                  href={nextIncompleteLesson ? pathForLesson(nextIncompleteLesson.id) : courseHref(course.id)}
                  className="max-w-full"
                  data-testid="button-resume-lesson"
                >
                  <Pointer />
                  <span className="truncate">{nextIncompleteLesson ? `Resume: ${nextIncompleteLesson.title}` : "Go to lessons"}</span>
                </ButtonLink>
                <ButtonLink href={courseHref(course.id)} variant="outline">
                  View the course
                </ButtonLink>
              </div>
            </section>
          ) : null}
          {!finalPassed ? (
            <section aria-labelledby="certificate-final" className="border-t-2 border-foreground pt-4">
              <h2 id="certificate-final" className="text-subtitle">
                Score 80% on the final exam
              </h2>
              <p className="text-base text-muted-foreground">
                {finalExam
                  ? `Your best score is ${finalExam.best}/${finalExam.total} (${finalScore}%). You need 80% to pass.`
                  : `Take the final exam covering all ${modules.length} modules of ${course.name} to certify your skills.`}
              </p>
              <Progress value={finalScore} label="Final exam score" className="mt-4" />
              <div className="mt-5 flex flex-wrap items-center gap-2.5">
                <ButtonLink href={finalExamHref(course.id)} data-testid="button-take-final-exam">
                  <Pointer /> {finalExam ? "Retake final exam" : "Take final exam"}
                </ButtonLink>
                <ButtonLink href={QUIZZES_PATH} variant="outline">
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
    <div className="certificate-page space-y-8">
      <PageHero
        id="certificate-title"
        title="Your certificate is ready"
        lede="Print it now, save it as a PDF, add it to LinkedIn, or copy a link anyone can use to check it."
        actions={
          <>
            <PrintCertificateButton />
            {/* A plain link to LinkedIn's own form: no LinkedIn script, pixel or SDK is loaded. */}
            <Button asChild variant="outline">
              <a
                href={linkedInAddCertificationUrl({
                  courseName: course.name,
                  issuedAt: completionAt,
                  verifyUrl: canonicalUrl(certificateVerifyHref(verificationId)),
                  certId: verificationId,
                })}
                target="_blank"
                rel="noopener noreferrer"
                data-testid="link-add-to-linkedin"
              >
                <ExternalLink aria-hidden="true" />
                Add to LinkedIn
                <span className="sr-only"> (opens in a new tab)</span>
              </a>
            </Button>
            <CopyCertificateLinkButton path={certificateVerifyHref(verificationId)} />
            <ShareCertificateButton path={certificateVerifyHref(verificationId)} courseName={course.name} />
          </>
        }
      />
      <section
        id="certificate"
        data-testid="certificate"
        aria-label="Certificate of completion"
        className="certificate mx-auto flex w-full max-w-5xl flex-col justify-between gap-10 rounded-lg border border-highlight-border bg-highlight-subtle p-6 sm:p-12 lg:min-h-[44rem]"
      >
        <div className="flex items-start justify-between gap-6">
          <p className="flex items-center gap-4 text-subtitle">
            <Logo size={44} className="text-primary" /> PyLabs
          </p>
          <p className="text-right text-base text-muted-foreground">Certificate of completion</p>
        </div>
        <div>
          <p className="text-lede text-muted-foreground">This certifies that</p>
          <h2 className="text-headline">{issuance.recipient_name}</h2>
          <p className="mt-4 text-lede">
            has completed <span className="font-semibold">{course.name}</span>
          </p>
          <p className="mt-2 max-w-xl text-base text-muted-foreground">
            The course lessons were completed and the server-scored final exam was passed with a score of at least 80%.
          </p>
        </div>
        <div className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-6">
            <dl className="grid flex-1 gap-x-10 gap-y-4 text-base sm:grid-cols-[auto_auto_minmax(0,1fr)]">
              <div>
                <dt className="text-sm text-muted-foreground">Issue date</dt>
                <dd className="font-semibold">{formatDate(completionAt)}</dd>
              </div>
              <div>
                <dt className="text-sm text-muted-foreground">Assessment standard</dt>
                <dd className="font-semibold tabular-nums">80% final exam</dd>
              </div>
              <div>
                <dt className="text-sm text-muted-foreground">Verification ID</dt>
                <dd className="font-mono text-sm font-semibold break-all">{verificationId}</dd>
              </div>
            </dl>
            {/* Every line of the course, run. */}
            <Minimap
              style={{ "--mm-ink": "var(--highlight)", "--mm-h": "0.1875rem", "--mm-gap": "0.125rem" } as CSSProperties}
              className="w-20 shrink-0"
              modules={modules.map((unit) => ({
                id: unit.id,
                title: unit.title,
                lessons: unit.lessons.map((lesson) => ({ id: lesson.id, title: lesson.title, done: true })),
              }))}
            />
          </div>
          <p className="border-t border-highlight-border pt-3 text-sm">
            <a className="font-semibold underline underline-offset-4" href={certificateVerifyHref(verificationId)}>
              Verify this certificate
            </a>
            . Completion is based on lesson participation and a server-scored, unproctored final exam.
          </p>
        </div>
      </section>
    </div>
  );
}
