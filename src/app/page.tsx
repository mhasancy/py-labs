import type { CSSProperties } from "react";
import Link from "@/components/link";
import { HardDrive, Layers, LayoutDashboard, RotateCcw, Terminal, Users, type LucideIcon } from "lucide-react";
import { ButtonLink } from "@/components/ui";
import { SignupBenefits } from "@/components/signup-benefits";
import { CreateIdBenefitsLink } from "@/components/create-id-benefits-link";
import { Minimap, Pointer, SectionHead } from "@/components/run-it";
import { CodeCard } from "@/components/code";
import { LessonField } from "@/components/flow/lesson-field";
import type { FieldRow } from "@/components/flow/lesson-field-scene";
import { RotatingHeadline } from "@/components/flow/rotating-headline";
import { PageGuide } from "@/components/flow/page-guide";
import { FixItPlay } from "@/components/home/fix-it-play";
import { LessonLoop, type LoopStep } from "@/components/home/lesson-loop";
import { OrderLinesDemo } from "@/components/home/order-lines-demo";
import { WriteRunFix } from "@/components/home/write-run-fix";
import { TraceDemo } from "@/components/home/trace-demo";
import { LessonLines } from "@/components/home/lesson-lines";
import { FeatureMap } from "@/components/home/feature-map";
import { STATS, LESSONS, type Module } from "@/content";
import { PRACTICE_COUNTS } from "@/content/stats";
import { courseCatalog, formatStudyTime, type CourseSummary } from "@/lib/course-catalog";
import { CERTIFICATE_VERIFY_PATH, COURSES_PATH, LABS_PATH, lessonHref, moduleHref, QUIZZES_PATH } from "@/lib/course-url";
import { pathForLesson } from "@/lib/routes";
import { LAB_TASK_KINDS } from "@/lib/lab-tasks";
import { QUIZ_KINDS } from "@/lib/quiz-kinds";
import { XP_RULES } from "@/lib/xp/rules";
import { SEASON_MONTHS } from "@/lib/xp/seasons";
import { currentUser } from "@/lib/session";
import { progressSnapshot, weeklyLessonCompletions } from "@/db/queries/analytics";
import { weeklyCountLine, weeklyCountMinimum } from "@/lib/weekly-count";
import { EMPTY_PROGRESS, type ProgressSnapshot } from "@/lib/scoring";

/** The minimap rows of some modules, with the learner's finished lessons filled in. */
/** A signed-in learner's own places, under the Home hero (gate G5). */
const QUICK_LAUNCH: readonly { href: string; label: string; icon: LucideIcon }[] = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/flashcards", label: "Flashcards", icon: Layers },
  { href: "/review", label: "Review", icon: RotateCcw },
  { href: "/files", label: "Your files", icon: HardDrive },
  { href: "/classes", label: "Classes", icon: Users },
];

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

/** The rows of the hero's field: every module heading and lesson title, in course order. */
const fieldRows = (catalog: readonly CourseSummary[]): FieldRow[] =>
  catalog.flatMap((summary, course) =>
    summary.modules.flatMap((unit) => [
      { course, head: true, title: unit.title, href: moduleHref(summary.course.id, unit.id) },
      ...unit.lessons.map((lesson) => ({ course, head: false, title: lesson.title, href: lessonHref(summary.course.id, unit.id, lesson.id) })),
    ]),
  );

/**
 * Home: the pointer leads (docs/MOTION_REDESIGN.md). The first screen is the
 * brand field with the curriculum as a moving field of code; a program to trace
 * slides over it; a pinned loop runs the parts of a lesson; the three courses
 * stack as sheets; the counts light up word by word; what is kept; the ID pitch
 * (signed out only); and the wedge floods the last screen. A signed-in learner
 * gets the next lesson as the headline instead. Every fact comes from the
 * content bundle or the XP rules, every moving part rests under reduced or
 * paused motion, and the server HTML holds each section in full.
 */
