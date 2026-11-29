import type { CSSProperties } from "react";
import Link from "next/link";
import { Terminal } from "lucide-react";
import { ButtonLink } from "@/components/ui";
import { SignupBenefits } from "@/components/signup-benefits";
import { CreateIdBenefitsLink } from "@/components/create-id-benefits-link";
import { CodeWindow, Minimap, Pointer, SectionHead } from "@/components/run-it";
import { FixItPlay } from "@/components/home/fix-it-play";
import { LessonLoop, type LoopStep } from "@/components/home/lesson-loop";
import { OrderLinesDemo } from "@/components/home/order-lines-demo";
import { TraceDemo } from "@/components/home/trace-demo";
import { STATS, LESSONS, type Module } from "@/content";
import { courseCatalog, formatStudyTime } from "@/lib/course-catalog";
import { COURSES_PATH, LAB_PATH } from "@/lib/course-url";
import { lessonHref } from "@/lib/lesson-url";
import { LAB_TASK_KINDS } from "@/lib/lab-tasks";
import { QUIZ_KINDS } from "@/lib/quiz-kinds";
import { XP_RULES } from "@/lib/xp/rules";
import { SEASON_MONTHS } from "@/lib/xp/seasons";
import { currentUser } from "@/lib/session";
import { progressSnapshot } from "@/db/queries/analytics";
import { EMPTY_PROGRESS, type ProgressSnapshot } from "@/lib/scoring";

/** The minimap rows of some modules, with the learner's finished lessons filled in. */
const mapModules = (modules: readonly Module[], progress: ProgressSnapshot, allDone = false) =>
  modules.map((unit) => ({
    id: unit.id,
    title: unit.title,
    lessons: unit.lessons.map((lesson) => ({
      id: lesson.id,
      title: lesson.title,
      done: allDone || Boolean(progress.lessons[lesson.id]?.completed),
    })),
  }));

/**
 * Home, in the Trace direction (docs/REDESIGN_CLAUDE.md). The hero is the thing
 * itself: a program you trace one line at a time, on the brand field. Then the
 * loop every lesson follows, told by the real Lab task and quiz question; the
 * whole curriculum as a minimap; the counts; what is kept; the ID pitch (signed
 * out only) and the close. A signed-in learner gets the next lesson as the
 * headline instead. Every fact comes from the content bundle or the XP rules,
 * every moving part rests under reduced or paused motion, and the server HTML
 * holds each section in full.
 */
