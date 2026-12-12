import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { QuizHub } from "@/components/quizzes/quiz-hub";
import { getModule } from "@/content";
import { quizzesHref } from "@/lib/course-url";
import { moduleParams, requireModule } from "@/lib/routes";
import { moduleQuizzesDescription } from "@/lib/seo-descriptions";
import { NoteScope } from "@/components/note-scope";
import { moduleNoteKey } from "@/lib/note-context";

export function generateStaticParams() {
  return moduleParams((_module, course) => course.released);
}

type Params = Promise<{ course: string; module: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const courseModule = getModule((await params).module);
  if (!courseModule) return { title: "Quizzes not found" };
  return { title: `${courseModule.title} quizzes`, description: moduleQuizzesDescription(courseModule.title, courseModule.blurb) };
}

/** One module's lesson quizzes and its exam. */
export default async function ModuleQuizzesPage({
  params,
  searchParams,
}: {
  params: Params;
  searchParams: Promise<{ kind?: string | string[] }>;
}) {
  const [segments, { kind }] = await Promise.all([params, searchParams]);
  const { course, courseModule } = requireModule(segments.course, segments.module, quizzesHref);
  if (!course.released) notFound();
  return (
    <>
      <NoteScope noteKey={moduleNoteKey(courseModule.id)} label={courseModule.title} />
      <QuizHub kindParam={kind} only={course} onlyModule={courseModule} />
    </>
  );
}
