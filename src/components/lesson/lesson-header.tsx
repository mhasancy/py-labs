import { Check, Clock3, GraduationCap, ListChecks } from "lucide-react";
import type { LessonSummary } from "@/lib/assessment-contract";
import { Eyebrow } from "@/components/run-it";

const pad = (n: number) => String(n).padStart(2, "0");

/**
 * The lesson hero (R4, Run it): where the lesson sits, its title and summary,
 * three facts, and what you will be able to do, set like a passing test list.
 * Server component; the jump navigation below it is the client part.
 */
export function LessonHeader({ lesson }: { lesson: LessonSummary }) {
  const learn = lesson.learn ?? [];
  return (
    <header className="studio-header grid gap-8 rounded-xl border border-border bg-card p-6 sm:p-10 lg:grid-cols-12 lg:gap-10">
      <div className={learn.length > 0 ? "min-w-0 space-y-5 lg:col-span-7" : "min-w-0 space-y-5 lg:col-span-12"}>
        {lesson.moduleNumber && lesson.lessonNumber ? (
          <Eyebrow>
            Module {pad(lesson.moduleNumber)} · Lesson {pad(lesson.lessonNumber)}
          </Eyebrow>
        ) : null}
        <h1 className="text-3xl font-bold leading-snug tracking-tight text-foreground sm:text-4xl">{lesson.title}</h1>
        <p className="max-w-3xl text-base leading-relaxed text-muted-foreground">{lesson.summary}</p>
        <ul className="flex flex-wrap gap-2 text-xs text-foreground" aria-label="About this lesson">
          <li className="inline-flex items-center gap-1.5 rounded-full border border-border bg-background px-3 py-1">
            <Clock3 size={13} className="text-primary-text" aria-hidden="true" /> About {lesson.minutes} minutes
          </li>
          <li className="inline-flex items-center gap-1.5 rounded-full border border-border bg-background px-3 py-1">
            <GraduationCap size={13} className="text-primary-text" aria-hidden="true" />
            {(lesson.moduleNumber ?? 1) <= 3 ? "Beginner friendly" : "Builds on earlier lessons"}
          </li>
          <li className="inline-flex items-center gap-1.5 rounded-full border border-border bg-background px-3 py-1">
            <ListChecks size={13} className="text-primary-text" aria-hidden="true" /> {lesson.quizCount}-question quiz at
            the end
          </li>
        </ul>
      </div>
      {learn.length > 0 ? (
        <div className="min-w-0 overflow-hidden rounded-xl border border-border bg-popover lg:col-span-5">
          <h2 className="border-b border-border-subtle px-4 py-2.5 font-mono text-xs font-medium text-muted-foreground">
            What you will learn
          </h2>
          <ul className="divide-y divide-border-subtle">
            {learn.map((title) => (
              <li key={title} className="flex items-start gap-3 px-4 py-2.5 text-sm">
                <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full border border-success-border bg-success-subtle text-success-text">
                  <Check size={12} aria-hidden="true" />
                </span>
                <span>{title}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </header>
  );
}
