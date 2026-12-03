import Link from "next/link";
import {
  ArrowDown,
  ArrowRight,
  BookOpen,
  Braces,
  FlaskConical,
  ListChecks,
  Terminal,
  Trophy,
} from "lucide-react";
import { CodeCard } from "@/components/code";
import { CourseCard } from "@/components/course-card";
import { CreateIdBenefitsLink } from "@/components/create-id-benefits-link";
import { LabStory } from "@/components/home/lab-story";
import { OrderLinesDemo } from "@/components/home/order-lines-demo";
import { SectionHead } from "@/components/run-it";
import { SignupBenefits } from "@/components/signup-benefits";
import { ButtonLink, Progress } from "@/components/ui";
import { LESSONS, STATS } from "@/content";
import { progressSnapshot } from "@/db/queries/analytics";
import { FINAL_PASS_RATIO } from "@/lib/assessment-contract";
import { courseCatalog } from "@/lib/course-catalog";
import { COURSES_PATH, LAB_PATH } from "@/lib/course-url";
import { lessonHref } from "@/lib/lesson-url";
import { PYTHON_VERSION } from "@/lib/python";
import { EMPTY_PROGRESS } from "@/lib/scoring";
import { currentUser } from "@/lib/session";

const SIGNAL_CODE = [
  "# Turn numbers into bars",
  "signals = [3, 7, 5]",
  "",
  "for value in signals:",
  '    print(value, "▰" * value)',
].join("\n");

const SIGNAL_OUTPUT = ["3 ▰▰▰", "7 ▰▰▰▰▰▰▰", "5 ▰▰▰▰▰"].join("\n");

const TOOLS = [
  { href: "/reference", icon: Braces, name: "Python reference", detail: "Look up a built-in, method or operator." },
  { href: "/playground", icon: Terminal, name: "Playground", detail: "Start with a blank file and try an idea." },
  { href: "/leaderboard", icon: Trophy, name: "Season leaderboard", detail: "See the rankings for each course." },
] as const;

