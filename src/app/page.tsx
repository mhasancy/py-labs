import Link from "next/link";
import {
  ArrowRight,
  Code2,
  Library,
  ListChecks,
  Play,
  Terminal,
  Trophy,
} from "lucide-react";
import { Badge, ButtonLink, Card, Progress } from "@/components/ui";
import { Logo } from "@/components/logo";
import { SignupBenefits } from "@/components/signup-benefits";
import { CreateIdBenefitsLink } from "@/components/create-id-benefits-link";
import { GlyphField } from "@/components/glyph-field";
import { TerminalTyping } from "@/components/terminal-typing";
import { TypewriterHeading } from "@/components/typewriter-heading";
import { MODULES, STATS, LESSONS } from "@/content";
import { lessonHref } from "@/lib/lesson-url";
import { currentUser } from "@/lib/session";
import { progressSnapshot } from "@/db/queries/analytics";
import { EMPTY_PROGRESS } from "@/lib/scoring";

const HIGHLIGHTS = [
  {
    icon: Play,
    title: "Real Python, in the tab",
    body: "Every example, exercise and the playground runs on CPython 3.14 compiled to WebAssembly. No install. Examples and the playground need no account; coding practice needs a free ID.",
  },
  {
    icon: ListChecks,
    title: `${STATS.questions} quiz questions`,
    body: "Ten per lesson plus module exams and a final, including concept checks, predict-the-output, and spot-the-bug challenges.",
  },
  {
    icon: Library,
    title: `${STATS.referenceEntries} reference entries`,
    body: "Built-in functions and every list, dict, string, set, tuple and file method, each with runnable examples.",
  },
  {
    icon: Trophy,
    title: "Progress that sticks",
    body: "Sign in and your lessons, exercise results, quiz marks, streak and leaderboard rank are saved. A username and a password is the whole signup, with no email address asked for.",
  },
];

