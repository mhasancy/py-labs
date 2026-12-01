import type { Metadata } from "next";
import Link from "@/components/link";
import { CourseCard } from "@/components/course-card";
import { courseCatalog } from "@/lib/course-catalog";
import { placementHref } from "@/lib/course-url";
import { currentUser } from "@/lib/session";
import { progressSnapshot } from "@/db/queries/analytics";
import { EMPTY_PROGRESS } from "@/lib/scoring";
import { FINAL_PASS_RATIO } from "@/lib/assessment-contract";

export const metadata: Metadata = {
  title: "Courses",
  description: "Every PyLabs Python course, what it builds on and how far you are.",
};

/**
 * The course picker: one full-width field per course in path order, each with
 * its modules as lines of the minimap, then the two things people ask before
 * they choose (where to start, what the certificate takes).
 */
export default async function CoursesPage() {
  const user = await currentUser();
  const progress = user ? await progressSnapshot(user.id) : EMPTY_PROGRESS;
  const catalog = courseCatalog(progress);
  const passPercent = Math.round(FINAL_PASS_RATIO * 100);

  return (
    <div className="page-full flush-bottom">
      {/* Every course is on the first screen as one line; the sheets below show what is in each. */}
      <header className="pb-8">
        <h1 className="rise-block text-display">Choose a course</h1>
        <p className="mt-4 max-w-2xl text-base leading-relaxed text-muted-foreground">
          Every course is open from the start. Each lesson has a Lab and a quiz, and each course ends with a final exam and a certificate.
        </p>
        <ul className="mt-5 border-b border-border" aria-label="Courses">
          {catalog.map((summary, index) => (
            <li key={summary.course.id} className="border-t border-border" data-course-tone={index + 1}>
              {summary.availability === "open" && summary.href ? (
                <Link href={summary.href} className="row-link block hover:bg-muted" data-testid={`link-course-${summary.course.id}`}>
                  {/* The room of the chevron is given back, so the columns stand on the page's lines. */}
                  <span className="frame min-h-13 items-center lg:-mr-9">
                  <span className="flex items-center gap-3 text-lg leading-snug font-bold tracking-tight lg:col-span-6">
                    <span className="h-5 w-2 shrink-0 rounded-[1px] bg-(--mm-ink)" aria-hidden="true" />
                    {summary.course.name}
                  </span>
                  <span className="text-base tabular-nums max-lg:pl-5 lg:col-span-6">
                    {summary.modules.length} modules, {summary.lessons} lessons
                    {user ? `, ${summary.completed} done` : ""}
                  </span>
                  </span>
                </Link>
              ) : (
                <p className="frame min-h-13 items-center">
                  <span className="text-lg font-bold lg:col-span-6">{summary.course.name}</span>
                  <span className="text-base lg:col-span-6">Coming soon</span>
                </p>
              )}
            </li>
          ))}
        </ul>
      </header>

      <div className="band-full sheets sheets-pick">
        {catalog.map((summary, index) =>
          summary.availability === "open" ? (
            <section key={summary.course.id} className="sheet field" data-course-tone={index + 1} aria-label={summary.course.name}>
              <div className="sheet-in shell-container mm-draw">
                <CourseCard summary={summary} signedIn={Boolean(user)} progress={user ? progress : undefined} tone={index + 1} />
              </div>
            </section>
          ) : (
            <div key={summary.course.id} className="shell-container">
              <CourseCard summary={summary} signedIn={Boolean(user)} tone={index + 1} />
            </div>
          ),
        )}
      </div>

      <section aria-labelledby="courses-start" className="section-y frame gap-y-8">
        <h2 id="courses-start" className="text-title lg:col-span-6">
          Not sure where to start?
        </h2>
        <dl className="lg:col-span-6">
          {[
            {
              term: "Never programmed before",
              body: (
                <>
                  Open {catalog[0].course.name}. It assumes nothing and starts with one line of code.
                </>
              ),
            },
            {
              term: "You know some Python",
              body: (
                <>
                  Take the {catalog[0].course.name}{" "}
                  <Link href={placementHref(catalog[0].course.id)} className="font-semibold text-foreground underline underline-offset-4">
                    placement exam
                  </Link>
                  . It is a check, not a gate: nothing is locked whatever you score.
                </>
              ),
            },
            {
              term: "You want the certificate",
              body: <>Each course has its own. Score {passPercent}% or more on that course&apos;s final exam and it is issued in your name.</>,
            },
          ].map((row) => (
            <div key={row.term} className="grid gap-x-8 gap-y-1 border-t border-border py-4 last:border-b sm:grid-cols-[12rem_minmax(0,1fr)]">
              <dt className="text-base font-bold">{row.term}</dt>
              <dd className="text-base leading-relaxed text-muted-foreground">{row.body}</dd>
            </div>
          ))}
        </dl>
      </section>
    </div>
  );
}
