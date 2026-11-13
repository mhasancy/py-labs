/**
 * The reading half of a lesson: everything that needs no learner state. These
 * render on the server, so their text reaches the browser as HTML only and is
 * not repeated as client-component props in the RSC payload.
 */
import { Badge, Card } from "@/components/ui";
import { CodeCard } from "@/components/code";
import { PythonCode } from "@/components/python-code";
import type {
  EnrichedCaseStudy,
  EnrichedDeepDive,
  EnrichedFaq,
  EnrichedPitfall,
  EnrichedRealWorld,
  EnrichedWorkedExample,
} from "@/content";
import { BlockLabel, LessonSection } from "./section";
import { Paragraphs, TitleWithTier, inlineCode, stripFences } from "./text";
import { parseTierHeading } from "@/lib/level-tiers";

/** Build-time sanitized lesson HTML (concept and deep-dive sections). */
function AuthoredHtml({ html }: { html: string }) {
  return (
    <div
      className="prose-lesson space-y-4 text-sm leading-relaxed text-foreground sm:text-base"
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}

export function ConceptSection({ html }: { html: string }) {
  return (
    <LessonSection id="foundations" title="Concept">
      <AuthoredHtml html={html} />
    </LessonSection>
  );
}

export function SyntaxSection({ code }: { code: string }) {
  return (
    <LessonSection id="syntax-reference" title="Syntax" intro="The general shape of the statements in this lesson.">
      <CodeCard code={stripFences(code)} caption="syntax.py" />
    </LessonSection>
  );
}

export function ExamplesSection({ examples }: { examples: EnrichedWorkedExample[] }) {
  return (
    <LessonSection id="examples" title="Worked examples" intro="Read the problem, run the code, then read why it works.">
      <ol className="space-y-6">
        {examples.map((example, index) => {
          const title = parseTierHeading(example.title).cleanTitle || example.title;
          return (
            <li key={index}>
              <Card className="space-y-4 p-5 sm:p-6">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <TitleWithTier title={example.title} />
                  {example.difficulty ? <Badge>{example.difficulty}</Badge> : null}
                </div>
                {example.problem ? <Paragraphs text={example.problem} /> : null}
                <CodeCard code={example.code} caption={title} expectedOutput={example.output} />
                {example.explanation ? (
                  <div className="space-y-2">
                    <BlockLabel>How it works</BlockLabel>
                    <Paragraphs text={example.explanation} />
                  </div>
                ) : null}
              </Card>
            </li>
          );
        })}
      </ol>
    </LessonSection>
  );
}

export function PitfallsSection({ pitfalls }: { pitfalls: EnrichedPitfall[] }) {
  return (
    <LessonSection id="pitfalls" title="Common pitfalls" intro="Mistakes people make with this topic, and what to write instead.">
      <ol className="space-y-6">
        {pitfalls.map((pitfall, index) => (
          <li key={index}>
            <Card className="space-y-4 p-5 sm:p-6">
              <TitleWithTier title={pitfall.name} />
              {pitfall.buggy_code?.trim() || pitfall.how_to_fix?.trim() ? (
                <div className="grid gap-4 lg:grid-cols-2">
                  {pitfall.buggy_code?.trim() ? (
                    <div className="space-y-2 rounded-xl border border-danger-border bg-danger-subtle p-4">
                      <BlockLabel tone="danger">Avoid</BlockLabel>
                      <PythonCode code={pitfall.buggy_code} className="bg-card" />
                      {pitfall.error_behavior ? (
                        <p className="text-sm leading-relaxed text-foreground">{inlineCode(pitfall.error_behavior)}</p>
                      ) : null}
                    </div>
                  ) : null}
                  {pitfall.how_to_fix?.trim() ? (
                    <div className="space-y-2 rounded-xl border border-success-border bg-success-subtle p-4">
                      <BlockLabel tone="success">Instead</BlockLabel>
                      <PythonCode code={pitfall.how_to_fix} className="bg-card" />
                    </div>
                  ) : null}
                </div>
              ) : null}
              {pitfall.why_it_happens ? (
                <div className="space-y-2">
                  <BlockLabel>Why it happens</BlockLabel>
                  <Paragraphs text={pitfall.why_it_happens} />
                </div>
              ) : null}
            </Card>
          </li>
        ))}
      </ol>
    </LessonSection>
  );
}

export function RealWorldSection({ systems }: { systems: EnrichedRealWorld[] }) {
  return (
    <LessonSection id="real-world" title="In the real world" intro="Where this shows up in software people use every day.">
      <ol className="space-y-6">
        {systems.map((system, index) => {
          const title = parseTierHeading(system.title).cleanTitle || system.title;
          return (
            <li key={index}>
              <Card className="space-y-4 p-5 sm:p-6">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <TitleWithTier title={system.title} />
                  {system.industry ? <Badge tone="primary">{system.industry}</Badge> : null}
                </div>
                {system.company_context ? <Paragraphs text={system.company_context} /> : null}
                {system.explanation ? (
                  <div className="space-y-2">
                    <BlockLabel>Why Python fits</BlockLabel>
                    <Paragraphs text={system.explanation} />
                  </div>
                ) : null}
                {system.code ? <CodeCard code={system.code} caption={title} expectedOutput={system.output} /> : null}
              </Card>
            </li>
          );
        })}
      </ol>
    </LessonSection>
  );
}

export function CaseStudySection({ study }: { study: EnrichedCaseStudy }) {
  const story = study.how_they_use_it || study.architecture_overview;
  return (
    <LessonSection id="case-study" title={study.company ? `Case study: ${study.company}` : "Case study"}>
      <Card className="space-y-4 p-5 sm:p-6">
        {study.scale ? (
          <div className="space-y-1">
            <BlockLabel>Scale</BlockLabel>
            <p className="text-sm leading-relaxed text-foreground">{study.scale}</p>
          </div>
        ) : null}
        {story ? <Paragraphs text={story} /> : null}
        {study.code_pattern ? <CodeCard code={stripFences(study.code_pattern)} caption="pattern.py" /> : null}
        {study.key_takeaways?.length ? (
          <div className="space-y-2">
            <BlockLabel>What to take from it</BlockLabel>
            <ul className="list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-foreground">
              {study.key_takeaways.map((point, index) => (
                <li key={index}>{inlineCode(point)}</li>
              ))}
            </ul>
          </div>
        ) : null}
      </Card>
    </LessonSection>
  );
}

export function DeepDiveSection({ parts }: { parts: EnrichedDeepDive[] }) {
  return (
    <LessonSection id="deep-dive" title="Deep dive" intro="Optional detail for when the basics feel solid.">
      <div className="space-y-4">
        {parts.map((part) => (
          <details key={part.id} id={`deep-dive-${part.id}`} className="group rounded-2xl border border-border bg-card p-5 shadow-xs">
            <summary className="cursor-pointer text-base font-bold text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-border">
              {part.title}
            </summary>
            <div className="pt-4">
              <AuthoredHtml html={part.html} />
            </div>
          </details>
        ))}
      </div>
    </LessonSection>
  );
}

export function TakeawaysSection({ points }: { points: string[] }) {
  return (
    <LessonSection id="key-takeaways" title="Key takeaways">
      <ul className="grid gap-3 md:grid-cols-2">
        {points.map((point, index) => (
          <li key={index} className="rounded-xl border border-primary-border bg-primary-subtle p-4 text-sm leading-relaxed text-foreground">
            {inlineCode(point)}
          </li>
        ))}
      </ul>
    </LessonSection>
  );
}

export function FaqSection({ items }: { items: EnrichedFaq[] }) {
  return (
    <LessonSection id="faq" title="Common questions">
      <dl className="grid gap-4 md:grid-cols-2">
        {items.map((item, index) => (
          <div key={index} className="space-y-2 rounded-2xl border border-border bg-card p-5 shadow-xs">
            <dt className="text-sm font-bold text-foreground">{item.question}</dt>
            <dd className="text-sm leading-relaxed text-muted-foreground">{inlineCode(item.answer)}</dd>
          </div>
        ))}
      </dl>
    </LessonSection>
  );
}