export default async function HomePage() {
  const user = await currentUser();
  const progress = user ? await progressSnapshot(user.id) : EMPTY_PROGRESS;

  const completed = user
    ? LESSONS.filter((lesson) => progress.lessons[lesson.id]?.completed).length
    : 0;
  const nextUp = user
    ? (LESSONS.find((lesson) => !progress.lessons[lesson.id]?.completed) ?? LESSONS[0])
    : LESSONS[0];
  const pct = completed > 0 ? Math.round((completed / LESSONS.length) * 100) : 0;

  return (
    <div className="space-y-14">
      {/* ── Floating orbs from mahadi.net theme ── */}
      <div className="orb orb-1" aria-hidden="true" />
      <div className="orb orb-2" aria-hidden="true" />
      <div className="orb orb-3" aria-hidden="true" />

      {/* ── Hero section with glyph field background ── */}
      <section className="relative overflow-hidden rounded-2xl">
        <div className="hero-aura -top-20 -left-20 h-80 w-80 bg-primary-subtle" />
        <div className="hero-aura -bottom-20 -right-20 h-80 w-80 bg-highlight-subtle" />
        <div className="glass-card card-glow-top relative overflow-hidden rounded-2xl border border-primary-border p-6 sm:p-8 lg:p-10 gradient-border-spin">
          <GlyphField className="opacity-65 dark:opacity-75" />

          <div className="relative z-10 grid gap-8 lg:grid-cols-12 lg:items-stretch">
            {/* Left Column: Hero Copy & CTA Controls */}
            <div className="space-y-5 lg:col-span-7 flex flex-col justify-between">
              <div className="space-y-4">
                <div className="flex items-center gap-2 text-primary-text slide-up slide-up-1">
                  <Logo size={30} />
                  <span className="text-xs font-bold tracking-[0.2em] uppercase text-primary-text">
                    PyLabs
                  </span>
                </div>

                <div className="slide-up slide-up-2">
                  <TypewriterHeading />
                </div>

                <p className="max-w-xl text-base text-muted-foreground sm:text-lg slide-up slide-up-3 leading-relaxed">
                  {STATS.modules} modules, {STATS.lessons} lessons, {STATS.exercises}{" "}
                  graded exercises and {STATS.questions} quiz questions: taking you from your
                  first <code>print()</code> to classes, generators and four small
                  projects.
                </p>
              </div>

              <div className="space-y-4">
                <div className="flex flex-wrap gap-2.5 slide-up slide-up-4 pt-1">
                  <ButtonLink
                    href={lessonHref(nextUp.id)}
                    size="lg"
                    data-testid="button-start"
                    className="pulse-ring bg-primary text-primary-foreground font-semibold hover:opacity-90 shadow-lg shadow-primary-border"
                  >
                    {completed > 0 ? "Continue learning" : "Start module 1"}
                    <ArrowRight size={16} />
                  </ButtonLink>
                  <ButtonLink href="/playground" size="lg" variant="outline" className="border-border hover:border-primary-border">
                    <Terminal size={16} className="text-primary-text" /> Open playground
                  </ButtonLink>
                  {user ? null : (
                    <CreateIdBenefitsLink />
                  )}
                </div>

                {user ? (
                  <div className="max-w-md slide-up slide-up-5 pt-2">
                    <div className="mb-1.5 flex items-center justify-between text-sm">
                      <span className="font-medium">
                        {completed} of {LESSONS.length} lessons complete
                      </span>
                      <span className="text-primary-text font-mono font-semibold tabular-nums">
                        {progress.xp} XP
                      </span>
                    </div>
                    <Progress value={pct} label="Course progress" className="progress-shimmer" />
                    <div className="mt-2 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                      <span>Up next:</span>
                      <ButtonLink
                        href={lessonHref(nextUp.id)}
                        variant="outline"
                        size="sm"
                        className="h-7 px-2.5 text-xs"
                        data-testid="button-up-next"
                      >
                        {nextUp.title}
                        <ArrowRight size={13} />
                      </ButtonLink>
                    </div>
                  </div>
                ) : null}
              </div>
            </div>

            {/* Right Column: Code Terminal */}
            <div className="relative w-full lg:col-span-5 slide-up slide-up-4 flex flex-col justify-stretch lg:pt-20">
              <TerminalTyping />
            </div>
          </div>
        </div>
      </section>

      {/* ── Highlights grid with staggered entrance + hover lift ── */}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 stagger-grid">
        {HIGHLIGHTS.map(({ icon: Icon, title, body }) => (
          <Card
            key={title}
            className="space-y-2 hover-lift card-glow-top p-5 sm:p-6 border-border hover:border-primary-border"
          >
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary-subtle text-primary-text border border-primary-border">
              <Icon size={18} />
            </div>
            <h2 className="text-md font-bold text-foreground pt-1">{title}</h2>
            <p className="text-xs leading-relaxed text-muted-foreground">{body}</p>
          </Card>
        ))}
      </section>

      {/* ── The course modules ── */}
      <section>
        <div className="flex flex-wrap items-end justify-between gap-3 slide-up">
          <div>
            <h2 className="text-2xl font-extrabold gradient-heading">The Course Syllabus</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Work through it in order, or jump to whatever you need.
            </p>
          </div>
          <ButtonLink href="/course" variant="outline" size="sm">
            Full outline <ArrowRight size={15} />
          </ButtonLink>
        </div>

        <ol className="mt-5 grid gap-4 md:grid-cols-2 lg:grid-cols-3 stagger-grid">
          {MODULES.map((courseModule, index) => {
            const doneCount = user
              ? courseModule.lessons.filter(
                  (lesson) => progress.lessons[lesson.id]?.completed,
                ).length
              : 0;
            return (
              <li key={courseModule.id}>
                <Link
                  href={`/module/${courseModule.id}`}
                  className="block h-full"
                >
                  <Card className="hover-lift card-glow-top flex h-full flex-col justify-between space-y-0 p-5 sm:p-6 border-border hover:border-primary-border">
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <Badge tone="primary">Module {index + 1}</Badge>
                        <span className="text-xs text-muted-foreground tabular-nums font-medium">
                          {doneCount}/{courseModule.lessons.length} lessons
                        </span>
                      </div>
                      <h3 className="font-bold text-base text-foreground">{courseModule.title}</h3>
                      <p className="text-xs leading-relaxed text-muted-foreground">
                        {courseModule.blurb}
                      </p>
                    </div>
                    <Progress
                      className="mt-5 progress-shimmer"
                      value={(doneCount / courseModule.lessons.length) * 100}
                      label={`${courseModule.title} progress`}
                    />
                  </Card>
                </Link>
              </li>
            );
          })}
        </ol>
      </section>

      {/* Signed-out visitors only: once you have an ID, the pitch is noise. */}
      {user ? null : (
        <section
          id="why-sign-up"
          tabIndex={-1}
          className="scroll-mt-20 rounded-2xl border border-primary-border bg-gradient-to-r from-primary-subtle via-card to-highlight-subtle p-5 sm:p-8 slide-up relative overflow-hidden card-glow-top"
        >
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-primary-text">
                Free learner ID
              </p>
              <h2 className="mt-1 text-2xl font-extrabold gradient-heading">What an ID Gets You</h2>
              <p className="mt-1 max-w-2xl text-sm text-muted-foreground leading-relaxed">
                Store your files, save lesson and exercise progress, keep quiz
                marks, use review tools, collect XP and continue on another
                device. The course itself stays open without an account.
              </p>
            </div>
            <ButtonLink
              href="/signup"
              data-testid="button-signup-benefits"
              className="pulse-ring"
            >
              Create a free ID <ArrowRight size={16} />
            </ButtonLink>
          </div>
          <div className="mt-6">
            <SignupBenefits />
          </div>
        </section>
      )}

      {/* Bottom CTA with animated gradient border */}
      <section className="card flex flex-col items-start gap-4 p-6 sm:flex-row sm:items-center sm:justify-between sm:p-8 gradient-border-spin rounded-xl slide-up card-glow-top">
        <div>
          <h2 className="text-xl font-extrabold gradient-heading">Ready to be tested?</h2>
          <p className="mt-1 max-w-xl text-sm text-muted-foreground leading-relaxed">
            Quizzes are front and center, featuring {STATS.questions}{" "}
            questions across lesson checks, six module exams and a {30}-question
            final drawn from the whole bank.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <ButtonLink href="/practice" variant="outline">
            <Code2 size={16} className="text-primary-text" /> Coding practice
          </ButtonLink>
          <ButtonLink href="/quizzes" variant="outline">
            Browse quizzes
          </ButtonLink>
          <ButtonLink href="/exam/final" className="bg-primary text-primary-foreground font-semibold hover:opacity-90 shadow-md shadow-primary-border">Final exam</ButtonLink>
        </div>
      </section>
    </div>
  );
}
