/**
 * The reading half of a lesson: everything that needs no learner state. These
 * render on the server, so their text reaches the browser as HTML only and is
 * not repeated as client-component props in the RSC payload.
 */
import { ChevronDown, ChevronRight } from "lucide-react";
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
import { PredictOutput, TakeawayChecklist } from "./interactive";
import { Deck } from "./deck";
import { Paragraphs, TitleWithTier, inlineCode, stripFences } from "./text";

/** Build-time sanitized lesson HTML (concept and deep-dive sections). */
function AuthoredHtml({ html }: { html: string }) {
  return (
    <div
      className="prose-lesson space-y-4 text-sm leading-relaxed text-foreground sm:text-base"
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}

export type ConceptSegment = { kind: "html"; html: string } | { kind: "code"; code: string };

const ENTITIES: Record<string, string> = { "&amp;": "&", "&lt;": "<", "&gt;": ">", "&quot;": '"', "&#39;": "'", "&#x27;": "'" };
const decodeEntities = (text: string) => text.replace(/&(?:amp|lt|gt|quot|#39|#x27);/g, (entity) => ENTITIES[entity] ?? entity);

/**
 * Splits sanitized concept HTML around its Python code blocks, so each block
 * can render as an editable, runnable card instead of a static listing. Blocks
 * marked with another language stay as HTML.
 */
export function conceptSegments(html: string): ConceptSegment[] {
  const segments: ConceptSegment[] = [];
  const block = /<pre[^>]*>\s*<code(?:\s+class="language-(?:python|py)")?>([\s\S]*?)<\/code>\s*<\/pre>/g;
  let last = 0;
  for (const match of html.matchAll(block)) {
    const before = html.slice(last, match.index).trim();
    if (before) segments.push({ kind: "html", html: before });
    segments.push({ kind: "code", code: decodeEntities(match[1]).replace(/\n+$/, "") });
    last = match.index + match[0].length;
  }
  const rest = html.slice(last).trim();
  if (rest) segments.push({ kind: "html", html: rest });
  return segments;
}

/**
 * The concept explanation. `folded` (lessons with hands-on activities) puts
 * it behind one "read the notes" toggle, so the page leads with doing and the
 * full text stays one tap away.
 */
export function ConceptSection({ html, folded = false }: { html: string; folded?: boolean }) {
  let snippet = 0;
  const body = (
    <div className="space-y-4">
      {conceptSegments(html).map((segment, index) =>
        segment.kind === "html" ? (
          <AuthoredHtml key={index} html={segment.html} />
        ) : (
          <CodeCard key={index} code={segment.code} caption={`Try it ${++snippet}: edit me, then Run`} />
        ),
      )}
    </div>
  );
  if (!folded) {
    return (
      <LessonSection id="foundations" title="Concept">
        {body}
      </LessonSection>
    );
  }
  return (
    <LessonSection id="foundations" title="Notes" intro="Everything above, in words. Open it when you want the full explanation.">
      <details className="group rounded-2xl border border-border bg-card p-5 shadow-card" data-testid="concept-notes">
        <summary className="flex cursor-pointer list-none items-center gap-2 rounded-md text-base font-bold text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-border [&::-webkit-details-marker]:hidden">
          <ChevronRight aria-hidden="true" className="h-4 w-4 shrink-0 text-primary-text transition-transform duration-(--motion-quick) ease-crisp group-open:rotate-90" />
          <span className="group-open:hidden">Read the notes</span>
          <span className="hidden group-open:inline">Notes</span>
          {/* Says what a tap does, so the closed and open states are plain at a glance. */}
          <span className="ml-auto inline-flex items-center gap-1 rounded-full border border-primary-border bg-primary-subtle px-2.5 py-0.5 text-xs font-semibold text-primary-text">
            <span className="group-open:hidden">Open</span>
            <span className="hidden group-open:inline">Close</span>
            <ChevronDown aria-hidden="true" className="h-3.5 w-3.5 transition-transform duration-(--motion-quick) ease-crisp group-open:rotate-180" />
          </span>
        </summary>
        <div className="slide-up pt-5">{body}</div>
      </details>
    </LessonSection>
  );
}

export function SyntaxSection({ code }: { code: string }) {
  return (
    <LessonSection id="syntax-reference" title="Syntax" intro="The general shape of the statements in this lesson.">
      <Card className="p-5 sm:p-6">
        <CodeCard code={stripFences(code)} caption="syntax.py" />
      </Card>
    </LessonSection>
  );
}

export function ExamplesSection({ examples }: { examples: EnrichedWorkedExample[] }) {
  return (
    <LessonSection id="examples" title="Worked examples" intro="Read the problem, run the code, then read why it works.">
      <Deck
        label="Worked examples"
        noun="Example"
        items={examples.map((example, index) => {
          return (
              <div key={index} className="h-full space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <TitleWithTier title={example.title} />
                  {example.difficulty ? <Badge>{example.difficulty}</Badge> : null}
                </div>
                {/* The problem spans the slide, so the code and the prediction below it start on one line. */}
                {example.problem ? <Paragraphs text={example.problem} /> : null}
                {/* Code beside the prediction on wide screens, so one example fits one view. */}
                <div className="grid items-start gap-4 lg:grid-cols-2">
                  <div className="min-w-0">
                    {/* No caption: the slide title above already names the example. */}
                    <CodeCard code={example.code} expectedOutput={example.output} flush />
                  </div>
                  <div className="min-w-0">
                    {example.output?.trim() ? (
                      <PredictOutput expected={example.output}>
                        {example.explanation ? <Paragraphs text={example.explanation} /> : null}
                      </PredictOutput>
                    ) : example.explanation ? (
                      <div className="space-y-2">
                        <BlockLabel>How it works</BlockLabel>
                        <Paragraphs text={example.explanation} />
                      </div>
                    ) : null}
                  </div>
                </div>
              </div>
          );
        })}
      />
    </LessonSection>
  );
}

export function PitfallsSection({ pitfalls }: { pitfalls: EnrichedPitfall[] }) {
  return (
    <LessonSection id="pitfalls" title="Common pitfalls" intro="Mistakes people make with this topic, and what to write instead.">
      <Deck
        label="Common pitfalls"
        noun="Pitfall"
        items={pitfalls.map((pitfall, index) => (
            <div key={index} className="h-full space-y-4">
              <TitleWithTier title={pitfall.name} />
              {pitfall.buggy_code?.trim() ? (
                <div className="space-y-2 rounded-xl border border-danger-border bg-danger-subtle p-4">
                  <BlockLabel tone="danger">Spot the bug</BlockLabel>
                  <p className="text-sm leading-relaxed text-foreground">
                    Can you see what is wrong? Run it to watch it go wrong, then open the fix.
                  </p>
                  <CodeCard code={stripFences(pitfall.buggy_code)} caption="Buggy code: run it" flush />
                </div>
              ) : null}
              {pitfall.error_behavior || pitfall.how_to_fix?.trim() || pitfall.why_it_happens ? (
                <details className="group rounded-xl border border-success-border bg-success-subtle p-4" data-testid="pitfall-reveal">
                  <summary className="flex cursor-pointer list-none items-center gap-2 rounded-md text-sm font-bold text-success-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-border [&::-webkit-details-marker]:hidden">
                    <ChevronRight aria-hidden="true" className="h-4 w-4 shrink-0 transition-transform duration-(--motion-quick) ease-crisp group-open:rotate-90" />
                    <span className="group-open:hidden">Show what goes wrong and the fix</span>
                    <span className="hidden group-open:inline">What goes wrong and the fix</span>
                  </summary>
                  <div className="slide-up space-y-4 pt-4">
                    {pitfall.error_behavior ? (
                      <div className="space-y-1">
                        <BlockLabel tone="danger">What happens</BlockLabel>
                        <p className="text-sm leading-relaxed text-foreground">{inlineCode(pitfall.error_behavior)}</p>
                      </div>
                    ) : null}
                    {pitfall.how_to_fix?.trim() ? (
                      <div className="space-y-2">
                        <BlockLabel tone="success">Write this instead</BlockLabel>
                        <PythonCode code={pitfall.how_to_fix} className="bg-card" />
                      </div>
                    ) : null}
                    {pitfall.why_it_happens ? (
                      <div className="space-y-2">
                        <BlockLabel>Why it happens</BlockLabel>
                        <Paragraphs text={pitfall.why_it_happens} />
                      </div>
                    ) : null}
                  </div>
                </details>
              ) : null}
            </div>
        ))}
      />
    </LessonSection>
  );
}

export function RealWorldSection({ systems }: { systems: EnrichedRealWorld[] }) {
  return (
    <LessonSection id="real-world" title="In the real world" intro="Where this shows up in software people use every day.">
      <ol className="space-y-6">
        {systems.map((system, index) => {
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
                {/* No caption: the card title above already names it. */}
                {system.code ? <CodeCard code={system.code} expectedOutput={system.output} flush /> : null}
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

export function TakeawaysSection({ lessonId, points }: { lessonId: string; points: string[] }) {
  return (
    <LessonSection id="key-takeaways" title="Key takeaways">
      <TakeawayChecklist lessonId={lessonId} points={points} />
    </LessonSection>
  );
}

export function FaqSection({ items }: { items: EnrichedFaq[] }) {
  return (
    <LessonSection id="faq" title="Common questions" intro="Guess the answer first, then open it.">
      <div className="grid items-start gap-4 md:grid-cols-2">
        {items.map((item, index) => (
          <details key={index} className="group rounded-2xl border border-border bg-card p-5 shadow-xs">
            <summary className="flex cursor-pointer list-none items-start justify-between gap-3 rounded-md text-sm font-bold text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-border [&::-webkit-details-marker]:hidden">
              <span>{item.question}</span>
              <span aria-hidden="true" className="shrink-0 text-primary-text transition-transform duration-(--motion-quick) ease-crisp group-open:rotate-45">
                +
              </span>
            </summary>
            <p className="slide-up pt-3 text-sm leading-relaxed text-muted-foreground">{inlineCode(item.answer)}</p>
          </details>
        ))}
      </div>
    </LessonSection>
  );
}
