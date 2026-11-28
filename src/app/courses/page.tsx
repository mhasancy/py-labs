import type { Metadata } from "next";
import { Award, KeyRound, Route } from "lucide-react";
import { CourseCard } from "@/components/course-card";
import { Eyebrow } from "@/components/run-it";
import { courseCatalog } from "@/lib/course-catalog";
import { currentUser } from "@/lib/session";
import { progressSnapshot } from "@/db/queries/analytics";
import { EMPTY_PROGRESS } from "@/lib/scoring";

export const metadata: Metadata = {
  title: "Courses",
  description: "Every PyLabs Python course, what it needs first and how far you are.",
};

const RULES = [
  { icon: Route, title: "Choose a starting point", body: "Open any released course and jump to a module that interests you." },
  { icon: KeyRound, title: "Practise as you go", body: "Read lessons freely. Sign in to save your work and take quizzes." },
  { icon: Award, title: "Earn a certificate", body: "Score at least 80% on a course final to earn its certificate." },
];

/**
 * The course picker (R4, Run it): the courses as one vertical path, the open
 * course first, with the rules for how the next one opens beside it.
 */
export default async function CoursesPage() {
  const user = await currentUser();
  const progress = user ? await progressSnapshot(user.id) : EMPTY_PROGRESS;
  const catalog = courseCatalog(progress);
  const open = catalog.filter((summary) => summary.availability === "open").length;

  return (
    <div className="mx-auto max-w-6xl space-y-12">
      <header className="manual-page-head space-y-4 py-8">
        <Eyebrow>Courses</Eyebrow>
        <h1 className="manual-title font-semibold">Choose a course</h1>
        <p className="text-base leading-relaxed text-muted-foreground">
          Each course has lessons, a Lab and quizzes, and ends with a final exam and a certificate. {open} of{" "}
          {catalog.length} {catalog.length === 1 ? "course is" : "courses are"} open now.
        </p>
      </header>

      <div className="space-y-12">
        <ol className="grid gap-4 md:grid-cols-2 lg:grid-cols-3" aria-label="Courses">
          {catalog.map((summary, index) => (
            <li key={summary.course.id}>
              <CourseCard summary={summary} signedIn={Boolean(user)} step={index + 1} />
            </li>
          ))}
        </ol>

        <aside aria-labelledby="courses-rules" className="lg:col-span-4">
          <div className="space-y-5 rounded-xl border border-border bg-card p-5 ">
            <h2 id="courses-rules" className="text-lg font-semibold tracking-tight">
              How to study
            </h2>
            <ul className="grid gap-6 md:grid-cols-3">
              {RULES.map(({ icon: Icon, title, body }) => (
                <li key={title} className="flex gap-3">
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-primary-border bg-primary-subtle text-primary-text">
                    <Icon size={16} aria-hidden="true" />
                  </span>
                  <div>
                    <p className="text-sm font-medium">{title}</p>
                    <p className="text-sm leading-relaxed text-muted-foreground">{body}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </aside>
      </div>
    </div>
  );
}
