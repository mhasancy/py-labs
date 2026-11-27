/**
 * How every lesson ends, after its own content: searches to explore further,
 * references, then the next step (quiz, lab, next lesson). Plain links only,
 * so this renders on the server and ships no JavaScript.
 */
import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowRight, Code2, ExternalLink, ListChecks, Rocket, Search } from "lucide-react";
import type { LessonExtras, LessonReference } from "@/content";
import { ButtonLink } from "@/components/ui";
import { lessonHref } from "@/lib/lesson-url";
import { finalExamHref, labModuleHref } from "@/lib/course-url";

const card =
  "rounded-xl border border-border bg-card p-5 transition-colors duration-(--motion-quick) ease-crisp hover:border-primary-border";
const h2 = "text-2xl font-bold leading-snug tracking-tight text-foreground";
const lead = "text-base text-muted-foreground mt-1";

export function LessonOutro({
  lessonId,
  moduleId,
  quizCount,
  extras,
  references,
  next,
  courseId,
}: {
  lessonId: string;
  moduleId: string;
  quizCount: number;
  extras?: LessonExtras;
  references: LessonReference[];
  next?: { id: string; title: string; number: number };
  /** The lesson's course, whose final exam follows its last lesson. */
  courseId: string;
}) {
  const explore = extras?.explore ?? [];
  const docs = extras?.docs ?? [];

  return (
    <div className="mt-12 space-y-10 sm:space-y-14">
      {explore.length > 0 ? (
        <section id="explore" className="space-y-4">
          <div>
            <h2 className={h2}>What else you can search for and explore</h2>
            <p className={lead}>Curious to go further? Each card opens a web search in a new tab.</p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {explore.map((item) => (
              <a
                key={item.query}
                href={`https://www.google.com/search?q=${encodeURIComponent(item.query)}`}
                target="_blank"
                rel="noopener noreferrer"
                className={`${card} group space-y-2`}
              >
                <h3 className="flex items-start gap-2 font-semibold text-sm text-foreground group-hover:text-primary-text">
                  <Search size={15} className="text-primary-text shrink-0 mt-0.5" />
                  <span>{item.query}</span>
                </h3>
                <p className="text-sm text-muted-foreground leading-relaxed">{item.desc}</p>
              </a>
            ))}
          </div>
        </section>
      ) : null}

      {references.length + docs.length > 0 ? (
        <section id="references" className="space-y-4">
          <div>
            <h2 className={h2}>References</h2>
            <p className={lead}>Look things up here whenever you need the exact details.</p>
          </div>
          <ul className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {references.map((reference) => (
              <li key={reference.url}>
                <Link href={reference.url} className={`${card} block h-full space-y-1`}>
                  <span className="font-mono font-semibold text-sm text-primary-text">{reference.label}</span>
                  {reference.note ? (
                    <span className="block text-sm text-muted-foreground leading-relaxed">{reference.note}</span>
                  ) : null}
                </Link>
              </li>
            ))}
            {docs.map((doc) => (
              <li key={doc.url}>
                <a href={doc.url} target="_blank" rel="noopener noreferrer" className={`${card} block h-full space-y-1`}>
                  <span className="flex items-start justify-between gap-2 font-semibold text-sm text-primary-text">
                    <span>{doc.label}</span>
                    <ExternalLink size={14} className="shrink-0 mt-0.5" />
                  </span>
                  <span className="block text-sm text-muted-foreground leading-relaxed">Official Python documentation</span>
                </a>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section className="space-y-6 pt-4 border-t border-border">
        <div>
          <h2 className={h2}>Ready for the next step?</h2>
          <p className={lead}>Check what you learned, try it in the lab, then move on.</p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <NextStep
            primary
            icon={<ListChecks className="h-5 w-5" />}
            kicker="Next"
            title="Take the lesson quiz"
            text={`Take the ${quizCount}-question lesson quiz on its own page, with an explanation after every answer.`}
            href={`/quiz/${lessonId}`}
            cta="Take the quiz"
          />
          <NextStep
            icon={<Code2 className="h-5 w-5" />}
            kicker="Lab"
            title="Try it in the Lab"
            text="Write and run code for this module. Its Lab opens once every lesson and quiz in the module is done."
            href={labModuleHref(moduleId)}
            cta="Open the Lab"
          />
          {next ? (
            <NextStep
              icon={<Rocket className="h-5 w-5" />}
              kicker={`Lesson ${next.number}`}
              title={next.title}
              text="Carry on with the next lesson in the course."
              href={lessonHref(next.id)}
              cta="Next lesson"
            />
          ) : (
            <NextStep
              icon={<Rocket className="h-5 w-5" />}
              kicker="Finish"
              title="Take the final exam"
              text="This is the last lesson. Show what you have learned across the whole course."
              href={finalExamHref(courseId)}
              cta="Final exam"
            />
          )}
        </div>
      </section>
    </div>
  );
}

function NextStep({
  primary = false,
  icon,
  kicker,
  title,
  text,
  href,
  cta,
}: {
  primary?: boolean;
  icon: ReactNode;
  kicker: string;
  title: string;
  text: string;
  href: string;
  cta: string;
}) {
  return (
    <div
      className={`flex flex-col justify-between rounded-xl border p-6 transition-colors duration-(--motion-quick) ease-crisp ${
        primary ? "border-primary-border bg-primary-subtle hover:border-primary" : "border-border bg-card"
      }`}
    >
      <div className="space-y-3">
        <div className="flex size-10 items-center justify-center rounded-full border border-primary-border bg-background text-primary-text">
          {icon}
        </div>
        <div>
          <span className="font-mono text-xs font-medium uppercase tracking-wider text-primary-text">{kicker}</span>
          <h3 className="text-xl font-semibold leading-snug text-foreground">{title}</h3>
        </div>
        <p className="text-sm leading-relaxed text-muted-foreground">{text}</p>
      </div>
      <div className="mt-6">
        <ButtonLink href={href} variant={primary ? "primary" : "outline"} className="press w-full rounded-full">
          {cta} <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </ButtonLink>
      </div>
    </div>
  );
}
