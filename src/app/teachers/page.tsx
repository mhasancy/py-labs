import type { Metadata } from "next";
import Link from "@/components/link";
import { PageHero } from "@/components/run-it";
import { TeacherSteps } from "@/components/visuals/teacher-steps";
import { ButtonLink } from "@/components/ui";
import { STATS } from "@/content/stats";
import {
  MAX_CLASS_FILE_SHARES,
  MAX_CLASS_MEMBERS,
  MAX_CLASS_NOTE_SHARES,
  MAX_LEARNER_CLASSES,
  MAX_TEACHER_CLASSES,
} from "@/db/queries/classes";

/*
 * Public page that explains classes (competitor review plan T1). Static: it
 * reads no session and no database, so it is cached for guests like /about.
 * Every limit comes from the class queries' constants.
 */

const TITLE = "Free Python classes for teachers";
const DESCRIPTION =
  "Run a free Python class on PyLabs: learners join with a code, need no email, and you follow their lessons, quizzes and Lab practice.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  openGraph: { title: TITLE, description: DESCRIPTION, url: "/teachers" },
};

function Section({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <section aria-labelledby={id} className="measure space-y-3">
      <h2 id={id} className="text-title">
        {title}
      </h2>
      {children}
    </section>
  );
}

export default function TeachersPage() {
  return (
    <div className="page-stack">
      <PageHero
        id="teachers-title"
        title={TITLE}
        lede="Make a class in a minute and give your learners its code. Classes are free, learners need only a username and a password, and Python runs in the browser with nothing to install."
      />

      {/* The four steps as a picture first; the numbered list below keeps the sign-up link (owner 2026-12-20). */}
      <TeacherSteps />

      <Section id="teachers-what" title="What a class gives you">
        <ul className="list-disc space-y-1 pl-block text-base">
          <li>Each learner&apos;s progress: lessons completed, best quiz scores and Lab tasks solved.</li>
          <li>
            A place to share files, Playground programs and notes with the class: up to {MAX_CLASS_FILE_SHARES} files and{" "}
            {MAX_CLASS_NOTE_SHARES} notes.
          </li>
          <li>A join code you can change at any time, so an old code stops working.</li>
          <li>
            You can teach up to {MAX_TEACHER_CLASSES} classes, each with up to {MAX_CLASS_MEMBERS} learners. A learner can be in up
            to {MAX_LEARNER_CLASSES} classes.
          </li>
        </ul>
      </Section>

      <Section id="teachers-start" title="Start in four steps">
        <ol className="list-decimal space-y-1 pl-block text-base">
          <li>
            <Link href="/signup" className="text-link">
              Create a free ID
            </Link>
            . No email address and no card.
          </li>
          <li>Open Classes, type a class name and press Create.</li>
          <li>Give your learners the class code. They open Classes, type it and press Join.</li>
          <li>Open the class to follow each learner&apos;s progress.</li>
        </ol>
      </Section>

      <Section id="teachers-never" title="What you never see">
        <p className="text-base">
          A learner&apos;s code, files and notes stay theirs. You see them only when the learner shares them with the class,
          and either of you can remove a shared item.
        </p>
      </Section>

      <Section id="teachers-learners" title="What your learners get">
        <p className="text-base">
          Three courses from a first <code className="font-mono">print()</code> to advanced Python: {STATS.lessons} lessons,{" "}
          {STATS.labTasks} Lab tasks and {STATS.questions} quiz questions marked on the server, with spaced review, flashcards
          and a free certificate for each course that anyone can check. The Playground runs real Python with{" "}
          <code className="font-mono">input()</code> and turtle drawing, and lessons can be read offline.
        </p>
        <p className="text-base">
          Step by step help for every feature is in{" "}
          <Link href="/guide" className="text-link">
            the guide
          </Link>
          .
        </p>
      </Section>

      <Section id="teachers-trinket" title="Moving from Trinket">
        <p className="text-base">
          Trinket closed on 31 August 2026. PyLabs runs Python 3 in the browser, with <code className="font-mono">input()</code>{" "}
          and turtle drawing. Paste a program into the Playground, save it, then share it with your class.
        </p>
      </Section>

      <div className="flex flex-wrap gap-3">
        <ButtonLink href="/signup" size="lg" data-testid="button-teachers-signup">
          Create a free ID
        </ButtonLink>
        <ButtonLink href="/classes" variant="outline" size="lg" data-testid="button-teachers-classes">
          Open Classes
        </ButtonLink>
      </div>
    </div>
  );
}
