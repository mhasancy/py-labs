import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight, Award, CheckCircle2, Circle, Lock } from "lucide-react";
import { PageHero } from "@/components/run-it";
import { Badge } from "@/components/ui";
import { COURSES } from "@/content";
import { FINAL_PASS_RATIO } from "@/lib/assessment-contract";
import { summarizeCourse } from "@/lib/course-catalog";
import { finalTargetId } from "@/lib/courses";
import { certificateHref } from "@/lib/course-url";
import { currentUser, signInPath } from "@/lib/session";
import { progressSnapshot } from "@/db/queries/analytics";
import { certificateForUser, courseUnlocked } from "@/db/queries/certificates";

export const metadata: Metadata = {
  title: "Certificates",
  description: "Your PyLabs course certificates, one per course.",
};

type State = { tone: "good" | "bad" | "primary" | "warn" | "neutral"; label: string };

/**
 * Every course's certificate state in one list (THREE_COURSE_PLAN section 5):
 * locked, in progress, ready for the final, earned or revoked. Display only;
 * issuing happens on the course's own certificate page, rechecked in SQL.
 */
export default async function CertificatesPage() {
  const user = await currentUser();
  if (!user) redirect(await signInPath("/certificate"));
  const progress = await progressSnapshot(user.id);
  const passPercent = Math.round(FINAL_PASS_RATIO * 100);
  const rows = await Promise.all(
    COURSES.filter((course) => course.released).map(async (course) => {
      const summary = summarizeCourse(course, progress);
      const [certificate, unlocked] = await Promise.all([certificateForUser(user.id, course.id), courseUnlocked(user.id, course.id)]);
      const final = progress.quizzes[`final:${finalTargetId(course)}`];
      const state: State = certificate && certificate.revoked === 0
        ? { tone: "good", label: "Earned" }
        : certificate
          ? { tone: "bad", label: "Revoked" }
          : !unlocked
            ? { tone: "neutral", label: "Locked" }
            : summary.lessons > 0 && summary.completed === summary.lessons
              ? { tone: "primary", label: "Ready for the final" }
              : { tone: "warn", label: "In progress" };
      return { course, summary, state, final, earned: Boolean(certificate && certificate.revoked === 0) };
    }),
  );

  return (
    <div className="mx-auto max-w-5xl space-y-8">
      <PageHero
        id="certificates-title"
        eyebrow="Certificates"
        title="One certificate per course"
        lede={`Complete every lesson of a course, then score ${passPercent}% or more on its final exam. Each certificate has its own verification code.`}
      />
      {rows.length === 0 ? (
        <p className="rounded-xl border border-border bg-card p-6 text-sm text-muted-foreground">No course is open yet.</p>
      ) : (
        <ul className="grid gap-4" data-testid="certificate-list">
          {rows.map(({ course, summary, state, final, earned }) => (
            <li key={course.id}>
              <Link
                href={certificateHref(course.id)}
                className="group flex flex-col gap-4 rounded-xl border border-border bg-card p-5 transition-colors hover:border-primary-border focus-visible:outline-2 focus-visible:outline-offset-2 sm:flex-row sm:items-center sm:justify-between sm:p-6"
                data-testid={`certificate-course-${course.id}`}
              >
                <div className="flex items-start gap-4">
                  <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-highlight-subtle text-highlight-text" aria-hidden="true">
                    {earned ? <Award size={22} /> : state.label === "Locked" ? <Lock size={20} /> : <Circle size={20} />}
                  </span>
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-lg font-semibold tracking-tight">{course.name}</h2>
                      <Badge tone={state.tone}>{state.label}</Badge>
                    </div>
                    <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
                      <span className="inline-flex items-center gap-1.5">
                        <CheckCircle2 size={14} aria-hidden="true" />
                        <span className="font-mono tabular-nums">{summary.completed}/{summary.lessons}</span> lessons
                      </span>
                      <span>
                        Best final: <span className="font-mono tabular-nums">{final && final.total > 0 ? `${Math.round((final.best / final.total) * 100)}%` : "-"}</span>
                      </span>
                    </p>
                  </div>
                </div>
                <span className="inline-flex items-center gap-1.5 text-sm font-medium text-primary-text">
                  {earned ? "View certificate" : "See the checks"} <ArrowRight size={14} className="transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
