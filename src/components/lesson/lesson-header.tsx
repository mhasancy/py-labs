import type { LessonSummary } from "@/lib/assessment-contract";

/**
 * The head of a lesson: where it sits, its title and summary, three facts in
 * one line, and what you will be able to do, as a list of lines to get through.
 * Server component; the section rail below it is the client part.
 */
export function LessonHeader({ lesson }: { lesson: LessonSummary }) {
  const learn = lesson.learn ?? [];
  return (
    <header className="page-head grid gap-x-16 gap-y-6 border-b border-border pb-6 lg:grid-cols-12 lg:items-start">
      <div className={learn.length > 0 ? "lg:col-span-8" : "lg:col-span-12"}>
        <h1 className="text-page text-foreground">{lesson.title}</h1>
        <p className="mt-2 max-w-2xl text-base leading-relaxed text-muted-foreground">{lesson.summary}</p>
        <ul className="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-sm text-foreground" aria-label="About this lesson">
          {lesson.moduleNumber && lesson.lessonNumber ? (
            <li>
              Module {lesson.moduleNumber}, lesson {lesson.lessonNumber}
            </li>
          ) : null}
          <li>About {lesson.minutes} minutes</li>
          <li>{(lesson.moduleNumber ?? 1) <= 3 ? "Beginner friendly" : "Builds on earlier lessons"}</li>
          <li>{lesson.quizCount}-question quiz at the end</li>
        </ul>
      </div>
      {learn.length > 0 ? (
        <div className="lg:col-span-4">
          <h2 className="pb-1 text-base font-bold">What you will learn</h2>
          {/* In the order the lesson takes them; the pointer stays the mark of the section on screen. */}
          <ol>
            {learn.map((title, index) => (
              <li key={title} className="flex items-baseline gap-3 border-t border-border-subtle py-1.5 text-base">
                <span className="w-4 shrink-0 text-sm tabular-nums text-muted-foreground" aria-hidden="true">
                  {index + 1}
                </span>
                <span>{title}</span>
              </li>
            ))}
          </ol>
        </div>
      ) : null}
    </header>
  );
}
