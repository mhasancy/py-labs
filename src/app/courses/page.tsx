import type { Metadata } from "next";
import { PageHeader } from "@/components/ui";
import { CourseCards } from "@/components/course-cards";
import { currentUser } from "@/lib/session";
import { progressSnapshot } from "@/db/queries/analytics";

export const metadata: Metadata = {
  title: "Courses",
  description: "PyLabs Python courses, in order, with what each one covers and how it unlocks.",
};

export default async function CoursesPage() {
  const user = await currentUser();
  const progress = user ? await progressSnapshot(user.id) : null;

  return (
    <div className="mx-auto max-w-6xl space-y-8">
      <PageHeader
        eyebrow="Courses"
        title="Pick a course"
        lead="Courses run in order. Each one unlocks when you earn the previous course's certificate or pass its placement exam."
      />
      <CourseCards lessons={progress?.lessons ?? null} />
    </div>
  );
}
