/**
 * The one lesson renderer. Every lesson's JSON content goes through here.
 *
 * A server component: the reading sections render to HTML on the server, and
 * only the interactive sections (guided labs, practice tasks, self-check) are
 * client islands. `enriched` is the public lesson content, already stripped of
 * hints, solutions, expected output and answer keys at build time; those are
 * fetched by path through `revealLessonSecret` after sign-in.
 */
import type { EnrichedContent } from "@/content";
import type { LessonSummary } from "@/lib/assessment-contract";
import { LessonHeader } from "./lesson-header";
import { LessonJumpNav } from "./jump-nav";
import type { LessonSectionLink } from "./section";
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

/** The sections a lesson shows, in page order; a section with no content is left out. */
export function lessonSections(enriched: EnrichedContent): LessonSectionLink[] {
  const has = (value: unknown) => (Array.isArray(value) ? value.length > 0 : Boolean(value));
  const all: [boolean, LessonSectionLink][] = [
    [has(enriched.concept_html), { id: "foundations", label: "Concept" }],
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
    [has(enriched.deep_dive), { id: "deep-dive", label: "Deep dive" }],
  ];
  return all.filter(([present]) => present).map(([, link]) => link);
}

export function LessonBody({
  lesson,
  enriched,
  signedIn = false,
}: {
  lesson: LessonSummary;
  enriched: EnrichedContent;
  signedIn?: boolean;
}) {
  const sections = lessonSections(enriched);
  const shown = new Set(sections.map((section) => section.id));
  const study = enriched.industry_case_study;
  return (
    <div className="space-y-12 sm:space-y-14">
      <LessonHeader lesson={lesson} />
      {/* A direct child of the body, so it stays stuck for the whole lesson; pulled up to sit under the header. */}
      <LessonJumpNav sections={sections} className="-mt-9 sm:-mt-11" />
      {shown.has("foundations") ? <ConceptSection html={enriched.concept_html} /> : null}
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
      {shown.has("key-takeaways") ? <TakeawaysSection points={enriched.key_takeaways} /> : null}
      {shown.has("faq") ? <FaqSection items={enriched.faq} /> : null}
      {shown.has("deep-dive") ? <DeepDiveSection parts={enriched.deep_dive!} /> : null}
    </div>
  );
}
