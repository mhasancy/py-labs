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
  {
    icon: Route,
    title: "One path",
    body: "Courses open in order. Each new course needs the one before it.",
  },
  {
    icon: KeyRound,
    title: "Two ways in",
    body: "Earn the previous course's certificate, or pass its placement exam if you already know it.",
  },
  {
    icon: Award,
    title: "A certificate each",
    body: "Every course ends with a final exam; 80% or more earns its certificate.",
  },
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
      <header className="max-w-2xl space-y-3">
        <Eyebrow>Courses</Eyebrow>
        <h1 className="text-3xl font-bold leading-snug tracking-tight sm:text-4xl">Choose a course</h1>
        <p className="text-base leading-relaxed text-muted-foreground">
          Each course has lessons, a Lab and quizzes, and ends with a final exam and a certificate. {open} of{" "}
          {catalog.length} {catalog.length === 1 ? "course is" : "courses are"} open now; the rest open in order.
        </p>
      </header>

      <div className="grid gap-10 lg:grid-cols-12 lg:gap-12">
        <ol className="rail-draw space-y-6 lg:col-span-8" data-axis="y" aria-label="Courses">
          {catalog.map((summary, index) => (
            <li key={summary.course.id} className="grid grid-cols-[2.5rem_minmax(0,1fr)] gap-4">
              <span
                className={
                  summary.availability === "open"
                    ? "relative z-10 flex size-10 items-center justify-center rounded-full bg-primary font-mono text-sm font-medium text-primary-foreground"
                    : "relative z-10 flex size-10 items-center justify-center rounded-full border border-border bg-background font-mono text-sm text-muted-foreground"
                }
                aria-hidden="true"
              >
                {String(index + 1).padStart(2, "0")}
              </span>
              <CourseCard summary={summary} signedIn={Boolean(user)} />
            </li>
          ))}
        </ol>

        <aside aria-labelledby="courses-rules" className="lg:col-span-4">
          <div className="space-y-5 rounded-xl border border-border bg-card p-5 lg:sticky lg:top-[calc(var(--nav-h)+2rem)]">
            <h2 id="courses-rules" className="text-lg font-semibold tracking-tight">
              How courses open
            </h2>
            <ul className="space-y-4">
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