export default async function HomePage() {
  const user = await currentUser();
  const progress = user ? await progressSnapshot(user.id) : EMPTY_PROGRESS;
  const completed = LESSONS.filter((lesson) => progress.lessons[lesson.id]?.completed).length;
  const nextUp = LESSONS.find((lesson) => !progress.lessons[lesson.id]?.completed) ?? LESSONS[0];
  const nextHref = lessonHref(nextUp.id);
  const catalog = courseCatalog(progress);

  return (
    <div data-home>
      <section className="home-hero" aria-labelledby="home-title" data-enter>
        <div className="shell-container home-hero-inner">
          <div className="home-intro mx-auto space-y-4 text-center">
            <p className="flex items-center justify-center gap-2 font-mono text-xs text-primary-text">
              <span className="size-2 rounded-full bg-primary" aria-hidden="true" />
              CPython {PYTHON_VERSION} in your browser
            </p>
            <h1 id="home-title" className="home-display text-display font-bold tracking-tight">
              Learn Python by <span>writing it.</span>
            </h1>
            <p className="mx-auto max-w-lg text-base leading-relaxed text-muted-foreground sm:text-lg">
              {STATS.lessons} lessons, from your first line of code to real projects. Try a program right here.
            </p>
            <div className="flex flex-wrap justify-center gap-2.5 pt-1">
              <ButtonLink href={nextHref} size="lg" className="home-action press min-h-11 rounded-full px-6" data-testid="button-start">
                {completed > 0 ? "Continue learning" : "Start learning"} <ArrowRight size={16} aria-hidden="true" />
              </ButtonLink>
              <ButtonLink href="#learn" size="lg" variant="outline" className="home-action press min-h-11 rounded-full bg-background px-6">
                Explore courses <ArrowDown size={16} aria-hidden="true" />
              </ButtonLink>
            </div>
          </div>

          <div className="home-stage mx-auto w-full max-w-4xl" data-visual data-enter-media>
            <CodeCard code={SIGNAL_CODE} caption="signal.py" workbench={{ previewOutput: SIGNAL_OUTPUT }} flush />
            <div className="mt-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-sm text-muted-foreground">
              <p>Change a number, then run the program again.</p>
              <Link href="/playground" className="home-inline-link inline-flex min-h-11 items-center gap-2 font-medium text-primary-text">
                Open playground <ArrowRight size={14} aria-hidden="true" />
              </Link>
            </div>
          </div>

          {user ? (
            <div className="mx-auto grid w-full max-w-4xl gap-3 border-t border-border pt-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center" data-testid="home-today">
              <div className="space-y-2">
                <div className="flex justify-between gap-3 text-sm">
                  <span>{completed} of {LESSONS.length} lessons complete</span>
                  <span className="font-mono text-primary-text">{progress.xp} XP</span>
                </div>
                <Progress value={Math.round((completed / LESSONS.length) * 100)} label="Learning progress" />
              </div>
              <ButtonLink href={nextHref} variant="outline" className="press min-h-11 rounded-full" data-testid="button-up-next">
                {nextUp.title}<ArrowRight size={15} aria-hidden="true" />
              </ButtonLink>
            </div>
          ) : null}
        </div>
      </section>

      <section id="learn" className="home-section home-catalog border-y border-border bg-card" aria-labelledby="home-courses">
        <div className="shell-container space-y-8">
          <SectionHead
            id="home-courses"
            title="Find your Python course"
            lede="Start with the basics, build practical projects, or go deeper into how Python works. Every released course is open to you."
            action={
              <ButtonLink href={COURSES_PATH} variant="outline" className="home-action press min-h-11 rounded-full" data-testid="link-home-courses">
                Browse course catalog <ArrowRight size={16} aria-hidden="true" />
              </ButtonLink>
            }
          />
          <ol className="grid gap-4 md:grid-cols-3" aria-label="Courses">
            {catalog.map((summary) => (
              <li key={summary.course.id} className="min-w-0">
                <CourseCard summary={summary} signedIn={Boolean(user)} headingLevel="h3" />
              </li>
            ))}
          </ol>
          <dl className="grid grid-cols-3 border-y border-border">
            {[
              { value: STATS.lessons, label: "Lessons" },
              { value: STATS.labTasks, label: "Lab tasks" },
              { value: STATS.questions, label: "Quiz questions" },
            ].map(({ value, label }) => (
              <div key={label} className="min-w-0 py-4 text-center [&+&]:border-l">
                <dt className="text-sm text-muted-foreground">{label}</dt>
                <dd className="font-mono text-2xl font-medium tabular-nums text-foreground sm:text-3xl">{value.toLocaleString("en-US")}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <section className="home-section" aria-labelledby="home-lab" data-moment="pinned-chapters">
        <div className="shell-container space-y-8">
          <SectionHead
            id="home-lab"
            eyebrow="The Lab"
            title="How to debug a Python loop"
            lede="The program should add the even numbers. Follow the checks to see how one character changes the result."
            action={
              <ButtonLink href={LAB_PATH} variant="outline" className="home-action press min-h-11 rounded-full" data-testid="link-home-lab">
                Browse Labs <FlaskConical size={16} aria-hidden="true" />
              </ButtonLink>
            }
          />
          <LabStory />
        </div>
      </section>

      <section className="home-section border-y border-border bg-card" aria-labelledby="home-quiz">
        <div className="shell-container grid gap-8 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:items-start lg:gap-12">
          <div className="space-y-5">
            <SectionHead
              id="home-quiz"
              eyebrow="Sample quiz"
              title="Can you put this loop in order?"
              lede="Move the lines until the program prints 6. Lesson quizzes also ask you to predict output, trace code, and spot mistakes."
            />
            <ButtonLink href="/quizzes" variant="outline" className="home-action press min-h-11 rounded-full" data-testid="link-home-quizzes">
              Browse quizzes <ListChecks size={16} aria-hidden="true" />
            </ButtonLink>
          </div>
          <OrderLinesDemo />
        </div>
      </section>

      <section className="home-section" aria-labelledby="home-tools">
        <div className="shell-container grid gap-8 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:gap-12">
          <SectionHead
            id="home-tools"
            title="Tools for learning Python"
            lede={`Keep a reference nearby as you build. When you’re ready, a score of ${Math.round(FINAL_PASS_RATIO * 100)}% on a course final earns a verifiable certificate.`}
            action={
              <Link href="/certificate/verify" className="home-inline-link inline-flex min-h-11 items-center gap-2 font-medium text-primary-text">
                Verify a certificate <ArrowRight size={15} aria-hidden="true" />
              </Link>
            }
          />
          <ul className="border-y border-border">
            {TOOLS.map(({ href, icon: Icon, name, detail }) => (
              <li key={href} className="border-b border-border last:border-0">
                <Link href={href} className="home-tool-link group grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-4 py-5">
                  <span className="grid size-11 place-items-center rounded-lg border border-primary-border bg-primary-subtle text-primary-text">
                    <Icon size={20} aria-hidden="true" />
                  </span>
                  <span>
                    <span className="block text-lg font-semibold">{name}</span>
                    <span className="block text-sm leading-relaxed text-muted-foreground">{detail}</span>
                  </span>
                  <ArrowRight size={18} className="text-primary-text" aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {user ? null : (
        <section id="why-sign-up" tabIndex={-1} className="home-section scroll-mt-(--nav-h) border-t border-border bg-card" aria-labelledby="home-id">
          <div className="shell-container space-y-8">
            <SectionHead
              id="home-id"
              title="What an ID Gets You"
              lede="Save your progress, quiz results, and files across devices. You can read lessons and run Python before signing up."
              action={
                <ButtonLink href="/signup" className="home-action press min-h-11 rounded-full" data-testid="button-signup-benefits">
                  Create a free ID <ArrowRight size={16} aria-hidden="true" />
                </ButtonLink>
              }
            />
            <SignupBenefits />
          </div>
        </section>
      )}

      <section className="home-close bg-primary text-primary-foreground" aria-labelledby="home-close">
        <div className="shell-container space-y-5 text-center">
          <BookOpen className="mx-auto" size={26} aria-hidden="true" />
          <h2 id="home-close" className="text-3xl font-bold sm:text-4xl">
            {user && completed > 0 ? nextUp.title : "Your first Python program"}
          </h2>
          <div className="flex flex-wrap justify-center gap-3">
            <ButtonLink href={nextHref} size="lg" variant="secondary" className="home-action press min-h-11 rounded-full px-6" data-testid="button-close-start">
              {user && completed > 0 ? "Continue lesson" : "Start the first lesson"} <ArrowRight size={16} aria-hidden="true" />
            </ButtonLink>
            {user ? null : <CreateIdBenefitsLink />}
          </div>
        </div>
      </section>
    </div>
  );
}
