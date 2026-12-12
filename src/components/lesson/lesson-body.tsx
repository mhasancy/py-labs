/**
 * The one lesson renderer. Every lesson's JSON content goes through here.
 *
 * A server component: the reading sections render to HTML on the server, and
 * only the interactive sections (guided labs, practice tasks, self-check) are
 * client islands. `enriched` is the public lesson content, already stripped of
 * hints, solutions, expected output and answer keys at build time; those are
 * fetched by path through `revealLessonSecret` after sign-in.
 */
import type { ReactNode } from "react";
import type { EnrichedContent } from "@/content";
import type { LessonSummary } from "@/lib/assessment-contract";
import { LessonHeader } from "./lesson-header";
import { LessonJumpNav } from "./jump-nav";
import type { LessonSectionLink } from "./section";
import { LessonActivities } from "./activities";
import { ActivityProgressProvider } from "./activities/progress";
import {
  CaseStudySection,
  ConceptSection,
  DeepDiveSection,
  ExamplesSection,
  FaqSection,
  PitfallsSection,
  RealWorldSection,
  SyntaxSection,
  TakeawaysSection,
} from "./reading";
import { GuidedLabsSection, PracticeTasksSection } from "./labs";
import { SelfCheckSection } from "./self-check";
import { BanglaHead } from "./bangla";

/**
 * Parts that repeat a lesson with hands-on activities: its cards say why it
 * matters, the header lists what you will learn, and the Next lesson link
 * names what comes next.
 */
const ACTIVITY_REPEATS = new Set(["why-this-matters", "learning-objectives", "summary-next-steps"]);

/**
 * Deep-dive parts worth showing: the authored cheat sheet repeats the Syntax
 * section line for line, so it is left out when that section exists, and an
 * activity lesson leaves out the parts its other sections already say.
 */
export function deepDiveParts(enriched: EnrichedContent) {
  const parts = enriched.deep_dive ?? [];
  const activities = Boolean(enriched.activities?.length);
  return parts.filter(
    (part) =>
      !(enriched.syntax_reference && part.id === "cheat-sheet-reference") && !(activities && ACTIVITY_REPEATS.has(part.id)),
  );
}

/** The sections a lesson shows, in page order; a section with no content is left out. */
export function lessonSections(enriched: EnrichedContent): LessonSectionLink[] {
  const has = (value: unknown) => (Array.isArray(value) ? value.length > 0 : Boolean(value));
  const all: [boolean, LessonSectionLink][] = [
    ...(enriched.activities ?? []).map((activity): [boolean, LessonSectionLink] => [true, { id: activity.id, label: activity.nav }]),
    [has(enriched.concept_html), { id: "foundations", label: enriched.activities?.length ? "Notes" : "Concept" }],
    [has(enriched.syntax_reference), { id: "syntax-reference", label: "Syntax" }],
    [has(enriched.worked_examples), { id: "examples", label: "Examples" }],
    [has(enriched.common_pitfalls), { id: "pitfalls", label: "Pitfalls" }],
    [has(enriched.real_world_examples), { id: "real-world", label: "Real world" }],
    [has(enriched.industry_case_study), { id: "case-study", label: "Case study" }],
    [has(enriched.guided_exercises), { id: "guided-exercises", label: "Guided labs" }],
    [has(enriched.practice_tasks), { id: "practice-tasks", label: "Tasks" }],
    [has(enriched.additional_quiz_questions), { id: "quiz-booster", label: "Check yourself" }],
    [has(enriched.key_takeaways), { id: "key-takeaways", label: "Takeaways" }],
    [has(enriched.faq), { id: "faq", label: "Questions" }],
    [has(deepDiveParts(enriched)), { id: "deep-dive", label: "Deep dive" }],
  ];
  return all.filter(([present]) => present).map(([, link]) => link);
}

/**
 * The jump bar's pills. A lesson with hands-on activities keeps the bar to
 * the activities, the notes and the takeaways, so it stays short for young
 * learners; the other sections still render below.
 */