export default async function HomePage() {
  const user = await currentUser();
  const progress = user ? await progressSnapshot(user.id) : EMPTY_PROGRESS;

  const completed = user ? LESSONS.filter((lesson) => progress.lessons[lesson.id]?.completed).length : 0;
  const nextUp = user
    ? (LESSONS.find((lesson) => !progress.lessons[lesson.id]?.completed) ?? LESSONS[0])
    : LESSONS[0];
  const catalog = courseCatalog(progress);

  const xpRows = [
    { what: "Complete a lesson", xp: `${XP_RULES.lessonComplete} XP` },
    { what: "Each correct answer in a lesson quiz", xp: `${XP_RULES.quizPerCorrect} XP` },
    { what: "A perfect lesson quiz", xp: `+${XP_RULES.quizPerfectBonus} XP` },
    { what: "Pass a module exam at 80%", xp: `${XP_RULES.moduleExamPass} XP` },
    { what: "Pass a course final at 80%", xp: `${XP_RULES.courseFinalPass} XP` },
    { what: "Lab practice", xp: "0 XP" },
  ];

  const loop: LoopStep[] = [
    {
      id: "read",
      call: "read(lesson.idea)",
      title: "One idea, in plain words",
      body: "A lesson teaches a single thing. Here is the one behind the loop you just traced.",
      show: (
        <p className="max-w-xl border-l-4 border-primary pl-5 text-2xl leading-snug font-semibold tracking-tight">
          A <code className="font-mono text-primary-text">for</code> loop takes one item at a time from a collection and runs the
          indented lines for it.
        </p>
      ),
    },
    {
      id: "run",
      call: "run(lesson.example)",
      title: "An example you can change",
      body: "Every example is an editor with a Run button. Real CPython answers, in the page, with nothing to install.",
      show: (
        <CodeWindow
          file="example.py"
          label="Example: a for loop over three words"
          lines={['for word in ["red", "green", "blue"]:', "    print(word, len(word))"]}
          output={
            <span className="whitespace-pre">
              <span className="sr-only">Output: </span>
              {"red 3\ngreen 5\nblue 4"}
            </span>
          }
        />
      ),
    },
    {
      id: "lab",
      call: "solve(lesson.lab)",
      title: "A Lab you solve yourself",
      body: `${STATS.labTasks} tasks in ${LAB_TASK_KINDS.length} kinds, easy to hard: write it, fix it, predict it, trace it. Tests tell you what is still wrong.`,
      show: <FixItPlay />,
    },
    {
      id: "quiz",
      call: "answer(lesson.quiz)",
      title: "A quiz the server marks",
      body: `${STATS.questions} questions in ${QUIZ_KINDS.length} kinds. The answer keys stay on the server until you finish, and every code answer was run in real Python first. Try one.`,
      show: <OrderLinesDemo />,
    },
  ];

  return (
    <div className="page-full flush-top flush-bottom">
      {/* Hero. The field is the first screen; the tracer stands on its lower edge. */}
      {user ? (
        <section aria-labelledby="home-title" className="bleed field overflow-hidden">
          <div className="grid gap-x-16 gap-y-10 py-12 sm:py-16 lg:grid-cols-12 lg:items-end">
            <div className="lg:col-span-8" data-testid="home-today">
              <p className="text-lede">
                {completed} of {LESSONS.length} lessons complete, {progress.xp} XP
              </p>
              <h1 id="home-title" className="mt-3 text-display">
                {completed === 0 ? "Line 1 is yours to run" : completed === LESSONS.length ? "Every line has run" : "Pick up where you stopped"}
              </h1>
              <div className="mt-8 flex flex-wrap items-center gap-3">
                <ButtonLink href={lessonHref(nextUp.id)} size="lg" variant="inverse" data-testid="button-start">
                  <Pointer />
                  {completed > 0 ? "Continue learning" : "Start module 1"}
                </ButtonLink>
                <ButtonLink href="/playground" size="lg" variant="inverse-outline">
                  <Terminal aria-hidden="true" /> Open playground
                </ButtonLink>
              </div>
              <p className="mt-5 text-base">
                Up next:{" "}
                <Link href={lessonHref(nextUp.id)} className="font-bold underline underline-offset-4" data-testid="button-up-next">
                  {nextUp.title}
                </Link>
              </p>
            </div>
            <div className="lg:col-span-4">
              <p className="mb-3 text-sm">Your three courses, one line a lesson</p>
              <div className="grid grid-cols-3 gap-5">
                {catalog.map((summary) => (
                  <Minimap key={summary.course.id} nextId={nextUp.id} modules={mapModules(summary.modules, progress)} />
                ))}
              </div>
            </div>
          </div>
        </section>
      ) : (
        <>
          <section aria-labelledby="home-title" className="bleed field overflow-hidden pt-10 pb-28 sm:pt-14 sm:pb-40">
            <div className="field-lift">
              <h1 id="home-title" className="text-display">
                Python, one <br className="max-sm:hidden" />
                line at a time
              </h1>
              <div className="mt-6 grid gap-x-12 gap-y-6 sm:mt-8 lg:grid-cols-12 lg:items-end">
                <p className="max-w-xl text-lede lg:col-span-6">
                  Three courses take you from your first <code className="font-mono">print()</code> to your own classes and generators.
                  You learn by running the code, changing it and fixing what breaks.
                </p>
                <div className="flex flex-wrap items-center gap-3 lg:col-span-6 lg:justify-end">
                  <ButtonLink href={lessonHref(nextUp.id)} size="lg" variant="inverse" data-testid="button-start">
                    <Pointer /> Start module 1
                  </ButtonLink>
                  <ButtonLink href="/playground" size="lg" variant="inverse-outline">
                    <Terminal aria-hidden="true" /> Open playground
                  </ButtonLink>
                </div>
              </div>
            </div>
          </section>
          <div className="relative z-10 -mt-20 sm:-mt-30">
            <TraceDemo className="shadow-card" />
            <div className="mt-3 flex flex-wrap items-center gap-x-1 text-sm text-muted-foreground">
              <p>Lessons and the playground open without an account.</p>
              <CreateIdBenefitsLink />
            </div>
          </div>
        </>
      )}

      {/* The loop every lesson follows, told by the real parts. */}
      <section aria-labelledby="home-method" className="py-20 sm:py-24">
        <LessonLoop
          steps={loop}
          header={
            <SectionHead
              id="home-method"
              size="xl"
              title="Every lesson is the same loop"
              lede="Read it, run it, change it, prove it. You always know what comes next, so the only new thing is the Python."
            />
          }
        />
      </section>

      {/* The whole curriculum from far away: one line a lesson, real titles. */}
      <section aria-labelledby="home-courses" className="bleed bg-muted py-20 sm:py-28">
        <SectionHead
          id="home-courses"
          size="xl"
          title="The whole path, seen from far away"
          lede={`${STATS.lessons} lessons in ${STATS.modules} modules across three courses. Each line is a lesson. They are all open from the start, so begin where you need to.`}
          action={
            <ButtonLink href={COURSES_PATH} variant="outline" data-testid="link-home-courses">
              All courses
            </ButtonLink>
          }
        />
        <ol className="mt-12 grid gap-x-10 gap-y-14 md:grid-cols-3" aria-label="Courses">
          {catalog.map((summary, index) => (
            <li key={summary.course.id} data-course-tone={index + 1}>
              <h3 className="border-t-4 border-(--mm-ink) pt-4 text-title">
                {summary.href ? (
                  <Link href={summary.href} className="hover:underline hover:decoration-2 hover:underline-offset-4">
                    {summary.course.name}
                  </Link>
                ) : (
                  summary.course.name
                )}
              </h3>
              <p className="mt-1 text-base text-muted-foreground">
                {summary.course.badge}, {summary.lessons} lessons, {formatStudyTime(summary.minutes)}
                {user && summary.completed > 0 ? `, ${summary.completed} done` : ""}
              </p>
              <ul className="mm-draw mt-6">
                {summary.modules.map((unit) => (
                  <li key={unit.id} className="border-t border-border">
                    <Link
                      href={`/module/${unit.id}`}
                      className="group grid min-h-14 grid-cols-[5.5rem_minmax(0,1fr)] items-center gap-4 py-2.5"
                    >
                      <Minimap heads={false} nextId={user ? nextUp.id : undefined} modules={mapModules([unit], progress, !user)} />
                      <span className="text-base leading-snug font-medium group-hover:underline group-hover:underline-offset-4">
                        {unit.title}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ol>
      </section>

      {/* The counts, as one sentence you can check. */}
      <section aria-labelledby="home-numbers" className="py-20 sm:py-32">
        <h2 id="home-numbers" className="sr-only">
          The courses in numbers
        </h2>
        <p className="max-w-6xl text-headline">
          {STATS.lessons} lessons. {STATS.labTasks} Lab tasks. {STATS.questions} quiz questions.{" "}
          <span className="text-muted-foreground">80% on a course final, and the certificate carries your name.</span>
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <ButtonLink href={LAB_PATH} variant="outline" data-testid="link-home-lab">
            Open the Lab
          </ButtonLink>
          <ButtonLink href="/quizzes" variant="outline" data-testid="link-home-quizzes">
            Browse quizzes
          </ButtonLink>
        </div>
      </section>

      {/* Seasons and certificates: the real rules, no sample boards. */}
      <section aria-labelledby="home-seasons" className="grid gap-x-16 gap-y-12 border-t border-border py-20 sm:py-28 lg:grid-cols-12">
        <div className="lg:col-span-5">
          <SectionHead
            id="home-seasons"
            title="What counts, and what it is worth"
            lede={`XP is paid once for verified learning: lessons, quizzes and exams. A season lasts ${SEASON_MONTHS} months and each course keeps its own board.`}
          />
          <ButtonLink href="/leaderboard" variant="outline" className="mt-6" data-testid="link-home-leaderboard">
            See the leaderboard
          </ButtonLink>
          <table className="mt-8 w-full text-base">
            <caption className="sr-only">XP for each kind of verified learning</caption>
            <tbody>
              {xpRows.map((row) => (
                <tr key={row.what} className="border-t border-border-subtle last:border-b">
                  <th scope="row" className="py-3 pr-4 text-left font-normal text-foreground">
                    {row.what}
                  </th>
                  <td className="py-3 text-right font-semibold whitespace-nowrap tabular-nums">{row.xp}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <figure className="lg:col-span-7">
          {/* A specimen of the certificate: the real fields, plainly marked as a sample. */}
          <div
            className="flex min-h-80 w-full flex-col justify-between gap-8 rounded-lg border border-highlight-border bg-highlight-subtle p-6 sm:aspect-[7/5] sm:p-10"
            aria-hidden="true"
          >
            <div className="flex items-start justify-between gap-6">
              <p className="text-lede font-semibold">{catalog[0].course.name}</p>
              <p className="font-note text-highlight-text">sample</p>
            </div>
            <div>
              <p className="text-base text-muted-foreground">This certifies that</p>
              <p className="text-headline">Your name here</p>
              <p className="mt-2 max-w-md text-base leading-relaxed">completed the course and scored 80% or more on its final exam.</p>
            </div>
            <div className="flex items-end justify-between gap-6 text-sm">
              <p className="text-muted-foreground">Issued once, with a code anyone can look up</p>
              <Minimap
                className="w-16"
                style={{ "--mm-ink": "var(--highlight)", "--mm-h": "0.1875rem", "--mm-gap": "0.125rem" } as CSSProperties}
                modules={mapModules(catalog[0].modules, progress, true)}
              />
            </div>
          </div>
          <figcaption className="mt-4 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 text-base">
            <span className="text-muted-foreground">
              Score 80% or more on a course final and the certificate is issued in your name.
            </span>
            <Link href="/certificate/verify" className="font-semibold underline underline-offset-4">
              Check a certificate
            </Link>
          </figcaption>
        </figure>
      </section>

      {/* Signed-out visitors only: once you have an ID, the pitch is noise. */}
      {user ? null : (
        <section
          id="why-sign-up"
          tabIndex={-1}
          aria-labelledby="home-id"
          className="scroll-mt-20 border-t border-border py-20 sm:py-28"
        >
          <SectionHead
            id="home-id"
            size="xl"
            title="What an ID Gets You"
            lede="Your progress, quiz marks and files stay with you on any device. The course itself is open without an account."
            action={
              <ButtonLink href="/signup" size="lg" data-testid="button-signup-benefits">
                <Pointer /> Create a free ID
              </ButtonLink>
            }
          />
          <div className="mt-12">
            <SignupBenefits />
          </div>
        </section>
      )}

      {/* Close. */}
      <section aria-labelledby="home-close" className="bleed field py-20 sm:py-32">
        <h2 id="home-close" className="max-w-5xl text-display">
          {user && completed > 0 ? nextUp.title : "Your first program is one line long"}
        </h2>
        <div className="mt-10 flex flex-wrap items-center gap-3">
          <ButtonLink href={lessonHref(nextUp.id)} size="lg" variant="inverse" data-testid="button-close-start">
            <Pointer />
            {user && completed > 0 ? "Continue" : "Start lesson one"}
          </ButtonLink>
          <ButtonLink href={COURSES_PATH} size="lg" variant="inverse-outline">
            All courses
          </ButtonLink>
        </div>
      </section>
    </div>
  );
}
