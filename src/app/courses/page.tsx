import type { Metadata } from "next";
import { Award, Braces, GraduationCap } from "lucide-react";
import { CourseCard } from "@/components/course-card";
import { PageHero } from "@/components/run-it";
import { progressSnapshot } from "@/db/queries/analytics";
import { FINAL_PASS_RATIO } from "@/lib/assessment-contract";
import { courseCatalog } from "@/lib/course-catalog";
import { EMPTY_PROGRESS } from "@/lib/scoring";
import { currentUser } from "@/lib/session";

export const metadata: Metadata = {
  title: "Courses",
  description: "Explore the PyLabs Python courses, from foundations to practical projects and advanced topics.",
};

export default async function CoursesPage() {
  const user = await currentUser();
  const progress = user ? await progressSnapshot(user.id) : EMPTY_PROGRESS;
  const catalog = courseCatalog(progress);
  const released = catalog.filter((summary) => summary.availability === "open");
  const lessons = released.reduce((total, summary) => total + summary.lessons, 0);

  return (
    <div className="space-y-8">
      <PageHero
        id="courses-title"
        eyebrow="Python curriculum"
        title="Choose a course"
        lede="Start with the fundamentals, work on practical projects, or study Python in depth. You can begin any released course."
        panel={
          <dl className="grid grid-cols-2 divide-x divide-border rounded-xl border border-border bg-popover">
            <div className="p-5">
              <dt className="text-sm text-muted-foreground">Released courses</dt>
              <dd className="font-mono text-3xl font-medium text-primary-text">{released.length}</dd>
            </div>
            <div className="p-5">
              <dt className="text-sm text-muted-foreground">Lessons</dt>
              <dd className="font-mono text-3xl font-medium text-primary-text">{lessons}</dd>
            </div>
          </dl>
        }
      />

      <ol className="grid gap-4 md:grid-cols-3" aria-label="Courses">
        {catalog.map((summary) => (
          <li key={summary.course.id} className="min-w-0">
            <CourseCard summary={summary} signedIn={Boolean(user)} />
          </li>
        ))}
      </ol>

      <section aria-labelledby="courses-rules" className="border-y border-border py-6">
        <h2 id="courses-rules" className="text-xl font-semibold">What each course includes</h2>
        <ul className="mt-5 grid gap-5 sm:grid-cols-3">
          {[
            { icon: Braces, title: "Lessons and Labs", body: "Read free lessons, run worked examples, and sign in to solve Lab tasks." },
            { icon: GraduationCap, title: "Optional placement check", body: "Use the placement exam to see which topics you already know." },
            { icon: Award, title: "Course certificate", body: `Score ${Math.round(FINAL_PASS_RATIO * 100)}% or higher on the course final to earn a certificate.` },
          ].map(({ icon: Icon, title, body }) => (
            <li key={title} className="flex items-start gap-3">
              <Icon size={20} className="mt-0.5 shrink-0 text-primary-text" aria-hidden="true" />
              <div>
                <p className="font-medium">{title}</p>
                <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{body}</p>
              </div>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
