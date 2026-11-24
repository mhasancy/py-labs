import type { Metadata } from "next";
import { CourseCard } from "@/components/course-card";
import { PageHeader } from "@/components/ui";
import { courseCatalog } from "@/lib/course-catalog";
import { currentUser } from "@/lib/session";
import { progressSnapshot } from "@/db/queries/analytics";
import { EMPTY_PROGRESS } from "@/lib/scoring";

export const metadata: Metadata = {
  title: "Courses",
  description: "Every PyLabs Python course, what it needs first and how far you are.",
};

export default async function CoursesPage() {
  const user = await currentUser();
  const progress = user ? await progressSnapshot(user.id) : EMPTY_PROGRESS;
  const catalog = courseCatalog(progress);

  return (
    <div className="mx-auto max-w-5xl space-y-8">
      <PageHeader
        eyebrow="Courses"
        title="Choose a course"
        lead="Each course has lessons, a Lab and quizzes, and ends with a final exam and a certificate. New courses open in order: each one needs the one before it."
      />
      <ul className="grid gap-4 md:grid-cols-2" aria-label="Courses">
        {catalog.map((summary) => (
          <li key={summary.course.id}>
            <CourseCard summary={summary} signedIn={Boolean(user)} />
          </li>
        ))}
      </ul>
    </div>
  );
}
