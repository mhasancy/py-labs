import type { Metadata } from "next";
import { PageHeader } from "@/components/ui";
import { CourseCards } from "@/components/course-cards";
import { currentUser } from "@/lib/session";
import { progressSnapshot } from "@/db/queries/analytics";
import { EMPTY_PROGRESS } from "@/lib/scoring";
import { courseSummaries } from "@/lib/course-summary";

export const metadata: Metadata = {
  title: "Courses",
  description: "PyLabs Python courses: what each covers, how long it takes and how to unlock the next one.",
};

export default async function CoursesPage() {
  const user = await currentUser();
  const progress = user ? await progressSnapshot(user.id) : EMPTY_PROGRESS;
  const summaries = await courseSummaries(user?.id ?? null, progress);

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Courses"
        title="Pick a course"
        lead="Each course has lessons, a Lab for every lesson, quizzes and a final exam. Pass a course's final with 80% or more for its certificate, which unlocks the next course."
      />
      <CourseCards summaries={summaries} signedIn={Boolean(user)} />
    </div>
  );
}
