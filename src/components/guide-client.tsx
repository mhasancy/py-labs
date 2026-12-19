"use client";

import { useState, useMemo, type ReactNode } from "react";
import Link from "@/components/link";
import {
  BookOpen,
  Camera,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  Code2,
  Database,
  GraduationCap,
  HardDrive,
  HelpCircle,
  Keyboard,
  Layers,
  MessageSquare,
  Play,
  Rocket,
  Search,
  ShieldCheck,
  Smartphone,
  Trophy,
  Type,
  Zap,
} from "lucide-react";
import { Badge, Button, ButtonLink, Card, inputClass } from "@/components/ui";
import { PageHero, Pointer, SectionHead } from "@/components/run-it";
import { ATTEMPT_LIMIT } from "@/lib/attempt-limit";
import { PHONE_RECOVERY_ENABLED } from "@/lib/recovery-channels";
import { cn } from "@/lib/utils";
import type { FaqItem } from "@/lib/faq";
import type { DocsFacts } from "@/lib/docs-facts";
import { XP_RULES } from "@/lib/xp/rules";
import {
  AUDIENCE_LABEL,
  GUIDE_AREAS,
  entryText,
  guideEntries,
  type GuideAudience,
  type GuideEntry,
  type GuideLimits,
} from "@/lib/guide/entries";

type DocSection = {
  id: string;
  title: string;
  icon: React.ElementType;
  badge: string;
  description: string;
  /** Extra words the search box matches, for what the content covers. */
  keywords: string;
  content: React.ReactNode;
};

const AUDIENCE_TONE: Record<GuideAudience, "good" | "primary" | "warn" | "neutral"> = {
  anyone: "good",
  "signed-in": "primary",
  teacher: "warn",
  admin: "neutral",
};

/** One feature: who can use it, what it does, how, and where to find it. */
function FeatureEntry({ entry }: { entry: GuideEntry }) {
  return (
    <article
      id={`f-${entry.id}`}
      aria-labelledby={`f-${entry.id}-title`}
      className="scroll-mt-20 space-y-3 border-t border-border pt-block"
      data-testid={`guide-entry-${entry.id}`}
    >
      <div className="flex flex-wrap items-center gap-2">
        <h3 id={`f-${entry.id}-title`} className="text-subtitle text-foreground">
          {entry.title}
        </h3>
        <Badge tone={AUDIENCE_TONE[entry.who]} className="text-sm">
          {AUDIENCE_LABEL[entry.who]}
        </Badge>
      </div>
      <p className="text-base text-muted-foreground">{entry.what}</p>
      <div className="space-y-1.5">
        <h4 className="text-item text-foreground">How to use it</h4>
        <ol className="list-decimal space-y-1 pl-4 text-base text-muted-foreground marker:text-foreground">
          {entry.steps.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
      </div>
      {entry.keys?.length ? (
        <div className="space-y-1.5">
          <h4 className="text-item text-foreground">Keys</h4>
          <ul className="space-y-1 text-base text-muted-foreground">
            {entry.keys.map((key) => (
              <li key={key}>{key}</li>
            ))}
          </ul>
        </div>
      ) : null}
      {entry.tip ? (
        <p className="text-base text-muted-foreground">
          <strong className="font-semibold text-foreground">Tip:</strong> {entry.tip}
        </p>
      ) : null}
      {entry.links.length ? (
        <p className="flex flex-wrap gap-x-4 gap-y-1 text-base">
          {entry.links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="text-primary-text underline underline-offset-4 hover:no-underline"
            >
              {link.label}
            </Link>
          ))}
        </p>
      ) : null}
    </article>
  );
}

/** The guide area for the site's administrator: shown last and closed for everyone else (gate G6). */
const ADMIN_AREA = "area-admin";

/**
 * /guide body. `facts` and `faq` are built on the server from the generated
 * content bundle (src/lib/docs-facts.ts, FAQ_ITEMS in src/lib/faq.ts), so the
 * counts and course list follow the curriculum without shipping the bundle.
 */
