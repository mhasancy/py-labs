/**
 * The Lab hub body, shared by `/labs` (every course) and `/labs/{course}` (one
 * course): lesson Labs grouped by course and module, each module with its
 * Module Labs. Optional filter by task kind.
 */
import { GuideLink } from "@/components/guide-link";
import Link from "@/components/link";
import { Crumbs } from "@/components/crumbs";
import { Check } from "lucide-react";
import { ButtonLink, EmptyState } from "@/components/ui";
import { FactList, PageHero, Pointer } from "@/components/run-it";
import { exerciseIdsForModule, type Course, type LessonMeta } from "@/content";
import { courseCatalog } from "@/lib/course-catalog";
import { labsHref, LABS_PATH, lessonLabHref, moduleLabHref } from "@/lib/course-url";
import { isLabTaskKind, LAB_KIND_INFO, LAB_TASK_KINDS, labTaskProgressId, type LabTaskKind } from "@/lib/lab-tasks";
import { KIND_TONE_TEXT, LAB_KIND_META } from "@/lib/lab-kind-meta";
import { currentUser } from "@/lib/session";
import { progressSnapshot } from "@/db/queries/analytics";
import { EMPTY_PROGRESS, type ProgressSnapshot } from "@/lib/scoring";
import { dailyChallengeFor } from "@/lib/daily-challenge-target";
import { utcDay } from "@/lib/ai-budget";

/** A lesson's Lab tasks, optionally only one kind, with the learner's done count. Reads list metadata only. */
function KindIcon({ kind }: { kind: LabTaskKind }) {
  const { icon: Icon, tone } = LAB_KIND_META[kind];
  return <Icon aria-hidden="true" className={`size-3.5 shrink-0 ${KIND_TONE_TEXT[tone]}`} />;
}

function lessonTasks(lesson: LessonMeta, kind: LabTaskKind | undefined, progress: ProgressSnapshot) {
  const tasks = (lesson.labIndex ?? []).filter((task) => !kind || task.kind === kind);
  const done = tasks.filter((task) => progress.exercises[labTaskProgressId(lesson.id, task.id)]?.passed).length;
  return { tasks, done };
}

