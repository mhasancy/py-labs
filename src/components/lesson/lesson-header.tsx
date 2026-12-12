import { PageHero, Pointer } from "@/components/run-it";
import type { LessonSummary } from "@/lib/assessment-contract";

/**
 * The head of a lesson: its title and summary, the facts in one line, and what
 * you will be able to do, as a list of lines to get through. Server component;
 * the section rail below it is the client part.
 */
export function LessonHeader({ lesson }: { lesson: LessonSummary }) {
  const learn = lesson.learn ?? [];
  return (
    <PageHero
      id="lesson-title"
      className="head-foot"
      ledeSize="lede"
      title={`Lesson: ${lesson.title}`}
      lede={lesson.summary}
      facts={
        <ul className="flex flex-wrap gap-x-block gap-y-1" aria-label="About this lesson">
          {lesson.moduleNumber && lesson.lessonNumber ? (
            <li>
              Module {lesson.moduleNumber}, lesson {lesson.lessonNumber}
            </li>
          ) : null}
          <li>About {lesson.minutes} minutes</li>
          <li>{(lesson.beginner ?? (lesson.moduleNumber ?? 1) <= 3) ? "Beginner friendly" : "Builds on earlier lessons"}</li>
          <li>{lesson.quizCount}-question quiz at the end</li>
        </ul>
      }
      panel={
        learn.length > 0 ? (
          <div>
            <p id="lesson-learn" className="pb-1 text-base font-semibold">
              What you will learn
            </p>
            <ul className="divide-y divide-border-subtle" aria-labelledby="lesson-learn">
              {learn.map((title) => (
                <li key={title} className="flex items-baseline gap-3 py-1.5 text-base">
                  <Pointer className="translate-y-px text-primary-text" />
                  <span>{title}</span>
                </li>
              ))}
            </ul>
          </div>
        ) : undefined
      }
    />
  );
}
