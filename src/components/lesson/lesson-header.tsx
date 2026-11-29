import type { LessonSummary } from "@/lib/assessment-contract";
import { Pointer } from "@/components/run-it";

/**
 * The head of a lesson: where it sits, its title and summary, three facts in
 * one line, and what you will be able to do, as a list of lines to get through.
 * Server component; the section rail below it is the client part.
 */
export function LessonHeader({ lesson }: { lesson: LessonSummary }) {
  const learn = lesson.learn ?? [];
  return (
    <header className="grid gap-x-16 gap-y-8 border-b border-border pb-10 lg:grid-cols-12 lg:items-end">
      <div className={learn.length > 0 ? "lg:col-span-8" : "lg:col-span-12"}>
        {lesson.moduleNumber && lesson.lessonNumber ? (
          <p className="text-base text-muted-foreground">
            Module {lesson.moduleNumber}, lesson {lesson.lessonNumber}
          </p>
        ) : null}
        <h1 className="mt-1 text-headline text-foreground">{lesson.title}</h1>
        <p className="mt-4 max-w-2xl text-lede text-muted-foreground">{lesson.summary}</p>
        <ul className="mt-4 flex flex-wrap gap-x-6 gap-y-1 text-sm text-foreground" aria-label="About this lesson">
          <li>About {lesson.minutes} minutes</li>
          <li>{(lesson.moduleNumber ?? 1) <= 3 ? "Beginner friendly" : "Builds on earlier lessons"}</li>
          <li>{lesson.quizCount}-question quiz at the end</li>
        </ul>
      </div>
      {learn.length > 0 ? (
        <div className="lg:col-span-4">
          <h2 className="pb-2 text-base font-bold">What you will learn</h2>
          <ul className="border-t border-border-subtle">
            {learn.map((title) => (
              <li key={title} className="flex items-baseline gap-3 border-b border-border-subtle py-2 text-base">
                <Pointer className="translate-y-px text-primary-text" />
                <span>{title}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </header>
  );
}
