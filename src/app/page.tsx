import Link from "next/link";
import { ArrowRight, Award, FlaskConical, ListChecks, Terminal, Trophy } from "lucide-react";
import { ButtonLink, Progress } from "@/components/ui";
import { SignupBenefits } from "@/components/signup-benefits";
import { CreateIdBenefitsLink } from "@/components/create-id-benefits-link";

import { CourseCard } from "@/components/course-card";
import { Counter } from "@/components/motion";
import { SectionHead } from "@/components/run-it";
import { CurveInstrument } from "@/components/home/curve-instrument";
import { LabStory } from "@/components/home/lab-story";
import { OrderLinesDemo } from "@/components/home/order-lines-demo";
import { STATS, LESSONS, MODULES } from "@/content";
import { courseCatalog } from "@/lib/course-catalog";
import { COURSES_PATH, LAB_PATH } from "@/lib/course-url";
import { lessonHref } from "@/lib/lesson-url";
import { LAB_TASK_KINDS } from "@/lib/lab-tasks";
import { QUIZ_KINDS, QUIZ_KIND_INFO } from "@/lib/quiz-kinds";
import { XP_RULES } from "@/lib/xp/rules";
import { SEASON_MONTHS } from "@/lib/xp/seasons";
import { currentUser } from "@/lib/session";
import { progressSnapshot } from "@/db/queries/analytics";
import { EMPTY_PROGRESS } from "@/lib/scoring";

