import { ArrowRight, Code2, Terminal } from "lucide-react";
import { ButtonLink, Progress } from "@/components/ui";
import { SignupBenefits } from "@/components/signup-benefits";
import { CreateIdBenefitsLink } from "@/components/create-id-benefits-link";
import { TerminalTyping } from "@/components/terminal-typing";
import { Counter } from "@/components/fx/counter";
import { Reveal } from "@/components/fx/reveal";
import { COURSES, STATS, LESSONS } from "@/content";
import { CourseCards } from "@/components/course-cards";
import { lessonHref } from "@/lib/lesson-url";
import { seasonAt } from "@/lib/seasons";
import { currentUser } from "@/lib/session";
import { dailyGoalProgress, progressSnapshot } from "@/db/queries/analytics";
import { reviewStats } from "@/db/queries/learning";
import { getUnreadNotificationCount } from "@/db/queries/notifications";
import { EMPTY_PROGRESS } from "@/lib/scoring";

const DAY_MS = 86_400_000;

/** Mono kicker above a heading, the Direction A section label. */
function Kicker({ children }: { children: React.ReactNode }) {
  return <p className="font-mono text-2xs font-semibold uppercase tracking-wider text-muted-foreground">{children}</p>;
}

export default async function HomePage() {
  const user = await currentUser();
  const progress = user ? await progressSnapshot(user.id) : EMPTY_PROGRESS;
  // Signed-in only: the today panel reads three small per-learner counts.
  const [goal, reviews, unread] = user
    ? await Promise.all([dailyGoalProgress(user.id), reviewStats(user.id), getUnreadNotificationCount(user.id)])
    : [null, null, 0];

  const completed = user ? LESSONS.filter((lesson) => progress.lessons[lesson.id]?.completed).length : 0;
  const nextUp = user
    ? (LESSONS.find((lesson) => !progress.lessons[lesson.id]?.completed) ?? LESSONS[0])
    : LESSONS[0];
  const pct = completed > 0 ? Math.round((completed / LESSONS.length) * 100) : 0;
  const season = seasonAt(Date.now());
  const daysLeft = Math.max(0, Math.ceil((season.endsAt - Date.now()) / DAY_MS));
  const firstName = user?.name.split(" ")[0] ?? "";

  return (
    <div className="space-y-14">
      {/* Hero: flat terminal-native surface, server-rendered final text */}
      <section className="grid gap-8 pt-2 lg:grid-cols-12 lg:items-center" aria-labelledby="home-title">
        <div className="space-y-5 lg:col-span-7">
          <Kicker>{user ? "welcome back" : "python, zero depth"}</Kicker>
          <h1 id="home-title" className="text-4xl font-extrabold tracking-tight sm:text-5xl">
            <span className="font-mono text-primary-text" aria-hidden="true">&gt; </span>
            {user ? `Welcome back, ${firstName}.` : "Learn Python by running it."}
            <span className="terminal-cursor ml-1" aria-hidden="true" />
          </h1>
          <p className="max-w-xl text-base leading-relaxed text-muted-foreground sm:text-lg">
            {user
              ? `${completed} of ${LESSONS.length} lessons done. One lesson today keeps your streak going.`
              : `${STATS.modules} modules, ${STATS.lessons} lessons and ${STATS.exercises} coding exercises, from your first print() to classes and generators. Read a short lesson, then write real code and see it run in your browser.`}
          </p>
          <div className="flex flex-wrap gap-2.5">
            <ButtonLink href={lessonHref(nextUp.id)} size="lg" data-testid="button-start">
              {completed > 0 ? "Continue learning" : "Start module 1"}
              <ArrowRight size={16} />
            </ButtonLink>
            <ButtonLink href="/playground" size="lg" variant="outline">
              <Terminal size={16} className="text-primary-text" /> Open playground
            </ButtonLink>
            {user ? null : <CreateIdBenefitsLink />}
          </div>
          {user ? (
            <div className="max-w-md space-y-2 pt-1">
              <div className="flex items-center justify-between text-sm">
                <span className="font-medium">Course progress</span>
                <span className="font-mono font-semibold tabular-nums text-primary-text">{progress.xp} XP</span>
              </div>
              <Progress value={pct} label="Course progress" />
              <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                <span>Up next:</span>
                <ButtonLink href={lessonHref(nextUp.id)} variant="outline" size="sm" className="h-7 px-2.5 text-xs" data-testid="button-up-next">
                  {nextUp.title}
                  <ArrowRight size={13} />
                </ButtonLink>
              </div>
            </div>
          ) : null}
        </div>
        <div className="lg:col-span-5">
          <TerminalTyping />
        </div>
      </section>

      {/* Signed in: today, as a terminal listing */}
      {user && goal && reviews ? (
        <section className="overflow-hidden rounded-xl border border-border bg-card" aria-labelledby="today-title">
          <div className="flex items-center gap-2 border-b border-border px-4 py-2">
            <span className="size-2.5 rounded-full bg-border" aria-hidden="true" />
            <span className="size-2.5 rounded-full bg-border" aria-hidden="true" />
            <span className="size-2.5 rounded-full bg-border" aria-hidden="true" />
            <h2 id="today-title" className="ml-2 font-mono text-xs text-muted-foreground">today</h2>
          </div>
          <ul className="divide-y divide-border-subtle font-mono text-sm">
            <li className="flex flex-wrap items-center gap-3 px-4 py-2.5">
              <span className="w-20 text-warning-text">[streak]</span>
              <span>{progress.streak} {progress.streak === 1 ? "day" : "days"}</span>
            </li>
            <li className="flex flex-wrap items-center gap-3 px-4 py-2.5">
              <span className="w-20 text-muted-foreground">[goal]</span>
              <span>{goal.done}/{goal.goal} lessons today{goal.met ? ", met" : ""}</span>
              <ButtonLink href="/dashboard" variant="ghost" size="sm" className="ml-auto h-7 px-2 text-xs">Change</ButtonLink>
            </li>
            <li className="flex flex-wrap items-center gap-3 px-4 py-2.5">
              <span className="w-20 text-success-text">[review]</span>
              <span>{reviews.due === 0 ? "nothing due" : `${reviews.due} card${reviews.due === 1 ? "" : "s"} due`}</span>
              {reviews.due > 0 ? <ButtonLink href="/review" variant="ghost" size="sm" className="ml-auto h-7 px-2 text-xs">Review</ButtonLink> : null}
            </li>
            <li className="flex flex-wrap items-center gap-3 px-4 py-2.5">
              <span className="w-20 text-success-text">[next]</span>
              <span className="min-w-0 truncate">{nextUp.title}, {nextUp.minutes} min</span>
              <ButtonLink href={lessonHref(nextUp.id)} variant="ghost" size="sm" className="ml-auto h-7 px-2 text-xs">Open</ButtonLink>
            </li>
            <li className="flex flex-wrap items-center gap-3 px-4 py-2.5">
              <span className="w-20 text-muted-foreground">[inbox]</span>
              <span>{unread === 0 ? "no unread updates" : `${unread} unread update${unread === 1 ? "" : "s"}`}</span>
              {unread > 0 ? <ButtonLink href="/notifications" variant="ghost" size="sm" className="ml-auto h-7 px-2 text-xs">Open</ButtonLink> : null}
            </li>
          </ul>
        </section>
      ) : null}

      {/* Numbers that come from the curriculum, not marketing copy */}
      <section aria-label="The curriculum in numbers" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { value: COURSES.filter((course) => !course.legacy).length, label: "courses" },
          { value: STATS.lessons, label: "lessons" },
          { value: STATS.exercises + STATS.labTasks, label: "Lab tasks" },
          { value: STATS.questions, label: "quiz questions" },
        ].map((stat) => (
          <div key={stat.label} className="rounded-xl border border-border bg-card px-4 py-3">
            <p className="font-mono text-2xl font-bold tabular-nums text-primary-text"><Counter value={stat.value} /></p>
            <p className="text-xs text-muted-foreground">{stat.label}</p>
          </div>
        ))}
      </section>

      {/* Courses, in path order (THREE_COURSE_PLAN section 9) */}
      <section aria-labelledby="courses-title">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <Kicker>the path</Kicker>
            <h2 id="courses-title" className="mt-1 text-2xl font-extrabold">
              <span className="font-mono text-primary-text" aria-hidden="true">&gt; </span>Courses, in order
            </h2>
          </div>
          <ButtonLink href="/courses" variant="outline" size="sm">
            All courses <ArrowRight size={15} />
          </ButtonLink>
        </div>
        <div className="mt-5">
          <CourseCards lessons={user ? progress.lessons : null} />
        </div>
      </section>

      <Reveal className="grid gap-4 lg:grid-cols-2">
        <section className="space-y-3 rounded-xl border border-border bg-card p-5" aria-labelledby="lab-title">
          <Kicker>the lab</Kicker>
          <h2 id="lab-title" className="text-xl font-bold">Every lesson ends in code</h2>
          <p className="text-sm leading-relaxed text-muted-foreground">
            Your program runs on CPython in a sandbox in this tab, with nothing to install. Tasks come in seven kinds: write, complete, fix, predict, trace, refactor and challenge. Lab passes are practice and need a free ID.
          </p>
          <div className="flex flex-wrap gap-2">
            <ButtonLink href="/lab"><Code2 size={16} /> Open the Lab</ButtonLink>
            <ButtonLink href="/quizzes" variant="outline">Browse quizzes</ButtonLink>
          </div>
        </section>
        <section className="space-y-3 rounded-xl border border-border bg-card p-5" aria-labelledby="season-title">
          <Kicker>{season.label}</Kicker>
          <h2 id="season-title" className="text-xl font-bold">Leaderboard</h2>
          <p className="text-sm leading-relaxed text-muted-foreground">
            Verified XP from lessons and quizzes ranks learners per season and per course. Lifetime XP never resets.
          </p>
          <p className="font-mono text-sm tabular-nums text-muted-foreground">
            {daysLeft} {daysLeft === 1 ? "day" : "days"} left in this season
          </p>
          <ButtonLink href="/leaderboard" variant="outline">
            See the ranks <ArrowRight size={15} />
          </ButtonLink>
        </section>
      </Reveal>

      {/* Signed-out visitors only: once you have an ID, the pitch is noise. */}
      {user ? null : (
        <section
          id="why-sign-up"
          tabIndex={-1}
          aria-labelledby="why-sign-up-title"
          className="scroll-mt-20 rounded-xl border border-primary-border bg-primary-subtle p-5 sm:p-8"
        >
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <Kicker>free learner id</Kicker>
              <h2 id="why-sign-up-title" className="mt-1 text-2xl font-extrabold">What an ID Gets You</h2>
              <p className="mt-1 max-w-2xl text-sm leading-relaxed text-muted-foreground">
                Store your files, save lesson and exercise progress, keep quiz
                marks, use review tools, collect XP and continue on another
                device. The course itself stays open without an account.
              </p>
            </div>
            <ButtonLink href="/signup" data-testid="button-signup-benefits">
              Create a free ID <ArrowRight size={16} />
            </ButtonLink>
          </div>
          <div className="mt-6">
            <SignupBenefits />
          </div>
        </section>
      )}
    </div>
  );
}
