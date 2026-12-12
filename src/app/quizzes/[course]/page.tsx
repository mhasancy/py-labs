import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { QuizHub } from "@/components/quizzes/quiz-hub";
import { COURSES } from "@/content";
import { courseSlug } from "@/lib/course-url";
import { courseFromSlug } from "@/lib/routes";
import { courseQuizzesDescription } from "@/lib/seo-descriptions";

export function generateStaticParams() {
  return COURSES.filter((course) => course.released).map((course) => ({ course: courseSlug(course.id) }));
}

type Params = Promise<{ course: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const course = courseFromSlug((await params).course);
  if (!course?.released) return { title: "Quizzes not found" };
  return { title: `${course.name} quizzes and exams`, description: courseQuizzesDescription(course.name) };
}

/** One course's quizzes and exams: the hub, limited to that course. */
export default async function CourseQuizzesPage({
  params,
  searchParams,
}: {
  params: Params;
  searchParams: Promise<{ kind?: string | string[] }>;
}) {
  const [{ course: slug }, { kind }] = await Promise.all([params, searchParams]);
  const course = courseFromSlug(slug);
  if (!course?.released) notFound();
  return <QuizHub kindParam={kind} only={course} />;
}
