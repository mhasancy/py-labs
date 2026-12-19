import { GuideLink } from "@/components/guide-link";
import type { Metadata } from "next";
import Link from "@/components/link";
import { redirect } from "next/navigation";
import { Minimap, PageHero } from "@/components/run-it";
import { Badge, ButtonLink } from "@/components/ui";
import { cn } from "@/lib/utils";
import { COURSES } from "@/content";
import { FINAL_PASS_RATIO } from "@/lib/assessment-contract";
import { summarizeCourse } from "@/lib/course-catalog";
import { finalTargetId } from "@/lib/courses";
import { CERTIFICATES_PATH, certificateHref, courseHref } from "@/lib/course-url";
import { currentUser, signInPath } from "@/lib/session";
import { progressSnapshot } from "@/db/queries/analytics";
import { EMPTY_PROGRESS } from "@/lib/scoring";
import { certificateForUser } from "@/db/queries/certificates";

export const metadata: Metadata = {
  title: "Certificates",
  description: "Your PyLabs course certificates, one per course.",
};

type State = { tone: "good" | "bad" | "primary" | "warn" | "neutral"; label: string };

/**
 * Every course's certificate state in one list (THREE_COURSE_PLAN section 5):
 * in progress, ready for the final, earned or revoked. Display only;
 * issuing happens on the course's own certificate page, rechecked in SQL.
 */
export default async function CertificatesPage() {
  const user = await currentUser();
  if (!user) {
    const signIn = await signInPath(CERTIFICATES_PATH);
    // A stale cookie still goes to sign-in with its reason; a guest sees what the certificates are (gate G6).
    if (new URL(signIn, "http://pylabs.invalid").searchParams.has("reason")) redirect(signIn);
    return <GuestCertificates signIn={signIn} />;
  }
  const progress = await progressSnapshot(user.id);
  const passPercent = Math.round(FINAL_PASS_RATIO * 100);
  const rows = await Promise.all(
    COURSES.filter((course) => course.released).map(async (course) => {
      const summary = summarizeCourse(course, progress);
      const certificate = await certificateForUser(user.id, course.id);
      const final = progress.quizzes[`final:${finalTargetId(course)}`];
      const state: State = certificate && certificate.revoked === 0
        ? { tone: "good", label: "Earned" }
        : certificate
          ? { tone: "bad", label: "Revoked" }
          : summary.lessons > 0 && summary.completed === summary.lessons
            ? { tone: "primary", label: "Ready for the final" }
            : summary.completed > 0
              ? { tone: "warn", label: "In progress" }
              : { tone: "neutral", label: "Not started" };
      return { course, summary, state, final, earned: Boolean(certificate && certificate.revoked === 0) };
    }),
  );

  return (
    <div className="space-y-8">
      {/* Spacing as on staging (owner, 2026-12-01), not the page-stack rhythm. */}
      <PageHero
        id="certificates-title"
        title="One certificate per course"
        lede={`Complete every lesson of a course, then score ${passPercent}% or more on its final exam. Each certificate has its own verification code.`}
      >
        <GuideLink id="certificates" label="How certificates work" />
      </PageHero>
      {rows.length === 0 ? (
        <p className="py-1 text-base text-muted-foreground">No course is open yet.</p>
      ) : (
        <ul className="grid gap-6 md:grid-cols-3" data-testid="certificate-list">
          {rows.map(({ course, summary, state, final, earned }, index) => (
            <li key={course.id} data-course-tone={index + 1}>
              <Link
                href={certificateHref(course.id)}
                className={cn(
                  "flex h-full flex-col justify-between gap-block rounded-lg border p-panel",
                  earned ? "border-highlight-border bg-highlight-subtle" : "border-border hover:border-muted-foreground",
                )}
                data-testid={`certificate-course-${course.id}`}
              >
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <Badge tone={state.tone}>{state.label}</Badge>
                    <h2 className="mt-3 text-title">{course.name}</h2>
                  </div>
                <Minimap
                  modules={summary.modules.map((unit) => ({
                    id: unit.id,
                    title: unit.title,
                    lessons: unit.lessons.map((lesson) => ({
                      id: lesson.id,
                      title: lesson.title,
                      done: Boolean(progress.lessons[lesson.id]?.completed),
                    })),
                  }))}
                  className="w-20 shrink-0 [--mm-gap:0.125rem] [--mm-h:0.125rem]"
                />
                </div>
                <div className="space-y-1 text-base">
                  <p className="flex justify-between gap-4">
                    <span className="text-muted-foreground">Lessons</span>
                    <span className="font-semibold tabular-nums">
                      {summary.completed}/{summary.lessons}
                    </span>
                  </p>
                  <p className="flex justify-between gap-4">
                    <span className="text-muted-foreground">Best final</span>
                    <span className="font-semibold tabular-nums">{final && final.total > 0 ? `${Math.round((final.best / final.total) * 100)}%` : "-"}</span>
                  </p>
                  <p className="pt-3 font-semibold underline underline-offset-4">{earned ? "View certificate" : "See the checks"}</p>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** A guest sees the three free certificates and what each takes, not a silent redirect (gate G6, B-31, B-33). */
function GuestCertificates({ signIn }: { signIn: string }) {
  const passPercent = Math.round(FINAL_PASS_RATIO * 100);
  const courses = COURSES.filter((course) => course.released);
  return (
    <div className="space-y-8">
      <PageHero
        id="certificates-title"
        title="One free certificate per course"
        lede={`Complete every lesson of a course, then score ${passPercent}% or more on its final exam. Each certificate has its own verification code that anyone can check. Sign in with a free ID so PyLabs can keep your progress and issue it in your name.`}
      >
        <GuideLink id="certificates" label="How certificates work" />
      </PageHero>
      <ul className="grid gap-6 md:grid-cols-3" data-testid="certificate-preview">
        {courses.map((course, index) => {
          const summary = summarizeCourse(course, EMPTY_PROGRESS);
          return (
            <li key={course.id} data-course-tone={index + 1} className="flex h-full flex-col justify-between gap-block rounded-lg border border-border p-panel">
              <div>
                <Badge tone="neutral">{course.badge}</Badge>
                <h2 className="mt-3 text-title">{course.name}</h2>
              </div>
              <div className="space-y-1 text-base">
                <p className="flex justify-between gap-4">
                  <span className="text-muted-foreground">Lessons to complete</span>
                  <span className="font-semibold tabular-nums">{summary.lessons}</span>
                </p>
                <p className="flex justify-between gap-4">
                  <span className="text-muted-foreground">Final exam pass mark</span>
                  <span className="font-semibold tabular-nums">{passPercent}%</span>
                </p>
                <p className="pt-3">
                  <Link href={courseHref(course.id)} className="font-semibold underline underline-offset-4" data-testid={`link-certificate-course-${course.id}`}>
                    Open {course.name}
                  </Link>
                </p>
              </div>
            </li>
          );
        })}
      </ul>
      <div className="flex flex-wrap items-center gap-3">
        <ButtonLink href={signIn} size="lg">
          Sign in
        </ButtonLink>
        <ButtonLink href={`/signup?next=${encodeURIComponent(CERTIFICATES_PATH)}`} size="lg" variant="outline">
          Create a free ID
        </ButtonLink>
        <ButtonLink href="/certificate/verify" size="lg" variant="ghost" data-testid="link-certificate-verify">
          Check a certificate
        </ButtonLink>
      </div>
    </div>
  );
}