export async function LabHub({ kindParam, only }: { kindParam?: string | string[]; only?: Course }) {
  const kind = isLabTaskKind(kindParam) ? kindParam : undefined;
  const base = labsHref(only?.id);
  const user = await currentUser();
  const progress = user ? await progressSnapshot(user.id) : EMPTY_PROGRESS;
  const courses = courseCatalog(progress).filter(
    (summary) => summary.availability === "open" && summary.modules.length > 0 && (!only || summary.course.id === only.id),
  );
  const modules = courses.flatMap((summary) => summary.modules);

  const allLessonTasks = modules.flatMap((courseModule) => courseModule.lessons.map((lesson) => lessonTasks(lesson, undefined, progress)));
  const capstoneIds = modules.flatMap(exerciseIdsForModule);
  const lessonTaskTotal = allLessonTasks.reduce((sum, item) => sum + item.tasks.length, 0);
  const donePasses =
    allLessonTasks.reduce((sum, item) => sum + item.done, 0) + capstoneIds.filter((id) => progress.exercises[id]?.passed).length;
  const kindHref = (value?: LabTaskKind) => (value ? `${base}?kind=${value}` : base);
  // Lesson Lab tasks of each kind, for the counts on the filter tabs (owner 2026-12-20).
  const kindCounts = new Map<LabTaskKind, number>();
  for (const item of allLessonTasks) for (const task of item.tasks) kindCounts.set(task.kind, (kindCounts.get(task.kind) ?? 0) + 1);

  const total = lessonTaskTotal + capstoneIds.length;
  // One task a day for everyone, from the UTC date (plan T13); practice only, no XP.
  const challenge = only ? null : dailyChallengeFor(utcDay());
  const challengeDone = Boolean(challenge && progress.exercises[challenge.progressId]?.passed);

  return (
    <div className="space-y-10">
      {/* As on staging (owner, 2026-12-01): every block 40px apart, no rule under the head; not the page-stack rhythm. */}
      <PageHero
        id="lab-title"
        className="head-bare"
        ledeSize="lede"
        crumbs={only ? <Crumbs items={[{ label: "Labs", href: LABS_PATH }, { label: only.name }]} /> : undefined}
        title={
          only ? (
            `${only.name} Labs`
          ) : (
            <>
              Learn Python by
              <br />
              writing Python
            </>
          )
        }
        lede="Every lesson has its own Lab, from writing code to tracing it by hand, and every module ends in Module Labs that bring its lessons together. Hints come one at a time and you can see each answer. Signed in, you can also ask AI for a hint after a check fails. Lab work is saved as practice and earns no XP."
        panel={
          <FactList
            label="Lab statistics"
            facts={[
              { label: "Lesson Lab tasks", value: lessonTaskTotal },
              { label: "Module Lab tasks", value: capstoneIds.length },
              { label: user ? "You have done" : "All tasks", value: user ? `${donePasses}/${total}` : total },
            ]}
          />
        }
      >
        <GuideLink id="lab" label="How the Lab works" />
      </PageHero>

      {challenge ? (
        <section aria-labelledby="lab-challenge" className="flex flex-col gap-3 border-t-2 border-foreground pt-4 sm:flex-row sm:items-center sm:justify-between" data-testid="card-daily-challenge">
          <div className="min-w-0">
            <h2 id="lab-challenge" className="text-subtitle">Today’s challenge</h2>
            <p className="text-base">
              {challenge.kindLabel}: {challenge.lessonTitle}
              {challengeDone ? <Check className="size-4 ml-2 inline text-success-text" aria-label="Done" /> : null}
            </p>
            <p className="text-base text-muted-foreground">A new task every day, the same for everyone. Practice only, so it earns no XP.</p>
          </div>
          <ButtonLink href={challenge.href} variant="outline" className="sm:shrink-0" data-testid="button-daily-challenge">
            <Pointer /> {challengeDone ? "Try it again" : "Try it"}
          </ButtonLink>
        </section>
      ) : null}

      {!user ? (
        <section
          aria-labelledby="lab-sign-in"
          // As on staging (owner, 2026-12-01).
          className="field flex flex-col gap-4 rounded-lg p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6"
        >
          <div>
            <h2 id="lab-sign-in" className="text-xl font-bold tracking-tight">
              Sign in to keep your Lab progress
            </h2>
            <p className="mt-1 max-w-2xl text-base">
              Every Lesson Lab task works without an ID, and your ticks stay in this browser. A free ID keeps your progress on every
              device and opens Module Labs, hints and answers.
            </p>
          </div>
          <ButtonLink href={`/signup?next=${encodeURIComponent(base)}`} variant="inverse" className="sm:shrink-0">
            <Pointer /> Create a free ID
          </ButtonLink>
        </section>
      ) : null}

      <div>
        <nav aria-label="Filter by task type" data-testid="lab-kind-filter">
          <ul className="tabs">
            {[undefined, ...LAB_TASK_KINDS].map((value) => (
              <li key={value ?? "all"}>
                <Link href={kindHref(value)} aria-current={value === kind ? "page" : undefined} className="tab inline-flex items-center gap-1.5">
                  {/* Each kind keeps its icon and colour from the task cards, so a kind is found by shape as well as name. */}
                  {value ? <KindIcon kind={value} /> : null}
                  {value ? LAB_KIND_INFO[value].label : "All tasks"}
                  <span className="text-sm tabular-nums text-muted-foreground">{value ? (kindCounts.get(value) ?? 0) : lessonTaskTotal}</span>
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        {kind ? <p className="pt-3 text-base text-muted-foreground">{LAB_KIND_INFO[kind].instruction}</p> : null}
      </div>

      {courses.length === 0 ? (
        <EmptyState title="No Lab modules yet" body="Lab tasks appear here as course modules are added." />
      ) : (
        courses.map(({ course, modules }, courseIndex) => {
          const shown = modules
            .map((courseModule) => ({
              courseModule,
              lessons: courseModule.lessons.flatMap((lesson) => {
                const tasks = lessonTasks(lesson, kind, progress);
                return tasks.tasks.length ? [{ lesson, ...tasks }] : [];
              }),
            }))
            .filter((item) => !kind || item.lessons.length > 0);
          if (shown.length === 0) return null;
          return (
            <section key={course.id} aria-labelledby={`lab-course-${course.id}`} data-course-tone={courseIndex + 1}>
              <h2 id={`lab-course-${course.id}`} className="border-t-4 border-(--mm-ink) pt-4 text-title">
                {course.name}
              </h2>
              <ol>
                {shown.map(({ courseModule, lessons }, index) => {
                  const capstone = exerciseIdsForModule(courseModule);
                  const capstonePassed = capstone.filter((id) => progress.exercises[id]?.passed).length;
                  const moduleTotal = lessons.reduce((sum, item) => sum + item.tasks.length, 0);
                  const moduleDone = lessons.reduce((sum, item) => sum + item.done, 0);
                  return (
                    <li key={courseModule.id}>
                      <article
                        className="grid gap-x-16 gap-y-4 border-t border-border py-8 first:border-t-0 lg:grid-cols-12"
                        data-testid={`lab-module-${courseModule.id}`}
                        aria-labelledby={`lab-module-${courseModule.id}-title`}
                      >
                        <header className="space-y-2 lg:col-span-4">
                          <h3 id={`lab-module-${courseModule.id}-title`} className="text-lg font-bold tracking-tight">
                            <span className="sr-only">Module {index + 1}: </span>
                            {courseModule.title}
                          </h3>
                          <p className="text-base leading-relaxed text-muted-foreground">{courseModule.blurb}</p>
                          <p className="text-sm tabular-nums text-muted-foreground">
                            {user ? `${moduleDone}/${moduleTotal} passed` : `${moduleTotal} ${moduleTotal === 1 ? "task" : "tasks"}`},{" "}
                            {user ? `${capstonePassed}/${capstone.length} Module Lab tasks` : `${capstone.length} Module Lab tasks`}
                          </p>
                          <ButtonLink
                            href={moduleLabHref(course.id, courseModule.id)}
                            variant="outline"
                            size="sm"
                            data-testid={`button-lab-${courseModule.id}`}
                          >
                            Module Labs<span className="sr-only">: {courseModule.title}</span>
                          </ButtonLink>
                        </header>
                        {lessons.length ? (
                          <ul className="content-start border-b border-border-subtle lg:col-span-8" aria-label={`${courseModule.title} lesson Labs`}>
                            {lessons.map(({ lesson, tasks, done }) => {
                              const all = user && done === tasks.length;
                              return (
                                <li key={lesson.id} className="line border-t border-border-subtle">
                                  <Link href={lessonLabHref(course.id, courseModule.id, lesson.id)} className="line-hit flex min-h-14 items-center gap-4 py-2.5">
                                    <span className="min-w-0 flex-1 text-lg leading-snug font-medium">
                                      {lesson.title}
                                      {all ? <Check className="size-4 ml-2 inline text-success-text" aria-label="All done" /> : null}
                                    </span>
                                    <span className="hidden shrink-0 gap-0.5 sm:flex" aria-hidden="true">
                                      {tasks.map((task) => (
                                        <span
                                          key={task.id}
                                          className={
                                            progress.exercises[labTaskProgressId(lesson.id, task.id)]?.passed
                                              ? "h-4 w-2 rounded-[1px] bg-(--mm-ink)"
                                              : "h-4 w-2 rounded-[1px] bg-border"
                                          }
                                        />
                                      ))}
                                    </span>
                                    <span className="w-16 shrink-0 text-right text-sm tabular-nums text-muted-foreground">
                                      {user ? `${done}/${tasks.length}` : `${tasks.length} ${tasks.length === 1 ? "task" : "tasks"}`}
                                    </span>
                                  </Link>
                                </li>
                              );
                            })}
                          </ul>
                        ) : (
                          <p className="text-base text-muted-foreground lg:col-span-8">No lesson Labs in this module yet.</p>
                        )}
                      </article>
                    </li>
                  );
                })}
              </ol>
            </section>
          );
        })
      )}
      <section aria-labelledby="lab-more-practice" className="space-y-3" data-testid="lab-more-practice">
        <h2 id="lab-more-practice" className="text-title">
          Other ways to practise
        </h2>
        <ul className="divide-y divide-border-subtle border-y border-border-subtle">
          <li>
            <Link href="/flashcards" className="row-link flex min-h-12 flex-wrap items-baseline gap-x-3 py-3 text-base hover:bg-muted">
              <span className="text-item">Flashcards</span>
              <span className="text-base text-muted-foreground">Quick cards on the words and ideas from each lesson.</span>
            </Link>
          </li>
          <li>
            <Link href="/review" className="row-link flex min-h-12 flex-wrap items-baseline gap-x-3 py-3 text-base hover:bg-muted">
              <span className="text-item">Review</span>
              <span className="text-base text-muted-foreground">Questions you have seen before, brought back when they are due.</span>
            </Link>
          </li>
        </ul>
      </section>
    </div>
  );
}
