import { ATTEMPT_LIMIT } from "@/lib/attempt-limit";
import { FINAL_PASS_RATIO, publicQuestion } from "@/lib/assessment-contract";
import type { Metadata } from "next";
import { Crumbs } from "@/components/crumbs";
import { ExamBrief, type ExamCheck } from "@/components/run-it";
import { XP_RULES } from "@/lib/xp/rules";
import { QuizRunner } from "@/components/quiz-runner";
import { MODULE_EXAM_SIZE, courseModules, exerciseIdsForModule, getModule, moduleQuestions, sampleQuestions } from "@/content";
import { finalExamHref, moduleExamHref, moduleHref, quizzesHref, QUIZZES_PATH } from "@/lib/course-url";
import { moduleParams, requireModule } from "@/lib/routes";
import { currentUser } from "@/lib/session";
import { progressFor } from "@/db/queries/analytics";
import { NoteScope } from "@/components/note-scope";
import { moduleNoteKey } from "@/lib/note-context";

export function generateStaticParams() {
  return moduleParams();
}

type Params = Promise<{ course: string; module: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { module: moduleId } = await params;
  const courseModule = getModule(moduleId);
  return courseModule
    ? {
        title: `${courseModule.title} exam`,
        description: `A module exam for ${courseModule.title}.`,
      }
    : { title: "Exam not found" };
}

export default async function ModuleExamPage({ params }: { params: Params }) {
  const segments = await params;
  const { course, courseModule } = requireModule(segments.course, segments.module, moduleExamHref);
  const user = await currentUser();
  const exerciseIds = exerciseIdsForModule(courseModule);
  // Only this module's lessons, quizzes, exam and Lab tasks (Phase 8, S5).
  const progress = user
    ? await progressFor(user.id, {
        lessonIds: courseModule.lessons.map((lesson) => lesson.id),
        quizKeys: [...courseModule.lessons.map((lesson) => `lesson:${lesson.id}`), `module:${courseModule.id}`],
        exerciseIds,
      })
    : null;
  const best = progress ? (progress.quizzes[`module:${courseModule.id}`] ?? null) : null;

  const questions = sampleQuestions(
    await moduleQuestions(courseModule.id),
    MODULE_EXAM_SIZE,
  );

  const siblings = courseModules(course.id);
  const following = siblings[siblings.findIndex((item) => item.id === courseModule.id) + 1];
  const lessonCount = courseModule.lessons.length;
  const checks: ExamCheck[] = [
    {
      label: "Lessons complete",
      done: progress ? courseModule.lessons.filter((lesson) => progress.lessons[lesson.id]?.completed).length : 0,
      total: lessonCount,
      unit: ["lesson", "lessons"],
    },
    {
      label: "Lesson quizzes taken",
      done: progress ? courseModule.lessons.filter((lesson) => progress.quizzes[`lesson:${lesson.id}`]).length : 0,
      total: lessonCount,
      unit: ["lesson quiz", "lesson quizzes"],
    },
    ...(exerciseIds.length
      ? [{ label: "Lab tasks passed", done: progress ? exerciseIds.filter((exId) => progress.exercises[exId]?.passed).length : 0, total: exerciseIds.length, unit: ["Lab task", "Lab tasks"] } satisfies ExamCheck]
      : []),
  ];

  return (
    <div className="quiz-page page-stack">
      <NoteScope noteKey={moduleNoteKey(courseModule.id)} label={courseModule.title} />
      <ExamBrief
        crumbs={
          <Crumbs
            items={[
              { label: "Quizzes", href: QUIZZES_PATH },
              { label: course.name, href: quizzesHref(course.id) },
              {
                label: courseModule.title,
                href: quizzesHref(course.id, courseModule.id),
              },
              { label: "Module exam" },
            ]}
          />
        }
        id="module-exam-title"
        title={`${courseModule.title} exam`}
        lede={"Shuffled from every lesson in this module. Answers stay hidden until you finish."}
        facts={[
          { label: "Questions", value: String(questions.length) },
          { label: "Finish", value: ATTEMPT_LIMIT },
          { label: "Pass mark", value: `${Math.round(FINAL_PASS_RATIO * 100)}%` },
          { label: "XP", value: `${XP_RULES.moduleExamPass} + ${XP_RULES.moduleExamPerfectBonus} perfect` },
          ...(best ? [{ label: "Best", value: `${best.best}/${best.total}` }] : []),
        ]}
        checks={checks}
        signedIn={Boolean(user)}
      />
      <QuizRunner
        questions={questions.map(publicQuestion)}
        title={`${courseModule.title} exam`}
        mode="exam"
        scope="module"
        targetId={courseModule.id}
        best={best}
        signedIn={Boolean(user)}
        signInHref={`/signin?next=${encodeURIComponent(moduleExamHref(course.id, courseModule.id))}`}
        after={{
          pass: following
            ? { href: moduleHref(course.id, following.id), label: `Next module: ${following.title}` }
            : { href: finalExamHref(course.id), label: "Take the final exam" },
          miss: { href: moduleHref(course.id, courseModule.id), label: "Go through the module again" },
        }}
      />
    </div>
  );
}
