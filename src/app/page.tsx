import type { CSSProperties } from "react";
import { ArrowRight, Award, Cpu, FlaskConical, ListChecks, Terminal, Trophy } from "lucide-react";
import { ButtonLink, Progress } from "@/components/ui";
import { SignupBenefits } from "@/components/signup-benefits";
import { CreateIdBenefitsLink } from "@/components/create-id-benefits-link";
import { GlyphField } from "@/components/glyph-field";
import { CourseCard } from "@/components/course-card";
import { Counter } from "@/components/motion";
import { Eyebrow, SectionHead } from "@/components/run-it";
import { HeroLab } from "@/components/home/hero-lab";
import { LabStory } from "@/components/home/lab-story";
import { OrderLinesDemo } from "@/components/home/order-lines-demo";
import { STATS, LESSONS } from "@/content";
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
import { cn } from "@/lib/utils";

/**
 * Home, R4 in the Run it direction (docs/design/directions.md). The hero is
 * the Lab itself; then the course in numbers, the course path, how a lesson
 * works, the Lab story, quizzes, seasons, the ID pitch (signed out only) and
 * the close. Every fact comes from the content bundle or the XP rules; every
 * moving part rests under reduced or paused motion, and the server HTML holds
 * each section's final state.
 */
export default async function HomePage() {
  const user = await currentUser();
  const progress = user ? await progressSnapshot(user.id) : EMPTY_PROGRESS;

  const completed = user ? LESSONS.filter((lesson) => progress.lessons[lesson.id]?.completed).length : 0;
  const nextUp = user
    ? (LESSONS.find((lesson) => !progress.lessons[lesson.id]?.completed) ?? LESSONS[0])
    : LESSONS[0];
  const catalog = courseCatalog(progress);
  const pct = completed > 0 ? Math.round((completed / LESSONS.length) * 100) : 0;
  // The path is one row of equal cards: size the columns to the courses that
  // exist, so three courses fill the width instead of leaving a fourth empty.
  const pathColumns =
    catalog.length <= 1
      ? ""
      : catalog.length === 2
        ? "md:grid-cols-2"
        : catalog.length === 3
          ? "md:grid-cols-3"
          : "md:grid-cols-2 xl:grid-cols-4";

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
    <div className="space-y-24 pb-8 sm:space-y-32">
      {/* Hero: the words on the left, the Lab solving a task on the right. */}
      <section
        aria-labelledby="home-title"
        className="relative isolate overflow-hidden rounded-2xl border border-border bg-card px-5 py-10 sm:px-8 sm:py-12 lg:px-12 lg:py-16"
      >
        <GlyphField className="opacity-30" />
        <div className="relative z-10 grid gap-10 lg:grid-cols-12 lg:items-center lg:gap-12">
          <div className="space-y-6 lg:col-span-6">
            <p className="inline-flex items-center gap-2 rounded-full border border-primary-border bg-background px-3 py-1 text-xs font-medium text-primary-text">
              <Cpu size={14} aria-hidden="true" /> CPython 3.14 in the page, nothing to install
            </p>
            <h1 id="home-title" className="text-3xl font-bold leading-snug tracking-tight sm:text-4xl">
              Python courses that run in your browser
            </h1>
            <p className="max-w-xl text-base leading-relaxed text-muted-foreground sm:text-lg">
              {STATS.modules} modules and {STATS.lessons} lessons take you from your first{" "}
              <code className="font-mono text-code text-foreground">print()</code> to classes, generators and small
              projects. Every lesson ends in a Lab you solve yourself and a quiz the server marks.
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
              {user ? null : <CreateIdBenefitsLink />}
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
              <p className="text-sm text-muted-foreground">Lessons and the playground open without an account.</p>
            )}
          </div>

          <div className="lg:col-span-6">
            <HeroLab />
          </div>
        </div>
      </section>

      {/* The course in numbers, then one tile per lesson. */}
      <section aria-labelledby="home-numbers" className="space-y-10">
        <SectionHead id="home-numbers" eyebrow="In numbers" title="The Python course in numbers" />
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
        <div className="space-y-3">
          <ol
            className="tile-settle flex flex-wrap gap-1.5"
            aria-label={
              user ? `${LESSONS.length} lessons, ${completed} complete` : `${LESSONS.length} lessons, one tile each`
            }
          >
            {LESSONS.map((lesson, index) => {
              const done = Boolean(progress.lessons[lesson.id]?.completed);
              return (
                <li
                  key={lesson.id}
                  title={lesson.title}
                  style={{ "--i": index } as CSSProperties}
                  className={
                    done
                      ? "size-4 rounded-sm bg-primary"
                      : "size-4 rounded-sm border border-border bg-muted"
                  }
                >
                  <span className="sr-only">
                    {lesson.title}
                    {done ? ", complete" : ""}
                  </span>
                </li>
              );
            })}
          </ol>
          <p className="text-xs text-muted-foreground">
            {user ? "Each tile is a lesson; filled tiles are the ones you completed." : "Each tile is one lesson."}
          </p>
        </div>
      </section>

      {/* The course path: the open course first, then the announced ones in order. */}
      <section aria-labelledby="home-courses" className="space-y-10">
        <SectionHead
          id="home-courses"
          eyebrow="Courses"
          title="One path, one course at a time"
          lede="Start with the open course. The new courses open in order, each after the one before it."
          action={
            <ButtonLink href={COURSES_PATH} variant="outline" className="press rounded-full" data-testid="link-home-courses">
              All courses <ArrowRight size={15} aria-hidden="true" />
            </ButtonLink>
          }
        />
        <ol className={cn("rail-draw grid gap-6 max-md:after:hidden", pathColumns)} aria-label="Courses">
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

      {/* How every lesson works, on the lime ground. */}
      <section
        aria-labelledby="home-method"
        className="iris-open rounded-2xl bg-primary px-6 py-14 text-primary-foreground sm:px-12 sm:py-20"
      >
        <h2 id="home-method" className="max-w-3xl text-3xl font-bold leading-snug tracking-tight sm:text-4xl">
          {"Read it. Run it. Change it.".split(" ").map((word, index) => (
            <span key={index} className="scroll-light">
              {word}{" "}
            </span>
          ))}
          <span className="block text-xl font-medium sm:text-2xl">
            Every lesson works the same way, so you always know what comes next.
          </span>
        </h2>
        <ul className="mt-12 grid gap-8 sm:grid-cols-3">
          {[
            { n: "1", word: "idea", body: "One concept a lesson, in plain words, before any code." },
            { n: "2", word: "examples", body: "Worked examples you run and change in the page." },
            { n: "3", word: "mistakes", body: "The errors people make most, and how to read them." },
          ].map((item) => (
            <li key={item.word} className="scroll-rise space-y-2 border-t-2 border-primary-foreground pt-4">
              <p className="text-2xl font-bold">
                <span className="font-mono">{item.n}</span> {item.word}
              </p>
              <p className="text-sm leading-relaxed">{item.body}</p>
            </li>
          ))}
        </ul>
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
          className="scroll-mt-20 space-y-8 rounded-2xl border border-border bg-card p-6 sm:p-10"
        >
          <SectionHead
            id="home-id"
            eyebrow="Free learner ID"
            title="What an ID Gets You"
            lede="Store your files, save lesson and Lab progress, keep quiz marks, use review tools, collect XP and continue on another device. The course itself stays open without an account."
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
      <section aria-labelledby="home-close" className="space-y-6 text-center">
        <Eyebrow>{user && completed > 0 ? "Up next" : "Lesson one"}</Eyebrow>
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