export default async function HomePage() {
  const user = await currentUser();
  const progress = user ? await progressSnapshot(user.id) : EMPTY_PROGRESS;

  const completed = user ? LESSONS.filter((lesson) => progress.lessons[lesson.id]?.completed).length : 0;
  const nextUp = user
    ? (LESSONS.find((lesson) => !progress.lessons[lesson.id]?.completed) ?? LESSONS[0])
    : LESSONS[0];
  const catalog = courseCatalog(progress);
  const pct = completed > 0 ? Math.round((completed / LESSONS.length) * 100) : 0;

  const numbers = [
    { value: STATS.lessons, label: "lessons, each with a Lab and a quiz" },
    { value: STATS.labTasks, label: `Lab tasks in ${LAB_TASK_KINDS.length} kinds, easy to hard` },
    { value: STATS.questions, label: `quiz questions in ${QUIZ_KINDS.length} kinds, marked on the server` },
    { value: 80, suffix: "%", label: "on a course final earns the certificate" },
  ];

  const xpRows = [
    { what: "Complete a lesson", xp: `${XP_RULES.lessonComplete} XP` },
    { what: "Each correct answer in a lesson quiz", xp: `${XP_RULES.quizPerCorrect} XP` },
    { what: "A perfect lesson quiz", xp: `+${XP_RULES.quizPerfectBonus} XP` },
    { what: "Pass a module exam at 80%", xp: `${XP_RULES.moduleExamPass} XP` },
    { what: "Pass a course final at 80%", xp: `${XP_RULES.courseFinalPass} XP` },
    { what: "Lab practice", xp: "0 XP" },
  ];

  return (
    <div className="space-y-12 pb-8 sm:space-y-24">
      <section aria-labelledby="home-title" className="manual-hero" data-enter="">
          <div className="min-w-0 space-y-6">
            <p className="manual-kicker">The Python field manual</p>
            <h1 id="home-title" className="manual-heading">Learn Python <em>by doing.</em></h1>
            <p className="max-w-md text-lg leading-relaxed text-muted-foreground">
              Write your first line, trace a loop, then build a program of your own.
              Work through {STATS.lessons} lessons with Python running right in your browser.
            </p>
            <div className="flex flex-wrap gap-2.5">
              <ButtonLink
                href={lessonHref(nextUp.id)}
                size="lg"
                className="press rounded-full px-6"
                data-testid="button-start"
              >
                {completed > 0 ? "Continue learning" : "Start module 1"}
                <ArrowRight size={16} aria-hidden="true" />
              </ButtonLink>
              <ButtonLink href="/playground" size="lg" variant="outline" className="press rounded-full">
                <Terminal size={16} aria-hidden="true" /> Open playground
              </ButtonLink>

            </div>

            {user ? (
              <div className="max-w-md space-y-3 rounded-xl border border-border bg-background p-4" data-testid="home-today">
                <div className="flex items-center justify-between gap-3 text-sm">
                  <span className="font-medium">
                    {completed} of {LESSONS.length} lessons complete
                  </span>
                  <span className="font-mono font-medium tabular-nums text-primary-text">{progress.xp} XP</span>
                </div>
                <Progress value={pct} label="Course progress" />
                <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                  <span>Up next:</span>
                  <ButtonLink
                    href={lessonHref(nextUp.id)}
                    variant="outline"
                    size="sm"
                    className="press rounded-full"
                    data-testid="button-up-next"
                  >
                    {nextUp.title}
                    <ArrowRight size={13} aria-hidden="true" />
                  </ButtonLink>
                </div>
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-3 text-sm text-muted-foreground">No account needed to start. <CreateIdBenefitsLink /></div>
            )}
          </div>

          <CurveInstrument />
      </section>

      {/* Course availability comes from the catalog. */}
      <section aria-labelledby="home-courses" className="space-y-10">
        <SectionHead
          id="home-courses"
          eyebrow="Courses"
          title="Choose your course"
          lede="Each course includes lessons, practice, and a final exam."
          action={
            <ButtonLink href={COURSES_PATH} variant="outline" className="press rounded-full" data-testid="link-home-courses">
              All courses <ArrowRight size={15} aria-hidden="true" />
            </ButtonLink>
          }
        />
        {/* One row from md up, one equal column per course, so the cards fill the width whatever the course count. */}
        <ol className="rail-draw grid gap-6 max-md:after:hidden md:auto-cols-fr md:grid-flow-col" aria-label="Courses">
          {catalog.map((summary, index) => (
            <li key={summary.course.id} className="flex flex-col gap-4">
              <span
                className={
                  summary.availability === "open"
                    ? "relative z-10 flex size-10 items-center justify-center rounded-full bg-primary font-mono text-sm font-medium text-primary-foreground"
                    : "relative z-10 flex size-10 items-center justify-center rounded-full border border-border bg-background font-mono text-sm text-muted-foreground"
                }
                aria-hidden="true"
              >
                {String(index + 1).padStart(2, "0")}
              </span>
              <CourseCard summary={summary} signedIn={Boolean(user)} headingLevel="h3" />
            </li>
          ))}
        </ol>
      </section>

      {/* The course in numbers, then one tile per lesson. */}
      <section aria-labelledby="home-numbers" className="space-y-10">
        <SectionHead id="home-numbers" eyebrow="Curriculum" title="Inside the field manual" />
        <ul className="grid gap-px overflow-hidden rounded-2xl border border-border bg-border sm:grid-cols-2 lg:grid-cols-4">
          {numbers.map((item) => (
            <li key={item.label} className="scroll-rise bg-background p-6">
              <p className="font-mono text-4xl font-medium tabular-nums text-primary-text">
                <Counter value={item.value} />
                {item.suffix ?? ""}
              </p>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{item.label}</p>
            </li>
          ))}
        </ul>
        <div className="grid gap-x-8 md:grid-cols-2">
          {MODULES.map((module) => (
            <details key={module.id} className="group self-start border-t border-border">
              <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-4 py-3 font-medium hover:text-primary-text">
                {module.title}
                <span aria-hidden="true" className="font-mono text-lg text-primary-text group-open:rotate-45 transition-transform duration-(--motion-quick)">+</span>
              </summary>
              <ul className="divide-y divide-border-subtle pb-4">
                {module.lessons.map(lesson => (
                  <li key={lesson.id}>
                    <Link href={lessonHref(lesson.id)} prefetch={false} data-lesson-index={lesson.id}
                      className="flex min-h-11 items-center justify-between gap-2 rounded-md px-3 text-sm hover:bg-primary-subtle">
                      {lesson.title}
                      <span className="font-mono text-xs text-muted-foreground">
                        {progress.lessons[lesson.id]?.completed ? "Complete" : `${lesson.minutes} min`}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </details>
          ))}
        </div>
      </section>

      {/* The Lab story: four steps pass while the window stays in view. */}
      <section aria-labelledby="home-lab" className="space-y-10">
        <SectionHead
          id="home-lab"
          eyebrow="The Lab"
          title="A Lab for every lesson"
          lede={`${STATS.labTasks} tasks across ${STATS.lessons} lessons, easy to hard, in ${LAB_TASK_KINDS.length} kinds. This is one Fix it task.`}
          action={
            <ButtonLink href={LAB_PATH} variant="outline" className="press rounded-full" data-testid="link-home-lab">
              <FlaskConical size={16} aria-hidden="true" /> Open the Lab
            </ButtonLink>
          }
        />
        <LabStory />
      </section>

      {/* Quizzes: the nine kinds and one sample to try. */}
      <section aria-labelledby="home-quiz" className="grid gap-10 lg:grid-cols-12 lg:items-start lg:gap-12">
        <div className="space-y-6 lg:col-span-5">
          <SectionHead
            id="home-quiz"
            eyebrow="Quizzes"
            title="Quizzes marked on the server"
            lede={`${QUIZ_KINDS.length} kinds of question. Answer keys stay on the server until you finish, and every code answer was run in real Python first.`}
          />
          <ul className="flex flex-wrap gap-2" aria-label="Question kinds">
            {QUIZ_KINDS.map((kind) => (
              <li key={kind} className="rounded-full border border-border bg-muted px-3 py-1 text-xs text-foreground">
                {QUIZ_KIND_INFO[kind].label}
              </li>
            ))}
          </ul>
          <ButtonLink href="/quizzes" variant="outline" className="press rounded-full" data-testid="link-home-quizzes">
            <ListChecks size={16} aria-hidden="true" /> Browse quizzes
          </ButtonLink>
        </div>
        <div className="lg:col-span-7">
          <OrderLinesDemo />
        </div>
      </section>

      {/* Seasons, XP and certificates: the real rules, no sample boards. */}
      <section aria-labelledby="home-seasons" className="grid gap-10 lg:grid-cols-12 lg:items-start lg:gap-12">
        <div className="space-y-6 lg:col-span-5">
          <SectionHead
            id="home-seasons"
            eyebrow="Seasons"
            title="XP, seasons and certificates"
            lede={`A season lasts ${SEASON_MONTHS} months and each course keeps its own leaderboard. XP comes from verified learning, once each; Lab practice never earns it.`}
          />
          <div className="flex flex-wrap gap-2">
            <ButtonLink href="/leaderboard" variant="outline" className="press rounded-full" data-testid="link-home-leaderboard">
              <Trophy size={16} aria-hidden="true" /> See the leaderboard
            </ButtonLink>
          </div>
        </div>
        <div className="grid gap-4 lg:col-span-7">
          <div className="scroll-rise overflow-hidden rounded-xl border border-border bg-popover shadow-card">
            <p className="border-b border-border-subtle px-4 py-2.5 font-mono text-xs text-muted-foreground">
              How XP is earned
            </p>
            <table className="w-full text-sm">
              <caption className="sr-only">XP for each kind of verified learning</caption>
              <tbody>
                {xpRows.map((row) => (
                  <tr key={row.what} className="border-b border-border-subtle last:border-0">
                    <th scope="row" className="px-4 py-2.5 text-left font-normal text-foreground">
                      {row.what}
                    </th>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums text-primary-text">{row.xp}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="scroll-rise flex items-start gap-4 rounded-xl border border-highlight-border bg-highlight-subtle p-5">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-highlight text-highlight-foreground">
              <Award size={20} aria-hidden="true" />
            </span>
            <div className="space-y-1">
              <p className="font-semibold text-foreground">A certificate for each course</p>
              <p className="text-sm leading-relaxed text-foreground">
                Score 80% or more on a course final and the certificate is issued with a check code anyone can
                look up.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Signed-out visitors only: once you have an ID, the pitch is noise. */}
      {user ? null : (
        <section
          id="why-sign-up"
          tabIndex={-1}
          aria-labelledby="home-id"
          className="manual-page-head scroll-mt-20 space-y-8 py-8"
        >
          <SectionHead
            id="home-id"
            eyebrow="Free learner ID"
            title="What an ID Gets You"
            lede="Your progress, quiz marks and files stay with you on any device. The course itself is open without an account."
            action={
              <ButtonLink href="/signup" className="press rounded-full" data-testid="button-signup-benefits">
                Create a free ID <ArrowRight size={16} aria-hidden="true" />
              </ButtonLink>
            }
          />
          <SignupBenefits />
        </section>
      )}

      {/* Close. */}
      <section aria-labelledby="home-close" className="iris-open space-y-6 rounded-2xl bg-primary px-6 py-12 text-center text-primary-foreground">
        <p className="font-mono text-xs uppercase tracking-wider">{user && completed > 0 ? "Up next" : "Lesson one"}</p>
        <h2 id="home-close" className="mx-auto max-w-2xl text-3xl font-bold leading-snug tracking-tight sm:text-4xl">
          {user && completed > 0 ? nextUp.title : "Write your first program in the first minute"}
        </h2>
        <div className="flex flex-wrap justify-center gap-2.5">
          <ButtonLink href={lessonHref(nextUp.id)} size="lg" className="press rounded-full px-6" data-testid="button-close-start">
            {user && completed > 0 ? "Continue" : "Start lesson one"} <ArrowRight size={16} aria-hidden="true" />
          </ButtonLink>
          <ButtonLink href={COURSES_PATH} size="lg" variant="outline" className="press rounded-full">
            All courses
          </ButtonLink>
        </div>
      </section>
    </div>
  );
}