export default async function HomePage() {
  const user = await currentUser();
  const progress = user ? await progressSnapshot(user.id) : EMPTY_PROGRESS;

  const completed = user ? LESSONS.filter((lesson) => progress.lessons[lesson.id]?.completed).length : 0;
  const nextUp = user
    ? (LESSONS.find((lesson) => !progress.lessons[lesson.id]?.completed) ?? LESSONS[0])
    : LESSONS[0];
  const catalog = courseCatalog(progress);
  // WI-9c: no database read at all while the setting is off (the default).
  const weeklyMinimum = weeklyCountMinimum(process.env.HOME_WEEKLY_COUNT_MIN);
  const weeklyLine = weeklyMinimum === null ? null : weeklyCountLine(await weeklyLessonCompletions(), weeklyMinimum);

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
        <p className="story-quote text-headline">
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
      // A real editor, so a visitor can try Python on Home: Run loads Python only when pressed.
      show: (
        <CodeCard
          code={'for word in ["red", "green", "blue"]:\n    print(word, len(word))'}
          expectedOutput={"red 3\ngreen 5\nblue 4"}
          caption="Try it: change a word, then Run"
          flush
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

  const statement = `${STATS.lessons} lessons. ${PRACTICE_COUNTS}. ${STATS.questions} quiz questions. Score 80% on a course final and the certificate carries your name.`;
  const closing = user && completed > 0 ? nextUp.title : "Your first program is one line long";

  return (
    <div className="page-full flush-top flush-bottom" data-top-field="1">
      <PageGuide
        stops={[
          { id: "start", label: "Start" },
          { id: "tools", label: "What is here" },
          { id: "write", label: "Write, run, fix" },
          { id: "loop", label: "The lesson loop" },
          { id: "path", label: "The path" },
          { id: "numbers", label: "The numbers" },
          { id: "worth", label: "What counts" },
          ...(user ? [] : [{ id: "why-sign-up", label: "Your ID" }]),
          { id: "begin", label: "Begin" },
        ]}
      />
      {/* Hero. The field is the first screen; the tracer stands on its lower edge. */}
      {user ? (
        <section id="start" aria-labelledby="home-title" className="bleed field today overflow-hidden">
          <div className="frame gap-y-12 py-12 sm:py-16 lg:items-center lg:py-8">
            <div className="lg:col-span-8" data-testid="home-today">
              <p className="text-lede">
                {completed} of {LESSONS.length} lessons complete, {progress.xp} XP
              </p>
              <h1 id="home-title" className="rise-block mt-3 text-hero">
                {completed === 0 ? "Line 1 is yours to run" : completed === LESSONS.length ? "Every line has run" : "Pick up where you stopped"}
              </h1>
              <div className="mt-8 flex flex-wrap items-center gap-3">
                <ButtonLink href={pathForLesson(nextUp.id)} size="lg" variant="inverse" data-testid="button-start">
                  <Pointer />
                  {completed > 0 ? "Continue learning" : "Start lesson 1"}
                </ButtonLink>
                <ButtonLink href="/playground" size="lg" variant="inverse-outline">
                  <Terminal aria-hidden="true" /> Open playground
                </ButtonLink>
              </div>
              <p className="mt-5 text-base">
                Up next:{" "}
                <Link href={pathForLesson(nextUp.id)} className="font-bold underline underline-offset-4" data-testid="button-up-next">
                  {nextUp.title}
                </Link>
              </p>
              {/* Your own places, one press away for a returning learner (gate G5). */}
              <nav aria-label="Your places" className="mt-6" data-testid="home-quick-launch">
                <ul className="flex flex-wrap gap-2">
                  {QUICK_LAUNCH.map(({ href, label, icon: Icon }) => (
                    <li key={href}>
                      <ButtonLink href={href} size="sm" variant="inverse-outline">
                        <Icon aria-hidden="true" /> {label}
                      </ButtonLink>
                    </li>
                  ))}
                </ul>
              </nav>
            </div>
            <div className="lg:col-span-4">
              <p className="mb-3 text-sm">Your three courses, one line a lesson</p>
              <LessonLines
                nextId={nextUp.id}
                courses={catalog.map((summary) => ({
                  id: summary.course.id,
                  modules: mapModules(summary.modules, progress).map((unit) => ({
                    ...unit,
                    lessons: unit.lessons.map((lesson) => ({ ...lesson, href: lessonHref(summary.course.id, unit.id, lesson.id) })),
                  })),
                }))}
              />
            </div>
          </div>
        </section>
      ) : (
        <>
          <div className="band-full hero-run">
            <section id="start" aria-labelledby="home-title" className="field hero-stage" data-field-host>
              <LessonField rows={fieldRows(catalog)} />
              <div className="shell-container hero-copy">
                <RotatingHeadline id="home-title" />
                <p className="hero-lede text-lede">
                  Three courses take you from your first <code className="font-mono">print()</code> to your own classes and
                  generators. You learn by running the code, changing it and fixing what breaks.
                </p>
                <div className="hero-actions">
                  <ButtonLink href={pathForLesson(nextUp.id)} size="lg" variant="inverse" data-testid="button-start">
                    <Pointer /> Start lesson 1
                  </ButtonLink>
                  {/* Says what it does for a visitor, not where it goes (owner 2026-12-20). */}
                  <ButtonLink href="/playground" size="lg" variant="inverse-outline">
                    <Terminal aria-hidden="true" /> Try Python now
                  </ButtonLink>
                  <Link href="/teachers" className="font-bold underline underline-offset-4" data-testid="link-home-teachers">
                    I teach a class
                  </Link>
                </div>
              </div>
            </section>
            <div className="hero-sheet">
              <div className="shell-container">
                <TraceDemo className="shadow-card" />
                <div className="mt-4 flex flex-wrap items-center gap-x-1 text-sm text-muted-foreground">
                  <p>Free, with no sign-up: lessons and the playground open without an account.</p>
                  <CreateIdBenefitsLink />
                </div>
              </div>
            </div>
          </div>
        </>
      )}

      {/* Every part of PyLabs on one screen, each with a drawing of itself
          (owner 2026-12-20, feature visibility plan): the Playground,
          Projects, Flashcards, the Reference and Classes were otherwise only
          in menus. */}
      <section id="tools" aria-labelledby="home-tools" className="framed section-y">
        <SectionHead
          id="home-tools"
          size="xl"
          title="Everything here is free"
          lede="Lessons, the Playground, Labs and quizzes open without an account. A free ID keeps your progress."
          className="mb-10"
        />
        <FeatureMap projects={LESSONS.filter((lesson) => lesson.id.startsWith("project-")).length} />
      </section>

      {/* A program that types itself as you scroll, fails, and is fixed. */}
      <section id="write" aria-labelledby="home-write" className="band-full">
        <WriteRunFix
          header={
            <h2 id="home-write" className="text-headline">
              Write it, run it, fix what breaks
            </h2>
          }
        />
      </section>

      {/* The loop every lesson follows, told by the real parts. */}
      <section id="loop" aria-labelledby="home-method" className="framed section-y">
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

      {/* The whole curriculum: a sheet per course, one line a lesson, real titles. */}
      <section id="path" aria-labelledby="home-courses" className="band-full">
        <div className="shell-container section-y">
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
        </div>
        <ol className="sheets" aria-label="Courses">
          {catalog.map((summary, index) => (
            <li key={summary.course.id} className="sheet field" data-course-tone={index + 1}>
              <div className="sheet-in shell-container">
                <div className="sheet-copy">
                  <p className="text-lede">
                    {summary.course.badge}, {summary.lessons} lessons, {formatStudyTime(summary.minutes)}
                    {user && summary.completed > 0 ? `, ${summary.completed} done` : ""}
                  </p>
                  <h3 className="mt-3 text-headline">{summary.course.name}</h3>
                  {summary.href ? (
                    <ButtonLink href={summary.href} size="lg" variant="inverse" className="mt-8">
                      <Pointer /> Open {summary.course.name}
                    </ButtonLink>
                  ) : null}
                </div>
                <ul className="mm-draw sheet-list" aria-label={`Modules in ${summary.course.name}`}>
                  {summary.modules.map((unit) => (
                    <li key={unit.id}>
                      <Link href={moduleHref(summary.course.id, unit.id)} className="sheet-row">
                        <span className="sheet-row-title">
                          {unit.title}
                        </span>
                        <Minimap heads={false} nextId={user ? nextUp.id : undefined} modules={mapModules([unit], progress, !user)} />
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            </li>
          ))}
        </ol>
      </section>

      {/* The counts, as one sentence you can check, revealed word by word out of a blur. */}
      <section id="numbers" aria-labelledby="home-numbers" className="framed statement">
        <h2 id="home-numbers" className="sr-only">
          The courses in numbers
        </h2>
        <p className="statement-words text-headline">
          {statement.split(" ").map((word, index) => (
            <span key={index} style={{ "--i": index } as CSSProperties}>
              {word}{" "}
            </span>
          ))}
        </p>
        {weeklyLine ? (
          <p className="mt-6 text-base text-muted-foreground" data-testid="text-home-weekly-count">
            {weeklyLine}
          </p>
        ) : null}
        <div className="mt-10 flex flex-wrap gap-3">
          <ButtonLink href={LABS_PATH} variant="outline" size="lg" data-testid="link-home-lab">
            Open the Lab
          </ButtonLink>
          <ButtonLink href={QUIZZES_PATH} variant="outline" size="lg" data-testid="link-home-quizzes">
            Browse quizzes
          </ButtonLink>
        </div>
      </section>

      {/* Seasons and certificates: the real rules, no sample boards. */}
      <section id="worth" aria-labelledby="home-seasons" className="framed section-y grid split gap-y-14 lg:items-start">
        <div className="lg:pr-(--split-room)">
          <SectionHead
            id="home-seasons"
            size="xl"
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
        <figure>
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
              <p className="signed text-headline">Your name here</p>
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
            <Link href={CERTIFICATE_VERIFY_PATH} className="tap inline-flex items-center font-semibold underline underline-offset-4">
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
          className="section-y scroll-mt-20 border-t border-border"
        >
          <SectionHead
            id="home-id"
            size="xl"
            title="What an ID gets you"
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

      {/* Close: the pointer grows until it is the screen. The words underneath are the same words, in the page's ink. */}
      <section id="begin" aria-labelledby="home-close" className="band-full flood">
        <div className="flood-stage">
          <div className="flood-layer" aria-hidden="true">
            {/* Drawn from data-text by CSS, so a contrast check does not read this copy against the field that covers it. */}
            <p className="text-close flood-ghost" data-text={closing} />
          </div>
          <div className="flood-layer flood-over field">
            <h2 id="home-close" className="text-close">
              {closing}
            </h2>
            <div className="flood-actions">
              <ButtonLink href={pathForLesson(nextUp.id)} size="lg" variant="inverse" data-testid="button-close-start">
                <Pointer />
                {user && completed > 0 ? "Continue" : "Start lesson one"}
              </ButtonLink>
              <ButtonLink href={COURSES_PATH} size="lg" variant="inverse-outline">
                All courses
              </ButtonLink>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
