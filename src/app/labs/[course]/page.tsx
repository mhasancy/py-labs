import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { LabHub } from "@/components/lab/lab-hub";
import { COURSES } from "@/content";
import { courseSlug } from "@/lib/course-url";
import { courseFromSlug } from "@/lib/routes";

export function generateStaticParams() {
  return COURSES.filter((course) => course.released).map((course) => ({ course: courseSlug(course.id) }));
}

type Params = Promise<{ course: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const course = courseFromSlug((await params).course);
  if (!course?.released) return { title: "Labs not found" };
  return {
    title: `${course.name} Labs: Python coding exercises`,
    description: `Python coding exercises for ${course.name}: every lesson Lab and Module Lab task, checked as you run your code. Free, in your browser.`,
  };
}

/** One course's Labs: the hub, limited to that course. */
export default async function CourseLabsPage({
  params,
  searchParams,
}: {
  params: Params;
  searchParams: Promise<{ kind?: string | string[] }>;
}) {
  const [{ course: slug }, { kind }] = await Promise.all([params, searchParams]);
  const course = courseFromSlug(slug);
  if (!course?.released) notFound();
  return <LabHub kindParam={kind} only={course} />;
}