export function lessonNav(enriched: EnrichedContent, sections = lessonSections(enriched)): LessonSectionLink[] {
  if (!enriched.activities?.length) return sections;
  const keep = new Set([...enriched.activities.map((activity) => activity.id), "foundations", "key-takeaways"]);
  return sections.filter((section) => keep.has(section.id));
}

export function LessonBody({
  lesson,
  enriched,
  signedIn = false,
  quizHref = "/quizzes",
  labHref,
  switcher,
}: {
  lesson: LessonSummary;
  enriched: EnrichedContent;
  signedIn?: boolean;
  /** This lesson's quiz page, for the link under the takeaways. */
  quizHref?: string;
  /** This lesson's Lab page, for the "Try the Lab" button under a fixed bug; absent when the lesson has no Lab. */
  labHref?: string;
  /** The Read, Lab and Quiz switch, under the head as on the Lab and quiz pages. */
  switcher?: ReactNode;
}) {
  const sections = lessonSections(enriched);
  const shown = new Set(sections.map((section) => section.id));
  const study = enriched.industry_case_study;
  const body = (
    <div className="lesson-grid">
      <LessonHeader lesson={lesson} />
      {switcher ? <div className="col-span-full">{switcher}</div> : null}
      {enriched.bangla ? (
        <div className="col-span-full">
          <BanglaHead notes={enriched.bangla} />
        </div>
      ) : null}
      {/* A direct child of the body, so it stays stuck for the whole lesson: a row below xl, a rail from xl. */}
      <LessonJumpNav sections={lessonNav(enriched, sections)} observe={sections.map((section) => section.id)} />
      {/* Staging's section rhythm (owner, 2026-12-01): 64px, 80px from sm, 40px under the head. */}
      <div className="lesson-main space-y-16 pt-6 sm:space-y-20 xl:pt-10">
      {enriched.activities?.length ? <LessonActivities activities={enriched.activities} labHref={labHref} /> : null}
      {shown.has("foundations") ? <ConceptSection html={enriched.concept_html} folded={Boolean(enriched.activities?.length)} glossary={enriched.glossary} /> : null}
      {shown.has("syntax-reference") ? <SyntaxSection code={enriched.syntax_reference!} /> : null}
      {shown.has("examples") ? <ExamplesSection examples={enriched.worked_examples} /> : null}
      {shown.has("pitfalls") ? <PitfallsSection pitfalls={enriched.common_pitfalls} /> : null}
      {shown.has("real-world") ? <RealWorldSection systems={enriched.real_world_examples} /> : null}
      {shown.has("case-study") && study ? <CaseStudySection study={study} /> : null}
      {shown.has("guided-exercises") ? (
        <GuidedLabsSection lessonId={lesson.id} signedIn={signedIn} labs={enriched.guided_exercises!} />
      ) : null}
      {shown.has("practice-tasks") ? (
        <PracticeTasksSection lessonId={lesson.id} signedIn={signedIn} tasks={enriched.practice_tasks} />
      ) : null}
      {shown.has("quiz-booster") ? (
        <SelfCheckSection lessonId={lesson.id} signedIn={signedIn} questions={enriched.additional_quiz_questions!} />
      ) : null}
      {shown.has("key-takeaways") ? <TakeawaysSection lessonId={lesson.id} points={enriched.key_takeaways} quizHref={quizHref} bangla={enriched.bangla} /> : null}
      {shown.has("faq") ? <FaqSection items={enriched.faq} /> : null}
      {shown.has("deep-dive") ? <DeepDiveSection parts={deepDiveParts(enriched)} /> : null}
      </div>
    </div>
  );
  const activityIds = (enriched.activities ?? []).map((activity) => activity.id);
  return activityIds.length ? (
    <ActivityProgressProvider lessonId={lesson.id} ids={activityIds}>
      {body}
    </ActivityProgressProvider>
  ) : (
    body
  );
}