export function GuideClient({
  facts,
  faq,
  limits,
  whatsNew,
}: {
  facts: DocsFacts;
  faq: FaqItem[];
  limits: GuideLimits;
  /** The dated list of changes, rendered by the server under the title. */
  whatsNew?: ReactNode;
}) {
  const [search, setSearch] = useState("");
  const [expandedFaq, setExpandedFaq] = useState<string | null>(null);


  const toggleFaq = (id: string) => {
    setExpandedFaq((prev) => (prev === id ? null : id));
  };

  const sections: DocSection[] = useMemo(
    () => [
      {
        id: "getting-started",
        title: "Make your free ID",
        icon: Rocket,
        badge: "Basics",
        keywords: "account ID username password Google sign up sign in profile email",
        description:
          "Make an ID with just a username, and set up your profile.",
        content: (
          <div className="space-y-block text-base text-muted-foreground">
            <p>
              PyLabs teaches Python by letting you write and run code in your browser.
              You do not need to install anything.
            </p>
            <div className="grid gap-x-column gap-y-block sm:grid-cols-2 pt-2">
              <div className="space-y-2 border-t border-border pt-4">
                <h3 className="flex items-center gap-2 text-subtitle text-foreground">
                  <span className="flex size-6 items-center justify-center rounded-sm bg-primary-subtle text-primary-text text-sm font-semibold">
                    1
                  </span>
                  A username is enough
                </h3>
                <p className="text-base text-muted-foreground">
                  You can make an ID with just a username (4 to 15 characters:
                  small letters, digits, dots, hyphens and underscores,
                  starting with a letter) and a password. An email address is
                  optional.
                </p>
              </div>
              <div className="space-y-2 border-t border-border pt-4">
                <h3 className="flex items-center gap-2 text-subtitle text-foreground">
                  <span className="flex size-6 items-center justify-center rounded-sm bg-primary-subtle text-primary-text text-sm font-semibold">
                    2
                  </span>
                  It remembers where you are
                </h3>
                <p className="text-base text-muted-foreground">
                  Your ID keeps your progress, quiz marks and files. Set your display name
                  and optional institute, set up ways back in, or delete your account in your{" "}
                  <Link href="/account" className="text-primary-text underline underline-offset-4 hover:no-underline">
                    Account Settings
                  </Link>
                  .
                </p>
              </div>
            </div>
            <div className="space-y-1 rounded-md border border-primary-border bg-primary-subtle px-4 py-3">
              <strong className="font-semibold text-foreground">Tip:</strong> Google Sign-In
              is also available at the bottom of the sign-in and registration forms as a
              convenient one-click option. You can also link Google OAuth to your username
              at any time from Account Settings.
            </div>
          </div>
        ),
      },
      {
        id: "curriculum-lessons",
        title: "Courses and lessons",
        icon: BookOpen,
        badge: "Course",
        keywords: "courses modules lessons curriculum Python run Pyodide browser",
        description: `Explore ${facts.courses.length} courses, ${facts.modules} modules and ${facts.lessons} lessons, and the in-browser Python engine.`,
        content: (
          <div className="space-y-block text-base text-muted-foreground">
            <p>
              The courses run in order, from your first program to iterators, decorators and
              tested, robust code. Every course is open from the start; each builds on the one
              before it, and a placement exam lets you check you are ready. Every lesson has a
              Lab and a quiz.
            </p>
            <div className="space-y-4">
              {facts.courses.map((course, courseIndex) => (
                <div key={course.id} className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-item text-foreground">
                      Course {courseIndex + 1}: {course.name}
                    </h3>
                    <Badge tone="neutral" className="text-sm">{course.badge}</Badge>
                    <span className="text-sm font-normal text-muted-foreground">
                      {course.modules.length} modules, {course.lessons} lessons
                    </span>
                  </div>
                  <div className="grid gap-x-column gap-y-4 sm:grid-cols-3">
                    {course.modules.map((m, moduleIndex) => (
                      <div
                        key={m.id}
                        className="space-y-2 border-t border-border pt-4"
                      >
                        <span className="text-sm font-semibold text-muted-foreground">
                          Module {moduleIndex + 1}
                        </span>
                        <h4 className="mt-0.5 text-item text-foreground">{m.title}</h4>
                        <p className="text-sm text-muted-foreground">
                          {m.lessons} {m.lessons === 1 ? "lesson" : "lessons"}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
            <div className="space-y-2 pt-2">
              <h3 className="text-foreground text-item">Python runs in your browser</h3>
              <p>
                When you press Run, your Python runs in your browser, in a separate safe space
                that cannot reach your account. Press Stop to end a run. Running code does not
                save it: save a file or submit practice to keep your work. How fast it runs
                depends on your device.
              </p>
            </div>
          </div>
        ),
      },
      {
        id: "playground",
        title: "The playground and saving",
        icon: Play,
        badge: "Playground",
        keywords: "playground editor run save Drive Ctrl+S input font size panes copy conflict",
        description:
          "Write any script, change the text size, save it to your Drive, and resize the code and output panes.",
        content: (
          <div className="space-y-block text-base text-muted-foreground">
            <p>
              The{" "}
              <Link href="/playground" className="text-primary-text underline underline-offset-4 hover:no-underline font-medium">
                Python playground
              </Link>{" "}
              lets you write, run and save Python scripts in your browser.
            </p>

            <div className="grid gap-x-column gap-y-block sm:grid-cols-2">
              <div className="space-y-4 border-t border-border pt-4">
                <div className="flex items-center justify-between">
                  <h3 className="flex items-center gap-2 text-subtitle text-foreground">
                    <HardDrive className="size-4 text-primary-text" />
                    Save to your Drive
                  </h3>
                </div>
                <p className="text-base text-muted-foreground">
                  Click <kbd className="rounded-sm border border-border bg-card px-1.5 py-0.5 font-mono text-sm text-foreground">Save</kbd> (or press Ctrl+S) to keep a script in your Drive. The Playground saves only when you ask, never while you type.
                </p>
              </div>

              <div className="space-y-4 border-t border-border pt-4">
                <div className="flex items-center justify-between">
                  <h3 className="flex items-center gap-2 text-subtitle text-foreground">
                    <ShieldCheck className="size-4 text-primary-text" />
                    Saving twice never loses work
                  </h3>
                </div>
                <p className="text-base text-muted-foreground">
                  If a file changed since you opened it, you can overwrite it or press <strong>Save a copy</strong> to make a new file and keep both.
                </p>
              </div>

              <div className="space-y-4 border-t border-border pt-4">
                <div className="flex items-center justify-between">
                  <h3 className="flex items-center gap-2 text-subtitle text-foreground">
                    <Keyboard className="size-4 text-primary-text" />
                    Programs can ask questions
                  </h3>
                </div>
                <p className="text-base text-muted-foreground">
                  When your code calls <code>input(&quot;prompt&quot;)</code>, the program pauses and a text field appears right after the prompt on the same terminal line. Type your answer and press Enter to continue the same run.
                </p>
              </div>

              <div className="space-y-4 border-t border-border pt-4">
                <div className="flex items-center justify-between">
                  <h3 className="flex items-center gap-2 text-subtitle text-foreground">
                    <Code2 className="size-4 text-primary-text" />
                    Change how the editor looks
                  </h3>
                </div>
                <p className="text-base text-muted-foreground">
                  Make the text bigger or smaller with the <kbd className="rounded-sm border border-border bg-card px-1.5 py-0.5 font-mono text-sm text-foreground">-</kbd> and <kbd className="rounded-sm border border-border bg-card px-1.5 py-0.5 font-mono text-sm text-foreground">+</kbd> buttons, and drag the middle divider to give the editor or the output more room.
                </p>
              </div>
            </div>
          </div>
        ),
      },
      {
        id: "quizzes-exams-certificates",
        title: "Quizzes, exams and certificates",
        icon: GraduationCap,
        badge: "Credentials",
        keywords: "quiz quizzes exam exams final module placement certificate score pass 80% retake XP",
        description: `Test your knowledge with ${facts.questions} quiz questions, pass module exams, and earn a certificate for each course.`,
        content: (
          <div className="space-y-block text-base text-muted-foreground">
            <p>
              Every lesson has a quiz, every module has a {facts.moduleExamSize}-question exam, and
              every course ends with a final exam. All of them are marked on the server, so only
              these results earn XP. Lesson quizzes show explanations as you go; exams wait until
              you finish. Questions you miss come back later in{" "}
              <Link href="/review" className="text-primary-text underline underline-offset-4 hover:no-underline font-medium">
                Spaced Review
              </Link>
              .
            </p>

            <div className="grid gap-x-column gap-y-group md:grid-cols-2">
              {/* Card 1: Lesson quizzes */}
              <div className="space-y-4 border-t border-border pt-4">
                <div className="flex items-center justify-between border-b border-border-subtle pb-3">
                  <div className="flex items-center gap-2">
                    <div className="text-success-text">
                      <CheckCircle2 className="size-5" />
                    </div>
                    <div>
                      <h3 className="text-foreground text-item">{facts.lessons} Lesson quizzes</h3>
                      <p className="text-sm text-muted-foreground">One after every lesson</p>
                    </div>
                  </div>
                  {facts.quizSize ? (
                    <Badge tone="good" className="text-sm font-semibold px-2 py-0.5">
                      {facts.quizSize} Questions
                    </Badge>
                  ) : null}
                </div>

                <div className="grid grid-cols-2 gap-x-block gap-y-4 text-sm">
                  <div>
                    <span className="text-sm text-muted-foreground block">Time budget</span>
                    <span className="font-semibold text-foreground">No countdown</span>
                    <span className="mt-1 block text-muted-foreground">Submit within one hour of starting.</span>
                  </div>
                  <div>
                    <span className="text-sm text-muted-foreground block">Prerequisite</span>
                    <span className="font-semibold text-foreground">None</span>
                    <span className="mt-1 block text-muted-foreground">Open any time. A few short lessons are completed by passing their quiz.</span>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <span className="text-sm font-semibold text-muted-foreground block">Scoring breakdown</span>
                  <div className="grid grid-cols-3 gap-x-4 gap-y-2 text-sm">
                    <div className="space-y-1 border-t border-border-subtle pt-3">
                      <span className="block font-semibold text-success-text">+{XP_RULES.quizPerCorrect} XP</span>
                      <span className="text-sm text-muted-foreground">Per correct (best score)</span>
                    </div>
                    <div className="space-y-1 border-t border-border-subtle pt-3">
                      <span className="block font-semibold text-primary-text">+{XP_RULES.quizPerfectBonus} XP</span>
                      <span className="text-sm text-muted-foreground">Perfect bonus, once</span>
                    </div>
                    <div className="space-y-1 border-t border-border-subtle pt-3">
                      <span className="block font-semibold text-foreground">0 XP</span>
                      <span className="text-sm text-muted-foreground">No penalties</span>
                    </div>
                  </div>
                </div>

                <p className="text-base border-t border-border-subtle pt-4 text-muted-foreground">
                  <strong className="text-foreground">Retakes count:</strong> a retake earns only the improvement over your previous best score, so studying and trying again is always worth it.
                </p>

              </div>

              {/* Card 2: Comprehensive Final Exam */}
              <div className="space-y-4 border-t border-border pt-4">
                <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-b border-border-subtle pb-3">
                  <div className="flex items-center gap-2">
                    <div className="text-primary-text">
                      <GraduationCap className="size-5" />
                    </div>
                    <div>
                      <h3 className="text-foreground text-item">Course final exam</h3>
                      <p className="text-sm text-muted-foreground">One certificate per course</p>
                    </div>
                  </div>
                  <Badge tone="primary" className="text-sm font-semibold px-2 py-0.5">
                    {facts.finalExamSize} questions, {ATTEMPT_LIMIT}
                  </Badge>
                </div>

                <div className="grid grid-cols-2 gap-x-block gap-y-4 text-sm">
                  <div>
                    <span className="text-sm text-muted-foreground block">Passing grade</span>
                    <span className="font-semibold text-foreground">80% or higher</span>
                  </div>
                  <div>
                    <span className="text-sm text-muted-foreground block">Completion award</span>
                    <span className="font-semibold text-success-text">+{XP_RULES.courseFinalPass} XP Award</span>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <span className="text-sm font-semibold text-muted-foreground block">The certificate includes</span>
                  <div className="border-t border-border-subtle pt-4 space-y-2 text-sm text-muted-foreground">
                    <div className="flex items-center gap-2 text-foreground">
                      <CheckCircle2 className="size-3.5 text-primary-text shrink-0" />
                      <span>A random Verification ID with a fixed name and issue date</span>
                    </div>
                    <div className="flex items-center gap-2 text-foreground">
                      <CheckCircle2 className="size-3.5 text-primary-text shrink-0" />
                      <span>A public verify page that shows only the essentials</span>
                    </div>
                    <div className="flex items-center gap-2 text-foreground">
                      <CheckCircle2 className="size-3.5 text-primary-text shrink-0" />
                      <span>Print it, or save it as a PDF from the print dialog</span>
                    </div>
                  </div>
                </div>

                <div className="pt-0.5">
                  <ButtonLink href="/certificates" size="sm" variant="outline" className="w-full justify-center text-sm">
                    Open certificate portal
                  </ButtonLink>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-primary-border bg-primary-subtle px-4 py-3">
              <span className="text-foreground">
                Check pending exam eligibility or review your earned certificates anytime in the certificate portal.
              </span>
            </div>
          </div>
        ),
      },
      {
        id: "drive-storage",
        title: "Your Drive and sharing files",
        icon: HardDrive,
        badge: "Storage",
        keywords: "Drive files upload storage share download rename folder",
        description:
          "Upload supported project files, grant specific recipients access, and open scripts in Playground.",
        content: (
          <div className="space-y-block text-base text-muted-foreground">
            <p>
              Everyone with an ID gets a private Drive for scripts and project files:
            </p>

            <div className="grid gap-x-column gap-y-block sm:grid-cols-2">
              <div className="space-y-4 border-t border-border pt-4">
                <div className="flex items-center justify-between">
                  <h3 className="flex items-center gap-2 text-subtitle text-foreground">
                    <HardDrive className="size-4 text-primary-text" />
                    {limits.storageMb} MB of storage
                  </h3>
                  <Badge tone="neutral" className="text-sm">10 files, 25 MB at a time</Badge>
                </div>
                <p className="text-base text-muted-foreground">
                  Store Python scripts (<code>.py</code>), data files such as CSV and JSON, documents, images, web files and archives. Upload up to 10 files and 25 MB at a time; each ID has {limits.storageMb} MB of storage.
                </p>
              </div>

              <div className="space-y-4 border-t border-border pt-4">
                <div className="flex items-center justify-between">
                  <h3 className="flex items-center gap-2 text-subtitle text-foreground">
                    <Play className="size-4 text-success-text" />
                    Open in the playground
                  </h3>
                </div>
                <p className="text-base text-muted-foreground">
                  Open a saved <code>.py</code> file in the playground with one click, then run it and keep coding.
                </p>
              </div>

              <div className="space-y-4 border-t border-border pt-4">
                <div className="flex items-center justify-between">
                  <h3 className="flex items-center gap-2 text-subtitle text-foreground">
                    <ShieldCheck className="size-4 text-primary-text" />
                    Sharing files
                  </h3>
                </div>
                <p className="text-base text-muted-foreground">
                  Share a file with a class you are in, with specific learners, or with the administrator. A shared file opens read-only, and the person who opens it can press <em>Save a copy</em> to keep their own.
                </p>
              </div>

              <div className="space-y-4 border-t border-border pt-4">
                <div className="flex items-center justify-between">
                  <h3 className="flex items-center gap-2 text-subtitle text-foreground">
                    <CheckCircle2 className="size-4 text-primary-text" />
                    Your files are yours
                  </h3>
                </div>
                <p className="text-base text-muted-foreground">
                  Download or delete your files at any time. When you delete a file, nobody can open it any more, and PyLabs removes the stored copy soon after.
                </p>
              </div>
            </div>
          </div>
        ),
      },
      {
        id: "practice-flashcards",
        title: "Practice: Labs, examples and flashcards",
        icon: Layers,
        badge: "Practice",
        keywords: "Lab tasks practice flashcards review spaced examples hints",
        description: `Work through ${facts.labTasks} Lab tasks, run worked examples, and review with flashcards and spaced review.`,
        content: (
          <div className="space-y-block text-base text-muted-foreground">
            <p>
              Practice is where you write the code yourself. It is hands-on and earns no XP:
            </p>

            <div className="space-y-4">
              {/* Box 1: Lab tasks */}
              <div className="space-y-4 border-t border-border pt-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border-subtle pb-3">
                  <div className="flex items-center gap-2">
                    <div className="text-primary-text">
                      <Code2 className="size-5" />
                    </div>
                    <div>
                      <h3 className="text-foreground text-item">{facts.labTasks} Lab tasks</h3>
                      <p className="text-base text-muted-foreground">
                        {facts.labTaskKinds} kinds, from write and fix to trace, refactor and challenge
                      </p>
                    </div>
                  </div>
                  <Badge tone="neutral" className="text-sm font-semibold px-2 py-0.5">
                    Practice, 0 XP
                  </Badge>
                </div>

                <p className="text-base text-muted-foreground">
                  Every lesson has a{" "}
                  <Link href="/labs" className="text-primary-text underline underline-offset-4 hover:no-underline font-medium">
                    Lab
                  </Link>{" "}
                  of tasks, easy to hard, and modules add coding exercises and projects. Coding
                  practice needs a free account. Every lab is open from the start.
                </p>

                <p className="border-t border-border-subtle pt-4 text-base text-muted-foreground">
                  Practice earns no XP: output produced in your browser never proves mastery. Solved tasks count toward Lab progress, badges and streaks, and hints or a revealed solution never cost you anything.
                </p>
              </div>

              {/* 2-Column Row for Worked Examples & Active Recall Cards */}
              <div className="grid gap-x-column gap-y-group md:grid-cols-2">
                {/* Box 2: Worked Examples */}
                <div className="space-y-4 border-t border-border pt-4">
                  <div className="flex items-center justify-between border-b border-border-subtle pb-3">
                    <div className="flex items-center gap-2">
                      <div className="text-success-text">
                        <BookOpen className="size-5" />
                      </div>
                      <div>
                        <h3 className="text-foreground text-item">Worked examples</h3>
                        <p className="text-sm text-muted-foreground">Interactive lesson demonstrations</p>
                      </div>
                    </div>
                    <Badge tone="neutral" className="text-sm font-semibold px-2 py-0.5">
                      Practice
                    </Badge>
                  </div>

                  <div className="space-y-2 text-base text-muted-foreground">
                    <p>
                      Every lesson provides a runnable worked example demonstrating key concepts in action.
                    </p>
                    <div className="space-y-1 rounded-md border border-success-border bg-success-subtle px-4 py-3 text-foreground">
                      <span className="font-semibold text-base block text-success-text">Try it:</span>
                      <p className="text-base text-muted-foreground">
                        Change the starter code and run it to see what happens. Examples are for exploring and earn no XP.
                      </p>
                    </div>
                  </div>
                </div>

                {/* Box 3: Active Recall Cards */}
                <div className="space-y-4 border-t border-border pt-4">
                  <div className="flex items-center justify-between border-b border-border-subtle pb-3">
                    <div className="flex items-center gap-2">
                      <div className="text-warning-text">
                        <Zap className="size-5" />
                      </div>
                      <div>
                        <h3 className="text-foreground text-item">Flashcards and spaced review</h3>
                        <p className="text-sm text-muted-foreground">Recall what you learned</p>
                      </div>
                    </div>
                    <Badge tone="neutral" className="text-sm font-semibold px-2 py-0.5">
                      Box ladder
                    </Badge>
                  </div>

                  <div className="space-y-2 text-sm text-muted-foreground">
                    <p>
                      <Link href="/flashcards" className="text-primary-text underline underline-offset-4 hover:no-underline font-medium">
                        Flashcards
                      </Link>{" "}
                      are built from quiz questions: pick a module or mix a whole course, and flip each card when you are ready.
                    </p>
                    <div className="border-t border-border-subtle pt-4 space-y-1 text-foreground">
                      <span className="font-semibold text-base block text-foreground">Spaced Review:</span>
                      <p className="text-base text-muted-foreground">
                        Questions you miss in quizzes and exams return on a fixed box ladder, from ten minutes up to weeks. A correct recall moves a card up one box; a miss sends it back to the first.
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        ),
      },
      {
        id: "xp-leaderboard",
        title: "XP, levels, seasons and boards",
        icon: Trophy,
        badge: "XP & Seasons",
        keywords: "XP points level season leaderboard rank badges streak",
        description:
          "Earn XP from completed lessons and verified quiz and exam results, level up, and compete on season boards for each course.",
        content: (
          <div className="space-y-block text-base text-muted-foreground">
            <p>
              XP rewards verified learning only: server-graded quizzes and exams, plus a small step for each completed lesson. There are no penalties. See the full table on the{" "}
              <Link href="/xp" className="text-primary-text underline underline-offset-4 hover:no-underline font-semibold">
                XP System &amp; Tracker page
              </Link>
              .
            </p>

            <div className="grid gap-x-column gap-y-block sm:grid-cols-2 text-sm">
              <div className="space-y-4 border-t border-border pt-4">
                <div className="flex items-center justify-between border-b border-border-subtle pb-2">
                  <span className="font-semibold text-foreground flex items-center gap-1.5">
                    <Clock className="size-3.5 text-primary-text" /> Lessons
                  </span>
                </div>
                <div className="space-y-1.5 text-muted-foreground">
                  <div className="flex justify-between items-center">
                    <span>Lesson completed:</span>
                    <span className="font-semibold text-success-text tabular-nums">+{XP_RULES.lessonComplete} XP, once</span>
                  </div>
                </div>
              </div>

              <div className="space-y-4 border-t border-border pt-4">
                <div className="flex items-center justify-between border-b border-border-subtle pb-2">
                  <span className="font-semibold text-foreground flex items-center gap-1.5">
                    <HelpCircle className="size-3.5 text-highlight-text" /> Quizzes &amp; Exams
                  </span>
                </div>
                <div className="space-y-1.5 text-muted-foreground">
                  <div className="flex justify-between items-center">
                    <span>Lesson quiz, per correct (best score):</span>
                    <span className="font-semibold text-success-text tabular-nums">+{XP_RULES.quizPerCorrect} XP</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span>Perfect lesson quiz:</span>
                    <span className="font-semibold text-success-text tabular-nums">+{XP_RULES.quizPerfectBonus} XP, once</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span>Module exam pass (80%+) / perfect:</span>
                    <span className="font-semibold text-success-text tabular-nums">+{XP_RULES.moduleExamPass} / +{XP_RULES.moduleExamPerfectBonus} XP, once</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span>Course final pass (80%+):</span>
                    <span className="font-semibold text-success-text tabular-nums">+{XP_RULES.courseFinalPass} XP, once</span>
                  </div>
                </div>
              </div>

              <div className="space-y-4 border-t border-border pt-4">
                <div className="flex items-center justify-between border-b border-border-subtle pb-2">
                  <span className="font-semibold text-foreground flex items-center gap-1.5">
                    <Code2 className="size-3.5 text-success-text" /> Coding &amp; Exercises
                  </span>
                </div>
                <div className="space-y-1.5 text-muted-foreground">
                  <div className="flex justify-between items-center">
                    <span>Lab tasks and practice:</span>
                    <span className="font-semibold text-muted-foreground tabular-nums">0 XP</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span>Worked examples:</span>
                    <span className="font-semibold text-muted-foreground tabular-nums">0 XP</span>
                  </div>
                </div>
              </div>

              <div className="space-y-4 border-t border-border pt-4">
                <div className="flex items-center justify-between border-b border-border-subtle pb-2">
                  <span className="font-semibold text-foreground flex items-center gap-1.5">
                    <Trophy className="size-3.5 text-warning-text" /> Account &amp; Discovery
                  </span>
                </div>
                <div className="space-y-1.5 text-muted-foreground">
                  <div className="flex justify-between items-center">
                    <span>Recovery setup, names, visits:</span>
                    <span className="font-semibold text-muted-foreground tabular-nums">0 XP</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span>Streaks and achievements:</span>
                    <span className="font-semibold text-muted-foreground tabular-nums">Badges</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="grid gap-x-column gap-y-block sm:grid-cols-2 text-sm">
              <div className="space-y-2 border-t border-border pt-4">
                <p className="font-semibold text-foreground">Levels</p>
                <p className="text-muted-foreground">
                  Your level comes from lifetime XP, and each level needs a little more than the last. Lifetime XP never resets and is never taken away.
                </p>
              </div>
              <div className="space-y-2 border-t border-border pt-4">
                <p className="font-semibold text-foreground">Seasons</p>
                <p className="text-muted-foreground">
                  Seasons are fixed four-month periods in UTC: January to April, May to August, and September to December. XP you earn counts toward the current season and the course it came from.
                </p>
              </div>
              <div className="space-y-2 border-t border-border pt-4">
                <p className="font-semibold text-foreground">Course boards</p>
                <p className="text-muted-foreground">
                  Each course has its own season leaderboard, beside an overall season board and an all-time board. Ties go to more lessons completed, then to whoever reached that XP first.
                </p>
              </div>
              <div className="space-y-2 border-t border-border pt-4">
                <p className="font-semibold text-foreground">Season badges</p>
                <p className="text-muted-foreground">
                  An hour after a season ends its standings become final. The top 3, the top 10 and the top 10% of each course board earn a badge, which carries no XP.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
              <div className="space-y-0.5">
                <p className="font-semibold text-foreground">Who appears on a board:</p>
                <p className="text-muted-foreground">
                  Active learners with <strong>more than 0 XP</strong> for that board. Names are read live, so a name change or account deletion shows on past seasons too.
                </p>
              </div>
              <ButtonLink href="/leaderboard" size="sm" variant="outline" className="shrink-0 text-sm">
                View leaderboard
              </ButtonLink>
            </div>
          </div>
        ),
      },
      {
        id: "security-recovery",
        title: "Keeping your account safe",
        icon: ShieldCheck,
        badge: "Security",
        keywords: "password recovery security questions Google phone sessions delete account privacy",
        description:
          PHONE_RECOVERY_ENABLED
          ? "Set up recovery with security questions, a verified phone, or a linked Google account."
          : "Set up recovery with security questions or a linked Google account.",
        content: (
          <div className="space-y-block text-base text-muted-foreground">
            <p>
              PyLabs does not require an email at signup. To protect your access, {PHONE_RECOVERY_ENABLED ? "three" : "two"} automated recovery methods are provided in your{" "}
              <Link href="/account" className="text-primary-text underline underline-offset-4 hover:no-underline font-medium">
                Account Settings
              </Link>
              :
            </p>

            <div className="grid gap-x-column gap-y-block sm:grid-cols-2">
              <div className="space-y-4 border-t border-border pt-4">
                <div className="flex items-center justify-between">
                  <h3 className="flex items-center gap-2 text-subtitle text-foreground">
                    <ShieldCheck className="size-4 text-primary-text" />
                    Security questions
                  </h3>
                </div>
                <p className="text-base text-muted-foreground">
                  Choose two private security questions and set your answers. Answers are stored only as hashes, and answering both on the Forgot Password page lets you reset your password yourself.
                </p>
              </div>

              {PHONE_RECOVERY_ENABLED ? (
                <div className="space-y-4 border-t border-border pt-4">
                  <div className="flex items-center justify-between">
                    <h3 className="flex items-center gap-2 text-subtitle text-foreground">
                      <Smartphone className="size-4 text-primary-text" />
                      Verified mobile phone
                    </h3>
                  </div>
                  <p className="text-base text-muted-foreground">
                    Attach an SMS-verified phone number to your account to receive one-time SMS passcodes for instantaneous password recovery.
                  </p>
                </div>
              ) : null}

              <div className="space-y-4 border-t border-border pt-4">
                <div className="flex items-center justify-between">
                  <h3 className="flex items-center gap-2 text-subtitle text-foreground">
                    <CheckCircle2 className="size-4 text-success-text" />
                    Google account link
                  </h3>
                </div>
                <p className="text-base text-muted-foreground">
                  Link your Google identity for 1-click sign-in convenience and instant account recovery without remembering separate passwords.
                </p>
              </div>

              <div className="space-y-4 border-t border-border pt-4">
                <div className="flex items-center justify-between">
                  <h3 className="flex items-center gap-2 text-subtitle text-foreground">
                    <HelpCircle className="size-4 text-muted-foreground" />
                    Supervised admin help
                  </h3>
                </div>
                <p className="text-base text-muted-foreground">
                  If you lose access without any automated recovery channel configured, you can submit a recovery request directly to platform administrators.
                </p>
              </div>
            </div>
            <p>
              <strong className="font-semibold text-foreground">Signed-in devices:</strong> Account Settings lists
              every active session with its device type, system and browser. Use <strong>Log out other
              sessions</strong> to keep only the device in front of you, or <strong>Log out of all
              sessions</strong> to sign out everywhere.
            </p>
          </div>
        ),
      },
      {
        id: "shortcuts-tips",
        title: "Shortcuts",
        icon: Keyboard,
        badge: "Shortcuts",
        keywords: "keyboard keys shortcuts Ctrl+Enter search tips",
        description:
          "Keyboard keys for the editor and for search.",
        content: (
          <div className="space-y-block text-base text-muted-foreground">
            <p>Use these keyboard shortcuts inside any PyLabs code editor:</p>
            <div className="grid gap-x-column sm:grid-cols-2 text-sm">
              <div className="flex items-center justify-between border-t border-border-subtle py-3">
                <span className="text-foreground font-medium">Run code</span>
                <kbd className="rounded-sm border border-border bg-card px-2 py-0.5 font-mono font-semibold text-foreground">
                  Ctrl + Enter
                </kbd>
              </div>
              <div className="flex items-center justify-between border-t border-border-subtle py-3">
                <span className="text-foreground font-medium">Run code (macOS)</span>
                <kbd className="rounded-sm border border-border bg-card px-2 py-0.5 font-mono font-semibold text-foreground">
                  Cmd + Enter
                </kbd>
              </div>
              <div className="flex items-center justify-between border-t border-border-subtle py-3">
                <span className="text-foreground font-medium">Run code (alternative)</span>
                <kbd className="rounded-sm border border-border bg-card px-2 py-0.5 font-mono font-semibold text-foreground">
                  Shift + Enter
                </kbd>
              </div>
              <div className="flex items-center justify-between border-t border-border-subtle py-3">
                <span className="text-foreground font-medium">Indent (4 spaces)</span>
                <kbd className="rounded-sm border border-border bg-card px-2 py-0.5 font-mono font-semibold text-foreground">
                  Tab
                </kbd>
              </div>
              <div className="flex items-center justify-between border-t border-border-subtle py-3">
                <span className="text-foreground font-medium">Leave the editor</span>
                <kbd className="rounded-sm border border-border bg-card px-2 py-0.5 font-mono font-semibold text-foreground">
                  Esc
                </kbd>
              </div>
            </div>
          </div>
        ),
      },
      {
        id: "accessibility-font-size",
        title: "Text size and easier reading",
        icon: Type,
        badge: "Accessibility",
        keywords: "accessibility text size font size dark mode motion screen reader",
        description:
          "Scale reading and editor fonts globally or per-page, with persistent settings synced to your profile.",
        content: (
          <div className="space-y-block text-base text-muted-foreground">
            <p>
              PyLabs includes a dedicated typography scaling engine designed for comfortable reading across all screen sizes and visual preferences:
            </p>

            <div className="grid gap-x-column gap-y-block sm:grid-cols-2">
              <div className="space-y-4 border-t border-border pt-4">
                <div className="flex items-center justify-between">
                  <h3 className="flex items-center gap-2 text-subtitle text-foreground">
                    <Type className="size-4 text-primary-text" />
                    Two scope modes
                  </h3>
                </div>
                <p className="text-base text-muted-foreground">
                  Choose <strong>All pages</strong> to apply text scaling globally across every course lesson and reference guide, or select <strong>This page only</strong> to set a custom zoom level exclusively on the current route.
                </p>
              </div>

              <div className="space-y-4 border-t border-border pt-4">
                <div className="flex items-center justify-between">
                  <h3 className="flex items-center gap-2 text-subtitle text-foreground">
                    <Database className="size-4 text-success-text" />
                    Dual-layer persistence
                  </h3>
                </div>
                <p className="text-base text-muted-foreground">
                  Your chosen zoom factor (from {facts.minFontPercent}% up to {facts.maxFontPercent}%) is cached in your browser for flicker-free rendering and, when you are signed in, saved to your account so it follows you to other devices.
                </p>
              </div>
            </div>

            <div className="space-y-1.5 border-t border-border pt-4 text-sm">
              <h4 className="font-semibold text-foreground">Where to find the controls:</h4>
              <p className="text-muted-foreground">
                Use the text size button beside the feedback button: in the right margin on a wide screen, at the end of
                the page on a phone or tablet. Its panel switches between{" "}
                <strong>All pages</strong> and <strong>This page only</strong>.
              </p>
            </div>
          </div>
        ),
      },
      {
        id: "feedback-support",
        title: "Feedback and help",
        icon: MessageSquare,
        badge: "Support",
        keywords: "feedback bug report help contact screenshot",
        description:
          "Send feedback with a screenshot; the administrator's reply appears once, in a message on your next page.",
        content: (
          <div className="space-y-block text-base text-muted-foreground">
            <p>
              We continuously improve PyLabs based on learner bug reports, suggestions, and feedback:
            </p>

            <div className="grid gap-x-column gap-y-block sm:grid-cols-2">
              <div className="space-y-4 border-t border-border pt-4">
                <div className="flex items-center justify-between">
                  <h3 className="flex items-center gap-2 text-subtitle text-foreground">
                    <MessageSquare className="size-4 text-primary-text" />
                    The feedback button
                  </h3>
                </div>
                <p className="text-base text-muted-foreground">
                  It is in the right margin on a wide screen and at the end of the page on a phone or tablet. Describe what happened and send it.
                </p>
              </div>

              <div className="space-y-4 border-t border-border pt-4">
                <div className="flex items-center justify-between">
                  <h3 className="flex items-center gap-2 text-subtitle text-foreground">
                    <Camera className="size-4 text-primary-text" />
                    Screenshot attachment
                  </h3>
                </div>
                <p className="text-base text-muted-foreground">
                  Attach an image file to show what you saw. Screenshots are downscaled, and messages and screenshots are kept for 30 days with basic browser details. Remove passwords and personal information before sending.
                </p>
              </div>
            </div>

            <div className="space-y-1 rounded-md border border-primary-border bg-primary-subtle px-4 py-3">
              <strong className="font-semibold text-foreground">Admin solutions:</strong>
              <p className="text-muted-foreground">
                When you send feedback while signed in, the administrator can reply with a fix or an explanation. The reply appears once, in a message when you next open a page, and closes after ten seconds or when you close it.
              </p>
            </div>
          </div>
        ),
      },
      {
        id: "faq",
        title: "Questions people ask",
        icon: HelpCircle,
        badge: "FAQ",
        keywords: "questions answers frequently asked",
        description: "Answers to the most common questions about PyLabs and Python learning.",
        content: (
          <div>
            {faq.map((item, index) => {
              const isOpen = expandedFaq === `faq-${index}`;
              return (
                <div
                  key={index}
                  className="border-t border-border last:border-b"
                >
                  <button
                    type="button"
                    onClick={() => toggleFaq(`faq-${index}`)}
                    aria-expanded={isOpen}
                    aria-controls={`faq-${index}-answer`}
                    className="flex w-full cursor-pointer items-center justify-between gap-3 py-4 text-left text-item text-foreground"
                  >
                    <span>{item.q}</span>
                    <ChevronDown
                      aria-hidden="true"
                      className={cn("size-4 shrink-0 text-muted-foreground transition-transform", isOpen ? "rotate-180" : null)}
                    />
                  </button>
                  {isOpen ? (
                    <div
                      id={`faq-${index}-answer`}
                      className="measure pb-panel text-base text-muted-foreground"
                    >
                      {item.a}
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
        ),
      },
    ],
    [expandedFaq, facts, faq, limits.storageMb],
  );

  const query = search.trim().toLowerCase();

  const filteredSections = useMemo(() => {
    if (!query) return sections;
    return sections.filter((s) =>
      [s.title, s.description, s.badge, s.keywords].join(" ").toLowerCase().includes(query),
    );
  }, [sections, query]);

  const entries = useMemo(() => guideEntries(limits), [limits]);

  const filteredAreas = useMemo(
    () =>
      GUIDE_AREAS.map((area) => ({
        ...area,
        entries: entries.filter(
          (entry) =>
            entry.area === area.id &&
            (!query || entryText(entry).includes(query) || area.title.toLowerCase().includes(query)),
        ),
      })).filter((area) => area.entries.length > 0),
    [entries, query],
  );

  const shownFeatures = filteredAreas.reduce((total, area) => total + area.entries.length, 0);
  const nothingFound = filteredSections.length === 0 && filteredAreas.length === 0;

  return (
    <div className="page-stack">
      <PageHero
        id="docs-title"
        className="head-wide"
        title="How PyLabs works"
        lede="Everything you can do on PyLabs, who can use it and how, step by step: courses, the Lab, the playground, your Drive, quizzes and exams, classes, XP and certificates."
        panel={
          <div className="space-y-2">
            <label htmlFor="docs-search" className="text-sm font-semibold">
              Search the guide
            </label>
            <div className="relative">
              <Search
                aria-hidden="true"
                className="size-4 pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
              />
              <input
                id="docs-search"
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="class, certificate, save, flashcards..."
                // The staging field (owner, 2026-12-01): the soft edge and 14px text on wider screens.
                className={cn(inputClass, "border-border pl-affix md:text-sm")}
              />
            </div>
            <p className="text-sm text-muted-foreground" aria-live="polite">
              {query
                ? `${filteredSections.length} ${filteredSections.length === 1 ? "section" : "sections"} and ${shownFeatures} ${shownFeatures === 1 ? "feature" : "features"} found`
                : `${sections.length} sections and ${entries.length} features, each with steps.`}
            </p>
          </div>
        }
      />

      {whatsNew}

      <div className="frame-xl gap-y-group">
        <nav
          aria-label="Guide sections"
          className="rail-out space-y-block max-xl:border-b max-xl:border-border-subtle max-xl:pb-block xl:reader-rail xl:col-span-3 xl:self-start"
        >
          {filteredSections.length > 0 ? (
            <div className="space-y-1">
              <p id="guide-nav-overview" className="pl-4 text-sm font-semibold text-muted-foreground">
                How it works
              </p>
              <ol aria-labelledby="guide-nav-overview" className="max-xl:grid max-xl:gap-x-column max-xl:sm:grid-cols-2">
                {filteredSections.map((s) => (
                  <li key={s.id}>
                    <a href={`#${s.id}`} className="rail-link max-xl:min-h-11">
                      {s.title}
                    </a>
                  </li>
                ))}
              </ol>
            </div>
          ) : null}
          {filteredAreas.length > 0 ? (
            <div className="space-y-1">
              <p id="guide-nav-features" className="pl-4 text-sm font-semibold text-muted-foreground">
                Every feature
              </p>
              <ol aria-labelledby="guide-nav-features" className="max-xl:grid max-xl:gap-x-column max-xl:sm:grid-cols-2">
                {/* The admin area is for the site's operator, so the rail leaves it out unless a search finds it (gate G6). */}
                {filteredAreas.filter((area) => area.id !== ADMIN_AREA || query).map((area) => (
                  <li key={area.id}>
                    <a href={`#${area.id}`} className="rail-link max-xl:min-h-11">
                      {area.title}
                    </a>
                  </li>
                ))}
              </ol>
            </div>
          ) : null}
        </nav>

        <div className="min-w-0 space-y-section xl:col-span-9 [&_:is(p,li)]:max-w-[68ch]">
          {!nothingFound ? (
            <>
              {filteredSections.map((sec) => (
                <section key={sec.id} id={sec.id} aria-labelledby={`${sec.id}-title`} className="scroll-mt-20 space-y-block">
                  <SectionHead id={`${sec.id}-title`} title={sec.title} lede={sec.description} />
                  <div>{sec.content}</div>
                </section>
              ))}
              {filteredAreas.map((area) =>
                area.id === ADMIN_AREA ? (
                  // Closed at the end, so learners read past it; a search for an admin feature opens it (gate G6).
                  <details key={`${area.id}-${query ? "open" : "closed"}`} id={area.id} open={Boolean(query)} className="group scroll-mt-20 border-t border-border pt-block" data-testid="guide-admin-area">
                    <summary className="flex min-h-12 cursor-pointer list-none items-center gap-2 text-subtitle [&::-webkit-details-marker]:hidden">
                      <ChevronRight aria-hidden="true" className="size-5 shrink-0 text-primary-text transition-transform duration-(--motion-quick) ease-crisp group-open:rotate-90" />
                      <span id={`${area.id}-title`}>{area.title}</span>
                    </summary>
                    <div className="space-y-block pt-block">
                      {area.lede ? <p className="text-base text-muted-foreground">{area.lede}</p> : null}
                      {area.entries.map((entry) => (
                        <FeatureEntry key={entry.id} entry={entry} />
                      ))}
                    </div>
                  </details>
                ) : (
                <section
                  key={area.id}
                  id={area.id}
                  aria-labelledby={`${area.id}-title`}
                  className="scroll-mt-20 space-y-block"
                >
                  <SectionHead id={`${area.id}-title`} title={area.title} lede={area.lede} />
                  <div className="space-y-block">
                    {area.entries.map((entry) => (
                      <FeatureEntry key={entry.id} entry={entry} />
                    ))}
                  </div>
                </section>
                ),
              )}
            </>
          ) : (
            <div className="space-y-3">
              <h2 className="text-title">Nothing in the guide matches that</h2>
              <p className="text-base text-muted-foreground">
                Try searching for something else, like &quot;playground&quot;, &quot;saving&quot;, or &quot;certificate&quot;.
              </p>
              <Button variant="outline" size="sm" onClick={() => setSearch("")}>
                Clear search filter
              </Button>
            </div>
          )}

          <section aria-labelledby="docs-start" className="space-y-block border-t border-border pt-section">
            <SectionHead id="docs-start" title="Ready to start?" lede="Open lesson one, or try something in the playground right now." />
            <div className="flex flex-wrap items-center gap-2">
              <ButtonLink href="/courses" size="lg">
                <Pointer /> Choose a course
              </ButtonLink>
              <ButtonLink href="/playground" size="lg" variant="outline">
                Open playground
              </ButtonLink>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
