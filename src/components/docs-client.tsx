"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  Camera,
  CheckCircle2,
  ChevronDown,
  Clock,
  Code2,
  Database,
  GraduationCap,
  HardDrive,
  HelpCircle,
  Keyboard,
  Layers,
  Lightbulb,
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
import { PageHero, SectionHead, Window } from "@/components/run-it";
import { cn } from "@/lib/utils";
import type { FaqItem } from "@/lib/faq";
import type { DocsFacts } from "@/lib/docs-facts";
import { XP_RULES } from "@/lib/xp/rules";

type DocSection = {
  id: string;
  title: string;
  icon: React.ElementType;
  badge: string;
  description: string;
  content: React.ReactNode;
};

/**
 * /docs body. `facts` and `faq` are built on the server from the generated
 * content bundle (src/lib/docs-facts.ts, FAQ_ITEMS in src/lib/faq.ts), so the
 * counts and course list follow the curriculum without shipping the bundle.
 */
export function DocsClient({ facts, faq }: { facts: DocsFacts; faq: FaqItem[] }) {
  const [search, setSearch] = useState("");
  const [expandedFaq, setExpandedFaq] = useState<string | null>(null);


  const toggleFaq = (id: string) => {
    setExpandedFaq((prev) => (prev === id ? null : id));
  };

  const sections: DocSection[] = useMemo(
    () => [
      {
        id: "getting-started",
        title: "Getting Started & Account Creation",
        icon: Rocket,
        badge: "Basics",
        description:
          "Learn how PyLabs works, how to create an ID without mandatory email, and how to configure your profile.",
        content: (
          <div className="space-y-4 text-sm leading-relaxed text-muted-foreground">
            <p>
              PyLabs is a modern, interactive platform designed to teach Python by
              actually writing and running code directly in your browser. No
              installation, complex terminal setups, or compilers are required.
            </p>
            <div className="grid gap-3 sm:grid-cols-2 pt-2">
              <div className="rounded-xl border border-border bg-muted p-4">
                <h4 className="font-semibold text-foreground text-sm flex items-center gap-2">
                  <span className="flex size-6 items-center justify-center rounded-full bg-primary-subtle text-primary-text text-xs font-bold">
                    1
                  </span>
                  Username-First Account
                </h4>
                <p className="mt-1.5 text-xs text-muted-foreground">
                  You can register with just a unique username (4–15 characters:
                  lowercase letters, digits, dots, hyphens and underscores,
                  starting with a letter) and a password. An email address is
                  entirely optional, putting your privacy and simplicity first.
                </p>
              </div>
              <div className="rounded-xl border border-border bg-muted p-4">
                <h4 className="font-semibold text-foreground text-sm flex items-center gap-2">
                  <span className="flex size-6 items-center justify-center rounded-full bg-primary-subtle text-primary-text text-xs font-bold">
                    2
                  </span>
                  Personalized Learning Profile
                </h4>
                <p className="mt-1.5 text-xs text-muted-foreground">
                  Set your display name and optional school, manage your recovery
                  methods, or delete your account and its data in your{" "}
                  <Link href="/account" className="text-primary-text underline underline-offset-4 hover:no-underline">
                    Account Settings
                  </Link>
                  .
                </p>
              </div>
            </div>
            <div className="rounded-xl border border-primary-border bg-primary-subtle p-4 text-xs">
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
        title: "Curriculum & Interactive Lessons",
        icon: BookOpen,
        badge: "Course",
        description: `Explore ${facts.courses.length} courses, ${facts.modules} modules and ${facts.lessons} lessons, and the in-browser Python engine.`,
        content: (
          <div className="space-y-4 text-sm leading-relaxed text-muted-foreground">
            <p>
              The courses run in order, from your first program to iterators, decorators and
              tested, robust code. Every course is open from the start; each builds on the one
              before it, and a placement exam lets you check you are ready. Every lesson has a
              Lab and a quiz.
            </p>
            <div className="space-y-4">
              {facts.courses.map((course, courseIndex) => (
                <div key={course.id} className="space-y-2">
                  <h4 className="flex flex-wrap items-center gap-2 text-sm font-semibold text-foreground">
                    <span>
                      Course {courseIndex + 1}: {course.name}
                    </span>
                    <Badge tone="neutral" className="text-3xs">{course.badge}</Badge>
                    <span className="text-xs font-normal text-muted-foreground">
                      {course.modules.length} modules, {course.lessons} lessons
                    </span>
                  </h4>
                  <div className="grid gap-2.5 sm:grid-cols-3">
                    {course.modules.map((m, moduleIndex) => (
                      <div
                        key={m.id}
                        className="rounded-lg border border-border bg-card p-3 shadow-xs"
                      >
                        <span className="text-3xs font-bold tracking-wider text-primary-text uppercase">
                          Module {moduleIndex + 1}
                        </span>
                        <h5 className="mt-0.5 text-xs font-semibold text-foreground">{m.title}</h5>
                        <p className="text-2xs text-muted-foreground">
                          {m.lessons} {m.lessons === 1 ? "lesson" : "lessons"}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
            <div className="space-y-2 pt-2">
              <h4 className="font-semibold text-foreground text-sm">Client-Side WebAssembly Execution</h4>
              <p>
                Every code editor runs on <strong>Pyodide (Python compiled to WebAssembly)</strong>.
                When you press Run, Python executes in a disposable browser worker on a separate
                execution origin. Use Stop to end a run. Submitting practice or saving a file sends
                that work to PyLabs; running code alone does not save it. Startup, execution time
                and available memory depend on your device.
              </p>
            </div>
          </div>
        ),
      },
      {
        id: "playground",
        title: "In-Browser Python Playground & Cloud Save",
        icon: Play,
        badge: "Playground",
        description:
          "Write any script, adjust font size, auto-save to PyLabs Drive, and resize code/output panes.",
        content: (
          <div className="space-y-4 text-sm leading-relaxed text-muted-foreground">
            <p>
              The{" "}
              <Link href="/playground" className="text-primary-text underline underline-offset-4 hover:no-underline font-medium">
                Python Playground
              </Link>{" "}
              is a full in-browser IDE for running Python code, testing algorithms, and saving scripts to your personal cloud drive.
            </p>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-border bg-muted p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <h4 className="font-semibold text-foreground text-sm flex items-center gap-2">
                    <HardDrive size={16} className="text-primary-text" />
                    Cloud Saving &amp; Autosave
                  </h4>
                  <Badge tone="good" className="text-3xs">Cloud Sync</Badge>
                </div>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  Click <kbd className="rounded border border-border bg-card px-1.5 py-0.5 font-mono text-2xs text-foreground">Save</kbd> to store scripts into PyLabs Drive. Toggle <strong>Autosave</strong> to automatically back up your code after a 1.5-second typing pause.
                </p>
              </div>

              <div className="rounded-xl border border-border bg-muted p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <h4 className="font-semibold text-foreground text-sm flex items-center gap-2">
                    <ShieldCheck size={16} className="text-primary-text" />
                    Conflict &amp; Duplicate Protection
                  </h4>
                  <Badge tone="neutral" className="text-3xs">Version Safe</Badge>
                </div>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  When saving an existing file, choose to overwrite with optimistic version checking or click <strong>Save a copy</strong> to create a new script branch without losing changes.
                </p>
              </div>

              <div className="rounded-xl border border-border bg-muted p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <h4 className="font-semibold text-foreground text-sm flex items-center gap-2">
                    <Keyboard size={16} className="text-primary-text" />
                    Interactive Console (input)
                  </h4>
                  <Badge tone="neutral" className="text-3xs">Live I/O</Badge>
                </div>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  When your code calls <code>input(&quot;prompt&quot;)</code>, the program pauses and a text field appears right after the prompt on the same terminal line. Type your answer and press Enter to continue the same run.
                </p>
              </div>

              <div className="rounded-xl border border-border bg-muted p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <h4 className="font-semibold text-foreground text-sm flex items-center gap-2">
                    <Code2 size={16} className="text-primary-text" />
                    Customizable Editor
                  </h4>
                  <Badge tone="neutral" className="text-3xs">UI Controls</Badge>
                </div>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  Scale editor typography with <kbd className="rounded border border-border bg-card px-1.5 py-0.5 font-mono text-2xs text-foreground">- 14px +</kbd> controls, and drag the central split divider to balance editor and console pane sizes.
                </p>
              </div>
            </div>
          </div>
        ),
      },
      {
        id: "quizzes-exams-certificates",
        title: "Quizzes, Exams & Verifiable Certificates",
        icon: GraduationCap,
        badge: "Credentials",
        description: `Test your knowledge with ${facts.questions} quiz questions, pass module exams, and earn a certificate for each course.`,
        content: (
          <div className="space-y-4 text-sm leading-relaxed text-muted-foreground">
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

            <div className="grid gap-4 md:grid-cols-2">
              {/* Card 1: Lesson Quizzes */}
              <div className="rounded-2xl border border-border bg-card p-5 space-y-4 shadow-xs">
                <div className="flex items-center justify-between border-b border-border-subtle pb-3">
                  <div className="flex items-center gap-2.5">
                    <div className="flex size-9 items-center justify-center rounded-xl bg-success-subtle text-success-text">
                      <CheckCircle2 size={18} />
                    </div>
                    <div>
                      <h4 className="font-bold text-foreground text-sm">{facts.lessons} Lesson Quizzes</h4>
                      <p className="text-2xs text-muted-foreground">One after every lesson</p>
                    </div>
                  </div>
                  {facts.quizSize ? (
                    <Badge tone="good" className="text-xs font-semibold px-2 py-0.5">
                      {facts.quizSize} Questions
                    </Badge>
                  ) : null}
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className="rounded-lg border border-border-subtle bg-muted p-2.5">
                    <span className="text-3xs uppercase font-bold tracking-wider text-muted-foreground block">Time Budget</span>
                    <span className="font-semibold text-foreground">No countdown</span>
                    <span className="mt-1 block text-muted-foreground">Submit within one hour of starting.</span>
                  </div>
                  <div className="rounded-lg border border-border-subtle bg-muted p-2.5">
                    <span className="text-3xs uppercase font-bold tracking-wider text-muted-foreground block">Prerequisite</span>
                    <span className="font-semibold text-foreground">None</span>
                    <span className="mt-1 block text-muted-foreground">Open any time. A few short lessons are completed by passing their quiz.</span>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <span className="text-2xs font-semibold text-muted-foreground uppercase tracking-wider block">Scoring Breakdown</span>
                  <div className="grid grid-cols-3 gap-1.5 text-center text-xs">
                    <div className="rounded-lg border border-success-border bg-success-subtle p-2">
                      <span className="block font-bold text-success-text">+{XP_RULES.quizPerCorrect} XP</span>
                      <span className="text-3xs text-muted-foreground">Per correct (best score)</span>
                    </div>
                    <div className="rounded-lg border border-primary-border bg-primary-subtle p-2">
                      <span className="block font-bold text-primary-text">+{XP_RULES.quizPerfectBonus} XP</span>
                      <span className="text-3xs text-muted-foreground">Perfect bonus, once</span>
                    </div>
                    <div className="rounded-lg border border-border-subtle bg-muted p-2">
                      <span className="block font-bold text-foreground">0 XP</span>
                      <span className="text-3xs text-muted-foreground">No penalties</span>
                    </div>
                  </div>
                </div>

                <p className="text-2xs text-muted-foreground bg-muted rounded-lg p-2.5 border border-border-subtle">
                  <strong className="text-foreground">Retakes count:</strong> a retake earns only the improvement over your previous best score, so studying and trying again is always worth it.
                </p>

              </div>

              {/* Card 2: Comprehensive Final Exam */}
              <div className="rounded-2xl border border-border bg-card p-5 space-y-4 shadow-xs">
                <div className="flex items-center justify-between border-b border-border-subtle pb-3">
                  <div className="flex items-center gap-2.5">
                    <div className="flex size-9 items-center justify-center rounded-xl bg-primary-subtle text-primary-text">
                      <GraduationCap size={18} />
                    </div>
                    <div>
                      <h4 className="font-bold text-foreground text-sm">Course Final Exam</h4>
                      <p className="text-2xs text-muted-foreground">One certificate per course</p>
                    </div>
                  </div>
                  <Badge tone="primary" className="text-xs font-semibold px-2 py-0.5">
                    {facts.finalExamSize} Qs · 1 hour
                  </Badge>
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className="rounded-lg border border-border-subtle bg-muted p-2.5">
                    <span className="text-3xs uppercase font-bold tracking-wider text-muted-foreground block">Passing Grade</span>
                    <span className="font-semibold text-foreground">80% or Higher</span>
                  </div>
                  <div className="rounded-lg border border-border-subtle bg-muted p-2.5">
                    <span className="text-3xs uppercase font-bold tracking-wider text-muted-foreground block">Completion Award</span>
                    <span className="font-bold text-success-text">+{XP_RULES.courseFinalPass} XP Award</span>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <span className="text-2xs font-semibold text-muted-foreground uppercase tracking-wider block">Official Certificate Includes</span>
                  <div className="rounded-lg border border-border-subtle bg-muted p-2.5 space-y-1 text-xs text-muted-foreground">
                    <div className="flex items-center gap-2 text-foreground">
                      <CheckCircle2 size={13} className="text-primary-text shrink-0" />
                      <span>A random Verification ID with a fixed name and issue date</span>
                    </div>
                    <div className="flex items-center gap-2 text-foreground">
                      <CheckCircle2 size={13} className="text-primary-text shrink-0" />
                      <span>A public verify page that shows only the essentials</span>
                    </div>
                    <div className="flex items-center gap-2 text-foreground">
                      <CheckCircle2 size={13} className="text-primary-text shrink-0" />
                      <span>Print it, or save it as a PDF from the print dialog</span>
                    </div>
                  </div>
                </div>

                <div className="pt-0.5">
                  <ButtonLink href="/certificate" size="sm" variant="outline" className="w-full justify-center text-xs">
                    Open Certificate Portal →
                  </ButtonLink>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between gap-3 rounded-xl border border-primary-border bg-primary-subtle p-3.5 text-xs">
              <span className="text-foreground">
                Check pending exam eligibility or review your earned certificates anytime in the portal:
              </span>
              <ButtonLink href="/certificate" size="sm" variant="outline" className="shrink-0 text-xs">
                View Certificate Portal →
              </ButtonLink>
            </div>
          </div>
        ),
      },
      {
        id: "drive-storage",
        title: "PyLabs Cloud Drive & File Sharing",
        icon: HardDrive,
        badge: "Storage",
        description:
          "Upload supported project files, grant specific recipients access, and open scripts in Playground.",
        content: (
          <div className="space-y-4 text-sm leading-relaxed text-muted-foreground">
            <p>
              Every registered learner receives a private Drive, backed by Cloudflare R2 storage, for saving scripts and project files:
            </p>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-border bg-muted p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <h4 className="font-semibold text-foreground text-sm flex items-center gap-2">
                    <HardDrive size={16} className="text-primary-text" />
                    100 MiB Cloud Storage
                  </h4>
                  <Badge tone="neutral" className="text-3xs">10 MiB / file</Badge>
                </div>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  Store Python scripts (<code>.py</code>), data files such as CSV and JSON, documents, images, web files and archives, up to your account allowance.
                </p>
              </div>

              <div className="rounded-xl border border-border bg-muted p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <h4 className="font-semibold text-foreground text-sm flex items-center gap-2">
                    <Play size={16} className="text-success-text" />
                    1-Click Playground Launch
                  </h4>
                  <Badge tone="good" className="text-3xs">Instant Run</Badge>
                </div>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  Open any saved <code>.py</code> file directly into the Playground editor with one click to test, run, and continue coding without manual downloads.
                </p>
              </div>

              <div className="rounded-xl border border-border bg-muted p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <h4 className="font-semibold text-foreground text-sm flex items-center gap-2">
                    <ShieldCheck size={16} className="text-primary-text" />
                    Controlled File Sharing
                  </h4>
                  <Badge tone="neutral" className="text-3xs">Read-Only</Badge>
                </div>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  Grant access to specific learners or share with the administrator. Shared files open in read-only mode, and recipients can clone them to their own Drive via <em>Save a copy</em>.
                </p>
              </div>

              <div className="rounded-xl border border-border bg-muted p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <h4 className="font-semibold text-foreground text-sm flex items-center gap-2">
                    <CheckCircle2 size={16} className="text-primary-text" />
                    Data Ownership &amp; Privacy
                  </h4>
                  <Badge tone="neutral" className="text-3xs">Self-Service</Badge>
                </div>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  Download or delete your files at any time. File deletion instantly revokes access and queues underlying storage for automated garbage collection.
                </p>
              </div>
            </div>
          </div>
        ),
      },
      {
        id: "practice-flashcards",
        title: "Practice Exercises, Worked Examples & Flashcards",
        icon: Layers,
        badge: "Practice",
        description: `Work through ${facts.labTasks} Lab tasks, run worked examples, and review with flashcards and spaced review.`,
        content: (
          <div className="space-y-4 text-sm leading-relaxed text-muted-foreground">
            <p>
              Practice is where you write the code yourself. It is hands-on and earns no XP:
            </p>

            <div className="space-y-4">
              {/* Box 1: Lab tasks */}
              <div className="rounded-2xl border border-border bg-card p-5 space-y-4 shadow-xs">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border-subtle pb-3">
                  <div className="flex items-center gap-2.5">
                    <div className="flex size-9 items-center justify-center rounded-xl bg-primary-subtle text-primary-text">
                      <Code2 size={18} />
                    </div>
                    <div>
                      <h4 className="font-bold text-foreground text-sm">{facts.labTasks} Lab Tasks</h4>
                      <p className="text-2xs text-muted-foreground">
                        {facts.labTaskKinds} kinds, from write and fix to trace, refactor and challenge
                      </p>
                    </div>
                  </div>
                  <Badge tone="neutral" className="text-xs font-semibold px-2 py-0.5">
                    Practice, 0 XP
                  </Badge>
                </div>

                <p className="text-xs leading-relaxed text-muted-foreground">
                  Every lesson has a{" "}
                  <Link href="/lab" className="text-primary-text underline underline-offset-4 hover:no-underline font-medium">
                    Lab
                  </Link>{" "}
                  of tasks, easy to hard, and modules add coding exercises and projects. Coding
                  practice needs a free account. Every lab is open from the start.
                </p>

                <p className="rounded-lg border border-border-subtle bg-muted p-2.5 text-xs text-muted-foreground">
                  Practice earns no XP: output produced in your browser never proves mastery. Solved tasks count toward Lab progress, badges and streaks, and hints or a revealed solution never cost you anything.
                </p>
              </div>

              {/* 2-Column Row for Worked Examples & Active Recall Cards */}
              <div className="grid gap-4 md:grid-cols-2">
                {/* Box 2: Worked Examples */}
                <div className="rounded-2xl border border-border bg-card p-5 space-y-3.5 shadow-xs">
                  <div className="flex items-center justify-between border-b border-border-subtle pb-3">
                    <div className="flex items-center gap-2.5">
                      <div className="flex size-9 items-center justify-center rounded-xl bg-success-subtle text-success-text">
                        <BookOpen size={18} />
                      </div>
                      <div>
                        <h4 className="font-bold text-foreground text-sm">Worked Examples</h4>
                        <p className="text-2xs text-muted-foreground">Interactive lesson demonstrations</p>
                      </div>
                    </div>
                    <Badge tone="neutral" className="text-xs font-semibold px-2 py-0.5">
                      Practice
                    </Badge>
                  </div>

                  <div className="space-y-2 text-xs text-muted-foreground">
                    <p className="leading-relaxed">
                      Every lesson provides a runnable worked example demonstrating key concepts in action.
                    </p>
                    <div className="rounded-lg border border-success-border bg-success-subtle p-2.5 space-y-1 text-foreground">
                      <span className="font-semibold text-xs block text-success-text">Try it:</span>
                      <p className="text-2xs text-muted-foreground leading-relaxed">
                        Change the starter code and run it to see what happens. Examples are for exploring and earn no XP.
                      </p>
                    </div>
                  </div>
                </div>

                {/* Box 3: Active Recall Cards */}
                <div className="rounded-2xl border border-border bg-card p-5 space-y-3.5 shadow-xs">
                  <div className="flex items-center justify-between border-b border-border-subtle pb-3">
                    <div className="flex items-center gap-2.5">
                      <div className="flex size-9 items-center justify-center rounded-xl bg-warning-subtle text-warning-text">
                        <Zap size={18} />
                      </div>
                      <div>
                        <h4 className="font-bold text-foreground text-sm">Flashcards &amp; Spaced Review</h4>
                        <p className="text-2xs text-muted-foreground">Recall what you learned</p>
                      </div>
                    </div>
                    <Badge tone="neutral" className="text-xs font-semibold px-2 py-0.5">
                      Box Ladder
                    </Badge>
                  </div>

                  <div className="space-y-2 text-xs text-muted-foreground">
                    <p className="leading-relaxed">
                      <Link href="/flashcards" className="text-primary-text underline underline-offset-4 hover:no-underline font-medium">
                        Flashcards
                      </Link>{" "}
                      are built from quiz questions: pick a module or mix a whole course, and flip each card when you are ready.
                    </p>
                    <div className="rounded-lg border border-border-subtle bg-muted p-2.5 space-y-1 text-foreground">
                      <span className="font-semibold text-xs block text-foreground">Spaced Review:</span>
                      <p className="text-2xs text-muted-foreground leading-relaxed">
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
        title: "XP, Levels, Seasons & Leaderboards",
        icon: Trophy,
        badge: "XP & Seasons",
        description:
          "Earn XP from completed lessons and verified quiz and exam results, level up, and compete on season boards for each course.",
        content: (
          <div className="space-y-4 text-sm leading-relaxed text-muted-foreground">
            <p>
              XP rewards verified learning only: server-graded quizzes and exams, plus a small step for each completed lesson. There are no penalties. See the full table on the{" "}
              <Link href="/xp" className="text-primary-text underline underline-offset-4 hover:no-underline font-semibold">
                XP System &amp; Tracker page
              </Link>
              .
            </p>

            <div className="grid gap-3 sm:grid-cols-2 text-xs">
              <div className="rounded-xl border border-border bg-muted p-3.5 space-y-2">
                <div className="flex items-center justify-between border-b border-border-subtle pb-2">
                  <span className="font-semibold text-foreground flex items-center gap-1.5">
                    <Clock size={14} className="text-primary-text" /> Lessons
                  </span>
                  <Badge tone="neutral" className="text-3xs">Completion</Badge>
                </div>
                <div className="space-y-1.5 text-muted-foreground">
                  <div className="flex justify-between items-center">
                    <span>Lesson completed:</span>
                    <span className="font-semibold text-success-text tabular-nums">+{XP_RULES.lessonComplete} XP, once</span>
                  </div>
                </div>
              </div>

              <div className="rounded-xl border border-border bg-muted p-3.5 space-y-2">
                <div className="flex items-center justify-between border-b border-border-subtle pb-2">
                  <span className="font-semibold text-foreground flex items-center gap-1.5">
                    <HelpCircle size={14} className="text-highlight-text" /> Quizzes &amp; Exams
                  </span>
                  <Badge tone="neutral" className="text-3xs">Assessments</Badge>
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

              <div className="rounded-xl border border-border bg-muted p-3.5 space-y-2">
                <div className="flex items-center justify-between border-b border-border-subtle pb-2">
                  <span className="font-semibold text-foreground flex items-center gap-1.5">
                    <Code2 size={14} className="text-success-text" /> Coding &amp; Exercises
                  </span>
                  <Badge tone="neutral" className="text-3xs">Practical</Badge>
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

              <div className="rounded-xl border border-border bg-muted p-3.5 space-y-2">
                <div className="flex items-center justify-between border-b border-border-subtle pb-2">
                  <span className="font-semibold text-foreground flex items-center gap-1.5">
                    <Trophy size={14} className="text-warning-text" /> Account &amp; Discovery
                  </span>
                  <Badge tone="neutral" className="text-3xs">Badges</Badge>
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

            <div className="grid gap-3 sm:grid-cols-2 text-xs">
              <div className="rounded-xl border border-border bg-muted p-3.5 space-y-1.5">
                <p className="font-semibold text-foreground">Levels</p>
                <p className="text-muted-foreground">
                  Your level comes from lifetime XP, and each level needs a little more than the last. Lifetime XP never resets and is never taken away.
                </p>
              </div>
              <div className="rounded-xl border border-border bg-muted p-3.5 space-y-1.5">
                <p className="font-semibold text-foreground">Seasons</p>
                <p className="text-muted-foreground">
                  Seasons are fixed four-month periods in UTC: January to April, May to August, and September to December. XP you earn counts toward the current season and the course it came from.
                </p>
              </div>
              <div className="rounded-xl border border-border bg-muted p-3.5 space-y-1.5">
                <p className="font-semibold text-foreground">Course boards</p>
                <p className="text-muted-foreground">
                  Each course has its own season leaderboard, beside an overall season board and an all-time board. Ties go to more lessons completed, then to whoever reached that XP first.
                </p>
              </div>
              <div className="rounded-xl border border-border bg-muted p-3.5 space-y-1.5">
                <p className="font-semibold text-foreground">Season badges</p>
                <p className="text-muted-foreground">
                  An hour after a season ends its standings become final. The top 3, the top 10 and the top 10% of each course board earn a badge, which carries no XP.
                </p>
              </div>
            </div>

            <div className="flex items-center justify-between gap-3 rounded-xl border border-border bg-card p-3.5 text-xs">
              <div className="space-y-0.5">
                <p className="font-semibold text-foreground">Who appears on a board:</p>
                <p className="text-muted-foreground">
                  Active learners with <strong>more than 0 XP</strong> for that board. Names are read live, so a name change or account deletion shows on past seasons too.
                </p>
              </div>
              <ButtonLink href="/leaderboard" size="sm" variant="outline" className="shrink-0 text-xs">
                View Leaderboard →
              </ButtonLink>
            </div>
          </div>
        ),
      },
      {
        id: "security-recovery",
        title: "Account Security & Recovery Methods",
        icon: ShieldCheck,
        badge: "Security",
        description:
          "Set up recovery with security questions, a verified phone, or a linked Google account.",
        content: (
          <div className="space-y-4 text-sm leading-relaxed text-muted-foreground">
            <p>
              PyLabs does not require an email at signup. To protect your access, three automated recovery methods are provided in your{" "}
              <Link href="/account" className="text-primary-text underline underline-offset-4 hover:no-underline font-medium">
                Account Settings
              </Link>
              :
            </p>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-border bg-muted p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <h4 className="font-semibold text-foreground text-sm flex items-center gap-2">
                    <ShieldCheck size={16} className="text-primary-text" />
                    Security Questions
                  </h4>
                  <Badge tone="neutral" className="text-3xs">Recovery</Badge>
                </div>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  Choose two private security questions and set your answers. Answers are stored only as hashes, and answering both on the Forgot Password page lets you reset your password yourself.
                </p>
              </div>

              <div className="rounded-xl border border-border bg-muted p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <h4 className="font-semibold text-foreground text-sm flex items-center gap-2">
                    <Smartphone size={16} className="text-primary-text" />
                    Verified Mobile Phone
                  </h4>
                  <Badge tone="neutral" className="text-3xs">Recovery</Badge>
                </div>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  Attach an SMS-verified phone number to your account to receive one-time SMS passcodes for instantaneous password recovery.
                </p>
              </div>

              <div className="rounded-xl border border-border bg-muted p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <h4 className="font-semibold text-foreground text-sm flex items-center gap-2">
                    <CheckCircle2 size={16} className="text-success-text" />
                    Google Account Link
                  </h4>
                  <Badge tone="neutral" className="text-3xs">Recovery</Badge>
                </div>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  Link your Google identity for 1-click sign-in convenience and instant account recovery without remembering separate passwords.
                </p>
              </div>

              <div className="rounded-xl border border-border bg-muted p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <h4 className="font-semibold text-foreground text-sm flex items-center gap-2">
                    <HelpCircle size={16} className="text-muted-foreground" />
                    Supervised Admin Help
                  </h4>
                  <Badge tone="neutral" className="text-3xs">Fail-Safe</Badge>
                </div>
                <p className="text-xs text-muted-foreground leading-relaxed">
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
        title: "Pro Tips & Keyboard Shortcuts",
        icon: Keyboard,
        badge: "Shortcuts",
        description:
          "Boost your learning speed with keyboard navigation and editor commands.",
        content: (
          <div className="space-y-4 text-sm leading-relaxed text-muted-foreground">
            <p>Use these keyboard shortcuts inside any PyLabs code editor:</p>
            <div className="grid gap-2 sm:grid-cols-2 text-xs">
              <div className="flex items-center justify-between rounded-lg border border-border bg-muted px-3 py-2">
                <span className="text-foreground font-medium">Run Code</span>
                <kbd className="rounded border border-border bg-card px-2 py-0.5 font-mono font-bold text-foreground">
                  Ctrl + Enter
                </kbd>
              </div>
              <div className="flex items-center justify-between rounded-lg border border-border bg-muted px-3 py-2">
                <span className="text-foreground font-medium">Run Code (macOS)</span>
                <kbd className="rounded border border-border bg-card px-2 py-0.5 font-mono font-bold text-foreground">
                  Cmd + Enter
                </kbd>
              </div>
              <div className="flex items-center justify-between rounded-lg border border-border bg-muted px-3 py-2">
                <span className="text-foreground font-medium">Run Code (alternative)</span>
                <kbd className="rounded border border-border bg-card px-2 py-0.5 font-mono font-bold text-foreground">
                  Shift + Enter
                </kbd>
              </div>
              <div className="flex items-center justify-between rounded-lg border border-border bg-muted px-3 py-2">
                <span className="text-foreground font-medium">Indent (4 spaces)</span>
                <kbd className="rounded border border-border bg-card px-2 py-0.5 font-mono font-bold text-foreground">
                  Tab
                </kbd>
              </div>
              <div className="flex items-center justify-between rounded-lg border border-border bg-muted px-3 py-2">
                <span className="text-foreground font-medium">Leave the editor</span>
                <kbd className="rounded border border-border bg-card px-2 py-0.5 font-mono font-bold text-foreground">
                  Esc
                </kbd>
              </div>
            </div>
          </div>
        ),
      },
      {
        id: "accessibility-font-size",
        title: "Text Size & Accessibility Zoom",
        icon: Type,
        badge: "Accessibility",
        description:
          "Scale reading and editor fonts globally or per-page, with persistent settings synced to your profile.",
        content: (
          <div className="space-y-4 text-sm leading-relaxed text-muted-foreground">
            <p>
              PyLabs includes a dedicated typography scaling engine designed for comfortable reading across all screen sizes and visual preferences:
            </p>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-border bg-muted p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <h4 className="font-semibold text-foreground text-sm flex items-center gap-2">
                    <Type size={16} className="text-primary-text" />
                    Two Scope Modes
                  </h4>
                  <Badge tone="primary" className="text-3xs">Global &amp; Local</Badge>
                </div>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  Choose <strong>All pages</strong> to apply text scaling globally across every course lesson and reference guide, or select <strong>This page only</strong> to set a custom zoom level exclusively on the current route.
                </p>
              </div>

              <div className="rounded-xl border border-border bg-muted p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <h4 className="font-semibold text-foreground text-sm flex items-center gap-2">
                    <Database size={16} className="text-success-text" />
                    Dual-Layer Persistence
                  </h4>
                  <Badge tone="good" className="text-3xs">Instant &amp; Synced</Badge>
                </div>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  Your chosen zoom factor (from {facts.minFontPercent}% up to {facts.maxFontPercent}%) is cached in your browser for flicker-free rendering and, when you are signed in, saved to your account so it follows you to other devices.
                </p>
              </div>
            </div>

            <div className="rounded-xl border border-border bg-card p-4 space-y-2 text-xs">
              <h5 className="font-semibold text-foreground">Where to find the controls:</h5>
              <p className="text-muted-foreground">
                Use the floating text size button on the right side of every page, just above the
                feedback button. It stays clear of phone safe areas, and its panel switches between{" "}
                <strong>All pages</strong> and <strong>This page only</strong>.
              </p>
            </div>
          </div>
        ),
      },
      {
        id: "feedback-support",
        title: "Feedback, Bug Reporting & Support",
        icon: MessageSquare,
        badge: "Support",
        description:
          "Send feedback with a screenshot and get replies from the administrator in your notifications.",
        content: (
          <div className="space-y-4 text-sm leading-relaxed text-muted-foreground">
            <p>
              We continuously improve PyLabs based on learner bug reports, suggestions, and feedback:
            </p>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-border bg-muted p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <h4 className="font-semibold text-foreground text-sm flex items-center gap-2">
                    <MessageSquare size={16} className="text-primary-text" />
                    Bottom-Right Feedback Button
                  </h4>
                  <Badge tone="primary" className="text-3xs">Always Ready</Badge>
                </div>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  Click the floating feedback button at the bottom-right corner of any page to open the feedback panel. Describe what happened and send it.
                </p>
              </div>

              <div className="rounded-xl border border-border bg-muted p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <h4 className="font-semibold text-foreground text-sm flex items-center gap-2">
                    <Camera size={16} className="text-primary-text" />
                    Screenshot Attachment
                  </h4>
                  <Badge tone="neutral" className="text-3xs">Visual Proof</Badge>
                </div>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  Attach an image file to show what you saw. Screenshots are downscaled, and messages and screenshots are kept for 30 days with basic browser details. Remove passwords and personal information before sending.
                </p>
              </div>
            </div>

            <div className="rounded-xl border border-primary-border bg-primary-subtle p-4 text-xs space-y-1">
              <strong className="font-semibold text-foreground">Admin Solutions:</strong>
              <p className="text-muted-foreground">
                When you send feedback while signed in, the administrator can reply with a fix or an explanation, and the reply arrives in your notifications.
              </p>
            </div>
          </div>
        ),
      },
      {
        id: "faq",
        title: "Frequently Asked Questions (FAQ)",
        icon: HelpCircle,
        badge: "FAQ",
        description: "Answers to the most common questions about PyLabs and Python learning.",
        content: (
          <div className="space-y-3">
            {faq.map((item, index) => {
              const isOpen = expandedFaq === `faq-${index}`;
              return (
                <div
                  key={index}
                  className="overflow-hidden rounded-xl border border-border bg-card"
                >
                  <button
                    type="button"
                    onClick={() => toggleFaq(`faq-${index}`)}
                    aria-expanded={isOpen}
                    aria-controls={`faq-${index}-answer`}
                    className="flex w-full items-center justify-between gap-3 p-4 text-left text-sm font-semibold text-foreground transition-colors hover:bg-muted"
                  >
                    <span>{item.q}</span>
                    <ChevronDown
                      size={16}
                      aria-hidden="true"
                      className={cn("shrink-0 text-muted-foreground transition-transform", isOpen ? "rotate-180" : null)}
                    />
                  </button>
                  {isOpen ? (
                    <div
                      id={`faq-${index}-answer`}
                      className="border-t border-border-subtle bg-muted p-4 pt-3 text-sm leading-relaxed text-muted-foreground"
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
    [expandedFaq, facts, faq],
  );

  const filteredSections = useMemo(() => {
    if (!search.trim()) return sections;
    const q = search.toLowerCase();
    return sections.filter(
      (s) =>
        s.title.toLowerCase().includes(q) ||
        s.description.toLowerCase().includes(q) ||
        s.badge.toLowerCase().includes(q),
    );
  }, [sections, search]);

  /** Section number from the full list, so a filtered view keeps each section's number. */
  const numberOf = (section: DocSection) => String(sections.indexOf(section) + 1).padStart(2, "0");

  return (
    <div className="w-full space-y-10">
      <PageHero
        id="docs-title"
        eyebrow="Platform Documentation"
        title={
          <>
            Learn Everything You Can Do on <span className="text-primary-text">PyLabs</span>
          </>
        }
        lede="Your handbook for the Python courses, Lab practice, the in-browser playground, Drive saving, quizzes and exams, XP seasons, and course certificates."
        panel={
          <Window
            label="search the guide"
            status={
              <span className="font-mono tabular-nums" aria-hidden="true">
                {filteredSections.length} / {sections.length}
              </span>
            }
          >
            <div className="space-y-3">
              <label htmlFor="docs-search" className="text-sm font-medium text-foreground">
                Search topics
              </label>
              <div className="relative">
                <Search
                  size={16}
                  aria-hidden="true"
                  className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground"
                />
                <input
                  id="docs-search"
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="playground, certificate, recovery..."
                  className={cn(inputClass, "pl-10")}
                />
              </div>
              <p className="text-xs text-muted-foreground" aria-live="polite">
                {search
                  ? `${filteredSections.length} ${filteredSections.length === 1 ? "section" : "sections"} found`
                  : `${sections.length} sections, from your first account to keyboard shortcuts.`}
              </p>
            </div>
          </Window>
        }
      />

      <div className="items-start gap-8 lg:grid lg:grid-cols-12">
        <aside className="hidden lg:sticky lg:top-[calc(var(--nav-h)+1.5rem)] lg:col-span-4 lg:block xl:col-span-3">
          <Window label="on this page" bodyClassName="p-0">
            <nav aria-label="Documentation sections">
              <ol className="divide-y divide-border-subtle text-sm">
                {filteredSections.map((s) => {
                  const Icon = s.icon;
                  return (
                    <li key={s.id}>
                      <a
                        href={`#${s.id}`}
                        className="group flex items-center gap-3 px-4 py-2.5 text-muted-foreground transition-colors hover:bg-primary-subtle hover:text-foreground"
                      >
                        <span className="font-mono text-xs">{numberOf(s)}</span>
                        <Icon
                          size={14}
                          aria-hidden="true"
                          className="shrink-0 transition-colors group-hover:text-primary-text"
                        />
                        <span className="min-w-0 flex-1 truncate">{s.title}</span>
                      </a>
                    </li>
                  );
                })}
              </ol>
            </nav>
          </Window>
        </aside>

        <div className="min-w-0 space-y-8 lg:col-span-8 xl:col-span-9">
          <nav aria-label="Documentation sections, short" className="lg:hidden">
            <ul className="scrollbar-none flex items-center gap-2 overflow-x-auto pb-2 text-xs">
              {filteredSections.map((s) => (
                <li key={s.id} className="shrink-0">
                  <a
                    href={`#${s.id}`}
                    className="press flex items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1.5 font-medium text-muted-foreground transition-colors hover:border-primary-border hover:text-primary-text"
                  >
                    <s.icon size={12} aria-hidden="true" className="text-primary-text" />
                    <span>{s.badge}</span>
                  </a>
                </li>
              ))}
            </ul>
          </nav>

          {filteredSections.length > 0 ? (
            filteredSections.map((sec) => {
              const Icon = sec.icon;
              return (
                <section
                  key={sec.id}
                  id={sec.id}
                  aria-labelledby={`${sec.id}-title`}
                  className="scroll-mt-20 space-y-5 rounded-2xl border border-border bg-card p-5 sm:p-8"
                >
                  <div className="flex flex-wrap items-start gap-4">
                    <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary-subtle text-primary-text">
                      <Icon size={18} aria-hidden="true" />
                    </span>
                    <SectionHead
                      id={`${sec.id}-title`}
                      eyebrow={`Section ${numberOf(sec)}`}
                      title={sec.title}
                      lede={sec.description}
                      size="md"
                      className="min-w-0 flex-1"
                      action={
                        <Badge tone="neutral" className="text-xs">
                          {sec.badge}
                        </Badge>
                      }
                    />
                  </div>
                  <div className="border-t border-border-subtle pt-5">{sec.content}</div>
                </section>
              );
            })
          ) : (
            <Card className="p-12 text-center">
              <HelpCircle size={32} aria-hidden="true" className="mx-auto text-muted-foreground" />
              <h2 className="mt-3 text-base font-semibold text-foreground">
                No documentation sections found
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Try searching for something else, like &quot;playground&quot;, &quot;saving&quot;, or &quot;certificate&quot;.
              </p>
              <Button variant="outline" size="sm" onClick={() => setSearch("")} className="press mt-4 rounded-full">
                Clear search filter
              </Button>
            </Card>
          )}

          <section
            aria-labelledby="docs-start"
            className="space-y-5 rounded-2xl border border-primary-border bg-primary-subtle p-6 sm:p-8"
          >
            <SectionHead
              id="docs-start"
              eyebrow="Next"
              title="Ready to start coding?"
              lede="Jump into lesson one or open the playground right now to test out your Python skills."
              size="md"
            />
            <div className="flex flex-wrap items-center gap-3">
              <ButtonLink href="/courses" variant="primary" className="press rounded-full">
                Start Learning Course <ArrowRight size={16} aria-hidden="true" />
              </ButtonLink>
              <ButtonLink href="/playground" variant="outline" className="press rounded-full">
                Open Python Playground
              </ButtonLink>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
