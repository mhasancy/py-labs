import type { Metadata } from "next";
import Link from "@/components/link";
import { CourseCard } from "@/components/course-card";
import { PageHero } from "@/components/run-it";
import { CourseRoad } from "@/components/visuals/course-road";
import { courseCatalog } from "@/lib/course-catalog";
import { placementHref } from "@/lib/course-url";
import { currentUser } from "@/lib/session";
import { progressSnapshot } from "@/db/queries/analytics";
import { EMPTY_PROGRESS } from "@/lib/scoring";
import { FINAL_PASS_RATIO } from "@/lib/assessment-contract";

export const metadata: Metadata = {
  title: "Free Python courses: beginner, intermediate and advanced",
  description:
    "Three free Python courses in your browser: Python Foundations for beginners, Practical Python and Python in Depth, with Labs, quizzes and certificates.",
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
      <PageHero
        id="courses-title"
        ledeSize="lede"
        size="headline"
        title="Choose a course"
        lede={
          <p>
            Every course is open from the start. Each lesson has a Lab and a quiz, and each course ends with a final exam and a free certificate.
            Want something to build? See the{" "}
            <Link href="/projects" className="text-link" data-testid="link-courses-projects">
              Python projects
            </Link>
            .
          </p>
        }
      />

      {/* The order of the three courses, their projects and certificates, in one picture (owner 2026-12-20). */}
      <div className="shell-container section-y">
        <CourseRoad catalog={catalog} />
      </div>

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

      {/* As on staging, by the owner's decision (2026-12-01). */}
      <section aria-labelledby="courses-start" className="section-y grid gap-x-16 gap-y-10 lg:grid-cols-12">
        <h2 id="courses-start" className="text-title lg:col-span-5">
          Not sure where to start?
        </h2>
        <dl className="lg:col-span-7">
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
            ...(catalog[1]
              ? [
                  {
                    term: "You know the basics well",
                    body: (
                      <>
                        Take the {catalog[1].course.name}{" "}
                        <Link
                          href={placementHref(catalog[1].course.id)}
                          className="font-semibold text-foreground underline underline-offset-4"
                          data-testid="link-courses-placement-2"
                        >
                          placement exam
                        </Link>{" "}
                        to see whether {catalog[2]?.course.name ?? "the next course"} is the right place to start.
                      </>
                    ),
                  },
                ]
              : []),
            {
              term: "You want the certificate",
              body: <>Each course has its own. Score {passPercent}% or more on that course&apos;s final exam and it is issued in your name.</>,
            },
          ].map((row) => (
            <div key={row.term} className="grid gap-x-8 gap-y-1 border-t border-border py-5 last:border-b sm:grid-cols-[14rem_minmax(0,1fr)]">
              <dt className="text-base font-bold">{row.term}</dt>
              <dd className="text-base leading-relaxed text-muted-foreground">{row.body}</dd>
            </div>
          ))}
        </dl>
      </section>
    </div>
  );
}
