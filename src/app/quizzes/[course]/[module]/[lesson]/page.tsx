import { QUIZ_ATTEMPT_SIZE } from "@/lib/quiz-draw";
import { flashcardModuleIds } from "@/lib/flashcard-cards";
import { publicQuestion } from "@/lib/assessment-contract";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Crumbs } from "@/components/crumbs";
import { PageHero } from "@/components/run-it";
import { QuizRunner } from "@/components/quiz-runner";
import { LessonSwitch } from "@/components/lesson-switch";
import { getLesson, loadLesson, nextLesson, previousLesson } from "@/content";
import Link from "@/components/link";
import { ButtonLink } from "@/components/ui";
import { currentUser } from "@/lib/session";
import { flashcardsDeckHref, lessonPages, lessonQuizHref, quizzesHref, QUIZZES_PATH } from "@/lib/course-url";
import { canonicalLessonId, lessonParams, pathForLesson, pathForLessonQuiz, requireLesson } from "@/lib/routes";
import { quizBestFor } from "@/db/queries/analytics";
import { NoteScope } from "@/components/note-scope";
import { PromptText } from "@/components/python-code";
import { seoDescription } from "@/lib/lesson-seo";

export function generateStaticParams() {
  return lessonParams();
}

type Params = Promise<{ course: string; module: string; lesson: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { lesson: segment } = await params;
  const lesson = getLesson(canonicalLessonId(segment));
  return lesson
    ? {
        title: `Python quiz: ${lesson.title} (${lesson.quizCount} questions)`,
        description: seoDescription(
          `${lesson.quizCount} free Python practice questions on ${lesson.title}, with explanations when you finish. Runs in your browser, linked to the lesson.`,
        ),
      }
    : { title: "Quiz not found" };
}

export default async function LessonQuizPage({ params }: { params: Params }) {
  const segments = await params;
  const { course, courseModule, lesson: meta } = requireLesson(segments.course, segments.module, segments.lesson, lessonQuizHref);
  const [lesson, user] = await Promise.all([loadLesson(meta.id), currentUser()]);
  if (!lesson) notFound();
  const pages = lessonPages(course.id, courseModule.id, lesson.id);

  // Only this quiz's best is shown: one primary-key read, not the whole snapshot.
  const best = user ? await quizBestFor(user.id, "lesson", lesson.id) : null;

  const prev = previousLesson(lesson.id);
  const next = nextLesson(lesson.id);

  // A bank can hold more questions than one attempt shows (plan V13).
  const count = Math.min(lesson.quiz.length, QUIZ_ATTEMPT_SIZE);
  // Guests can practise this module's questions as flashcards; signed-in learners never see the link.
  const practiceHref = !user && (await flashcardModuleIds()).has(courseModule.id) ? flashcardsDeckHref(courseModule.id) : undefined;

  return (
    <div className="quiz-page page-stack">
      <NoteScope noteKey={lesson.id} label={lesson.title} />
      <PageHero
        id="quiz-title"
        className="quiz-head"
        crumbs={
          <Crumbs
            items={[
              { label: "Quizzes", href: QUIZZES_PATH },
              { label: course.name, href: quizzesHref(course.id) },
              { label: courseModule.title, href: quizzesHref(course.id, courseModule.id) },
              { label: "Lesson quiz" },
            ]}
          />
        }
        title={`Quiz: ${lesson.title}`}
        lede={
          <p>
            {count} questions. Answers and explanations appear when you finish.
            {best ? (
              <span className="font-semibold text-success-text">
                {" "}
                Best {best.best}/{best.total}.
              </span>
            ) : null}
          </p>
        }
      />
      <LessonSwitch pages={pages} current="quiz" title={lesson.title} />
      <QuizRunner
        questions={lesson.quiz.map(publicQuestion)}
        title={`${lesson.title} quiz`}
        mode="practice"
        scope="lesson"
        targetId={lesson.id}
        best={best}
        signedIn={Boolean(user)}
        lessonUrl={pages.read}
        practiceHref={practiceHref}
        after={{
          pass: next ? { href: pathForLesson(next.id), label: `Next lesson: ${next.title}` } : { href: "/dashboard", label: "Open the dashboard" },
          miss: { href: pages.read, label: "Read the lesson again" },
        }}
      />
      {user ? null : (
        // Guests see what the quiz asks, never the answers: the same browser copy
        // QuizRunner already receives (publicQuestion), prompts only.
        <section aria-labelledby="quiz-preview-title" className="space-y-3" data-testid="quiz-preview">
          <h2 id="quiz-preview-title" className="text-subtitle">
            What this quiz asks
          </h2>
          <ol className="measure list-decimal space-y-2 pl-4 text-base">
            {lesson.quiz.map((question) => (
              <li key={question.id} className="quiz-prompt min-w-0">
                <PromptText html={publicQuestion(question).q} />
              </li>
            ))}
          </ol>
        </section>
      )}
      <nav aria-label="Quiz navigation" className="quiz-foot space-y-3">
        <div className="grid border-y border-border sm:grid-cols-2">
          {prev ? (
            <Link href={pathForLessonQuiz(prev.id)} data-dir="back" className="row-link flex min-h-16 flex-col justify-center py-3 hover:bg-muted" data-testid="button-prev-quiz">
              <span className="text-sm text-muted-foreground">Previous quiz</span>
              <span className="text-base font-semibold">{prev.title}</span>
            </Link>
          ) : (
            <span className="max-sm:hidden" />
          )}
          {next ? (
            <Link
              href={pathForLessonQuiz(next.id)}
              className="row-link flex min-h-16 flex-col justify-center border-border py-3 hover:bg-muted max-sm:border-t sm:border-l sm:text-right"
              data-testid="button-next-quiz"
            >
              <span className="text-sm text-muted-foreground">Next quiz</span>
              <span className="text-base font-semibold">{next.title}</span>
            </Link>
          ) : null}
        </div>
        <div className="flex flex-wrap gap-2">
          <ButtonLink href={pages.read} variant="outline" size="sm" data-testid="button-back-to-lesson">
            Back to lesson
          </ButtonLink>
          {next ? (
            <ButtonLink href={pathForLesson(next.id)} variant="outline" size="sm" className="max-w-full" data-testid="button-next-lesson">
              <span className="truncate">Next lesson: {next.title}</span>
            </ButtonLink>
          ) : null}
        </div>
      </nav>
    </div>
  );
}
